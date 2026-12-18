// ===== 試合エンジン（1打席ずつ進む。要所で采配を受け付け、個人成績を記録する） =====
// createMatch(home, away, seed) → m。m.gen は generator:
//   yield { t: 'play', ... }     … 1プレー（実況1行）。UI は m.gs を見てスコアボード等を描く
//   yield { t: 'decide', kind: 'bat'|'pitch', ... } … 采配。gen.next(答え) で返す（null ならおまかせ）
//   完了時 return 結果オブジェクト（m.result にも入る）
// 乱数はシード付きなので、同じシード・同じ采配なら同じ試合になる（途中でリロードしても再現できる）

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 守備力（守備位置の重み付き平均＋守備の特殊能力）
function teamDefense(order) {
  let ws = 0, wsum = 0;
  for (const b of order) { if (b.pos === '投') continue; const w = POS_WEIGHT[b.pos] || 1; ws += b.field * w; wsum += w; }
  return ws / Math.max(1, wsum) + order.reduce((a, b) => a + ((b.tr && b.tr.defense) || 0) * 1.5, 0);
}

const BAT_KEYS = ['pa', 'ab', 'h', 'd', 't', 'hr', 'rbi', 'r', 'bb', 'k', 'sb', 'sh'];
const PIT_KEYS = ['outs', 'bf', 'ph', 'pr', 'pbb', 'pk', 'phr'];

