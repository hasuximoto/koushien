// ===== ぶんぐナイン ゲームロジック（DOMに依存しない） =====

const rnd = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => Math.floor(rnd(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const chance = p => Math.random() < p;
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

const STAT_MAX = 120;
const SUB_MAX = 150;

function rankOf(v) {
  if (v >= 100) return 'S+';
  if (v >= 90) return 'S';
  if (v >= 80) return 'A';
  if (v >= 70) return 'B';
  if (v >= 60) return 'C';
  if (v >= 50) return 'D';
  if (v >= 40) return 'E';
  if (v >= 30) return 'F';
  return 'G';
}
const veloKmh = v => Math.round(112 + v * 0.45);

// ---------- メタ（周回をまたぐ）データ ----------
const META_KEY = 'bungu9_meta_v1';
const RUN_KEY = 'bungu9_run_v1';

function defaultMeta() {
  return {
    runs: 0, stars: 0, best: 0, history: [], draft: {}, settings: { autoPractice: false },
    dex: { players: {}, coaches: {}, managers: {}, compats: {}, traits: {}, events: {} },
    ach: {}, tickets: { scout: 0, rscout: 0 },
  };
}
function migrateMeta(m) {
  const d = defaultMeta();
  m = Object.assign(d, m);
  m.dex = Object.assign(defaultMeta().dex, m.dex || {});
  m.tickets = Object.assign({ scout: 0, rscout: 0 }, m.tickets || {});
  m.ach = m.ach || {};
  // 旧形式: seen（出会った選手）→ dex.players
  if (m.seen) { Object.assign(m.dex.players, m.seen); delete m.seen; }
  if (m.compats) delete m.compats; // 旧相性はIDが変わったので引き継がない
  // 旧形式: ドラフト登録の特殊能力（配列）→ {系統: 段階}
  for (const id in m.draft) if (Array.isArray(m.draft[id].traits)) m.draft[id].traits = convertOldTraits(m.draft[id].traits);
  if (m.pendingDraft) m.pendingDraft.cands.forEach(migratePlayer);
  return m;
}
function loadMeta() {
  try { const m = JSON.parse(localStorage.getItem(META_KEY)); if (m) return migrateMeta(m); } catch (e) { }
  return defaultMeta();
}
function saveMeta(meta) { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) { } }
function loadRun() { try { return JSON.parse(localStorage.getItem(RUN_KEY)); } catch (e) { return null; } }
function saveRun(run) { try { localStorage.setItem(RUN_KEY, JSON.stringify(run, (k, v) => (k.startsWith('_') ? undefined : v))); } catch (e) { } }
function clearRun() { try { localStorage.removeItem(RUN_KEY); } catch (e) { } }

const unlockedTemplates = meta => PLAYER_TEMPLATES.filter(t => t.unlock <= meta.runs);
const unlockedCoaches = meta => COACHES.filter(c => c.unlock <= meta.runs);
const unlockedManagers = meta => MANAGERS.filter(c => c.unlock <= meta.runs);
const legendScoutUnlocked = meta => meta.runs >= 4;
const schoolOf = run => SCHOOL_TYPES.find(s => s.id === run.school);
const coachOf = run => COACHES.find(c => c.id === run.coach);
const managerOf = run => MANAGERS.find(c => c.id === run.manager) || null;

// 図鑑に記録（新しく記録したら true）
function dexAdd(meta, kind, key) {
  if (!meta.dex[kind][key]) { meta.dex[kind][key] = 1; return true; }
  return false;
}

// ---------- 能力の計算 ----------
const ALL_KEYS = STAT_KEYS.F.concat(STAT_KEYS.P);
const otherRole = r => (r === 'F' ? 'P' : 'F');
// メインでない側の能力の伸びやすさ（二刀流はほぼ同じ、準二刀流はやや低い、それ以外は半分以下）
const subGrowOf = tpl => (tpl.style === '二刀流' ? 0.95 : tpl.style === '準二刀流' ? 0.7 : 0.45);
const mainKeys = p => (p.twoWay ? ALL_KEYS : STAT_KEYS[p.role]);
const learnedPitches = p => PITCH_KEYS.filter(k => p.s[k] > 0).sort((a, b) => p.s[b] - p.s[a]);
// 変化球の総合値: 一番の球種を中心に、2つ目・3つ目と球種の多さも少し加味
function pitchValue(s) {
  const v = PITCH_KEYS.map(k => s[k] || 0).filter(x => x > 0).sort((a, b) => b - a);
  if (!v.length) return 0;
  return v[0] * 0.75 + (v[1] || 0) * 0.15 + (v[2] || 0) * 0.07 + Math.min(4, v.length - 1) * 1.5;
}
const avgKeys = (p, keys) => keys.reduce((a, k) => a + p.s[k], 0) / keys.length;
// 野手総合: 6能力の平均＋守備適性（上位3ポジション）による補正
function overallF(p) {
  const top3 = POSITIONS.map(pos => p.apt[pos]).sort((a, b) => b - a).slice(0, 3);
  const aptAvg = top3.reduce((a, b) => a + b, 0) / 3;
  return avgKeys(p, STAT_KEYS.F) + (aptAvg - 50) * 0.08;
}
const overallP = p => (p.s.velo + p.s.ctrl + p.s.stam + pitchValue(p.s)) / 4;
function overall(p) { return Math.max(overallF(p), overallP(p)); }
function roleLabel(p) {
  const f = overallF(p), pp = overallP(p);
  if (f >= 55 && pp >= 55) return '二刀流';
  if (p.style) return p.style;
  if (f >= 45 && pp >= 45) return '準二刀流';
  return p.role === 'P' ? '投手' : '野手';
}

// ---------- 特殊能力 ----------
const tlv = (p, fam) => (p.tr && p.tr[fam]) || 0;
const famAllowed = (p, fam) => { const r = TRAIT_FAMILIES[fam].role; return r === '*' || r === p.role || p.twoWay; };
function traitList(p) {
  return Object.entries(p.tr || {}).filter(([f, lv]) => lv && TRAIT_FAMILIES[f] && traitName(f, lv))
    .map(([fam, lv]) => ({ fam, lv, name: traitName(fam, lv), tier: traitTier(lv), desc: TRAIT_FAMILIES[fam].desc }))
    .sort((a, b) => b.lv - a.lv);
}
// 1段階上の段階（△→○ のように「なし」は飛ばす。存在しない段階なら null）
function nextUp(fam, lv) {
  const lvls = Object.keys(TRAIT_FAMILIES[fam].names).map(Number).sort((a, b) => a - b);
  const up = lvls.find(x => x > lv);
  return up === undefined ? null : up;
}
// 1段階下の悪い段階（なし→△、△→×）。悪い段階が無い系統なら null
function nextDown(fam, lv) {
  const negs = Object.keys(TRAIT_FAMILIES[fam].names).map(Number).filter(x => x < 0).sort((a, b) => b - a);
  const d = negs.find(x => x < lv);
  return d === undefined ? null : d;
}
// 良い方向に1段階（fam省略時はランダム）。金(3)・虹(4)へは上がりにくい
function raiseTrait(p, fam, opts = {}) {
  const fams = fam ? [fam] : shuffle(Object.keys(TRAIT_FAMILIES).filter(f => famAllowed(p, f)));
  for (const f of fams) {
    const lv = tlv(p, f), to = nextUp(f, lv);
    if (to === null) continue;
    if (to === 3 && !opts.force && !chance(opts.goldRate ?? 0.25)) continue;
    if (to === 4 && !opts.force && !chance(opts.rainbowRate ?? 0.05)) continue;
    p.tr[f] = to;
    return { fam: f, from: lv, to };
  }
  return null;
}
// 悪い方向に1段階（悪い段階を持つ系統のみ。良い段階は持っていないものから選ぶ）
function lowerTrait(p, fam) {
  const fams = fam ? [fam] : shuffle(Object.keys(TRAIT_FAMILIES).filter(f => famAllowed(p, f) && tlv(p, f) <= 0));
  for (const f of fams) {
    const lv = tlv(p, f), to = nextDown(f, lv);
    if (to === null) continue;
    p.tr[f] = to;
    return { fam: f, from: lv, to };
  }
  return null;
}
function removeBadTrait(p) {
  const bad = Object.keys(p.tr).filter(f => p.tr[f] < 0);
  if (!bad.length) return null;
  const f = pick(bad), lv = p.tr[f];
  delete p.tr[f];
  return { fam: f, from: lv, to: 0 };
}

// ---------- サブ能力・スタッフ・相性 ----------
// スタッフの「〇〇UP」によるチーム全体へのサブ能力補正
function staffBonus(run, k) {
  const c = coachOf(run), m = managerOf(run);
  const map = { awk: c && c.awkUp, brk: c && c.brkUp, spirit: c && c.spiritUp, stab: m && m.stabUp, rot: m && m.rotUp, luck: m && m.luckUp };
  return map[k] ? STAFF_BONUS[rankIdx(map[k])] : 0;
}
// 相性: 発動中のもの（キャッシュ付き）
const _compatCache = new WeakMap();
function activeCompats(run) {
  const key = run.players.map(p => p.tid).sort().join(',');
  const c = _compatCache.get(run);
  if (c && c.key === key) return c.list;
  const ids = new Set(run.players.map(p => p.tid));
  const list = COMPATS.filter(cp => {
    const have = cp.members.filter(m => ids.has(m)).length;
    const need = cp.need === 'all' ? cp.members.length : (cp.need || 2);
    return have >= need;
  });
  const eff = {};
  for (const cp of list) for (const m of cp.members) {
    if (!ids.has(m)) continue;
    eff[m] = eff[m] || {};
    for (const [k, v] of Object.entries(cp.eff)) eff[m][k] = (eff[m][k] || 0) + v;
  }
  _compatCache.set(run, { key, list, eff });
  return list;
}
function compatEff(run, p) { activeCompats(run); return _compatCache.get(run).eff[p.tid] || {}; }
// 実効サブ能力（本人＋相性＋スタッフ）
function subv(run, p, k) { return clamp(p.sub[k] + (compatEff(run, p)[k] || 0) + staffBonus(run, k), 0, SUB_MAX); }
const growMul = (run, p) => (0.55 + subv(run, p, 'grow') / 100 * 0.9) * (1 + tlv(p, 'growth') * 0.06);
const brkMul = (run, p) => 0.5 + subv(run, p, 'brk') / 100;
const wearRate = (run, p) => Math.max(0.4, 4.2 - subv(run, p, 'rot') / 100 * 3.4);
// 試合・チーム力で使う実効能力（相性と調子を反映）
function effStat(run, p, k) {
  if (PITCH_KEYS.includes(k) && !(p.s[k] > 0)) return 0;
  const condMul = 1 + p.cond * 0.04;
  return Math.max(1, (p.s[k] + (compatEff(run, p)[k] || 0)) * condMul);
}
function effPitchValue(run, p) {
  const s = {}; for (const k of PITCH_KEYS) s[k] = effStat(run, p, k);
  return pitchValue(s);
}

// ---------- 選手生成 ----------
const draftBonus = gen => Math.min(10, gen * 2);

function genApt(tpl, quality) {
  const apt = {};
  const q = quality * 4;
  if (tpl.role === 'F') {
    const g = POS_GROUP[tpl.pos];
    for (const pos of POSITIONS) {
      if (pos === tpl.pos) apt[pos] = rint(72, 90);
      else if (pos === '捕') apt[pos] = rint(5, 25);
      else if (POS_GROUP[pos] === g) apt[pos] = rint(25, 55);
      else apt[pos] = g === 'C' ? rint(20, 40) : rint(15, 40);
      if (pos !== tpl.pos) apt[pos] = Math.min(95, apt[pos] + q);
    }
    const sp = pick(POSITIONS.filter(p => p !== tpl.pos && p !== '捕'));
    apt[sp] = Math.max(apt[sp], rint(50, 70) + q);
  } else {
    for (const pos of POSITIONS) apt[pos] = pos === '捕' ? rint(5, 20) : rint(10, 32);
    if (tpl.sub) { const sp = pick(['一', '三', '左', '中', '右']); apt[sp] = rint(tpl.style === '二刀流' ? 65 : 50, tpl.style === '二刀流' ? 82 : 65); }
  }
  return apt;
}
// テンプレートの成長力などからサブ能力を作る
function genSub(tpl, quality) {
  return {
    grow: clamp(Math.round((tpl.grow - 0.55) / 0.9 * 100 + rnd(-8, 8) + quality * 4), 5, 100),
    awk: clamp(rint(20, 55) + tpl.tier * 5 + quality * 4, 5, 100),
    brk: clamp(Math.round((tpl.brk - 0.5) * 100 + rnd(-8, 8) + quality * 3), 5, 100),
    stab: clamp(rint(25, 70) + quality * 3, 5, 100),
    spirit: clamp(rint(20, 55) + tpl.tier * 8, 5, 100),
    rot: clamp(Math.round(90 - (tpl.wear - 1) * 25 + rnd(-8, 8)), 5, 100),
    luck: clamp(rint(15, 65) + quality * 3, 5, 100),
  };
}
// メインでない側の能力（二刀流は指定値、それ以外は低め）
function fillSubStats(tpl, s, cap, bonus) {
  const keys = STAT_KEYS[otherRole(tpl.role)];
  let base;
  if (tpl.sub) base = tpl.sub;
  else if (tpl.role === 'P') { base = {}; for (const k of keys) base[k] = rint(14, 28); }
  else { base = { velo: rint(10, 24), ctrl: rint(10, 24), stam: rint(10, 24), sl: 0, cv: 0, fk: 0, sk: 0, sh: 0 }; if (chance(0.4)) base[pick(PITCH_KEYS)] = rint(8, 18); }
  for (const k of keys) {
    if (k in s) continue;
    if (PITCH_KEYS.includes(k) && !(base[k] > 0)) { s[k] = 0; cap[k] = 0; continue; }
    s[k] = clamp(base[k] + rnd(-5, 5) + bonus * (tpl.sub ? 1 : 0.5), 5, 100);
    cap[k] = clamp(Math.round(base[k] + (tpl.sub ? 34 + tpl.tier * 4 : 24) + rnd(-6, 8)), Math.round(s[k]) + 5, 100);
  }
}

// 図鑑用: 1年生・入部希望で入ってくるときの能力の目安（乱数を除いた値）
// base: 初期（ドラフト補正なし） / now: 現在（ドラフト登録の世代ボーナス込み）
function templateProfile(tpl, meta) {
  const d = meta.draft && meta.draft[tpl.id];
  const db = d ? draftBonus(d.gen) : 0;
  const stat = {}, cap = {};
  for (const k of ALL_KEYS) {
    const main = STAT_KEYS[tpl.role].includes(k);
    const src = main ? tpl.base : tpl.sub;
    const b = src ? (src[k] || 0) : null; // null = 本職でない側（ランダムで低め）
    if (b === null || (PITCH_KEYS.includes(k) && !(b > 0))) { stat[k] = null; cap[k] = null; continue; }
    if (main) {
      stat[k] = { base: b, now: Math.min(100, b + db) };
      cap[k] = { base: Math.min(100, b + 34 + tpl.tier * 4 + 1), now: Math.min(100 + db, b + 34 + tpl.tier * 4 + 1 + db) };
    } else { // 二刀流・準二刀流の本職でない側（世代ボーナスは半分ではなく全部のる）
      stat[k] = { base: b, now: Math.min(100, b + db) };
      cap[k] = { base: Math.min(100, b + 34 + tpl.tier * 4 + 1), now: Math.min(100, b + 34 + tpl.tier * 4 + 1) };
    }
  }
  const sub = {
    grow: Math.round((tpl.grow - 0.55) / 0.9 * 100), brk: Math.round((tpl.brk - 0.5) * 100), rot: Math.round(90 - (tpl.wear - 1) * 25),
  };
  const trBase = convertOldTraits(tpl.traits);
  const trNow = Object.assign({}, trBase);
  if (d) for (const [f, lv] of Object.entries(d.traits || {})) if (TRAIT_FAMILIES[f] && (lv > (trNow[f] || 0) || (lv < 0 && !trNow[f]))) trNow[f] = lv;
  return { stat, cap, sub, trBase, trNow, gen: d ? d.gen : 0, db };
}

function makePlayer(run, tpl, grade, quality, meta) {
  // quality: 0=入部希望, 1=スカウト, 2=裏スカウト, 3=伝説のスカウト
  const gradeBonus = (grade - 1) * 7;
  const qBonus = quality * 3;
  const d = meta && meta.draft && meta.draft[tpl.id];
  const db = d ? draftBonus(d.gen) : 0;
  const s = {}, cap = {};
  for (const k of STAT_KEYS[tpl.role]) {
    const b = tpl.base[k];
    if (PITCH_KEYS.includes(k) && !(b > 0)) { s[k] = 0; cap[k] = 0; continue; }
    s[k] = clamp(b + rnd(-6, 6) + gradeBonus + qBonus + db, 10, 100);
    cap[k] = clamp(Math.round(b + 34 + tpl.tier * 4 + rnd(-8, 10) + quality * 3 + db), Math.round(s[k]) + 5, 100 + db);
  }
  fillSubStats(tpl, s, cap, gradeBonus + db);
  const twoWay = tpl.style === '二刀流';
  const p = {
    uid: ++run.uidSeq, tid: tpl.id, name: tpl.name, icon: tpl.icon, role: tpl.role, pos: tpl.pos, tier: tpl.tier,
    style: tpl.style, twoWay, subGrow: subGrowOf(tpl), apt: genApt(tpl, quality),
    grade, s, cap, sub: genSub(tpl, quality),
    tsuya: 100, worn: false, cond: 0, tr: convertOldTraits(tpl.traits),
    awake: 0, awakeCount: 0, tenure: 0, gen: d ? d.gen : 0, lb: {},
  };
  // ドラフト登録された選手は特殊能力を引き継ぐ（同じ系統は高い方）
  if (d) for (const [f, lv] of Object.entries(d.traits || {})) if (TRAIT_FAMILIES[f] && (lv > tlv(p, f) || (lv < 0 && !p.tr[f]))) p.tr[f] = lv;
  // スカウトほど特殊能力が付きやすい（すでに持つ系統なら段階が上がる）
  const extra = [chance(0.25) ? 1 : 0, 1, 2, 3][quality];
  for (let i = 0; i < extra; i++) raiseTrait(p, null, { goldRate: quality >= 3 ? 0.3 : 0.1, rainbowRate: 0 });
  if (quality === 0 && chance(0.25)) lowerTrait(p);
  return p;
}

// 以前のバージョンのセーブデータを新形式に変換
// 小数を確率で丸める（期待値は変わらない）
const randRound = v => Math.floor(v) + (Math.random() < v - Math.floor(v) ? 1 : 0);
function migratePlayer(p) {
  const tpl = PLAYER_TEMPLATES.find(t => t.id === p.tid);
  if (!tpl) return;
  // 以前のバージョンで限界に小数が入っていたものを整数に
  for (const k in p.cap) if (typeof p.cap[k] === 'number') p.cap[k] = Math.round(p.cap[k]);
  if (!p.apt) p.apt = genApt(tpl, 0);
  if (p.subGrow === undefined) { p.subGrow = subGrowOf(tpl); p.style = tpl.style; p.twoWay = tpl.style === '二刀流'; }
  // 旧「守備」→ 守備力・肩力・捕球、旧「変化球」→ 球種
  if (p.s.arm === undefined && p.s.field !== undefined) {
    p.s.arm = clamp(p.s.field + (ARM_BY_POS[tpl.pos] || 0) * (tpl.role === 'F' ? 1 : 0), 5, STAT_MAX); p.cap.arm = Math.max(p.cap.field, Math.round(p.s.arm) + 5);
    p.s.catch = clamp(p.s.field + (CATCH_BY_POS[tpl.pos] || 0) * (tpl.role === 'F' ? 1 : 0), 5, STAT_MAX); p.cap.catch = Math.max(p.cap.field, Math.round(p.s.catch) + 5);
  }
  if (p.s.brk !== undefined) {
    const v = p.s.brk, c = p.cap.brk;
    for (const k of PITCH_KEYS) { p.s[k] = 0; p.cap[k] = 0; }
    (PITCH_SET[tpl.id] || (tpl.role === 'P' ? ['sl'] : [])).forEach((k, i) => { p.s[k] = Math.max(5, v - i * 8); p.cap[k] = Math.round(Math.max(p.s[k] + 5, c - i * 8)); });
    delete p.s.brk; delete p.cap.brk;
  }
  if (ALL_KEYS.some(k => !(k in p.s))) fillSubStats(tpl, p.s, p.cap, (p.grade - 1) * 7);
  // 旧: grow/brk(倍率), wear, spirit → サブ能力
  if (!p.sub) {
    p.sub = genSub(tpl, 0);
    if (typeof p.grow === 'number') p.sub.grow = clamp(Math.round((p.grow - 0.55) / 0.9 * 100), 5, 100);
    if (typeof p.brk === 'number') p.sub.brk = clamp(Math.round((p.brk - 0.5) * 100), 5, 100);
    if (typeof p.spirit === 'number') p.sub.spirit = clamp(p.spirit, 5, 100);
    delete p.grow; delete p.brk; delete p.wear; delete p.spirit;
  }
  if (Array.isArray(p.traits)) { p.tr = convertOldTraits(p.traits); delete p.traits; }
  if (!p.tr) p.tr = {};
  if (!p.lb) p.lb = {};
}

// ---------- 周回の開始 ----------
function newRun(meta, schoolId, coachId) {
  const school = SCHOOL_TYPES.find(s => s.id === schoolId);
  const run = {
    v: 2, school: school.id, coach: coachId, manager: null, year: 1, week: 1, P: school.startP, pop: school.pop,
    players: [], uidSeq: 0, titles: 0, gameWins: 0, results: [], tIndex: 0,
    phase: 'recruit', recruit: null, runNo: meta.runs + 1, alumni: [], chain: 0, maxChain: 0,
    plv: {}, specials: [], menus: school.menus ? school.menus.slice() : null, story: null, staffOffer: null,
  };
  initPracticeLevels(run);
  dexAdd(meta, 'coaches', coachId);
  // 初期部員: 2・3年生の先輩たち（弱小は1年生のみ）
  const pool = unlockedTemplates(meta).filter(t => t.tier <= 1 + Math.max(0, school.tierBonus));
  const fielders = shuffle(pool.filter(t => t.role === 'F'));
  const pitchers = shuffle(pool.filter(t => t.role === 'P'));
  const n = school.id === 'weak' ? 9 : school.id === 'strong' ? 9 : 8;
  const picks = [pitchers[0], ...fielders.slice(0, n - 1)];
  picks.forEach((t, i) => {
    const grade = school.id === 'weak' ? 1 : (i % 2 === 0 ? 3 : 2);
    run.players.push(makePlayer(run, t, grade, school.id === 'strong' ? 1 : 0, meta));
  });
  offerStaff(run, meta);
  startRecruit(run, meta);
  return run;
}
// 旧バージョンの周回データを新形式に
function migrateRun(run, meta) {
  if (!run) return;
  run.players.forEach(migratePlayer);
  (run.alumni || []).forEach(migratePlayer);
  if (run.recruit) run.recruit.candidates.forEach(migratePlayer);
  if (!run.v) {
    run.v = 2;
    if (!COACHES.find(c => c.id === run.coach)) run.coach = ({ c1: 'k02', c2: 'k03', c3: 'k04', c4: 'k10', c5: 'k16' })[run.coach] || 'k03';
    run.manager = null; run.plv = {}; run.specials = []; run.menus = schoolOf(run).menus ? schoolOf(run).menus.slice() : null;
    initPracticeLevels(run);
  }
  if (!run.staffOffer && meta) offerStaff(run, meta);
  orderPlayers(run);
}

// ---------- 練習メニューとレベル ----------
function initPracticeLevels(run) {
  const school = schoolOf(run), coach = coachOf(run);
  for (const pr of PRACTICES) {
    if (pr.id === 'rest') continue;
    let lv = pr.special ? 1 : school.plv;
    if (coach && coach.fav.includes(pr.id)) lv = Math.max(lv, school.plv + 1);
    if (!run.plv[pr.id]) run.plv[pr.id] = { lv, xp: PRACTICE_LV_XP[lv - 1] };
  }
}
const practiceLv = (run, id) => (run.plv[id] ? run.plv[id].lv : 1);
const isFav = (run, id) => { const c = coachOf(run); return !!(c && c.fav.includes(id)); };
// 使える練習メニュー
function availablePractices(run) {
  return PRACTICES.filter(pr => {
    if (pr.id === 'rest') return true;
    if (pr.special) return run.specials.includes(pr.id) || isFav(run, pr.id);
    return !run.menus || run.menus.includes(pr.id);
  });
}
function addPracticeXp(run, id, n) {
  const st = run.plv[id]; if (!st) return false;
  st.xp = Math.max(PRACTICE_LV_XP[0], st.xp + n);
  let lv = 1; for (let i = 0; i < PRACTICE_LV_XP.length; i++) if (st.xp >= PRACTICE_LV_XP[i]) lv = i + 1;
  lv = Math.min(PRACTICE_LV_MAX, lv);
  const up = lv > st.lv;
  st.lv = Math.max(st.lv, lv); // レベルは下がらない
  return up;
}
function unlockSpecial(run, id) {
  if (run.specials.includes(id)) return false;
  run.specials.push(id);
  if (!run.plv[id]) run.plv[id] = { lv: 1, xp: 0 };
  return true;
}

// ---------- スタッフ（監督・マネージャー） ----------
function offerStaff(run, meta) {
  const cs = shuffle(unlockedCoaches(meta).filter(c => c.id !== run.coach && c.cost > 0)).slice(0, 3);
  const ms = shuffle(unlockedManagers(meta).filter(c => c.id !== run.manager)).slice(0, 3);
  run.staffOffer = { coaches: cs.map(c => c.id), managers: ms.map(c => c.id) };
  cs.forEach(c => dexAdd(meta, 'coaches', c.id));
  ms.forEach(c => dexAdd(meta, 'managers', c.id));
}
function hireStaff(run, meta, kind, id) {
  const list = kind === 'coach' ? COACHES : MANAGERS;
  const s = list.find(x => x.id === id);
  if (!s || run.P < s.cost) return false;
  run.P -= s.cost;
  if (kind === 'coach') {
    run.coach = id;
    // 得意練習はすぐにレベルが1つ上がった状態に
    for (const f of s.fav) { const st = run.plv[f]; if (st && st.lv < schoolOf(run).plv + 1) { st.lv = schoolOf(run).plv + 1; st.xp = PRACTICE_LV_XP[st.lv - 1]; } }
  } else {
    run.manager = id;
    run.story = s.story ? { id: s.story, step: 0 } : null;
  }
  run.staffOffer[kind === 'coach' ? 'coaches' : 'managers'] = run.staffOffer[kind === 'coach' ? 'coaches' : 'managers'].filter(x => x !== id);
  dexAdd(meta, kind === 'coach' ? 'coaches' : 'managers', id);
  return true;
}

// ---------- 勧誘・スカウト ----------
const SCOUTS = {
  normal: { name: 'スカウト', icon: '🔎', p: 80, ticket: 'scout', q: 1, n: 3, desc: '有望な1年生を3人' },
  rare: { name: '裏スカウト', icon: '🕶️', p: 160, ticket: 'rscout', q: 2, n: 3, desc: '能力・特殊能力が高めの3人' },
  legend: { name: '伝説のスカウト', icon: '🌟', stars: 60, q: 3, n: 3, desc: '全選手から完全ランダムで3人。能力・特殊能力が大幅アップ' },
};
function startRecruit(run, meta) {
  run.phase = 'recruit';
  const count = 5 + Math.floor(run.pop / 25);
  run.recruit = { candidates: genCandidates(run, meta, count, 0), chosen: [] };
}
function genCandidates(run, meta, n, quality) {
  const school = schoolOf(run);
  const pool = unlockedTemplates(meta);
  const owned = new Set(run.players.map(p => p.tid).concat((run.recruit ? run.recruit.candidates : []).map(c => c.tid)));
  let cands;
  if (quality === 3) cands = pool.filter(t => t.tier >= 2); // 伝説: ティア2以上から完全ランダム
  else {
    const maxTier = clamp(1 + Math.ceil(quality / 1.5) + (run.pop >= 60 ? 1 : 0) + school.tierBonus, 1, 4);
    cands = pool.filter(t => t.tier <= maxTier);
  }
  const fresh = cands.filter(t => !owned.has(t.id));
  if (fresh.length >= n) cands = fresh;
  const out = [];
  if (quality < 3) {
    const drafted = shuffle(pool.filter(t => meta.draft[t.id] && !owned.has(t.id) && chance(0.35)));
    const rest = shuffle(cands).filter(t => !drafted.includes(t));
    const sh = drafted.slice(0, Math.max(1, Math.floor(n / 2))).concat(rest);
    const pit = sh.find(t => t.role === 'P');
    if (pit) out.push(pit);
    for (const t of sh) { if (out.length >= n) break; if (!out.includes(t)) out.push(t); }
  } else out.push(...shuffle(cands).slice(0, n));
  while (out.length < n) out.push(pick(cands));
  return out.map(t => makePlayer(run, t, 1, quality, meta));
}
// how: 'P'（ポイント） / 'ticket'（券） / 'stars'（スター）
function canScout(run, meta, kind, how) {
  const sc = SCOUTS[kind];
  if (kind === 'legend' && !legendScoutUnlocked(meta)) return false;
  if (run.recruit.candidates.length >= 24) return false;
  if (how === 'ticket') return !!sc.ticket && meta.tickets[sc.ticket] > 0;
  if (how === 'stars') return !!sc.stars && meta.stars >= sc.stars;
  return !!sc.p && run.P >= sc.p;
}
function doScout(run, meta, kind, how) {
  if (!canScout(run, meta, kind, how)) return false;
  const sc = SCOUTS[kind];
  if (how === 'ticket') meta.tickets[sc.ticket]--;
  else if (how === 'stars') meta.stars -= sc.stars;
  else run.P -= sc.p;
  run.recruit.candidates.push(...genCandidates(run, meta, sc.n, sc.q));
  return true;
}
const MAX_ROSTER = 15;
function recruitValid(run) {
  const chosen = run.recruit.candidates.filter(c => run.recruit.chosen.includes(c.uid));
  if (run.players.length + chosen.length > MAX_ROSTER) return `部員は${MAX_ROSTER}人までです`;
  return null;
}
function shortage(players) {
  const P = players.some(p => p.role === 'P') ? 0 : 1;
  return { F: Math.max(0, 9 - players.length - P), P };
}
function autoFill(run, meta) {
  const need = shortage(run.players);
  const added = [];
  const owned = () => new Set(run.players.map(p => p.tid));
  for (const role of ['P', 'F']) {
    for (let i = 0; i < need[role]; i++) {
      const pool = unlockedTemplates(meta).filter(t => t.tier === 1 && t.role === role);
      const fresh = pool.filter(t => !owned().has(t.id));
      const t = pick(fresh.length ? fresh : pool);
      const p = makePlayer(run, t, 1, 0, null);
      for (const k of mainKeys(p)) if (p.s[k] > 0) p.s[k] = Math.max(10, p.s[k] - 6);
      p.autoJoined = true;
      run.players.push(p);
      dexAdd(meta, 'players', p.tid);
      added.push(p);
    }
  }
  return added;
}
function finishRecruit(run, meta) {
  const chosen = run.recruit.candidates.filter(c => run.recruit.chosen.includes(c.uid));
  run.players.push(...chosen);
  run.players.forEach(p => dexAdd(meta, 'players', p.tid));
  run.recruit = null;
  run.phase = 'week';
  return autoFill(run, meta);
}

// ---------- オーダー（打順・守備位置） ----------
const ORDER_POS = ['投'].concat(POSITIONS);
const aptFactor = a => 0.4 + 0.6 * clamp(a, 0, 100) / 100;
const batValue = p => p.s.meet * 0.5 + p.s.power * 0.35 + p.s.speed * 0.15;
// ポジションごとの守備の能力（捕手は捕球・肩、外野は肩も重視）
function fieldValue(s, pos) {
  if (pos === '捕') return s.field * 0.3 + s.catch * 0.4 + s.arm * 0.3;
  if (POS_GROUP[pos] === 'OF') return s.field * 0.5 + s.arm * 0.3 + s.catch * 0.2;
  if (pos === '一') return s.field * 0.5 + s.catch * 0.4 + s.arm * 0.1;
  return s.field * 0.55 + s.arm * 0.25 + s.catch * 0.2;
}
function posValue(p, pos) {
  if (pos === '投') return overallP(p);
  const a = p.apt[pos];
  const unfamiliar = a < 50 ? (50 - a) * 0.5 : 0;
  return batValue(p) * 0.55 + fieldValue(p.s, pos) * aptFactor(a) * 0.45 * POS_WEIGHT[pos] - unfamiliar;
}
function autoOrder(run) {
  const used = new Set();
  const slots = [];
  const take = pos => {
    let best = null;
    for (const p of run.players) if (!used.has(p.uid) && !p.worn && (!best || posValue(p, pos) > posValue(best, pos))) best = p;
    if (!best) for (const p of run.players) if (!used.has(p.uid) && (!best || posValue(p, pos) > posValue(best, pos))) best = p;
    if (best) { used.add(best.uid); slots.push({ uid: best.uid, pos }); }
  };
  take('投');
  for (const pos of ['捕', '遊', '中', '二', '三', '右', '左', '一']) take(pos);
  const P = uid => run.players.find(p => p.uid === uid);
  const val = s => posValue(P(s.uid), s.pos);
  const field = slots.filter(s => s.pos !== '投');
  for (let iter = 0; iter < 30; iter++) {
    let improved = false;
    for (let i = 0; i < field.length; i++) for (let j = i + 1; j < field.length; j++) {
      const a = field[i], b = field[j];
      const before = val(a) + val(b);
      [a.pos, b.pos] = [b.pos, a.pos];
      if (val(a) + val(b) > before + 0.01) improved = true; else [a.pos, b.pos] = [b.pos, a.pos];
    }
    for (const s of field) for (const p of run.players) {
      if (used.has(p.uid) || p.worn) continue;
      if (posValue(p, s.pos) > val(s) + 0.01) { used.delete(s.uid); used.add(p.uid); s.uid = p.uid; improved = true; }
    }
    if (!improved) break;
  }
  run.order = battingOrder(run, slots);
}
function battingOrder(run, slots) {
  const pl = s => run.players.find(p => p.uid === s.uid);
  const sorted = slots.slice().sort((a, b) => batValue(pl(b)) - batValue(pl(a)));
  const idx = [3, 1, 0, 2, 4, 5, 6, 7, 8];
  return idx.filter(i => i < sorted.length).map(i => sorted[i]);
}
function repairOrder(run) {
  if (!run.order || !Array.isArray(run.order)) { autoOrder(run); return; }
  const ids = new Set(run.players.map(p => p.uid));
  const seen = new Set();
  run.order = run.order.filter(s => ORDER_POS.includes(s.pos));
  for (const s of run.order) { if (!ids.has(s.uid) || seen.has(s.uid)) s.uid = null; else seen.add(s.uid); }
  for (const pos of ORDER_POS) if (!run.order.some(s => s.pos === pos)) run.order.push({ uid: null, pos });
  run.order = run.order.slice(0, 9);
  for (const s of run.order) {
    if (s.uid !== null) continue;
    let best = null;
    for (const p of run.players) if (!seen.has(p.uid) && (!best || posValue(p, s.pos) > posValue(best, s.pos))) best = p;
    if (best) { s.uid = best.uid; seen.add(best.uid); }
  }
  run.order = run.order.filter(s => s.uid !== null);
}
function orderPlayers(run) {
  if (run.orderMode === 'manual') repairOrder(run); else autoOrder(run);
  return run.order.map(s => ({ p: run.players.find(x => x.uid === s.uid), pos: s.pos }));
}
function setOrderPlayer(run, i, uid) {
  repairOrder(run); run.orderMode = 'manual';
  const j = run.order.findIndex(s => s.uid === uid);
  if (j >= 0) [run.order[i].uid, run.order[j].uid] = [run.order[j].uid, run.order[i].uid];
  else run.order[i].uid = uid;
}
function setOrderPos(run, i, pos) {
  repairOrder(run); run.orderMode = 'manual';
  const j = run.order.findIndex(s => s.pos === pos);
  if (j >= 0) [run.order[i].pos, run.order[j].pos] = [run.order[j].pos, run.order[i].pos];
}
function moveOrder(run, i, dir) {
  repairOrder(run); run.orderMode = 'manual';
  const j = i + dir;
  if (j < 0 || j >= run.order.length) return;
  [run.order[i], run.order[j]] = [run.order[j], run.order[i]];
}
function relievers(run) {
  const inOrder = new Set(run.order.map(s => s.uid));
  return run.players.filter(p => !inOrder.has(p.uid) && overallP(p) >= 30).sort((a, b) => overallP(b) - overallP(a));
}
function teamPower(run) {
  const ord = orderPlayers(run);
  let sum = 0;
  for (const { p, pos } of ord) {
    if (pos === '投') {
      sum += (effStat(run, p, 'velo') + effStat(run, p, 'ctrl') + effStat(run, p, 'stam') + effPitchValue(run, p)) * 2;
      sum += (effStat(run, p, 'meet') + effStat(run, p, 'power')) * 0.5;
    } else {
      sum += effStat(run, p, 'meet') + effStat(run, p, 'power') + effStat(run, p, 'speed');
      const es = { field: effStat(run, p, 'field'), arm: effStat(run, p, 'arm'), catch: effStat(run, p, 'catch') };
      sum += fieldValue(es, pos) * aptFactor(p.apt[pos]) * POS_WEIGHT[pos];
    }
  }
  sum += (9 - ord.length) * 4 * 20;
  const r = relievers(run)[0];
  if (r) sum += (effStat(run, r, 'velo') + effStat(run, r, 'ctrl') + effStat(run, r, 'stam') + effPitchValue(run, r)) * 0.5;
  return Math.round(sum * 1.1);
}

// ---------- 限界 ----------
// 能力が限界に達しているか（突破で上限がわずかに伸びても「到達」とみなす）
const atCap = (p, k) => p.cap[k] > 0 && p.s[k] >= p.cap[k] - 0.5;
// 限界到達をすでに通知したか（限界突破で上限が上がると、また通知できるようにリセット）
const capSeen = (p, k) => !!(p.capNote && p.capNote[k]);
// 本職の能力のうち限界に達しているもの
const cappedKeys = p => mainKeys(p).filter(k => atCap(p, k));
// 限界に達していて、まだ限界突破できる能力（突破を使い切った・最大値に達したものは除く）
const breakableKeys = p => mainKeys(p).filter(k => atCap(p, k) && canLimitBreak(p, k));

// ---------- Pを使った強化（突破力が高いほど安い） ----------
const brkDiscount = (run, p) => clamp(1.35 - subv(run, p, 'brk') / 100 * 0.7, 0.55, 1.35);
const aptUpCost = (p, pos, run) => Math.round((20 + p.apt[pos] * 0.8) * (pos === '捕' ? 1.3 : 1) * (run ? brkDiscount(run, p) : 1));
function aptUp(run, p, pos) {
  const c = aptUpCost(p, pos, run);
  if (run.P < c || p.apt[pos] >= 100) return false;
  run.P -= c; p.apt[pos] = Math.min(100, p.apt[pos] + 10); return true;
}
// 限界突破は1能力につき最大4段階。段階が進むほど高い
const LB_MAX = 4;
const limitBreakCost = (p, k, run) => Math.round((40 + Math.max(0, p.cap[k] - 50) * 1.6) * (1 + (p.lb[k] || 0) * 0.35) * (run ? brkDiscount(run, p) : 1));
const canLimitBreak = (p, k) => p.cap[k] > 0 && p.cap[k] < STAT_MAX && (p.lb[k] || 0) < LB_MAX;
function limitBreak(run, p, k) {
  const c = limitBreakCost(p, k, run);
  if (run.P < c || !canLimitBreak(p, k)) return false;
  run.P -= c; p.cap[k] = Math.min(STAT_MAX, p.cap[k] + 5); p.lb[k] = (p.lb[k] || 0) + 1; if (p.capNote) delete p.capNote[k]; return true;
}
const maintainCost = (p, run) => Math.round(15 + (run ? wearRate(run, p) : 2) * 12);
function maintain(run, p) {
  const c = maintainCost(p, run);
  if (p.worn || run.P < c) return false;
  run.P -= c; p.tsuya = 100; return true;
}
// ---------- 一括強化 ----------
// 一括限界突破の対象: 限界に達している本職の能力すべて。スタメン→能力の高い順に並べる（Pが足りないときはこの順に突破）
function bulkLimitTargets(run) {
  const starters = new Set(orderPlayers(run).map(x => x.p.uid));
  const ps = run.players.filter(p => !p.worn).sort((a, b) => (starters.has(b.uid) - starters.has(a.uid)) || overall(b) - overall(a));
  const out = [];
  for (const p of ps) for (const k of mainKeys(p)) if (atCap(p, k) && canLimitBreak(p, k)) out.push({ p, k, cost: limitBreakCost(p, k, run) });
  return out;
}
// くさりかけ（ツヤがこれ未満）の選手を一括で直す
const ROT_LINE = 60;
function bulkMaintainTargets(run, line = ROT_LINE) {
  return run.players.filter(p => !p.worn && p.tsuya < line).sort((a, b) => a.tsuya - b.tsuya).map(p => ({ p, cost: maintainCost(p, run) }));
}
// 先頭から、Pが足りるぶんだけ実行する。実行した件数と使ったPを返す
function runBulk(run, targets, fn) {
  let n = 0, spent = 0;
  for (const t of targets) { if (run.P < t.cost) continue; const before = run.P; if (fn(t)) { n++; spent += before - run.P; } }
  return { n, spent };
}
function useItem(run, meta, itemId, p) {
  const item = ITEMS.find(i => i.id === itemId);
  if (meta.stars < item.cost) return { ok: false, msg: 'スターが足りません' };
  let msg = '', gained = null;
  if (itemId === 'notebook') {
    for (const k of mainKeys(p)) if (p.s[k] > 0) { p.s[k] = Math.min(STAT_MAX, p.s[k] + 4); p.cap[k] = Math.max(p.cap[k], Math.ceil(p.s[k])); }
    gained = raiseTrait(p, null, { goldRate: 0.5, rainbowRate: 0.1 });
    msg = `${p.name} の能力+4` + (gained ? `、「${traitName(gained.fam, gained.to)}」に！` : '');
  } else if (itemId === 'fix') {
    const r = removeBadTrait(p);
    if (!r) return { ok: false, msg: '悪い特殊能力がありません' };
    msg = `${p.name} の「${traitName(r.fam, r.from)}」を消した！`;
  } else if (itemId === 'polish') {
    if (p.worn) return { ok: false, msg: 'ボロボロの選手には効果がありません' };
    p.tsuya = 100; p.cond = 2; msg = `${p.name} はピカピカ＆絶好調になった！`;
  }
  meta.stars -= item.cost;
  return { ok: true, msg, gained };
}

// ---------- 練習（Chain・評価） ----------
const BALLS_PER_WEEK = 3;
// Chain100で最大×2.5
const chainMultiplier = c => 1 + Math.min(c, 100) * 0.015;
// 練習ランク（3球の結果から）: PERFECT=3点, GOOD=2点。ミスすると E〜G
const RANK_MUL = { S: 1.3, A: 1.2, B: 1.1, C: 1.0, D: 0.92, E: 0.85, F: 0.78, G: 0.7 };
function practiceRank(results) {
  const m = results.indexOf('M');
  if (m >= 0) return ['G', 'F', 'E'][m];
  const pts = results.reduce((a, r) => a + (r === 'P' ? 3 : 2), 0);
  return { 9: 'S', 8: 'A', 7: 'B', 6: 'C' }[pts] || 'C';
}
// ミニゲームの判定の広さ（監督の練習難易度と高校で変わる）
function judgeParams(run) {
  const d = rankIdx(coachOf(run).diff);
  const j = schoolOf(run).judge;
  return { half: clamp((0.092 - d * 0.0055) * Math.sqrt(j), 0.04, 0.12), core: clamp(0.32 * j, 0.2, 0.45), diff: d };
}
// results: ['P'|'G'|'M', ...]。ミスしたらこの週の練習は Chain 0 扱いで、Chain も途切れる
function resolveChain(run, results) {
  const prev = run.chain || 0;
  const missed = results.includes('M');
  const hits = results.filter(r => r !== 'M').length;
  run.chain = missed ? 0 : prev + hits;
  run.maxChain = Math.max(run.maxChain || 0, run.chain);
  return { prev, chain: missed ? 0 : run.chain, hits, broken: missed, rank: practiceRank(results), results };
}
// やり直し（ミスしたときだけ。1週に1回）
const redoCost = prevChain => 20 + Math.floor(prevChain * 1.5);
// おまかせ練習: 1球ごとの判定（from: 何球目から）
function autoAttempt(run, from = 0) {
  const { diff } = judgeParams(run);
  const j = schoolOf(run).judge;
  const rates = [0.95, 0.88, 0.72].slice(from).map(r => clamp(r - (diff - 2) * 0.02 + (j - 1) * 0.08, 0.3, 0.99));
  const out = [];
  for (const r of rates) {
    if (!chance(r)) { out.push('M'); break; }
    out.push(chance(0.3 * j) ? 'P' : 'G');
  }
  return out;
}

// 練習の実行。chainN: 成長に使うChain、rank: 練習ランク
function applyPractice(run, meta, practiceId, chainN, rank = 'C') {
  const pr = PRACTICES.find(x => x.id === practiceId);
  const coach = coachOf(run), school = schoolOf(run);
  const report = { practice: pr, chain: chainN, rank, gains: [], traits: [], breaks: [], learned: [], capped: [], P: 0, levelUp: false };
  const lv = practiceLv(run, practiceId);
  const mul = chainMultiplier(chainN) * RANK_MUL[rank] * (1 + (lv - 1) * 0.12) * (isFav(run, practiceId) ? 1.3 : 1);
  const teach = 0.85 + rankIdx(coach.teach) * 0.07;
  const moodLv = run.players.reduce((a, p) => a + tlv(p, 'mood'), 0);

  for (const p of run.players) {
    p.tenure++;
    if (pr.id === 'rest') {
      p.cond = clamp(p.cond + 1, -2, 2);
      if (!p.worn) p.tsuya = clamp(p.tsuya + 6, 0, 100);
      continue;
    }
    if (p.worn) continue;
    const condMul = 1 + p.cond * 0.08;
    const awakeMul = p.awake > 0 ? 2.2 : 1;
    const gm = growMul(run, p);
    let total = 0;
    const mk = mainKeys(p);
    const gains = Object.entries(pr.gains).flatMap(([k, w]) => (k === 'pitch' ? learnedPitches(p).slice(0, 2).map(pk => [pk, w]) : [[k, w]]));
    for (const [k, w0] of gains) {
      if (SUB_KEYS.includes(k)) { // サブ能力（座禅など）
        const g = 0.9 * w0 * mul * rnd(0.7, 1.3);
        p.sub[k] = Math.min(100, p.sub[k] + g); total += g * 0.5; continue;
      }
      if (!(k in p.s) || (PITCH_KEYS.includes(k) && !(p.s[k] > 0))) continue;
      const w = w0 * (mk.includes(k) ? 1 : p.subGrow);
      const g = 2.3 * w * teach * gm * condMul * awakeMul * mul * rnd(0.7, 1.3);
      if (p.s[k] + g <= p.cap[k]) { p.s[k] += g; total += g; }
      else {
        const room = Math.max(0, p.cap[k] - p.s[k]);
        p.s[k] += room; total += room;
        if (p.cap[k] < STAT_MAX) {
          const br = brkMul(run, p) * 0.5 * w * (60 / Math.max(60, p.cap[k])) * Math.sqrt(mul) * (p.awake > 0 ? 2 : 1) * rnd(0.5, 1.2);
          p.cap[k] = Math.min(STAT_MAX, p.cap[k] + randRound(br)); // 限界は整数（端数は確率で切り上げ）
          p.s[k] = Math.min(p.cap[k], p.s[k] + br * 0.6);
          total += br * 0.6;
          if (br > 0.8) report.breaks.push(p.uid);
        }
      }
    }
    // 変化球練習: 新しい球種を覚えることがある（投手能力のある選手）
    if (pr.learn && overallP(p) >= 30 && chance(0.03 * gm * Math.sqrt(mul))) {
      const nk = shuffle(PITCH_KEYS.filter(k => !(p.s[k] > 0)))[0];
      if (nk) { p.s[nk] = rint(15, 25); p.cap[nk] = Math.max(p.s[nk] + 20, Math.round(pitchValue(p.s) + 10)); report.learned.push({ uid: p.uid, k: nk }); }
    }
    // 守備練習では、いま守っているポジションの適性が上がる（コンバート）
    if (pr.apt && run.order) {
      const slot = run.order.find(s => s.uid === p.uid && s.pos !== '投');
      if (slot && p.apt[slot.pos] < 100) p.apt[slot.pos] = Math.min(100, p.apt[slot.pos] + (p.apt[slot.pos] < 60 ? 1.6 : 0.8) * Math.sqrt(mul) * rnd(0.7, 1.3));
    }
    // 本職の能力が今週はじめて限界に達したら通知
    for (const k of new Set(gains.map(x => x[0]))) if (mk.includes(k) && atCap(p, k) && !capSeen(p, k)) { report.capped.push({ uid: p.uid, k }); p.capNote = p.capNote || {}; p.capNote[k] = true; }
    if (total > 0) report.gains.push({ uid: p.uid, total });
    // 特殊能力の習得（すでに持っていれば段階が上がる）
    if (chance(0.012 * gm * mul * (p.awake > 0 ? 2 : 1))) {
      const r = raiseTrait(p, null, { goldRate: 0.15, rainbowRate: p.awake > 0 ? 0.08 : 0.02 });
      if (r) report.traits.push(Object.assign({ uid: p.uid }, r));
    }
    // すりへり
    p.tsuya -= wearRate(run, p) * pr.wear * rnd(0.8, 1.2);
    if (p.tsuya <= 0) { p.tsuya = 0; p.worn = true; report.traits.push({ uid: p.uid, worn: true }); }
    // 調子の変動（安定感が高いほど変わりにくい。ムード系の特殊能力も効く）
    const swing = clamp(0.24 * (1.3 - subv(run, p, 'stab') / 100 * 0.8) - moodLv * 0.015, 0.04, 0.4);
    if (chance(swing)) p.cond = clamp(p.cond + (chance(0.5 + moodLv * 0.02) ? 1 : -1), -2, 2);
  }
  if (pr.id !== 'rest') {
    // 練習で得るP（練習レベルが高いほど多い。弱小は少なめ、強豪は多め）
    report.P = Math.round((10 + lv * 6) * { normal: 1, strong: 1.4, weak: 0.6 }[school.id] * RANK_MUL[rank]);
    run.P += report.P;
    report.levelUp = addPracticeXp(run, practiceId, 1 + ('SA'.includes(rank) ? 1 : 0));
  }
  return report;
}

// ---------- Pの収入 ----------
// 毎週の収入: 人気が高いほど多い。マネージャーの偵察ランクでも増える
const weeklyIncome = run => { const m = managerOf(run); return Math.round(20 + run.pop * 0.7 + (m ? rankIdx(m.scout) * 3 : 0)); };
// 偵察: 20週ごと（弱小は10週ごと）
const scoutInterval = run => (run.school === 'weak' ? 10 : 20);
const scoutGain = run => { const m = managerOf(run); return Math.round((200 + run.pop * 3 + (m ? rankIdx(m.scout) * 40 : 0)) * (run.school === 'weak' ? 0.6 : 1)); };
const scoutWeeksLeft = run => scoutInterval(run) - (run.scoutTimer || 0);
// 試合に勝ったときのP: 勝ち進むほど、人気が高いほど多い
const winReward = (run, round) => Math.round((70 + round * 35) * (1 + run.pop / 100));
const TITLE_REWARD = 500;

// 週の終わり: 覚醒判定、収入、マネージャーの偵察
function endOfWeek(run, meta) {
  const notes = [];
  for (const p of run.players) {
    if (p.awake > 0) { p.awake--; continue; }
    if (p.worn) continue;
    const base = (0.003 + Math.min(0.01, p.tenure * 0.0002)) * (0.5 + subv(run, p, 'awk') / 60);
    const rate = p.awakeCount > 0 ? base * 0.25 : base;
    if (chance(rate)) { p.awake = 4; p.awakeCount++; notes.push({ kind: 'awake', text: `${p.icon}${p.name} が覚醒した！ しばらく急成長する！` }); }
  }
  const m = managerOf(run);
  run.P += weeklyIncome(run);
  // 偵察: 一定週ごとにまとまったPが入る（弱小は間隔が短い）
  run.scoutTimer = (run.scoutTimer || 0) + 1;
  if (run.scoutTimer >= scoutInterval(run)) {
    run.scoutTimer = 0;
    const gain = scoutGain(run);
    run.P += gain;
    notes.push({ kind: 'scout', text: `${m ? m.icon + m.name + 'の' : ''}偵察で他校の情報を集め、<b>${gain}P</b> を獲得した！` });
  }
  // 特殊能力図鑑: チームの選手が持っている段階を記録
  for (const p of run.players) for (const t of traitList(p)) dexAdd(meta, 'traits', `${t.fam}:${t.lv}`);
  return notes;
}

// ---------- 試合シミュレーション ----------
function buildMyTeam(run) {
  const ord = orderPlayers(run);
  const catcher = ord.find(x => x.pos === '捕');
  const lead = catcher ? tlv(catcher.p, 'catcher') : 0;
  const toPit = p => ({
    name: p.name, icon: p.icon, velo: effStat(run, p, 'velo'), ctrl: effStat(run, p, 'ctrl'), stam: effStat(run, p, 'stam'),
    brk: effPitchValue(run, p), tr: p.tr, lead,
  });
  const order = ord.map(({ p, pos }) => {
    const es = { field: effStat(run, p, 'field'), arm: effStat(run, p, 'arm'), catch: effStat(run, p, 'catch') };
    return {
      name: p.name, icon: p.icon, pos, meet: effStat(run, p, 'meet'), power: effStat(run, p, 'power'), speed: effStat(run, p, 'speed'),
      arm: es.arm, field: pos === '投' ? es.field : fieldValue(es, pos) * aptFactor(p.apt[pos]), tr: p.tr, luck: subv(run, p, 'luck'),
    };
  });
  while (order.length < 9) order.push({ name: '助っ人', icon: '👤', pos: '右', meet: 20, power: 20, speed: 20, arm: 20, field: 12, tr: {}, luck: 30 });
  let ws = 0, wsum = 0;
  for (const b of order) { if (b.pos === '投') continue; const w = POS_WEIGHT[b.pos] || 1; ws += b.field * w; wsum += w; }
  const def = ws / Math.max(1, wsum) + order.reduce((a, b) => a + (b.tr.defense || 0) * 1.5, 0);
  const starter = ord.find(x => x.pos === '投');
  const pit = (starter ? [starter.p] : []).concat(relievers(run)).map(toPit);
  if (!pit.length) pit.push({ name: '助っ人(緊急登板)', icon: '👤', velo: 20, ctrl: 20, stam: 20, brk: 15, tr: {}, lead: 0 });
  // チームスピリット: スタメンの平均（主将は将来対応）
  const spirit = ord.reduce((a, x) => a + subv(run, x.p, 'spirit'), 0) / Math.max(1, ord.length);
  const coach = coachOf(run);
  const catcherArm = catcher ? effStat(run, catcher.p, 'arm') : 40;
  return { name: 'わが校', mine: true, order, pitchers: pit, spirit, def, bunt: coach.bunt, steal: coach.steal, catcherArm };
}
function buildRivalTeam(name, level) {
  const order = [];
  const rtr = () => { const tr = {}; if (chance(0.15 + level / 400)) tr[pick(['chance', 'hr', 'run', 'eye', 'clutch'])] = rint(1, 2); if (chance(0.12)) tr[pick(['contact', 'defense', 'chance'])] = -1; return tr; };
  for (let i = 0; i < 8; i++) {
    const v = () => clamp(level + rnd(-12, 12), 10, 110);
    order.push({ name: `${i + 1}番`, icon: '🧢', meet: v(), power: v(), speed: v(), arm: v(), field: v() * aptFactor(80), tr: rtr(), luck: 40 });
  }
  const pv = () => clamp(level + rnd(-6, 10), 10, 115);
  const ptr = () => (chance(0.3) ? { [pick(['heavy', 'kshot', 'pinch', 'nobi'])]: rint(1, 2) } : {});
  const pitchers = [
    { name: 'エース', icon: '🧢', velo: pv(), ctrl: pv(), stam: pv(), brk: pv(), tr: ptr(), lead: 0 },
    { name: '2番手', icon: '🧢', velo: pv() - 8, ctrl: pv() - 8, stam: pv() - 8, brk: pv() - 8, tr: {}, lead: 0 },
  ];
  order.push({ name: '投手', icon: '🧢', meet: 22, power: 22, speed: 25, arm: 40, field: 30, tr: {}, luck: 40 });
  return { name, mine: false, order, pitchers, spirit: 40 + level / 3, bunt: 0, steal: 0, catcherArm: level };
}

function simulateGame(home, away) {
  const teams = [away, home];
  const state = teams.map(() => ({ bi: 0, pi: 0, bf: 0, runs: 0, hits: 0, hr: 0, baserunners: 0, line: [], starterK: 0, maxDeficit: 0, grandSlam: false }));
  const log = [];
  const def = t => {
    if (t.def !== undefined) return t.def;
    const avg = t.order.reduce((a, b) => a + b.field, 0) / t.order.length;
    return avg + t.order.reduce((a, b) => a + (b.tr.defense || 0) * 1.5, 0);
  };
  const defs = teams.map(def);
  const L = (tr, f) => (tr && tr[f]) || 0;
  let walkoffHR = false;

  function pitcherOf(side) {
    const st = state[side], t = teams[side];
    let p = t.pitchers[st.pi];
    const fatigue = bf => clamp(1 - Math.max(0, bf - p.stam * 0.32 * (1 + L(p.tr, 'iron') * 0.12)) * 0.012, 0.6, 1);
    if (fatigue(st.bf) < 0.82 && st.pi < t.pitchers.length - 1) {
      st.pi++; st.bf = 0; p = t.pitchers[st.pi];
      log.push({ type: 'change', text: `${t.name} は投手交代、${p.icon}${p.name} がマウンドへ。` });
    }
    return { p, f: fatigue(st.bf) };
  }
  function plateAppearance(batSide, inning, bases, outs) {
    const ds = 1 - batSide;
    const bt = teams[batSide], st = state[batSide];
    const b = bt.order[st.bi % bt.order.length];
    st.bi++;
    const { p, f } = pitcherOf(ds);
    state[ds].bf++;
    const risp = bases[1] || bases[2];
    let meet = b.meet, power = b.power;
    if (risp) meet += L(b.tr, 'chance') * 5;
    if (inning >= 7) { meet += L(b.tr, 'clutch') * 4; power += L(b.tr, 'clutch') * 4; }
    // 粘り: 終盤ビハインドでチームスピリット、うんも少しだけ効く
    const diff = state[batSide].runs - state[ds].runs;
    if (inning >= 7 && diff < 0) meet += bt.spirit / 12;
    meet += ((b.luck || 40) - 50) * 0.04;
    let pEff = (p.velo * 0.35 + p.ctrl * 0.3 + p.brk * 0.35) * f + (p.lead || 0) * 2;
    if (inning <= 2) pEff += Math.min(0, L(p.tr, 'iron')) * 4; // スロースターター
    if (risp) pEff += L(p.tr, 'pinch') * 4;
    let kP = 0.19 + (pEff - meet) * 0.0045 + L(p.tr, 'kshot') * 0.025 + L(p.tr, 'nobi') * 0.015 - L(b.tr, 'contact') * 0.025 - L(b.tr, 'eye') * 0.01;
    kP = clamp(kP, 0.04, 0.45);
    const leadoff = bases.every(x => !x) && outs === 0;
    let bbP = 0.075 + (50 - p.ctrl * f) * 0.0018 - L(p.tr, 'control') * 0.015 + L(b.tr, 'eye') * 0.015 + (leadoff ? L(b.tr, 'leadoff') * 0.012 : 0);
    bbP = clamp(bbP, 0.02, 0.2);
    const r = Math.random();
    if (r < kP) return { b, res: 'K' };
    if (r < kP + bbP) return { b, res: 'BB' };
    let hitP = 0.31 + (meet - pEff) * 0.0045 - (defs[ds] - 50) * 0.0022 + L(b.tr, 'run') * 0.008 + (leadoff ? L(b.tr, 'leadoff') * 0.012 : 0);
    hitP = clamp(hitP, 0.12, 0.55);
    if (Math.random() > hitP) return { b, res: 'OUT' };
    let hrP = 0.045 + (power - 50) * 0.0035 - (p.velo * f - 50) * 0.0008 + L(b.tr, 'hr') * 0.022 - L(p.tr, 'heavy') * 0.015;
    hrP = clamp(hrP, 0.01, 0.4);
    const triP = clamp(0.02 + (b.speed - 50) * 0.001, 0.005, 0.08);
    const dblP = clamp(0.17 + (power - 50) * 0.0015, 0.08, 0.3);
    const h = Math.random();
    if (h < hrP) return { b, res: 'HR' };
    if (h < hrP + triP) return { b, res: '3B' };
    if (h < hrP + triP + dblP) return { b, res: '2B' };
    return { b, res: '1B' };
  }

  const MAX_INN = 12;
  let inning = 1;
  for (; inning <= MAX_INN; inning++) {
    for (let side = 0; side < 2; side++) {
      if (side === 1 && inning >= 9 && state[1].runs > state[0].runs) { state[1].line.push('x'); continue; }
      let outs = 0, bases = [null, null, null], runs = 0;
      const half = side === 0 ? '表' : '裏';
      const t = teams[side], dt = teams[1 - side];
      while (outs < 3) {
        // 盗塁（監督の方針・走力・相手捕手の肩）
        if (bases[0] && !bases[1] && outs < 2 && t.steal > -3 && chance(0.04 + t.steal * 0.025 + (bases[0].speed - 55) * 0.002)) {
          const ok = chance(clamp(0.6 + (bases[0].speed - dt.catcherArm) * 0.008 + L(bases[0].tr, 'run') * 0.05, 0.25, 0.92));
          if (ok) { bases[1] = bases[0]; bases[0] = null; } else { bases[0] = null; outs++; if (outs >= 3) break; }
        }
        // 送りバント（監督の方針。終盤の接戦ほど多い）
        const close = Math.abs(state[side].runs + runs - state[1 - side].runs) <= 1;
        const bat = t.order[state[side].bi % t.order.length];
        if (bases[0] && !bases[2] && outs === 0 && bat.meet < 60 && chance(clamp(0.05 + t.bunt * 0.06 + (close && inning >= 6 ? 0.15 : 0), 0, 0.5))) {
          state[side].bi++;
          if (chance(0.82)) { if (bases[1]) { bases[2] = bases[1]; } bases[1] = bases[0]; bases[0] = null; }
          else bases[0] = bat;
          outs++;
          continue;
        }
        const { b, res } = plateAppearance(side, inning, bases, outs);
        const before = runs;
        const sp = b.speed + L(b.tr, 'run') * 7;
        if (res === 'K') { outs++; if (state[1 - side].pi === 0) state[1 - side].starterK++; }
        else if (res === 'OUT') {
          if (bases[2] && outs < 2 && chance(0.35)) { runs++; bases[2] = null; outs++; }
          else if (bases[0] && outs < 2 && chance(0.14 - (sp - 50) * 0.002)) { outs += 2; bases[0] = null; }
          else { outs++; if (outs < 3 && bases[1] && !bases[2] && chance(0.3)) { bases[2] = bases[1]; bases[1] = null; } }
        } else {
          state[side].baserunners++;
          if (res === 'BB') {
            if (bases[0]) { if (bases[1]) { if (bases[2]) runs++; bases[2] = bases[1]; } bases[1] = bases[0]; }
            bases[0] = b;
          } else if (res === '1B') {
            if (bases[2]) { runs++; bases[2] = null; }
            if (bases[1]) { if (chance(0.55 + (bases[1].speed - 50) * 0.006 + L(bases[1].tr, 'run') * 0.04)) runs++; else bases[2] = bases[1]; bases[1] = null; }
            if (bases[0]) { if (!bases[2] && chance(0.25)) bases[2] = bases[0]; else bases[1] = bases[0]; }
            bases[0] = b;
          } else if (res === '2B') {
            if (bases[2]) runs++; if (bases[1]) runs++;
            bases[2] = null; bases[1] = null;
            if (bases[0]) { if (chance(0.4 + (bases[0].speed - 50) * 0.006)) runs++; else bases[2] = bases[0]; bases[0] = null; }
            bases[1] = b;
          } else if (res === '3B') { runs += bases.filter(Boolean).length; bases = [null, null, b]; }
          else if (res === 'HR') {
            const on = bases.filter(Boolean).length;
            if (on === 3) state[side].grandSlam = true;
            runs += on + 1; bases = [null, null, null]; state[side].hr++;
          }
          if (res !== 'BB') state[side].hits++;
        }
        const scored = runs - before;
        if (res === 'HR') log.push({ type: 'hr', mine: t.mine, text: `${inning}回${half} ${t.name}・${b.icon}${b.name} の${scored >= 4 ? '満塁' : scored > 1 ? scored + 'ラン' : 'ソロ'}ホームラン！` });
        else if (scored > 0) {
          const how = { '1B': 'タイムリーヒット', '2B': 'タイムリーツーベース', '3B': 'タイムリースリーベース', 'BB': '押し出し四球', 'OUT': '犠牲フライ' }[res];
          log.push({ type: 'run', mine: t.mine, text: `${inning}回${half} ${t.name}・${b.icon}${b.name} の${how}で${scored}点！` });
        }
        // 点差の記録（逆転の実績用）
        const d = state[1 - side].runs - (state[side].runs + runs);
        if (d > 0) state[side].maxDeficit = Math.max(state[side].maxDeficit, d);
        if (side === 1 && inning >= 9 && state[1].runs + runs > state[0].runs) {
          if (res === 'HR') walkoffHR = true;
          log.push({ type: 'walkoff', mine: teams[1].mine, text: `サヨナラ！ ${teams[1].name} の勝利！` });
          break;
        }
      }
      // 守備側の点差も記録
      const d0 = (state[side].runs + runs) - state[1 - side].runs;
      if (d0 > 0) state[1 - side].maxDeficit = Math.max(state[1 - side].maxDeficit, d0);
      state[side].runs += runs;
      state[side].line.push(runs);
    }
    if (inning >= 9 && state[0].runs !== state[1].runs) break;
  }
  let winner;
  if (state[0].runs === state[1].runs) {
    const pHome = home.spirit / (home.spirit + away.spirit);
    winner = chance(pHome) ? 1 : 0;
    log.push({ type: 'tie', text: `延長${MAX_INN}回でも決着つかず……抽選の結果、${teams[winner].name} が勝ち上がり！` });
  } else winner = state[1].runs > state[0].runs ? 1 : 0;
  const mi = teams[0].mine ? 0 : 1, oi = 1 - mi;
  return {
    away: { name: away.name, line: state[0].line, runs: state[0].runs, hits: state[0].hits, mine: away.mine },
    home: { name: home.name, line: state[1].line, runs: state[1].runs, hits: state[1].hits, mine: home.mine },
    winnerMine: teams[winner].mine, log, innings: Math.min(inning, MAX_INN),
    my: {
      runs: state[mi].runs, hits: state[mi].hits, hr: state[mi].hr, grandSlam: state[mi].grandSlam, maxDeficit: state[mi].maxDeficit,
      oppRuns: state[oi].runs, oppHits: state[oi].hits, oppBaserunners: state[oi].baserunners, starterK: state[mi].starterK,
      walkoffHR: walkoffHR && teams[1].mine,
    },
  };
}

// ---------- 大会 ----------
function rivalLevel(run, tIndex, round) {
  let lv = 33 + tIndex * 7.5 + round * 4.5;
  if (run.school === 'weak') lv += 2;
  if (run.school === 'strong') lv += 3;
  return lv;
}
function startTournament(run) {
  const t = TOURNAMENTS[run.tIndex];
  const names = shuffle(RIVAL_SCHOOLS).slice(0, 4);
  names.push(run.tIndex === TOURNAMENTS.length - 1 || chance(0.5) ? CHAMPION_SCHOOL : pick(RIVAL_SCHOOLS));
  run.tour = { name: t.name, round: 0, opponents: names, games: [], over: false, won: false };
  run.phase = 'tournament';
}
function playTournamentGame(run) {
  const tour = run.tour;
  const lv = rivalLevel(run, run.tIndex, tour.round) + (tour.opponents[tour.round] === CHAMPION_SCHOOL ? 5 : 0);
  const mine = buildMyTeam(run);
  const rival = buildRivalTeam(tour.opponents[tour.round], lv);
  const g = chance(0.5) ? simulateGame(mine, rival) : simulateGame(rival, mine);
  g.round = ROUND_NAMES[tour.round];
  g.rivalLevel = Math.round(lv);
  tour.games.push(g);
  const popMul = schoolOf(run).popMul;
  if (g.winnerMine) {
    run.gameWins++; g.reward = winReward(run, tour.round); run.P += g.reward; run.pop = Math.min(100, Math.round(run.pop + 3 * popMul));
    // 勝つと練習レベルの経験値が少し入る
    for (const id of shuffle(Object.keys(run.plv)).slice(0, 2)) addPracticeXp(run, id, 1);
    tour.round++;
    if (tour.round >= ROUND_NAMES.length) { tour.over = true; tour.won = true; run.titles++; run.P += TITLE_REWARD; run.pop = Math.min(100, Math.round(run.pop + 12 * popMul)); }
  } else {
    tour.over = true; run.pop = Math.max(0, run.pop - 3);
  }
  run.players.forEach(p => { if (chance(0.2)) p.cond = clamp(p.cond + (g.winnerMine ? 1 : -1), -2, 2); });
  return g;
}
function finishTournament(run) {
  const tour = run.tour;
  run.results.push({ name: tour.name, result: tour.won ? '優勝' : `${ROUND_NAMES[tour.round]}敗退` });
  run.tIndex++;
  run.tour = null;
  run.phase = 'week';
}

// ---------- 週の進行 ----------
function advanceWeek(run, meta) {
  const t = TOURNAMENTS[run.tIndex];
  run.week++;
  if (run.year === 3 && run.tIndex >= TOURNAMENTS.length) return { kind: 'final' };
  if (run.week > WEEKS_PER_YEAR) {
    run.year++; run.week = 1;
    run.players.forEach(p => p.grade++);
    // 弱小校: 2年目から練習メニューが増える
    if (run.menus && run.year >= 2) for (const id of ['machine', 'catching', 'running', 'weight']) if (!run.menus.includes(id)) run.menus.push(id);
    if (run.menus && run.year >= 3) run.menus = null;
    offerStaff(run, meta);
    startRecruit(run, meta);
    return { kind: 'recruit' };
  }
  if (t && t.year === run.year && t.week === run.week) {
    startTournament(run);
    return { kind: 'tournament' };
  }
  return { kind: 'none' };
}
function graduate(run, meta) {
  const leaving = run.players.filter(p => p.grade >= 3);
  run.players = run.players.filter(p => p.grade < 3);
  run.alumni = (run.alumni || []).concat(leaving);
  const added = autoFill(run, meta);
  return { leaving, added };
}

// ---------- ドラフト登録 ----------
const draftSlots = rank => ({ S: 3, A: 2 }[rank] || 1);
function draftCandidates(run) {
  const best = {};
  for (const p of run.players.concat(run.alumni || [])) if (!best[p.tid] || overall(p) > overall(best[p.tid])) best[p.tid] = p;
  return Object.values(best).sort((a, b) => overall(b) - overall(a));
}
function registerDraft(meta, p) {
  const old = meta.draft[p.tid];
  meta.draft[p.tid] = { traits: Object.assign({}, p.tr), gen: (old ? old.gen : 0) + 1, ovr: Math.round(overall(p)), run: meta.runs };
  saveMeta(meta);
  return meta.draft[p.tid];
}

// ---------- 最終評価 ----------
function finalScore(run) {
  const tp = teamPower(run);
  const best = run.players.slice().sort((a, b) => overall(b) - overall(a))[0];
  const bo = best ? overall(best) : 0;
  let draft = 0, draftText = '指名なし', draftRank = 0;
  if (bo >= 88) { draft = 1500; draftText = 'ドラフト1位指名！'; draftRank = 1; }
  else if (bo >= 80) { draft = 1000; draftText = 'ドラフト上位指名！'; draftRank = 2; }
  else if (bo >= 72) { draft = 500; draftText = 'ドラフト下位指名'; draftRank = 4; }
  else if (bo >= 65) { draft = 200; draftText = '育成指名'; draftRank = 9; }
  const parts = [
    { label: `優勝 ${run.titles}回`, v: run.titles * 1000 },
    { label: `大会通算 ${run.gameWins}勝`, v: run.gameWins * 40 },
    { label: `最終チーム力 ${tp}`, v: tp },
    { label: best ? `${best.icon}${best.name}：${draftText}` : draftText, v: draft },
  ];
  const total = parts.reduce((a, x) => a + x.v, 0);
  const rank = total >= 9000 ? 'S' : total >= 7000 ? 'A' : total >= 5000 ? 'B' : total >= 3500 ? 'C' : 'D';
  const stars = Math.round({ S: 200, A: 130, B: 90, C: 60, D: 40 }[rank] * schoolOf(run).starMult);
  return { parts, total, rank, stars, teamPower: tp, draftRank };
}
function completeRun(run, meta) {
  const fs = finalScore(run);
  const before = meta.runs;
  meta.runs++;
  meta.stars += fs.stars;
  const isBest = fs.total > meta.best;
  if (isBest) meta.best = fs.total;
  meta.history.unshift({ no: meta.runs, school: run.school, total: fs.total, rank: fs.rank, titles: run.titles, chain: run.maxChain || 0, date: new Date().toISOString().slice(0, 10) });
  meta.history = meta.history.slice(0, 50);
  const unlocks = UNLOCK_MESSAGES.filter(u => u.runs > before && u.runs <= meta.runs).map(u => u.text);
  meta.pendingDraft = { slots: draftSlots(fs.rank), rank: fs.rank, cands: draftCandidates(run).slice(0, 12), chosen: [] };
  const achs = checkAchievements(meta, { kind: 'final', fs, run });
  saveMeta(meta);
  clearRun();
  return Object.assign(fs, { isBest, unlocks, achs });
}

// ---------- 実績 ----------
// 条件を満たした実績を解除して報酬を付与。新しく解除した実績の配列を返す
function checkAchievements(meta, ctx) {
  const out = [];
  for (const a of ACHIEVEMENTS) {
    if (meta.ach[a.id]) continue;
    let ok = false;
    try { ok = a.check(meta, ctx); } catch (e) { ok = false; }
    if (!ok) continue;
    meta.ach[a.id] = new Date().toISOString().slice(0, 10);
    const r = a.reward || {};
    if (r.stars) meta.stars += r.stars;
    if (r.scout) meta.tickets.scout += r.scout;
    if (r.rscout) meta.tickets.rscout += r.rscout;
    out.push(a);
  }
  // 図鑑系は連鎖して解除されることがあるので、もう一度だけ確認
  if (out.length && ctx.kind !== 'dex') out.push(...checkAchievements(meta, { kind: 'dex' }));
  return out;
}
const rewardText = r => [r.stars ? `⭐${r.stars}` : '', r.scout ? `スカウト券×${r.scout}` : '', r.rscout ? `裏スカウト券×${r.rscout}` : ''].filter(Boolean).join('・');
// 図鑑の総数
function TRAIT_DEX_TOTAL() { return Object.values(TRAIT_FAMILIES).reduce((a, f) => a + Object.keys(f.names).length, 0); }
function EVENT_DEX_TOTAL() { return EVENT_IDS().length; }

// Node でのテスト用
if (typeof module !== 'undefined') {
  module.exports = {};
}
