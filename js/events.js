// ===== イベント =====
// 各イベント: { id, title, rarity: 'normal'|'rare'|'gold', w: 重み, make(run, meta) -> { text, apply? , choices? } | null }
// apply / choices[].apply は run を変更して結果メッセージを返す
const trName = r => (r ? traitName(r.fam, r.to) : '');
const anyPlayer = run => pick(run.players.filter(x => !x.worn)) || null;
const bumpMain = (p, n) => { for (const k of mainKeys(p)) if (p.s[k] > 0) p.s[k] = clamp(p.s[k] + n, 5, p.cap[k]); };

const EVENTS = [
  { id: 'e01', title: '自主練習', rarity: 'normal', w: 10, make: run => {
    const p = anyPlayer(run); if (!p) return null;
    const k = pick(mainKeys(p).filter(k => p.s[k] > 0));
    return { text: `${p.icon}${p.name} が練習後も残って${STAL(k)}を磨いていた。`, apply: () => { p.s[k] = Math.min(p.cap[k], p.s[k] + 3); return `${p.name} の${STAL(k)}が上がった！`; } };
  } },
  { id: 'e02', title: 'OBの差し入れ', rarity: 'normal', w: 8, make: run => ({ text: '卒業生が差し入れを持ってきてくれた。', apply: () => { run.P += 30; return 'Pを30手に入れた！'; } }) },
  { id: 'e03', title: '雨の日', rarity: 'normal', w: 6, make: run => ({ text: '雨でグラウンドが使えない。部室でゆっくり過ごした。', apply: () => { run.players.forEach(p => p.cond = clamp(p.cond + (chance(0.5) ? 1 : 0), -2, 2)); return 'みんな少しリフレッシュした。'; } }) },
  { id: 'e04', title: 'ケンカ', rarity: 'normal', w: 6, make: run => {
    const ps = shuffle(run.players).slice(0, 2); if (ps.length < 2) return null;
    return { text: `${ps[0].name} と ${ps[1].name} がどっちが長持ちするかで言い争いになった。`, apply: () => { ps.forEach(p => p.cond = clamp(p.cond - 1, -2, 2)); return '2人とも調子が下がった……'; } };
  } },
  { id: 'e05', title: '居残り特訓の誘い', rarity: 'normal', w: 6, make: run => {
    const p = pick(run.players);
    return { text: `${p.icon}${p.name}「もっと練習したいです！」`, choices: [
      { label: '付き合う（能力↑ ツヤ↓）', apply: () => { bumpMain(p, 1.5); p.tsuya = Math.max(1, p.tsuya - 10); return `${p.name} の能力が少し上がった。ツヤが少し減った。`; } },
      { label: '休ませる（調子↑）', apply: () => { p.cond = clamp(p.cond + 1, -2, 2); return `${p.name} の調子が上がった。`; } },
    ] };
  } },
  { id: 'e06', title: 'ちょっとしたケガ', rarity: 'normal', w: 5, make: run => {
    const p = anyPlayer(run); if (!p) return null;
    return { text: `${p.icon}${p.name} が練習中に角をぶつけてしまった。`, apply: () => { p.cond = -2; p.tsuya = Math.max(1, p.tsuya - 8); return `${p.name} は絶不調になった……`; } };
  } },
  { id: 'e07', title: '大掃除', rarity: 'normal', w: 5, make: run => ({ text: '部室を大掃除した。みんなホコリが取れてスッキリ！', apply: () => { run.players.forEach(p => { if (!p.worn) p.tsuya = Math.min(100, p.tsuya + 8); }); return '全員のツヤが少し回復した。'; } }) },
  { id: 'e08', title: '悪いクセ', rarity: 'normal', w: 5, make: run => {
    const p = pick(run.players);
    return { text: `${p.icon}${p.name} のフォームが崩れてきている気がする……`, apply: () => { const r = chance(0.6) ? lowerTrait(p) : null; return r ? `${p.name} は「${trName(r)}」になってしまった……` : 'なんとか持ち直したようだ。'; } };
  } },
  { id: 'e09', title: '練習試合', rarity: 'normal', w: 6, make: run => ({ text: '近くの高校から練習試合の申し込みがあった。', choices: [
    { label: '受ける', apply: () => {
      if (chance(clamp(teamPower(run) / 3000, 0.2, 0.85))) { run.P += 40; run.pop = Math.min(100, run.pop + 2); run.players.forEach(p => { if (!p.worn) bumpMain(p, 0.5); }); return '勝利！ Pを40獲得、人気と能力が少し上がった！'; }
      run.players.forEach(p => p.cond = clamp(p.cond - (chance(0.4) ? 1 : 0), -2, 2)); return '負けてしまった……調子を落とした選手がいる。';
    } },
    { label: '断る', apply: () => '今週は練習に集中することにした。' },
  ] }) },
  { id: 'e10', title: '朝練', rarity: 'normal', w: 6, make: run => ({ text: '早起きして朝練をすることにした。', choices: [
    { label: '全員参加（走力↑ 調子↓）', apply: () => { run.players.forEach(p => { if (!p.worn) { p.s.speed = Math.min(p.cap.speed, p.s.speed + 1); if (chance(0.3)) p.cond = clamp(p.cond - 1, -2, 2); } }); run.P += 20; return '全員の走力が少し上がった。眠そうな選手もいる……'; } },
    { label: '自由参加', apply: () => { run.P += 10; return 'やる気のある数人だけで朝練した。'; } },
  ] }) },
  { id: 'e11', title: '神社でお願い', rarity: 'normal', w: 4, make: run => ({ text: '近所の神社にお参りに行った。', apply: () => { const p = pick(run.players); p.sub.luck = Math.min(100, p.sub.luck + 6); return `${p.icon}${p.name} のうんが上がった気がする！`; } }) },
  { id: 'e12', title: 'テスト期間', rarity: 'normal', w: 4, make: run => ({ text: '定期テストが近い。練習を減らして勉強するか？', choices: [
    { label: '勉強する', apply: () => { run.players.forEach(p => { p.sub.stab = Math.min(100, p.sub.stab + 2); }); return '全員の安定感が少し上がった。'; } },
    { label: '練習する', apply: () => { run.players.forEach(p => { if (!p.worn) bumpMain(p, 0.8); if (chance(0.25)) p.cond = clamp(p.cond - 1, -2, 2); }); return '能力は上がったが、赤点を取った選手が落ち込んでいる……'; } },
  ] }) },
  { id: 'e13', title: 'ねこが来た', rarity: 'normal', w: 3, make: run => ({ text: 'グラウンドに子ねこが迷い込んできた！', apply: () => { run.P += 48; run.players.forEach(p => { if (chance(0.3)) p.cond = clamp(p.cond + 1, -2, 2); }); return 'みんな癒やされた。なぜかPを48拾った。'; } }) },
  // ---- レア（青） ----
  { id: 'r01', title: 'ひらめき', rarity: 'rare', w: 4, make: run => {
    const p = anyPlayer(run); if (!p) return null;
    return { text: `${p.icon}${p.name} が何かをつかんだようだ！`, apply: () => { const r = raiseTrait(p, null, { goldRate: 0.3 }); return r ? `${p.name} は「${trName(r)}」を習得した！` : `${p.name} の調子が上がった！`; }, trait: true };
  } },
  { id: 'r02', title: 'スランプ脱出', rarity: 'rare', w: 4, make: run => {
    const p = run.players.find(x => Object.values(x.tr).some(v => v < 0)); if (!p) return null;
    return { text: `${p.icon}${p.name} が悩みを乗り越えた！`, apply: () => { const r = removeBadTrait(p); return `${p.name} の「${traitName(r.fam, r.from)}」が消えた！`; } };
  } },
  { id: 'r03', title: '文房具店のセール', rarity: 'rare', w: 4, make: run => ({ text: '駅前の文房具店でメンテナンス用品のセールをやっている。', choices: [
    { label: '50Pで買う（全員ツヤ+20）', apply: () => { if (run.P < 50) return 'Pが足りなかった……'; run.P -= 50; run.players.forEach(p => { if (!p.worn) p.tsuya = Math.min(100, p.tsuya + 20); }); return '全員のツヤが回復した！'; } },
    { label: '買わない', apply: () => '今回は見送った。' },
  ] }) },
  { id: 'r04', title: '新聞の取材', rarity: 'rare', w: 3, make: run => ({ text: '地元の新聞が野球部を取材しに来た！', apply: () => { run.pop = Math.min(100, run.pop + 8); return '人気が8上がった！ 有望な新入生が来やすくなる。'; } }) },
  { id: 'r05', title: '消えた選手', rarity: 'rare', w: 3, make: run => {
    const p = pick(run.players);
    return { text: `${p.icon}${p.name} が筆箱の奥に落ちて行方不明に！`, choices: [
      { label: '30Pかけて大捜索', apply: () => { if (run.P < 30) { bumpMain(p, -3); return 'Pが足りず捜索できなかった。見つかったが、能力が下がってしまった……'; } run.P -= 30; return `無事に${p.name}を見つけた！`; } },
      { label: '自力で戻るのを待つ', apply: () => { if (chance(0.5)) return `${p.name} は自力で戻ってきた！`; bumpMain(p, -3); return `${p.name} は戻ってきたが、能力が下がってしまった……`; } },
    ] };
  } },
  { id: 'r06', title: '変化球の研究', rarity: 'rare', w: 3, make: run => {
    const p = run.players.filter(x => overallP(x) >= 35 && PITCH_KEYS.some(k => !(x.s[k] > 0))).sort((a, b) => overallP(b) - overallP(a))[0]; if (!p) return null;
    return { text: `${p.icon}${p.name} が動画で新しい変化球の握りを研究している。`, apply: () => { const k = pick(PITCH_KEYS.filter(k => !(p.s[k] > 0))); p.s[k] = rint(18, 28); p.cap[k] = Math.max(p.s[k] + 25, 60); return `${p.name} は${STAL(k)}を覚えた！`; } };
  } },
  { id: 'r07', title: 'コンバートの相談', rarity: 'rare', w: 3, make: run => {
    const p = pick(run.players.filter(x => x.role === 'F')); if (!p) return null;
    const pos = pick(POSITIONS.filter(x => p.apt[x] < 60));
    if (!pos) return null;
    return { text: `${p.icon}${p.name}「${POS_NAME[pos]}もやってみたいです！」`, choices: [
      { label: 'やらせてみる', apply: () => { p.apt[pos] = Math.min(100, p.apt[pos] + 20); return `${p.name} の${POS_NAME[pos]}の適性が20上がった！`; } },
      { label: 'いまのポジションに集中', apply: () => { p.apt[p.pos] = Math.min(100, p.apt[p.pos] + 6); p.cond = clamp(p.cond + 1, -2, 2); return `${p.name} の本職の適性が上がった。`; } },
    ] };
  } },
  { id: 'r08', title: '投げ込み志願', rarity: 'rare', w: 2.5, make: run => {
    const p = pick(run.players.filter(x => x.role === 'F' && overallP(x) < 45)); if (!p) return null;
    return { text: `${p.icon}${p.name}「ぼく、ピッチャーもやってみたいです！」`, choices: [
      { label: '投手もやらせる', apply: () => { for (const k of ['velo', 'ctrl', 'stam']) { p.s[k] = Math.min(p.cap[k] + 8, p.s[k] + 8); p.cap[k] = Math.max(p.cap[k], Math.round(p.s[k]) + 15); } if (!learnedPitches(p).length) { const k = pick(PITCH_KEYS); p.s[k] = 20; p.cap[k] = 55; } p.subGrow = Math.max(p.subGrow, 0.7); return `${p.name} の投手能力が上がり、投手としても伸びやすくなった！`; } },
      { label: '野手に専念させる', apply: () => { bumpMain(p, 1.5); return `${p.name} の野手能力が少し上がった。`; } },
    ] };
  } },
  // ---- 金（ゴールド） ----
  { id: 'x01', title: '覚醒の予感', rarity: 'gold', w: 1.5, make: run => {
    const p = pick(run.players.filter(x => !x.worn && x.awake === 0)); if (!p) return null;
    return { text: `${p.icon}${p.name} の芯が光り輝いている……！`, apply: () => { p.awake = 4; p.awakeCount++; return `${p.name} が覚醒した！ 4週間、急成長する！`; } };
  } },
  { id: 'x02', title: '伝説のOB来校', rarity: 'gold', w: 1.2, make: run => ({ text: 'かつて全国を制した伝説のOBが指導に来てくれた！', apply: () => {
    run.players.forEach(p => { if (!p.worn) bumpMain(p, 2); });
    const sp = pick(['legendbat', 'legendpit']); const opened = unlockSpecial(run, sp);
    return '全員の能力が上がった！' + (opened ? `<br>特別練習「${PRACTICES.find(x => x.id === sp).name}」が使えるようになった！` : '');
  } }) },
  { id: 'x03', title: '限界の先へ', rarity: 'gold', w: 1, make: run => {
    const p = anyPlayer(run); if (!p) return null;
    return { text: `${p.icon}${p.name} が壁を越えた！`, apply: () => { for (const k of mainKeys(p)) if (p.cap[k] > 0) p.cap[k] = Math.min(STAT_MAX, p.cap[k] + 4); return `${p.name} の能力の限界が+4された！`; } };
  } },
  { id: 'x04', title: '山ごもり', rarity: 'gold', w: 0.8, make: run => ({ text: '監督が「夏は山だ！」と言い出した。', apply: () => { const opened = unlockSpecial(run, 'cliff'); run.players.forEach(p => { if (!p.worn) { p.s.stam = Math.min(p.cap.stam, p.s.stam + 2); p.sub.spirit = Math.min(100, p.sub.spirit + 3); } }); return '全員のスタミナとチームスピリットが上がった！' + (opened ? '<br>特別練習「崖登り」が使えるようになった！' : ''); } }) },
  { id: 'x05', title: '才能の開花', rarity: 'gold', w: 0.6, make: run => {
    const p = run.players.filter(x => !x.worn).sort((a, b) => overall(b) - overall(a))[0]; if (!p) return null;
    return { text: `${p.icon}${p.name} のプレーに、誰もが目を奪われた……！`, apply: () => { const r = raiseTrait(p, null, { goldRate: 1, rainbowRate: 0.3 }); return r ? `${p.name} は「${trName(r)}」を習得した！` : `${p.name} の能力が上がった！`; }, trait: true };
  } },
];