function createMatch(home, away, seed) {
  const rng = mulberry32(seed >>> 0);
  const R = () => rng();
  const ch = p => rng() < p;
  const pk = arr => arr[Math.floor(rng() * arr.length)];
  const teams = [away, home];
  // スコア表を先攻・後攻に分けるため、選手にどちらのチームかの印を付ける（0=先攻 1=後攻）
  teams.forEach((t, i) => {
    const tag = o => { if (o && typeof o === 'object') o.side = i; };
    t.order.forEach(tag); (t.bench || []).forEach(b => { tag(b); tag(b.pit); }); t.pitchers.forEach(p => { tag(p); tag(p.bat); });
  });
  const L = (tr, f) => (tr && tr[f]) || 0;
  const gs = {
    inning: 1, half: 0, outs: 0, bases: [null, null, null], score: [0, 0], hits: [0, 0], line: [[], []],
    batter: null, pitcher: null, over: false, plays: [], names: [away.name, home.name], mineSide: away.mine ? 0 : home.mine ? 1 : -1,
  };
  // チームごとの状態
  const st = teams.map(t => ({
    order: t.order.map(b => Object.assign({}, b)), bi: 0,
    pitcher: null, pUsed: [], bf: 0, starterK: 0, hr: 0, baserunners: 0, maxDeficit: 0, grandSlam: false,
    bench: (t.bench || []).map(b => Object.assign({}, b)), removed: new Set(), def: 0, prompted: {},
  }));
  st.forEach((s, i) => {
    const t = teams[i];
    s.pitcher = Object.assign({}, t.pitchers[0]); s.pUsed.push(s.pitcher);
    s.relief = t.pitchers.slice(1).map(p => Object.assign({}, p));
    s.def = t.def !== undefined ? t.def : teamDefense(s.order);
  });
  // 個人成績（わが校のみ uid あり）
  const box = { bat: {}, pit: {}, batOrder: [], pitOrder: [] };
  const bs = b => {
    if (!b.uid) return null;
    if (!box.bat[b.uid]) { box.bat[b.uid] = Object.fromEntries(BAT_KEYS.map(k => [k, 0])); box.batOrder.push({ uid: b.uid, name: b.name, icon: b.icon, pos: b.pos, side: b.side }); }
    return box.bat[b.uid];
  };
  const ps = p => {
    if (!p.uid) return null;
    if (!box.pit[p.uid]) { box.pit[p.uid] = Object.fromEntries(PIT_KEYS.map(k => [k, 0])); box.pitOrder.push({ uid: p.uid, name: p.name, icon: p.icon, side: p.side }); }
    return box.pit[p.uid];
  };
  const add = (o, k, v = 1) => { if (o) o[k] += v; };
  st.forEach(s => s.order.forEach(b => { if (b.uid) bs(b); }));
  st.forEach(s => ps(s.pitcher));
  const keyLog = [];
  let walkoffHR = false;
  const tName = side => teams[side].name;

  const fatigue = (side) => {
    const s = st[side], p = s.pitcher;
    return Math.max(0.6, Math.min(1, 1 - Math.max(0, s.bf - p.stam * 0.32 * (1 + L(p.tr, 'iron') * 0.12)) * 0.012));
  };
  // 投手交代（打順の投手の枠にも入る）
  function changePitcher(side, np, why) {
    const s = st[side];
    s.removed.add(s.pitcher.uid || s.pitcher.name);
    s.pitcher = np; s.bf = 0; s.pUsed.push(np); ps(np);
    s.relief = s.relief.filter(x => x !== np);
    s.bench = s.bench.filter(x => x.uid !== np.uid);
    const slot = s.order.findIndex(b => b.pos === '投');
    if (slot >= 0 && np.bat) { s.order[slot] = Object.assign({}, np.bat, { pos: '投' }); bs(s.order[slot]); }
    s.def = teamDefense(s.order);
    return { t: 'play', kind: 'change', mine: teams[side].mine, text: `${tName(side)}、ピッチャー交代。${np.icon}${np.name} がマウンドへ${why ? `（${why}）` : ''}` };
  }
  // 代打
  function pinchHit(side, slotIdx, nb) {
    const s = st[side];
    const old = s.order[slotIdx];
    s.removed.add(old.uid || old.name);
    const pos = old.pos;
    const entry = Object.assign({}, nb, { pos, field: pos === '投' ? (nb.field || 20) : ((nb.fieldAt && nb.fieldAt[pos]) || nb.field || 20) });
    s.order[slotIdx] = entry; bs(entry);
    s.bench = s.bench.filter(x => x.uid !== nb.uid);
    s.relief = s.relief.filter(x => x.uid !== nb.uid);
    if (pos === '投') s.needPitcher = true; // 投手に代打を出したら、次の守備で交代
    s.def = teamDefense(s.order);
    return { t: 'play', kind: 'ph', mine: teams[side].mine, text: `${tName(side)}、代打 ${nb.icon}${nb.name}（${old.name} に代わって）` };
  }

  const FIELD = ['ピッチャー', 'キャッチャー', 'ファースト', 'セカンド', 'サード', 'ショート', 'レフト', 'センター', 'ライト'];
  const IF = ['ピッチャー', 'ファースト', 'セカンド', 'サード', 'ショート'], OF = ['レフト', 'センター', 'ライト'];
  const hitDir = () => pk(['レフト前', 'センター前', 'ライト前', '三遊間を破る', '一二塁間を破る', 'センター返しの']);

  function plate(side) {
    const ds = 1 - side, s = st[side], d = st[ds];
    const b = s.order[s.bi % s.order.length];
    const p = d.pitcher, f = fatigue(ds);
    const bases = gs.bases;
    const risp = bases[1] || bases[2];
    let meet = b.meet, power = b.power;
    if (risp) meet += L(b.tr, 'chance') * 5;
    if (gs.inning >= 7) { meet += L(b.tr, 'clutch') * 4; power += L(b.tr, 'clutch') * 4; }
    const diff = gs.score[side] - gs.score[ds];
    if (gs.inning >= 7 && diff < 0) meet += teams[side].spirit / 12;
    meet += ((b.luck || 40) - 50) * 0.04;
    let pEff = (p.velo * 0.35 + p.ctrl * 0.3 + p.brk * 0.35) * f + (p.lead || 0) * 2;
    if (gs.inning <= 2) pEff += Math.min(0, L(p.tr, 'iron')) * 4;
    if (risp) pEff += L(p.tr, 'pinch') * 4;
    let kP = 0.19 + (pEff - meet) * 0.0045 + L(p.tr, 'kshot') * 0.025 + L(p.tr, 'nobi') * 0.015 - L(b.tr, 'contact') * 0.025 - L(b.tr, 'eye') * 0.01;
    kP = Math.max(0.04, Math.min(0.45, kP));
    const leadoff = bases.every(x => !x) && gs.outs === 0;
    let bbP = 0.075 + (50 - p.ctrl * f) * 0.0018 - L(p.tr, 'control') * 0.015 + L(b.tr, 'eye') * 0.015 + (leadoff ? L(b.tr, 'leadoff') * 0.012 : 0);
    bbP = Math.max(0.02, Math.min(0.2, bbP));
    const r = R();
    if (r < kP) return 'K';
    if (r < kP + bbP) return 'BB';
    let hitP = 0.31 + (meet - pEff) * 0.0045 - (d.def - 50) * 0.0022 + L(b.tr, 'run') * 0.008 + (leadoff ? L(b.tr, 'leadoff') * 0.012 : 0);
    hitP = Math.max(0.12, Math.min(0.55, hitP));
    if (R() > hitP) return 'OUT';
    let hrP = 0.045 + (power - 50) * 0.0035 - (p.velo * f - 50) * 0.0008 + L(b.tr, 'hr') * 0.022 - L(p.tr, 'heavy') * 0.015;
    hrP = Math.max(0.01, Math.min(0.4, hrP));
    const triP = Math.max(0.005, Math.min(0.08, 0.02 + (b.speed - 50) * 0.001));
    const dblP = Math.max(0.08, Math.min(0.3, 0.17 + (power - 50) * 0.0015));
    const h = R();
    if (h < hrP) return 'HR';
    if (h < hrP + triP) return '3B';
    if (h < hrP + triP + dblP) return '2B';
    return '1B';
  }

  // 走者が還ったとき
  function score(side, runner, batter, rbi = true) {
    gs.score[side]++;
    add(bs(runner), 'r');
    if (rbi && batter) add(bs(batter), 'rbi');
    add(ps(st[1 - side].pitcher), 'pr');
  }
  const baseTxt = () => (gs.bases.every(x => !x) ? '走者なし' : gs.bases.every(Boolean) ? '満塁' : gs.bases.map((x, i) => (x ? ['一', '二', '三'][i] : '')).filter(Boolean).join('・') + '塁');

  // 采配の選択肢（わが校の攻撃）
  function batOptions(side) {
    const s = st[side], b = s.order[s.bi % s.order.length], bases = gs.bases;
    const opts = [{ id: 'hit', label: '強攻' }];
    if ((bases[0] || bases[1]) && gs.outs < 2) opts.push({ id: 'bunt', label: '送りバント' });
    if (bases[2] && gs.outs < 2) opts.push({ id: 'squeeze', label: 'スクイズ' });
    if (bases[0] && !bases[1] && gs.outs < 2) opts.push({ id: 'steal', label: '盗塁' });
    const ph = s.bench.filter(x => !s.removed.has(x.uid)).slice().sort((a, c) => (c.meet + c.power) - (a.meet + a.power));
    return { opts, ph, batter: b };
  }
  // おまかせ（監督の方針）
  function aiBat(side) {
    const t = teams[side], s = st[side], bases = gs.bases, b = s.order[s.bi % s.order.length];
    const close = Math.abs(gs.score[side] - gs.score[1 - side]) <= 1;
    if (bases[0] && !bases[1] && gs.outs < 2 && t.steal > -3 && ch(0.04 + t.steal * 0.025 + (bases[0].speed - 55) * 0.002)) return 'steal';
    if (bases[0] && !bases[2] && gs.outs === 0 && b.meet < 60 && ch(Math.max(0, Math.min(0.5, 0.05 + t.bunt * 0.06 + (close && gs.inning >= 6 ? 0.15 : 0))))) return 'bunt';
    return 'hit';
  }

  function* halfInning(side) {
    const ds = 1 - side, s = st[side], d = st[ds], t = teams[side];
    gs.half = side; gs.outs = 0; gs.bases = [null, null, null];
    const startRuns = gs.score[side];
    // 投手に代打を出していたら交代
    if (d.needPitcher) {
      d.needPitcher = false;
      const np = d.relief[0] || d.bench.find(x => x.pit) && Object.assign({}, d.bench.find(x => x.pit).pit);
      if (np) yield changePitcher(ds, np, '代打のあと');
    }
    yield { t: 'play', kind: 'inning', text: `${gs.inning}回${side === 0 ? '表' : '裏'}　${t.name}の攻撃` };
    while (gs.outs < 3) {
      const b = s.order[s.bi % s.order.length];
      gs.batter = b; gs.pitcher = d.pitcher;
      // --- 守備側の継投 ---
      // 自分で采配するときは要所で聞く。おまかせ（m.manual=false）なら監督の方針で決める
      const f = fatigue(ds);
      const ask = teams[ds].mine && m.manual;
      if (ask && d.relief.length) {
        const pinch = (gs.bases[1] || gs.bases[2]) && gs.inning >= 7 && Math.abs(gs.score[0] - gs.score[1]) <= 2;
        const n = d.pUsed.length;
        const key = f < 0.72 ? `exh${n}` : f < 0.85 ? `tired${n}` : pinch ? `pinch${gs.inning}${n}` : null;
        if (key && !d.prompted[key]) {
          d.prompted[key] = 1;
          const ans = yield { t: 'decide', kind: 'pitch', fatigue: f, pitcher: d.pitcher, relief: d.relief, reason: f < 0.72 ? '投手がヘトヘトだ' : f < 0.85 ? '投手がバテてきた' : 'ピンチ！' };
          if (ans === null || ans === undefined) { if (f < 0.82) yield changePitcher(ds, d.relief[0]); }
          else if (ans.uid) { const pick = d.relief.find(x => x.uid === ans.uid); if (pick) yield changePitcher(ds, pick); }
        }
      } else if (f < 0.82 && d.relief.length) yield changePitcher(ds, d.relief[0]);
      // --- 攻撃側の作戦 ---
      let plan = aiBat(side);
      if (t.mine && m.manual && gs.bases.some(Boolean) && gs.outs < 2 && Math.abs(gs.score[side] - gs.score[ds]) <= 3 && (gs.bases[1] || gs.bases[2] || (gs.outs === 0 && gs.inning >= 5))) {
        const o = batOptions(side);
        const ans = yield { t: 'decide', kind: 'bat', opts: o.opts, ph: o.ph, batter: o.batter, situation: `${gs.inning}回${side === 0 ? '表' : '裏'} ${gs.outs}アウト${baseTxt()}` };
        if (ans && ans.ph) {
          const nb = s.bench.find(x => x.uid === ans.ph);
          if (nb) yield pinchHit(side, s.bi % s.order.length, nb);
          plan = 'hit';
        } else if (ans && ans.id) plan = ans.id;
      }
      const bat = s.order[s.bi % s.order.length];
      gs.batter = bat;
      // 盗塁
      if (plan === 'steal' && gs.bases[0] && !gs.bases[1]) {
        const rnr = gs.bases[0];
        const ok = ch(Math.max(0.25, Math.min(0.92, 0.6 + (rnr.speed - teams[ds].catcherArm) * 0.008 + L(rnr.tr, 'run') * 0.05)));
        if (ok) { gs.bases[1] = rnr; gs.bases[0] = null; add(bs(rnr), 'sb'); yield { t: 'play', kind: 'steal', mine: t.mine, text: `${rnr.icon}${rnr.name}、二塁へ盗塁成功！` }; }
        else { gs.bases[0] = null; gs.outs++; yield { t: 'play', kind: 'out', mine: t.mine, text: `${rnr.icon}${rnr.name}、盗塁失敗……` }; if (gs.outs >= 3) break; }
        plan = 'hit';
      }
      // バント
      if (plan === 'bunt' && (gs.bases[0] || gs.bases[1]) && gs.outs < 2) {
        s.bi++;
        const okP = Math.max(0.55, Math.min(0.95, 0.78 + (bat.meet - 50) * 0.003));
        add(bs(bat), 'pa');
        d.bf++; add(ps(d.pitcher), 'bf');
        if (ch(okP)) {
          if (gs.bases[2] && gs.bases[1] && gs.bases[0]) { /* 満塁のバントはスクイズ扱い */ const rr = gs.bases[2]; gs.bases[2] = gs.bases[1]; gs.bases[1] = gs.bases[0]; gs.bases[0] = null; score(side, rr, bat); }
          else { if (gs.bases[1]) gs.bases[2] = gs.bases[1]; gs.bases[1] = gs.bases[0]; gs.bases[0] = null; }
          gs.outs++; add(bs(bat), 'sh'); add(ps(d.pitcher), 'outs');
          yield { t: 'play', kind: 'bunt', mine: t.mine, text: `${bat.icon}${bat.name}、送りバント成功。ランナーを進める` };
        } else {
          // 失敗: 先の走者がアウト
          const lead = gs.bases[1] ? 1 : 0;
          gs.bases[lead] = null; if (lead === 1 && gs.bases[0]) { gs.bases[1] = gs.bases[0]; } gs.bases[0] = bat;
          gs.outs++; add(bs(bat), 'ab'); add(ps(d.pitcher), 'outs');
          yield { t: 'play', kind: 'out', mine: t.mine, text: `${bat.icon}${bat.name}、バント失敗！ 先の走者がアウトに` };
        }
        if (gs.outs >= 3) break;
        if (side === 1 && gs.inning >= 9 && gs.score[1] > gs.score[0]) { keyLog.push({ type: 'walkoff', mine: teams[1].mine, text: `サヨナラ！ ${teams[1].name} の勝利！` }); break; }
        continue;
      }
      // スクイズ
      if (plan === 'squeeze' && gs.bases[2] && gs.outs < 2) {
        s.bi++;
        add(bs(bat), 'pa'); d.bf++; add(ps(d.pitcher), 'bf');
        const okP = Math.max(0.4, Math.min(0.85, 0.64 + (bat.meet - 50) * 0.003 + (gs.bases[2].speed - 50) * 0.002));
        if (ch(okP)) {
          const rr = gs.bases[2]; gs.bases[2] = null;
          if (gs.bases[1]) { gs.bases[2] = gs.bases[1]; gs.bases[1] = null; }
          if (gs.bases[0]) { gs.bases[1] = gs.bases[0]; gs.bases[0] = null; }
          gs.outs++; add(bs(bat), 'sh'); add(ps(d.pitcher), 'outs');
          score(side, rr, bat);
          keyLog.push({ type: 'run', mine: t.mine, text: `${gs.inning}回${side === 0 ? '表' : '裏'} ${t.name}・${bat.icon}${bat.name} のスクイズで1点！` });
          yield { t: 'play', kind: 'run', mine: t.mine, text: `${bat.icon}${bat.name}、スクイズ成功！ 1点！` };
        } else {
          const rr = gs.bases[2]; gs.bases[2] = null; gs.outs++; add(bs(bat), 'ab'); add(ps(d.pitcher), 'outs');
          yield { t: 'play', kind: 'out', mine: t.mine, text: `スクイズ失敗！ 三塁走者 ${rr.name} がタッチアウト` };
          if (gs.outs < 3) { /* 打者は打ち直しなし（簡略化） */ }
        }
        if (gs.outs >= 3) break;
        if (side === 1 && gs.inning >= 9 && gs.score[1] > gs.score[0]) { walkoffHR = false; keyLog.push({ type: 'walkoff', mine: teams[1].mine, text: `サヨナラ！ ${teams[1].name} の勝利！` }); break; }
        continue;
      }
      // --- 通常の打席 ---
      s.bi++;
      d.bf++;
      const res = plate(side);
      const B = bs(bat), P = ps(d.pitcher);
      add(B, 'pa'); add(P, 'bf');
      const before = gs.score[side];
      const sp = bat.speed + L(bat.tr, 'run') * 7;
      const bases = gs.bases;
      let text = '', kind = 'out';
      if (res === 'K') {
        gs.outs++; add(B, 'ab'); add(B, 'k'); add(P, 'pk'); add(P, 'outs');
        if (d.pUsed.length === 1) d.starterK++;
        text = `${bat.icon}${bat.name}、${ch(0.6) ? '空振り' : '見逃し'}三振`;
      } else if (res === 'OUT') {
        const typ = R();
        if (typ < 0.55) { // ゴロ
          const pos = pk(IF);
          if (bases[0] && gs.outs < 2 && ch(Math.max(0.05, 0.26 - (sp - 50) * 0.003))) {
            gs.outs += 2; bases[0] = null; add(B, 'ab'); add(P, 'outs', 2);
            if (gs.outs < 3 && bases[2] && ch(0.3)) { /* 併殺の間に生還はなし（簡略化） */ }
            text = `${bat.icon}${bat.name}、${pos}ゴロ。ダブルプレー`;
          } else {
            gs.outs++; add(B, 'ab'); add(P, 'outs');
            let adv = '';
            if (gs.outs < 3 && bases[2] && ch(0.2)) { const rr = bases[2]; bases[2] = null; score(side, rr, bat); adv = '、その間に1点'; }
            if (gs.outs < 3 && bases[1] && !bases[2] && ch(0.4)) { bases[2] = bases[1]; bases[1] = null; }
            if (gs.outs < 3 && bases[0] && !bases[1] && ch(0.5)) { bases[1] = bases[0]; bases[0] = null; }
            text = `${bat.icon}${bat.name}、${pos}ゴロ${adv}`;
          }
        } else if (typ < 0.9) { // フライ
          const pos = pk(OF.concat(OF, IF));
          gs.outs++; add(P, 'outs');
          if (gs.outs < 3 && bases[2] && OF.includes(pos) && ch(0.75)) {
            const rr = bases[2]; bases[2] = null; score(side, rr, bat); add(B, 'pa', 0);
            text = `${bat.icon}${bat.name}、${pos}への犠牲フライ！ 1点`;
            kind = 'run';
          } else {
            add(B, 'ab');
            if (gs.outs < 3 && bases[1] && !bases[2] && OF.includes(pos) && ch(0.3)) { bases[2] = bases[1]; bases[1] = null; }
            text = `${bat.icon}${bat.name}、${pos}フライ`;
          }
        } else { gs.outs++; add(B, 'ab'); add(P, 'outs'); text = `${bat.icon}${bat.name}、${pk(FIELD)}ライナー`; }
      } else {
        s.baserunners++;
        if (res === 'BB') {
          add(B, 'bb'); add(P, 'pbb');
          if (bases[0]) { if (bases[1]) { if (bases[2]) score(side, bases[2], bat); bases[2] = bases[1]; } bases[1] = bases[0]; }
          bases[0] = bat;
          text = `${bat.icon}${bat.name}、フォアボール`; kind = 'bb';
        } else {
          add(B, 'ab'); add(B, 'h'); add(P, 'ph'); gs.hits[side]++;
          if (res === '1B') {
            if (bases[2]) { score(side, bases[2], bat); bases[2] = null; }
            if (bases[1]) { if (ch(0.55 + (bases[1].speed - 50) * 0.006 + L(bases[1].tr, 'run') * 0.04)) score(side, bases[1], bat); else bases[2] = bases[1]; bases[1] = null; }
            if (bases[0]) { if (!bases[2] && ch(0.25)) bases[2] = bases[0]; else bases[1] = bases[0]; }
            bases[0] = bat;
            text = `${bat.icon}${bat.name}、${hitDir()}ヒット`; kind = 'hit';
          } else if (res === '2B') {
            add(B, 'd');
            if (bases[2]) score(side, bases[2], bat); if (bases[1]) score(side, bases[1], bat);
            bases[2] = null; bases[1] = null;
            if (bases[0]) { if (ch(0.4 + (bases[0].speed - 50) * 0.006)) score(side, bases[0], bat); else bases[2] = bases[0]; bases[0] = null; }
            bases[1] = bat;
            text = `${bat.icon}${bat.name}、${pk(['左中間を破る', '右中間を破る', 'レフト線への', 'ライト線への'])}ツーベース！`; kind = 'hit';
          } else if (res === '3B') {
            add(B, 't');
            for (const x of bases) if (x) score(side, x, bat);
            gs.bases = [null, null, bat];
            text = `${bat.icon}${bat.name}、${pk(['右中間', '左中間', 'ライト線'])}を破るスリーベース！`; kind = 'hit';
          } else {
            add(B, 'hr'); add(P, 'phr');
            const on = bases.filter(Boolean).length;
            if (on === 3) s.grandSlam = true;
            for (const x of bases) if (x) score(side, x, bat);
            score(side, bat, bat);
            gs.bases = [null, null, null]; s.hr++;
            text = `${bat.icon}${bat.name}、${pk(['レフト', 'センター', 'ライト'])}スタンドへ${on === 3 ? '満塁' : on ? (on + 1) + 'ラン' : 'ソロ'}ホームラン！！`; kind = 'hr';
          }
        }
      }
      const scored = gs.score[side] - before;
      if (scored > 0 && kind !== 'hr') { if (!text.includes('点')) text += `　${scored}点！`; kind = 'run'; }
      const half = side === 0 ? '表' : '裏';
      if (res === 'HR') keyLog.push({ type: 'hr', mine: t.mine, text: `${gs.inning}回${half} ${t.name}・${bat.icon}${bat.name} の${scored >= 4 ? '満塁' : scored > 1 ? scored + 'ラン' : 'ソロ'}ホームラン！` });
      else if (scored > 0) {
        const how = { '1B': 'タイムリーヒット', '2B': 'タイムリーツーベース', '3B': 'タイムリースリーベース', 'BB': '押し出し四球', 'OUT': res === 'OUT' && text.includes('犠牲フライ') ? '犠牲フライ' : '内野ゴロ' }[res];
        keyLog.push({ type: 'run', mine: t.mine, text: `${gs.inning}回${half} ${t.name}・${bat.icon}${bat.name} の${how}で${scored}点！` });
      }
      // 点差の記録（逆転の実績用）
      const dd = gs.score[ds] - gs.score[side];
      if (dd > 0) s.maxDeficit = Math.max(s.maxDeficit, dd);
      const walk = side === 1 && gs.inning >= 9 && gs.score[1] > gs.score[0];
      yield { t: 'play', kind, mine: t.mine, text, res };
      if (walk) {
        if (res === 'HR') walkoffHR = true;
        keyLog.push({ type: 'walkoff', mine: teams[1].mine, text: `サヨナラ！ ${teams[1].name} の勝利！` });
        break;
      }
    }
    const d0 = gs.score[side] - gs.score[ds];
    if (d0 > 0) d.maxDeficit = Math.max(d.maxDeficit, d0);
    gs.line[side].push(gs.score[side] - startRuns);
    gs.bases = [null, null, null];
  }

  const MAX_INN = 12;
  function* main() {
    for (; gs.inning <= MAX_INN; gs.inning++) {
      for (let side = 0; side < 2; side++) {
        if (side === 1 && gs.inning >= 9 && gs.score[1] > gs.score[0]) { gs.line[1].push('x'); continue; }
        yield* halfInning(side);
      }
      if (gs.inning >= 9 && gs.score[0] !== gs.score[1]) break;
    }
    gs.inning = Math.min(gs.inning, MAX_INN);
    let winner;
    if (gs.score[0] === gs.score[1]) {
      const pHome = home.spirit / (home.spirit + away.spirit);
      winner = ch(pHome) ? 1 : 0;
      keyLog.push({ type: 'tie', text: `延長${MAX_INN}回でも決着つかず……抽選の結果、${teams[winner].name} が勝ち上がり！` });
    } else winner = gs.score[1] > gs.score[0] ? 1 : 0;
    gs.over = true;
    const mi = teams[0].mine ? 0 : 1, oi = 1 - mi;
    // 勝ち投手・負け投手（わが校）: 先発が5回以上投げていれば先発、そうでなければ一番長く投げた投手
    const mine = st[mi];
    const won = teams[winner].mine;
    const used = mine.pUsed.filter(p => p.uid);
    let rec = null;
    if (used.length) {
      const starterOuts = box.pit[used[0].uid] ? box.pit[used[0].uid].outs : 0;
      rec = starterOuts >= 15 ? used[0] : used.slice().sort((a, b) => box.pit[b.uid].outs - box.pit[a.uid].outs)[0];
    }
    const result = {
      away: { name: away.name, line: gs.line[0], runs: gs.score[0], hits: gs.hits[0], mine: away.mine },
      home: { name: home.name, line: gs.line[1], runs: gs.score[1], hits: gs.hits[1], mine: home.mine },
      winnerMine: won, log: keyLog, innings: gs.inning, box,
      decision: rec ? { uid: rec.uid, w: won } : null,
      my: {
        runs: gs.score[mi], hits: gs.hits[mi], hr: st[mi].hr, grandSlam: st[mi].grandSlam, maxDeficit: st[mi].maxDeficit,
        oppRuns: gs.score[oi], oppHits: gs.hits[oi], oppBaserunners: st[oi].baserunners, starterK: st[mi].starterK,
        walkoffHR: walkoffHR && teams[1].mine,
      },
    };
    m.result = result;
    return result;
  }
  const m = { gs, st, box, gen: null, result: null, teams, manual: false };
  m.gen = main();
  return m;
}

// 記録した采配で、試合を途中まで（または最後まで）再現する。
// rec = { answers: [...], autoAt: 何プレー目からおまかせにしたか(null なら最後まで自分で), seen: どこまで見たか }
// 戻り値: { r: 次に処理する yield（done なら結果）, n: 再現したプレー数, i: 使った采配の数 }
function replayMatch(m, rec, manual) {
  m.manual = !!manual;
  let i = 0, n = 0, r = m.gen.next();
  while (!r.done) {
    if (rec.autoAt !== null && rec.autoAt !== undefined && n >= rec.autoAt) m.manual = false;
    if (r.value.t === 'decide') {
      if (i >= rec.answers.length) return { r, n, i }; // ここから先は画面で聞く
      r = m.gen.next(rec.answers[i++]);
    } else { if (rec.seen !== undefined && n >= rec.seen) return { r, n, i }; n++; r = m.gen.next(); }
  }
  return { r, n, i };
}
// 采配なし（おまかせ）で最後まで進める
function runMatchAuto(m) { m.manual = false; let r = m.gen.next(); while (!r.done) r = m.gen.next(); return r.value; }