// ---- マネージャーの連続イベント（3段階。そのマネージャーがいる間だけ進む） ----
const STORIES = {
  bandage: [
    { title: '絆創膏さんの救急箱', text: m => `${m.icon}${m.name}が、選手のすり傷をていねいに手当てしてくれた。`, apply: run => { run.players.forEach(p => { if (!p.worn) p.tsuya = Math.min(100, p.tsuya + 10); }); return '全員のツヤが10回復した。'; } },
    { title: '絆創膏さんの特製ケア', text: m => `${m.icon}${m.name}「みんなのケガを減らしたいんです」`, apply: run => { run.players.forEach(p => { p.sub.rot = Math.min(100, p.sub.rot + 4); }); return '全員のくさりにくさが上がった。'; } },
    { title: '絆創膏さんの決意', text: m => `${m.icon}${m.name}は、スポーツトレーナーを目指すと決めたらしい。`, apply: run => { run.players.forEach(p => { p.sub.rot = Math.min(100, p.sub.rot + 6); p.sub.stab = Math.min(100, p.sub.stab + 4); }); run.P += 300; return '全員のくさりにくさと安定感が上がり、300Pを獲得した！'; } },
  ],
  softball: [
    { title: 'バットケースさんの助言', text: m => `${m.icon}${m.name}「その打ち方、もったいないよ」`, apply: run => { const p = pick(run.players); p.s.meet = Math.min(p.cap.meet, p.s.meet + 4); return `${p.icon}${p.name} のミートが上がった。`; } },
    { title: 'バットケースさんの過去', text: m => `${m.icon}${m.name}は、本当は自分もプレーしたかったらしい。`, choices: [
      { label: '練習相手になってもらう', apply: run => { run.players.forEach(p => { if (!p.worn) p.s.meet = Math.min(p.cap.meet, p.s.meet + 1); }); return '全員のミートが少し上がった。'; } },
      { label: 'そっとしておく', apply: run => { run.players.forEach(p => { p.sub.spirit = Math.min(100, p.sub.spirit + 2); }); return 'チームスピリットが少し上がった。'; } },
    ] },
    { title: '女子ソフト部、誕生', text: m => `${m.icon}${m.name}の働きかけで、女子ソフト部が誕生した！ 兼任マネージャーとして残ってくれるらしい。`, apply: run => { run.players.forEach(p => { p.sub.spirit = Math.min(100, p.sub.spirit + 8); p.sub.grow = Math.min(100, p.sub.grow + 4); }); run.P += 500; const p = run.players.filter(x => famAllowed(x, 'clutch')).sort((a, b) => overallF(b) - overallF(a))[0]; if (!p) return '全員のチームスピリットと成長力が上がり、500Pを獲得！'; const r = raiseTrait(p, 'clutch', { force: true }); return `全員のチームスピリットと成長力が上がり、500Pを獲得！<br>${p.icon}${p.name} は「${trName(r) || '終盤○'}」になった！`; } },
  ],
  drone: [
    { title: 'カメラさんの偵察', text: m => `${m.icon}${m.name}が他校の練習をこっそり撮影してきた。`, apply: run => { run.P += 120; return '偵察データが高く売れた（？）。120Pを獲得。'; } },
    { title: 'カメラさんのドローン', text: m => `${m.icon}${m.name}「ドローンで空から撮れば、守備の動きが丸見えです！」`, apply: run => { run.players.forEach(p => { const slot = run.order && run.order.find(s => s.uid === p.uid && s.pos !== '投'); if (slot) p.apt[slot.pos] = Math.min(100, p.apt[slot.pos] + 5); }); return 'スタメンの守備適性が上がった！'; } },
    { title: 'カメラさん大興奮', text: m => `${m.icon}${m.name}のドローン分析で、新しい練習法が見つかった！`, apply: run => { const opened = unlockSpecial(run, 'hellknock'); run.P += 300; return '300Pを獲得！' + (opened ? '<br>特別練習「地獄ノック」が使えるようになった！' : ''); } },
  ],
  grip: [
    { title: 'キャップさんの握り講座', text: m => `${m.icon}${m.name}が変化球の握りを教えてくれた。`, apply: run => { const p = run.players.slice().sort((a, b) => overallP(b) - overallP(a))[0]; for (const k of learnedPitches(p)) p.s[k] = Math.min(p.cap[k], p.s[k] + 3); return `${p.icon}${p.name} の変化球が上がった。`; } },
    { title: 'キャップさんとキャッチボール', text: m => `${m.icon}${m.name}とのキャッチボールで、新しい変化球のヒントをつかんだ！`, apply: run => { const p = run.players.slice().sort((a, b) => overallP(b) - overallP(a))[0]; const k = PITCH_KEYS.find(k => !(p.s[k] > 0)); if (k) { p.s[k] = 30; p.cap[k] = 75; return `${p.icon}${p.name} は${STAL(k)}を覚えた！`; } p.s.ctrl = Math.min(p.cap.ctrl, p.s.ctrl + 5); return `${p.icon}${p.name} のコントロールが上がった！`; } },
    { title: '魔球の完成', text: m => `${m.icon}${m.name}「これが、わたしの考えた最強の握りです！」`, apply: run => { const opened = unlockSpecial(run, 'legendpit'); const p = run.players.filter(x => famAllowed(x, 'nobi')).sort((a, b) => overallP(b) - overallP(a))[0]; if (!p) return opened ? '特別練習「伝説の投球指導」が使えるようになった！' : 'ひらめきは形にならなかった……'; const r = raiseTrait(p, 'nobi', { force: true }); return `${p.icon}${p.name} は「${trName(r) || 'ノビ○'}」になった！` + (opened ? '<br>特別練習「伝説の投球指導」が使えるようになった！' : ''); } },
  ],
};

const STAL = k => STAT_LABEL[k];
function EVENT_IDS() {
  return EVENTS.map(e => e.id).concat(Object.entries(STORIES).flatMap(([id, st]) => st.map((_, i) => `${id}${i + 1}`)));
}
function eventTitle(id) {
  const e = EVENTS.find(x => x.id === id);
  if (e) return e.title;
  const m = id.match(/^([a-z]+)(\d)$/);
  return m && STORIES[m[1]] ? STORIES[m[1]][+m[2] - 1].title : '？？？';
}

// 今週のイベントを選ぶ（マネージャーの連続イベントを優先）
function rollEvent(run, meta) {
  const m = managerOf(run);
  if (m && run.story && run.story.id === m.story && run.story.step < 3 && chance(0.12)) {
    const st = STORIES[run.story.id][run.story.step];
    const id = `${run.story.id}${run.story.step + 1}`;
    run.story.step++;
    dexAdd(meta, 'events', id);
    return {
      id, title: st.title, rarity: 'story', text: st.text(m),
      apply: st.apply ? () => st.apply(run) : null,
      choices: st.choices ? st.choices.map(c => ({ label: c.label, apply: () => c.apply(run) })) : null,
    };
  }
  if (!chance(0.75)) return null;
  // うん（スタメンの平均）と人気が高いほどレアイベントが起きやすい
  const luck = run.players.reduce((a, p) => a + subv(run, p, 'luck'), 0) / Math.max(1, run.players.length);
  const rareMul = 1 + run.pop / 200 + (luck - 40) / 120;
  const weighted = EVENTS.map(e => ({ e, w: e.w * (e.rarity === 'normal' ? 1 : Math.max(0.5, rareMul)) }));
  for (let tries = 0; tries < 5; tries++) {
    let r = Math.random() * weighted.reduce((a, x) => a + x.w, 0);
    for (const x of weighted) {
      r -= x.w;
      if (r <= 0) {
        const ev = x.e.make(run, meta);
        if (ev) { dexAdd(meta, 'events', x.e.id); return Object.assign({ id: x.e.id, title: x.e.title, rarity: x.e.rarity }, ev); }
        break;
      }
    }
  }
  return null;
}
