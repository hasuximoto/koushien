// ===== ぶんぐナイン ゲームロジック（DOMに依存しない） =====

const rnd = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => Math.floor(rnd(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const chance = p => Math.random() < p;
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

const STAT_MAX = 120;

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

// ---------- メタ(周回をまたぐ)データ ----------
const META_KEY = 'bungu9_meta_v1';
const RUN_KEY = 'bungu9_run_v1';

function defaultMeta() {
  return { runs: 0, stars: 0, best: 0, history: [], seen: {}, compats: {}, draft: {}, settings: { autoPractice: false } };
}
function loadMeta() {
  try { const m = JSON.parse(localStorage.getItem(META_KEY)); if (m) return Object.assign(defaultMeta(), m); } catch (e) { }
  return defaultMeta();
}
function saveMeta(meta) { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) { } }
function loadRun() { try { return JSON.parse(localStorage.getItem(RUN_KEY)); } catch (e) { return null; } }
function saveRun(run) { try { localStorage.setItem(RUN_KEY, JSON.stringify(run)); } catch (e) { } }
function clearRun() { try { localStorage.removeItem(RUN_KEY); } catch (e) { } }

const unlockedTemplates = meta => PLAYER_TEMPLATES.filter(t => t.unlock <= meta.runs);
const unlockedCoaches = meta => COACHES.filter(c => c.unlock <= meta.runs);
const unlockedSchools = meta => SCHOOL_TYPES.filter(s => s.unlock <= meta.runs);
const legendScoutUnlocked = meta => meta.runs >= 4;

// ---------- 選手生成 ----------
// ドラフト登録の世代ボーナス（1世代ごとに初期能力・限界+2、最大+10）
const draftBonus = gen => Math.min(10, gen * 2);

const ALL_KEYS = STAT_KEYS.F.concat(STAT_KEYS.P);
const otherRole = r => (r === 'F' ? 'P' : 'F');
// メインでない側の能力の伸びやすさ（二刀流はほぼ同じ、準二刀流はやや低い、それ以外は半分以下）
const subGrowOf = tpl => (tpl.style === '二刀流' ? 0.95 : tpl.style === '準二刀流' ? 0.7 : 0.45);

// 守備適性を生成（0〜100）。メインのポジションが高く、同じグループ（内野/外野）はそこそこ
function genApt(tpl, quality) {
  const apt = {};
  const q = quality * 5;
  if (tpl.role === 'F') {
    const g = POS_GROUP[tpl.pos];
    for (const pos of POSITIONS) {
      if (pos === tpl.pos) apt[pos] = rint(72, 90);
      else if (pos === '捕') apt[pos] = rint(5, 25);
      else if (POS_GROUP[pos] === g) apt[pos] = rint(25, 55);
      else apt[pos] = g === 'C' ? rint(20, 40) : rint(15, 40);
      if (pos !== tpl.pos) apt[pos] = Math.min(95, apt[pos] + q);
    }
    // ひとつは「サブポジション」として高めに
    const subs = POSITIONS.filter(p => p !== tpl.pos && p !== '捕');
    const sp = pick(subs);
    apt[sp] = Math.max(apt[sp], rint(50, 70) + q);
  } else {
    for (const pos of POSITIONS) apt[pos] = pos === '捕' ? rint(5, 20) : rint(10, 32);
    // 二刀流・準二刀流は野手としてのポジションを持つ
    if (tpl.sub) { const sp = pick(['一', '三', '左', '中', '右']); apt[sp] = rint(tpl.style === '二刀流' ? 65 : 50, tpl.style === '二刀流' ? 82 : 65); }
  }
  return apt;
}

function makePlayer(run, tpl, grade, quality, meta) {
  // quality: 0=入部希望, 1=スカウト, 2=伝説のスカウト
  const gradeBonus = (grade - 1) * 7;
  const qBonus = quality * 4;
  const d = meta && meta.draft && meta.draft[tpl.id];
  const db = d ? draftBonus(d.gen) : 0;
  const s = {}, cap = {};
  // メイン側の能力
  for (const k of STAT_KEYS[tpl.role]) {
    s[k] = clamp(tpl.base[k] + rnd(-6, 6) + gradeBonus + qBonus + db, 10, 100);
    cap[k] = clamp(Math.round(tpl.base[k] + 34 + tpl.tier * 4 + rnd(-8, 10) + quality * 4 + db), Math.round(s[k]) + 5, 100 + db);
  }
  // メインでない側の能力（二刀流は指定値、それ以外は低め）
  fillSubStats(tpl, s, cap, gradeBonus + db);
  // ドラフト登録された選手は特殊能力を引き継ぐ
  const traits = d ? [...new Set(d.traits.concat(tpl.traits))].filter(k => TRAITS[k]) : tpl.traits.slice();
  if (traits.includes('chance') && traits.includes('chance_bad')) traits.splice(traits.indexOf('chance_bad'), 1);
  if (traits.includes('mood') && traits.includes('mood_bad')) traits.splice(traits.indexOf('mood_bad'), 1);
  // スカウトほど特殊能力が付きやすい
  const extra = quality === 2 ? 2 : quality === 1 ? 1 : (chance(0.25) ? 1 : 0);
  const twoWay = tpl.style === '二刀流';
  for (let i = 0; i < extra; i++) addRandomTrait({ role: tpl.role, twoWay, traits }, true);
  if (quality === 0 && chance(0.25)) addRandomTrait({ role: tpl.role, twoWay, traits }, false);
  return {
    uid: ++run.uidSeq, tid: tpl.id, name: tpl.name, icon: tpl.icon, role: tpl.role, pos: tpl.pos, tier: tpl.tier,
    style: tpl.style, twoWay, subGrow: subGrowOf(tpl), apt: genApt(tpl, quality),
    grade, s, cap,
    grow: +(tpl.grow * rnd(0.9, 1.1) * (1 + quality * 0.05)).toFixed(2),
    brk: +(tpl.brk * rnd(0.9, 1.1)).toFixed(2),
    wear: tpl.wear,
    tsuya: 100, worn: false, cond: 0, traits,
    awake: 0, awakeCount: 0, tenure: 0, spirit: rint(20, 60) + tpl.tier * 10,
    gen: d ? d.gen : 0,
  };
}

function addRandomTrait(p, good) {
  const pool = Object.keys(TRAITS).filter(k => {
    const t = TRAITS[k];
    if (t.good !== good) return false;
    if (t.role !== '*' && t.role !== p.role && !p.twoWay) return false;
    if (p.traits.includes(k)) return false;
    // 相反する能力は持たない
    if (k === 'chance_bad' && p.traits.includes('chance')) return false;
    if (k === 'chance' && p.traits.includes('chance_bad')) return false;
    if (k === 'mood_bad' && p.traits.includes('mood')) return false;
    if (k === 'mood' && p.traits.includes('mood_bad')) return false;
    return true;
  });
  if (!pool.length) return null;
  const k = pick(pool);
  p.traits.push(k);
  return k;
}
function removeBadTrait(p) {
  const bad = p.traits.filter(k => !TRAITS[k].good);
  if (!bad.length) return null;
  const k = pick(bad);
  p.traits = p.traits.filter(x => x !== k);
  return k;
}

function fillSubStats(tpl, s, cap, bonus) {
  for (const k of STAT_KEYS[otherRole(tpl.role)]) {
    if (k in s) continue;
    const i = STAT_KEYS[otherRole(tpl.role)].indexOf(k);
    const base = tpl.sub ? tpl.sub[i] : (tpl.role === 'P' ? rint(16, 30) : rint(10, 24));
    s[k] = clamp(base + rnd(-5, 5) + bonus * (tpl.sub ? 1 : 0.5), 5, 100);
    cap[k] = clamp(Math.round(base + (tpl.sub ? 34 + tpl.tier * 4 : 24) + rnd(-6, 8)), Math.round(s[k]) + 5, 100);
  }
}

// メイン側の能力キー（二刀流は両方）
const mainKeys = p => (p.twoWay ? ALL_KEYS : STAT_KEYS[p.role]);
const avgKeys = (p, keys) => keys.reduce((a, k) => a + p.s[k], 0) / keys.length;
// 野手総合: 4能力の平均＋守備適性（上位3ポジション）による補正
function overallF(p) {
  const top3 = POSITIONS.map(pos => p.apt[pos]).sort((a, b) => b - a).slice(0, 3);
  const aptAvg = top3.reduce((a, b) => a + b, 0) / 3;
  return avgKeys(p, STAT_KEYS.F) + (aptAvg - 50) * 0.08;
}
const overallP = p => avgKeys(p, STAT_KEYS.P);
// 総合（評価・並び替え用）: 得意な方の総合力
function overall(p) { return Math.max(overallF(p), overallP(p)); }
// 二刀流・準二刀流の表示（育成で両方伸ばせば、元が野手/投手でも二刀流になる）
function roleLabel(p) {
  const f = overallF(p), pp = overallP(p);
  if (f >= 55 && pp >= 55) return '二刀流';
  if (p.style) return p.style;
  if (f >= 45 && pp >= 45) return '準二刀流';
  return p.role === 'P' ? '投手' : '野手';
}

// 以前のバージョンのセーブデータを新形式に変換（全能力・守備適性の追加）
function migratePlayer(p) {
  const tpl = PLAYER_TEMPLATES.find(t => t.id === p.tid);
  if (!tpl) return;
  if (!p.apt) p.apt = genApt(tpl, 0);
  if (p.subGrow === undefined) { p.subGrow = subGrowOf(tpl); p.style = tpl.style; p.twoWay = tpl.style === '二刀流'; }
  if (ALL_KEYS.some(k => !(k in p.s))) fillSubStats(tpl, p.s, p.cap, (p.grade - 1) * 7);
}
function migrateRun(run) {
  if (!run) return;
  run.players.forEach(migratePlayer);
  if (run.alumni) run.alumni.forEach(migratePlayer);
  if (run.recruit) run.recruit.candidates.forEach(migratePlayer);
  orderPlayers(run);
}
// オーダーの手動編集: 打順 i の枠に選手 uid を入れる（すでにスタメンなら入れ替え）
function setOrderPlayer(run, i, uid) {
  repairOrder(run); run.orderMode = 'manual';
  const j = run.order.findIndex(s => s.uid === uid);
  if (j >= 0) [run.order[i].uid, run.order[j].uid] = [run.order[j].uid, run.order[i].uid];
  else run.order[i].uid = uid;
}
// 打順 i の守備位置を pos に（そのポジションの人と守備位置を入れ替え）
function setOrderPos(run, i, pos) {
  repairOrder(run); run.orderMode = 'manual';
  const j = run.order.findIndex(s => s.pos === pos);
  if (j >= 0) [run.order[i].pos, run.order[j].pos] = [run.order[j].pos, run.order[i].pos];
}
// 打順の入れ替え（dir: -1 で上へ, +1 で下へ）
function moveOrder(run, i, dir) {
  repairOrder(run); run.orderMode = 'manual';
  const j = i + dir;
  if (j < 0 || j >= run.order.length) return;
  [run.order[i], run.order[j]] = [run.order[j], run.order[i]];
}

// ---------- 周回の開始 ----------
function newRun(meta, schoolId, coachId) {
  const school = SCHOOL_TYPES.find(s => s.id === schoolId);
  const coach = COACHES.find(c => c.id === coachId);
  const run = {
    school: school.id, coach: coach.id, year: 1, week: 1, P: school.startP, pop: school.pop,
    players: [], uidSeq: 0, titles: 0, gameWins: 0, results: [], tIndex: 0,
    phase: 'recruit', recruit: null, pendingEvent: null, log: [], usedItems: 0, runNo: meta.runs + 1, alumni: [],
  };
  // 初期部員: 2・3年生の先輩たち
  const pool = unlockedTemplates(meta).filter(t => t.tier <= 1 + Math.max(0, school.tierBonus));
  const fielders = shuffle(pool.filter(t => t.role === 'F'));
  const pitchers = shuffle(pool.filter(t => t.role === 'P'));
  const n = school.id === 'weak' ? 6 : school.id === 'strong' ? 9 : 8;
  const picks = [pitchers[0], ...fielders.slice(0, n - 1)];
  picks.forEach((t, i) => run.players.push(makePlayer(run, t, i % 2 === 0 ? 3 : 2, school.id === 'strong' ? 1 : 0, meta)));
  startRecruit(run, meta);
  return run;
}

// ---------- 勧誘 ----------
function startRecruit(run, meta) {
  run.phase = 'recruit';
  const school = SCHOOL_TYPES.find(s => s.id === run.school);
  const count = 5 + Math.floor(run.pop / 25);
  run.recruit = { candidates: genCandidates(run, meta, count, 0, school.tierBonus), scouted: false, legend: false, chosen: [] };
}
function genCandidates(run, meta, n, quality, tierBonus) {
  const pool = unlockedTemplates(meta);
  const maxTier = clamp(1 + quality + (run.pop >= 60 ? 1 : 0) + tierBonus, 1, 4);
  const minTier = quality === 2 ? 3 : 1;
  let cands = pool.filter(t => t.tier <= maxTier && t.tier >= Math.min(minTier, maxTier));
  const owned = new Set(run.players.map(p => p.tid));
  const fresh = cands.filter(t => !owned.has(t.id));
  if (fresh.length >= n) cands = fresh;
  const out = [];
  // ドラフト登録した選手は出会いやすい（ティアに関係なく、一定確率で候補の先頭に入る）
  const drafted = shuffle(pool.filter(t => meta.draft[t.id] && !owned.has(t.id) && chance(0.35)));
  const rest = shuffle(cands).filter(t => !drafted.includes(t));
  const sh = drafted.slice(0, Math.max(1, Math.floor(n / 2))).concat(rest);
  // 投手を最低1人は混ぜる
  const pit = sh.find(t => t.role === 'P');
  if (pit) out.push(pit);
  for (const t of sh) { if (out.length >= n) break; if (!out.includes(t)) out.push(t); }
  while (out.length < n) out.push(pick(cands));
  return out.map(t => makePlayer(run, t, 1, quality, meta));
}
function doScout(run, meta, legend) {
  const cost = legend ? 200 : 80;
  if (run.P < cost) return false;
  if (legend ? run.recruit.legend : run.recruit.scouted) return false;
  run.P -= cost;
  const school = SCHOOL_TYPES.find(s => s.id === run.school);
  run.recruit.candidates.push(...genCandidates(run, meta, 3, legend ? 2 : 1, school.tierBonus));
  if (legend) run.recruit.legend = true; else run.recruit.scouted = true;
  return true;
}
const MAX_ROSTER = 15;
function recruitValid(run) {
  const chosen = run.recruit.candidates.filter(c => run.recruit.chosen.includes(c.uid));
  const total = run.players.length + chosen.length;
  const pitchers = run.players.concat(chosen).filter(p => p.role === 'P').length;
  if (total > MAX_ROSTER) return `部員は${MAX_ROSTER}人までです`;
  // 人数が足りない場合は autoFill で自動入部させるので、ここではエラーにしない
  return null;
}
// 試合に必要な人数（9人）に足りない分を数える。投手が本職の選手が1人もいなければ投手を1人補う
function shortage(players) {
  const P = players.some(p => p.role === 'P') ? 0 : 1;
  return { F: Math.max(0, 9 - players.length - P), P };
}
// 足りない分だけ、ランクの低い選手（ティア1・能力低め）を自動で入部させる
function autoFill(run, meta) {
  const need = shortage(run.players);
  const added = [];
  const owned = () => new Set(run.players.map(p => p.tid));
  for (const role of ['P', 'F']) {
    for (let i = 0; i < need[role]; i++) {
      const pool = unlockedTemplates(meta).filter(t => t.tier === 1 && t.role === role);
      const fresh = pool.filter(t => !owned().has(t.id));
      const t = pick(fresh.length ? fresh : pool);
      // ドラフトの引き継ぎはなし（meta を渡さない）
      const p = makePlayer(run, t, 1, 0, null);
      for (const k of mainKeys(p)) p.s[k] = Math.max(10, p.s[k] - 6);
      p.autoJoined = true;
      run.players.push(p);
      meta.seen[p.tid] = true;
      added.push(p);
    }
  }
  return added;
}
function finishRecruit(run, meta) {
  const chosen = run.recruit.candidates.filter(c => run.recruit.chosen.includes(c.uid));
  run.players.push(...chosen);
  run.players.forEach(p => { meta.seen[p.tid] = true; });
  run.recruit = null;
  run.phase = 'week';
  return autoFill(run, meta);
}

// ---------- 相性 ----------
function activeCompats(run) {
  const ids = new Set(run.players.map(p => p.tid));
  return COMPATS.filter(c => ids.has(c[0]) && ids.has(c[1]));
}
const compatKey = c => c[0] + '+' + c[1];
function compatBonus(run, p) {
  let b = 0;
  for (const c of activeCompats(run)) if (c[0] === p.tid || c[1] === p.tid) b += c[2];
  return b;
}
// 試合・チーム力で使う実効能力
function effStat(run, p, k) {
  const condMul = 1 + p.cond * 0.04;
  return Math.max(1, (p.s[k] + compatBonus(run, p)) * condMul);
}

// ---------- オーダー ----------
// ---------- オーダー（打順・守備位置） ----------
// run.order = [{ uid, pos }] ×9（打順順）。pos は '投' または POSITIONS のどれか
const ORDER_POS = ['投'].concat(POSITIONS);
// 守備適性による守備力の倍率（適性0で×0.4、100で×1.0）
const aptFactor = a => 0.4 + 0.6 * clamp(a, 0, 100) / 100;
const batValue = p => p.s.meet * 0.5 + p.s.power * 0.35 + p.s.speed * 0.15;
// ポジションへの向き（オーダーおまかせ用）: 打撃＋そのポジションでの守備
function posValue(p, pos) {
  if (pos === '投') return overallP(p);
  // 不慣れなポジション（適性50未満）はエラーが増えるので強めに減点
  const a = p.apt[pos];
  const unfamiliar = a < 50 ? (50 - a) * 0.5 : 0;
  return batValue(p) * 0.55 + p.s.field * aptFactor(a) * 0.45 * POS_WEIGHT[pos] - unfamiliar;
}
// おまかせ: 投手→守備の重要なポジション順に、空いている選手から一番向いている選手を選ぶ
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
  // 入れ替えで改善: 守備位置どうしの交換、控え選手との交換を、良くならなくなるまで試す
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
// 打順: 打力順に並べ、1・2番に出塁型、3〜5番に長打型
function battingOrder(run, slots) {
  const pl = s => run.players.find(p => p.uid === s.uid);
  const sorted = slots.slice().sort((a, b) => batValue(pl(b)) - batValue(pl(a)));
  const idx = [3, 1, 0, 2, 4, 5, 6, 7, 8];
  return idx.filter(i => i < sorted.length).map(i => sorted[i]);
}
// 部員の入れ替わりで抜けた枠を埋める（打順と守備位置はなるべくそのまま）
function repairOrder(run) {
  if (!run.order || !Array.isArray(run.order)) { autoOrder(run); return; }
  const ids = new Set(run.players.map(p => p.uid));
  const seen = new Set();
  run.order = run.order.filter(s => ORDER_POS.includes(s.pos));
  for (const s of run.order) { if (!ids.has(s.uid) || seen.has(s.uid)) s.uid = null; else seen.add(s.uid); }
  // 足りないポジションの枠を追加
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
// run.orderMode: 'auto'（おまかせ: 毎回いちばん良い並びに更新）/ 'manual'（手動: 抜けた枠だけ埋める）
function orderPlayers(run) {
  if (run.orderMode === 'manual') repairOrder(run); else autoOrder(run);
  return run.order.map(s => ({ p: run.players.find(x => x.uid === s.uid), pos: s.pos }));
}
const pitcherOfOrder = run => { const s = orderPlayers(run).find(x => x.pos === '投'); return s ? s.p : null; };
// 控え投手（スタメン以外で投手能力のある選手）
function relievers(run) {
  const inOrder = new Set(run.order.map(s => s.uid));
  return run.players.filter(p => !inOrder.has(p.uid) && overallP(p) >= 30).sort((a, b) => overallP(b) - overallP(a));
}
function teamPower(run) {
  const ord = orderPlayers(run);
  let sum = 0;
  for (const { p, pos } of ord) {
    if (pos === '投') {
      for (const k of STAT_KEYS.P) sum += effStat(run, p, k) * 2;
      sum += (effStat(run, p, 'meet') + effStat(run, p, 'power')) * 0.5;
    } else {
      sum += effStat(run, p, 'meet') + effStat(run, p, 'power') + effStat(run, p, 'speed');
      sum += effStat(run, p, 'field') * aptFactor(p.apt[pos]) * POS_WEIGHT[pos];
    }
  }
  sum += (9 - ord.length) * 4 * 20;
  const r = relievers(run)[0];
  if (r) for (const k of STAT_KEYS.P) sum += effStat(run, r, k) * 0.5;
  return Math.round(sum * 1.1);
}
// 守備適性をPで上げる
const aptUpCost = (p, pos) => Math.round(20 + p.apt[pos] * 0.8);
function aptUp(run, p, pos) {
  const c = aptUpCost(p, pos);
  if (run.P < c || p.apt[pos] >= 100) return false;
  run.P -= c; p.apt[pos] = Math.min(100, p.apt[pos] + 10); return true;
}

// ---------- 練習 ----------
function coachOf(run) { return COACHES.find(c => c.id === run.coach); }

// ---------- Chain（週をまたいで続く連続成功数） ----------
// 毎週の練習は3球（STEP1〜3）。3球とも成功すればChainが次の週へ続き、1球でもミスすると0に戻る。
const BALLS_PER_WEEK = 3;
const chainMultiplier = c => 1 + Math.min(c, 60) * 0.025; // Chain60で最大×2.5
// hits: 今週成功した球数, missed: ミスしたか
function resolveChain(run, hits, missed) {
  const prev = run.chain || 0;
  const peak = prev + hits;          // 今週の成長にはミス直前までのChainを使う
  run.maxChain = Math.max(run.maxChain || 0, peak);
  run.chain = missed ? 0 : peak;
  return { prev, peak, hits, broken: missed };
}
// おまかせ練習: 1球ごとの成功率（監督の練習難易度で下がる）
// from: 何球目から判定するか（0〜2）
function autoAttempt(diff, from = 0) {
  const rates = [0.95, 0.88, 0.72].slice(from).map(r => r - (diff - 1) * 0.05);
  let hits = 0;
  for (const r of rates) { if (!chance(r)) return { hits, missed: true }; hits++; }
  return { hits, missed: false };
}

// chainN: 今週の練習に使うChain数
function applyPractice(run, meta, practiceId, chainN) {
  const pr = PRACTICES.find(x => x.id === practiceId);
  const coach = coachOf(run);
  const report = { practice: pr, chain: chainN, gains: [], traits: [], breaks: [] };
  const chainMul = chainMultiplier(chainN);
  const moodGuard = run.players.some(p => p.traits.includes('mood'));
  const moodBad = run.players.some(p => p.traits.includes('mood_bad'));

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
    let total = 0;
    const mk = mainKeys(p);
    for (const [k0, w0] of Object.entries(pr.gains)) {
      const k = k0;
      if (!(k in p.s)) continue;
      // メインでない側の能力は伸びにくい（二刀流はほぼ同じ）
      const w = w0 * (mk.includes(k) ? 1 : p.subGrow);
      const g = 1.45 * w * coach.teach * p.grow * condMul * awakeMul * chainMul * rnd(0.7, 1.3);
      if (p.s[k] + g <= p.cap[k]) {
        p.s[k] += g; total += g;
      } else {
        // 限界を超える「突破」: 突破力に比例、能力が高いほど伸びにくい
        const room = Math.max(0, p.cap[k] - p.s[k]);
        p.s[k] += room; total += room;
        if (p.cap[k] < STAT_MAX) {
          const br = p.brk * 0.5 * w * (60 / Math.max(60, p.cap[k])) * chainMul * (p.awake > 0 ? 2 : 1) * rnd(0.5, 1.2);
          p.cap[k] = Math.min(STAT_MAX, p.cap[k] + br);
          p.s[k] = Math.min(p.cap[k], p.s[k] + br * 0.6);
          total += br * 0.6;
          if (br > 0.8) report.breaks.push(p.uid);
        }
      }
    }
    // 守備・走塁練習では、いま守っているポジションの適性が少しずつ上がる（コンバート）
    if (pr.id === 'def' && run.order) {
      const slot = run.order.find(s => s.uid === p.uid && s.pos !== '投');
      if (slot && p.apt[slot.pos] < 100) {
        const up = (p.apt[slot.pos] < 60 ? 1.6 : 0.8) * chainMul * rnd(0.7, 1.3);
        p.apt[slot.pos] = Math.min(100, p.apt[slot.pos] + up);
      }
    }
    if (total > 0) report.gains.push({ uid: p.uid, total });
    // 特殊能力の習得
    if (chance(0.012 * p.grow * chainMul * (p.awake > 0 ? 2 : 1))) {
      const k = addRandomTrait(p, true);
      if (k) report.traits.push({ uid: p.uid, k });
    }
    // すりへり
    p.tsuya -= p.wear * pr.wear * rnd(0.8, 1.2);
    if (p.tsuya <= 0) { p.tsuya = 0; p.worn = true; report.traits.push({ uid: p.uid, worn: true }); }
    // 調子の変動
    const swing = moodGuard ? 0.12 : moodBad ? 0.35 : 0.22;
    if (chance(swing)) p.cond = clamp(p.cond + (chance(0.5) ? 1 : -1), -2, 2);
  }
  return report;
}

// 週の終わりの処理: 覚醒判定、P収入など
function endOfWeek(run) {
  const notes = [];
  for (const p of run.players) {
    if (p.awake > 0) { p.awake--; continue; }
    if (p.worn) continue;
    const base = 0.004 + Math.min(0.01, p.tenure * 0.0002);
    const rate = p.awakeCount > 0 ? base * 0.25 : base;
    if (chance(rate)) { p.awake = 4; p.awakeCount++; notes.push(`${p.icon}${p.name} が覚醒した！ しばらく急成長する！`); }
  }
  run.P += 8 + Math.floor(run.pop / 6);
  return notes;
}

// ---------- 選手の強化（Pを使う） ----------
const maintainCost = p => 15 + p.wear * 12;
function maintain(run, p) {
  const c = maintainCost(p);
  if (p.worn || run.P < c) return false;
  run.P -= c; p.tsuya = 100; return true;
}
const limitBreakCost = (p, k) => Math.round(30 + Math.max(0, p.cap[k] - 50) * 2.2);
function limitBreak(run, p, k) {
  const c = limitBreakCost(p, k);
  if (run.P < c || p.cap[k] >= STAT_MAX) return false;
  run.P -= c; p.cap[k] = Math.min(STAT_MAX, p.cap[k] + 5); return true;
}
function useItem(run, meta, itemId, p) {
  const item = ITEMS.find(i => i.id === itemId);
  if (meta.stars < item.cost) return { ok: false, msg: 'スターが足りません' };
  let msg = '';
  if (itemId === 'notebook') {
    for (const k of mainKeys(p)) { p.s[k] = Math.min(STAT_MAX, p.s[k] + 4); p.cap[k] = Math.max(p.cap[k], p.s[k]); }
    const k = addRandomTrait(p, true);
    msg = `${p.name} の全能力+4` + (k ? `、「${TRAITS[k].name}」を習得！` : '');
  } else if (itemId === 'fix') {
    const k = removeBadTrait(p);
    if (!k) return { ok: false, msg: '悪い特殊能力がありません' };
    msg = `${p.name} の「${TRAITS[k].name}」を消した！`;
  } else if (itemId === 'polish') {
    if (p.worn) return { ok: false, msg: 'ボロボロの選手には効果がありません' };
    p.tsuya = 100; p.cond = 2; msg = `${p.name} はピカピカ＆絶好調になった！`;
  }
  meta.stars -= item.cost; run.usedItems++;
  return { ok: true, msg };
}

// ---------- イベント ----------
// 各イベント: { rarity: 'normal'|'rare'|'gold', w: 重み, make(run) -> {title,text, effect?, choices?} }
// effect/choicesのapply は run を変更して結果メッセージを返す
const EVENTS = [
  {
    rarity: 'normal', w: 10, make: run => {
      const p = pick(run.players.filter(x => !x.worn)); if (!p) return null;
      const k = pick(mainKeys(p));
      return { title: '自主練習', text: `${p.icon}${p.name} が練習後も残って${STAT_LABEL[k]}を磨いていた。`, apply: () => { p.s[k] = Math.min(p.cap[k], p.s[k] + 3); return `${p.name} の${STAT_LABEL[k]}が上がった！`; } };
    }
  },
  {
    rarity: 'normal', w: 8, make: run => ({
      title: 'OBの差し入れ', text: '卒業生が差し入れを持ってきてくれた。', apply: () => { run.P += 30; return 'Pを30手に入れた！'; }
    })
  },
  {
    rarity: 'normal', w: 6, make: run => ({
      title: '雨の日', text: '雨でグラウンドが使えない。部室でゆっくり過ごした。', apply: () => { run.players.forEach(p => p.cond = clamp(p.cond + (chance(0.5) ? 1 : 0), -2, 2)); return 'みんな少しリフレッシュした。'; }
    })
  },
  {
    rarity: 'normal', w: 6, make: run => {
      const ps = shuffle(run.players).slice(0, 2); if (ps.length < 2) return null;
      return { title: 'ケンカ', text: `${ps[0].name} と ${ps[1].name} がどっちが長持ちするかで言い争いになった。`, apply: () => { ps.forEach(p => p.cond = clamp(p.cond - 1, -2, 2)); return '2人とも調子が下がった……'; } };
    }
  },
  {
    rarity: 'normal', w: 6, make: run => {
      const p = pick(run.players);
      return {
        title: '居残り特訓の誘い', text: `${p.icon}${p.name}「もっと練習したいです！」`, choices: [
          { label: '付き合う（能力↑ ツヤ↓）', apply: () => { for (const k of mainKeys(p)) p.s[k] = Math.min(p.cap[k], p.s[k] + 1.5); p.tsuya = Math.max(1, p.tsuya - 10); return `${p.name} の全能力が少し上がった。ツヤが少し減った。`; } },
          { label: '休ませる（調子↑）', apply: () => { p.cond = clamp(p.cond + 1, -2, 2); return `${p.name} の調子が上がった。`; } },
        ]
      };
    }
  },
  {
    rarity: 'normal', w: 5, make: run => {
      const p = pick(run.players.filter(x => !x.worn)); if (!p) return null;
      return { title: 'ちょっとしたケガ', text: `${p.icon}${p.name} が練習中に角をぶつけてしまった。`, apply: () => { p.cond = -2; p.tsuya = Math.max(1, p.tsuya - 8); return `${p.name} は絶不調になった……`; } };
    }
  },
  {
    rarity: 'normal', w: 5, make: run => ({
      title: '大掃除', text: '部室を大掃除した。みんなホコリが取れてスッキリ！', apply: () => { run.players.forEach(p => { if (!p.worn) p.tsuya = Math.min(100, p.tsuya + 8); }); return '全員のツヤが少し回復した。'; }
    })
  },
  {
    rarity: 'normal', w: 5, make: run => {
      const p = pick(run.players);
      return { title: '悪いクセ', text: `${p.icon}${p.name} のフォームが崩れてきている気がする……`, apply: () => { const k = chance(0.6) ? addRandomTrait(p, false) : null; return k ? `${p.name} は「${TRAITS[k].name}」になってしまった……` : 'なんとか持ち直したようだ。'; } };
    }
  },
  {
    rarity: 'normal', w: 6, make: run => ({
      title: '練習試合', text: '近くの高校から練習試合の申し込みがあった。', choices: [
        { label: '受ける', apply: () => { const win = chance(clamp(teamPower(run) / 3000, 0.2, 0.85)); if (win) { run.P += 40; run.pop = Math.min(100, run.pop + 2); run.players.forEach(p => { if (!p.worn) { const k = pick(mainKeys(p)); p.s[k] = Math.min(p.cap[k], p.s[k] + 1); } }); return '勝利！ Pを40獲得、人気と能力が少し上がった！'; } run.players.forEach(p => p.cond = clamp(p.cond - (chance(0.4) ? 1 : 0), -2, 2)); return '負けてしまった……調子を落とした選手がいる。'; } },
        { label: '断る', apply: () => '今週は練習に集中することにした。' },
      ]
    })
  },
  {
    rarity: 'rare', w: 4, make: run => {
      const p = pick(run.players.filter(x => !x.worn)); if (!p) return null;
      return { title: 'ひらめき', text: `${p.icon}${p.name} が何かをつかんだようだ！`, apply: () => { const k = addRandomTrait(p, true); return k ? `${p.name} は「${TRAITS[k].name}」を習得した！` : `${p.name} の調子が上がった！`; } };
    }
  },
  {
    rarity: 'rare', w: 4, make: run => {
      const p = run.players.find(x => x.traits.some(k => !TRAITS[k].good)); if (!p) return null;
      return { title: 'スランプ脱出', text: `${p.icon}${p.name} が悩みを乗り越えた！`, apply: () => { const k = removeBadTrait(p); return `${p.name} の「${TRAITS[k].name}」が消えた！`; } };
    }
  },
  {
    rarity: 'rare', w: 4, make: run => ({
      title: '文房具店のセール', text: '駅前の文房具店でメンテナンス用品のセールをやっている。', choices: [
        { label: '50Pで買う（全員ツヤ+20）', apply: () => { if (run.P < 50) return 'Pが足りなかった……'; run.P -= 50; run.players.forEach(p => { if (!p.worn) p.tsuya = Math.min(100, p.tsuya + 20); }); return '全員のツヤが回復した！'; } },
        { label: '買わない', apply: () => '今回は見送った。' },
      ]
    })
  },
  {
    rarity: 'rare', w: 3, make: run => ({
      title: '新聞の取材', text: '地元の新聞が野球部を取材しに来た！', apply: () => { run.pop = Math.min(100, run.pop + 8); return '人気が8上がった！ 有望な新入生が来やすくなる。'; }
    })
  },
  {
    rarity: 'rare', w: 3, make: run => {
      const p = pick(run.players);
      return {
        title: '消えた選手', text: `${p.icon}${p.name} が筆箱の奥に落ちて行方不明に！`, choices: [
          { label: '30Pかけて大捜索', apply: () => { if (run.P < 30) { for (const k of mainKeys(p)) p.s[k] = Math.max(5, p.s[k] - 3); return 'Pが足りず捜索できなかった。見つかったが、能力が下がってしまった……'; } run.P -= 30; return `無事に${p.name}を見つけた！`; } },
          { label: '自力で戻るのを待つ', apply: () => { if (chance(0.5)) return `${p.name} は自力で戻ってきた！`; for (const k of mainKeys(p)) p.s[k] = Math.max(5, p.s[k] - 3); return `${p.name} は戻ってきたが、能力が下がってしまった……`; } },
        ]
      };
    }
  },
  {
    rarity: 'gold', w: 1.5, make: run => {
      const p = pick(run.players.filter(x => !x.worn && x.awake === 0)); if (!p) return null;
      return { title: '覚醒の予感', text: `${p.icon}${p.name} の芯が光り輝いている……！`, apply: () => { p.awake = 4; p.awakeCount++; return `${p.name} が覚醒した！ 4週間、急成長する！`; } };
    }
  },
  {
    rarity: 'gold', w: 1.2, make: run => ({
      title: '伝説のOB来校', text: 'かつて全国を制した伝説のOBが指導に来てくれた！', apply: () => { run.players.forEach(p => { if (p.worn) return; for (const k of mainKeys(p)) p.s[k] = Math.min(p.cap[k], p.s[k] + 2); }); return '全員の全能力が上がった！'; }
    })
  },
  {
    rarity: 'gold', w: 1, make: run => {
      const p = pick(run.players.filter(x => !x.worn)); if (!p) return null;
      return { title: '限界の先へ', text: `${p.icon}${p.name} が壁を越えた！`, apply: () => { for (const k of mainKeys(p)) p.cap[k] = Math.min(STAT_MAX, p.cap[k] + 4); return `${p.name} の全能力の限界が+4された！`; } };
    }
  },
];

function rollEvent(run) {
  if (!chance(0.75)) return null;
  const luck = 1 + run.pop / 200;
  const weighted = EVENTS.map(e => ({ e, w: e.w * (e.rarity === 'normal' ? 1 : luck) }));
  for (let tries = 0; tries < 5; tries++) {
    let r = Math.random() * weighted.reduce((a, x) => a + x.w, 0);
    for (const x of weighted) {
      r -= x.w;
      if (r <= 0) { const ev = x.e.make(run); if (ev) { ev.rarity = x.e.rarity; return ev; } break; }
    }
  }
  return null;
}

// ---------- 試合シミュレーション ----------
function buildMyTeam(run) {
  // オーダー通りの打順で、投手も自分の打撃能力で打つ（二刀流が活きる）
  const ord = orderPlayers(run);
  const toPit = p => ({
    name: p.name, icon: p.icon,
    velo: effStat(run, p, 'velo'), ctrl: effStat(run, p, 'ctrl'), stam: effStat(run, p, 'stam'), brk: effStat(run, p, 'brk'),
    traits: p.traits,
  });
  const order = ord.map(({ p, pos }) => ({
    name: p.name, icon: p.icon, pos,
    meet: effStat(run, p, 'meet'), power: effStat(run, p, 'power'), speed: effStat(run, p, 'speed'),
    field: effStat(run, p, 'field') * (pos === '投' ? 1 : aptFactor(p.apt[pos])),
    traits: p.traits,
  }));
  while (order.length < 9) order.push({ name: '助っ人', icon: '👤', pos: '右', meet: 20, power: 20, speed: 20, field: 12, traits: [] });
  // 守備力: ポジションの重要度で重み付けした平均（適性が低いと下がる）
  let ws = 0, wsum = 0;
  for (const b of order) { if (b.pos === '投') continue; const w = POS_WEIGHT[b.pos] || 1; ws += b.field * w; wsum += w; }
  const def = ws / Math.max(1, wsum) + order.filter(b => b.traits.includes('wall')).length * 3 - order.filter(b => b.traits.includes('error')).length * 3;
  const starter = ord.find(x => x.pos === '投');
  const pit = (starter ? [starter.p] : []).concat(relievers(run)).map(toPit);
  if (!pit.length) pit.push({ name: '助っ人(緊急登板)', icon: '👤', velo: 20, ctrl: 20, stam: 20, brk: 15, traits: [] });
  const spirit = run.players.reduce((a, p) => a + p.spirit, 0) / Math.max(1, run.players.length);
  return { name: 'わが校', mine: true, order, pitchers: pit, spirit, def };
}

function buildRivalTeam(name, level) {
  const order = [];
  for (let i = 0; i < 8; i++) {
    const v = () => clamp(level + rnd(-12, 12), 10, 110);
    const traits = [];
    if (chance(0.15 + level / 400)) traits.push(pick(['chance', 'slugger', 'speedster', 'eye', 'clutch']));
    if (chance(0.12)) traits.push(pick(['k_man', 'error', 'chance_bad']));
    order.push({ name: `${i + 1}番`, icon: '🧢', meet: v(), power: v(), speed: v(), field: v(), traits });
  }
  const pv = () => clamp(level + rnd(-6, 10), 10, 115);
  const pitchers = [
    { name: 'エース', icon: '🧢', velo: pv(), ctrl: pv(), stam: pv(), brk: pv(), traits: chance(0.3) ? [pick(['heavy', 'kshot', 'pinch_p'])] : [] },
    { name: '2番手', icon: '🧢', velo: pv() - 8, ctrl: pv() - 8, stam: pv() - 8, brk: pv() - 8, traits: [] },
  ];
  order.push({ name: '投手', icon: '🧢', meet: 22, power: 22, speed: 25, field: 30, traits: [] });
  return { name, mine: false, order, pitchers, spirit: 40 + level / 3 };
}

function simulateGame(home, away) {
  // home は後攻
  const teams = [away, home];
  const state = teams.map(t => ({ bi: 0, pi: 0, bf: 0, runs: 0, hits: 0, line: [] }));
  const log = [];
  const def = t => {
    if (t.def !== undefined) return t.def;
    // 相手校は全員が本職ポジション（適性80相当）を守っている扱い
    const avg = t.order.reduce((a, b) => a + b.field, 0) / t.order.length * aptFactor(80);
    const wall = t.order.filter(b => b.traits.includes('wall')).length * 3;
    const err = t.order.filter(b => b.traits.includes('error')).length * 3;
    return avg + wall - err;
  };
  const defs = teams.map(def);

  function pitcherOf(side) {
    // side: 守備側のインデックス
    const st = state[side], t = teams[side];
    let p = t.pitchers[st.pi];
    const fatigue = (bf) => clamp(1 - Math.max(0, bf - p.stam * 0.32 * (p.traits.includes('iron') ? 1.25 : 1)) * 0.012, 0.6, 1);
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
    if (risp && b.traits.includes('chance')) meet += 10;
    if (risp && b.traits.includes('chance_bad')) meet -= 10;
    if (inning >= 7 && b.traits.includes('clutch')) { meet += 8; power += 8; }
    // 粘り: 終盤ビハインドでチームスピリットが効く
    const diff = state[batSide].runs - state[ds].runs;
    if (inning >= 7 && diff < 0) meet += bt.spirit / 12;
    let pEff = (p.velo * 0.35 + p.ctrl * 0.3 + p.brk * 0.35) * f;
    if (risp && p.traits.includes('pinch_p')) pEff += 8;

    let kP = 0.19 + (pEff - meet) * 0.0045;
    if (p.traits.includes('kshot')) kP += 0.05;
    if (p.traits.includes('nobi')) kP += 0.03;
    if (b.traits.includes('k_man')) kP += 0.06;
    if (b.traits.includes('eye')) kP -= 0.03;
    kP = clamp(kP, 0.04, 0.45);
    let bbP = 0.075 + (50 - p.ctrl * f) * 0.0018;
    if (p.traits.includes('wild')) bbP += 0.04;
    if (b.traits.includes('eye')) bbP += 0.03;
    if (b.traits.includes('leadoff') && bases.every(x => !x) && outs === 0) bbP += 0.03;
    bbP = clamp(bbP, 0.02, 0.2);
    const r = Math.random();
    if (r < kP) return { b, res: 'K' };
    if (r < kP + bbP) return { b, res: 'BB' };
    let hitP = 0.31 + (meet - pEff) * 0.0045 - (defs[ds] - 50) * 0.0022;
    if (b.traits.includes('speedster')) hitP += 0.02;
    if (b.traits.includes('leadoff') && bases.every(x => !x) && outs === 0) hitP += 0.03;
    hitP = clamp(hitP, 0.12, 0.55);
    if (Math.random() > hitP) return { b, res: 'OUT' };
    let hrP = 0.045 + (power - 50) * 0.0035 - (p.velo * f - 50) * 0.0008;
    if (b.traits.includes('slugger')) hrP += 0.05;
    if (p.traits.includes('heavy')) hrP -= 0.03;
    if (p.traits.includes('gopher')) hrP += 0.05;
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
      // 9回以降、後攻がリードしていたら裏は不要
      if (side === 1 && inning >= 9 && state[1].runs > state[0].runs) { state[1].line.push('x'); continue; }
      let outs = 0, bases = [null, null, null], runs = 0;
      const half = side === 0 ? '表' : '裏';
      while (outs < 3) {
        const { b, res } = plateAppearance(side, inning, bases, outs);
        const before = runs;
        const sp = b.speed + (b.traits.includes('speedster') ? 15 : 0);
        if (res === 'K') { outs++; }
        else if (res === 'OUT') {
          if (bases[2] && outs < 2 && chance(0.35)) { runs++; bases[2] = null; outs++; }
          else if (bases[0] && outs < 2 && chance(0.14 - (sp - 50) * 0.002)) { outs += 2; bases[0] = null; }
          else { outs++; if (outs < 3 && bases[1] && !bases[2] && chance(0.3)) { bases[2] = bases[1]; bases[1] = null; } }
        }
        else if (res === 'BB') {
          if (bases[0]) { if (bases[1]) { if (bases[2]) runs++; bases[2] = bases[1]; } bases[1] = bases[0]; }
          bases[0] = b;
        }
        else if (res === '1B') {
          if (bases[2]) { runs++; bases[2] = null; }
          if (bases[1]) { if (chance(0.55 + (bases[1].speed - 50) * 0.006)) runs++; else bases[2] = bases[1]; bases[1] = null; }
          if (bases[0]) { if (!bases[2] && chance(0.25)) bases[2] = bases[0]; else bases[1] = bases[0]; }
          bases[0] = b;
        }
        else if (res === '2B') {
          if (bases[2]) runs++; if (bases[1]) runs++;
          bases[2] = null; bases[1] = null;
          if (bases[0]) { if (chance(0.4 + (bases[0].speed - 50) * 0.006)) runs++; else bases[2] = bases[0]; bases[0] = null; }
          bases[1] = b;
        }
        else if (res === '3B') { runs += bases.filter(Boolean).length; bases = [null, null, b]; }
        else if (res === 'HR') { runs += bases.filter(Boolean).length + 1; bases = [null, null, null]; }
        if (res !== 'K' && res !== 'OUT' && res !== 'BB') state[side].hits++;
        const scored = runs - before;
        const t = teams[side];
        if (res === 'HR') log.push({ type: 'hr', mine: t.mine, text: `${inning}回${half} ${t.name}・${b.icon}${b.name} の${scored >= 4 ? '満塁' : scored > 1 ? scored + 'ラン' : 'ソロ'}ホームラン！` });
        else if (scored > 0) {
          const how = { '1B': 'タイムリーヒット', '2B': 'タイムリーツーベース', '3B': 'タイムリースリーベース', 'BB': '押し出し四球', 'OUT': '犠牲フライ' }[res];
          log.push({ type: 'run', mine: t.mine, text: `${inning}回${half} ${t.name}・${b.icon}${b.name} の${how}で${scored}点！` });
        }
        // サヨナラ
        if (side === 1 && inning >= 9 && state[1].runs + runs > state[0].runs) {
          log.push({ type: 'walkoff', mine: teams[1].mine, text: `サヨナラ！ ${teams[1].name} の勝利！` });
          break;
        }
      }
      state[side].runs += runs;
      state[side].line.push(runs);
    }
    if (inning >= 9 && state[0].runs !== state[1].runs) break;
  }
  let winner;
  if (state[0].runs === state[1].runs) {
    // 延長でも決着がつかない場合はチームスピリットで抽選
    const pHome = home.spirit / (home.spirit + away.spirit);
    winner = chance(pHome) ? 1 : 0;
    log.push({ type: 'tie', text: `延長${MAX_INN}回でも決着つかず……抽選の結果、${teams[winner].name} が勝ち上がり！` });
  } else winner = state[1].runs > state[0].runs ? 1 : 0;
  return {
    away: { name: away.name, line: state[0].line, runs: state[0].runs, hits: state[0].hits, mine: away.mine },
    home: { name: home.name, line: state[1].line, runs: state[1].runs, hits: state[1].hits, mine: home.mine },
    winnerMine: teams[winner].mine, log,
  };
}

// ---------- 大会 ----------
function rivalLevel(run, tIndex, round) {
  const school = SCHOOL_TYPES.find(s => s.id === run.school);
  let lv = 35 + tIndex * 8 + round * 4.5;
  if (school.id === 'weak') lv += 2;
  if (school.id === 'strong') lv += 3;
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
  const mineHome = chance(0.5);
  const g = mineHome ? simulateGame(mine, rival) : simulateGame(rival, mine);
  g.round = ROUND_NAMES[tour.round];
  g.rivalLevel = Math.round(lv);
  tour.games.push(g);
  if (g.winnerMine) {
    run.gameWins++; run.P += 25 + tour.round * 10; run.pop = Math.min(100, run.pop + 2);
    tour.round++;
    if (tour.round >= ROUND_NAMES.length) { tour.over = true; tour.won = true; run.titles++; run.P += 150; run.pop = Math.min(100, run.pop + 10); }
  } else {
    tour.over = true; run.pop = Math.max(0, run.pop - 3);
  }
  // 試合で調子が動く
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
// 戻り値: 次に起きること { kind: 'tournament' | 'graduation' | 'recruit' | 'final' | 'none', data }
function advanceWeek(run, meta) {
  const t = TOURNAMENTS[run.tIndex];
  // 大会が終わった直後の処理
  run.week++;
  if (run.year === 3 && run.tIndex >= TOURNAMENTS.length) return { kind: 'final' };
  if (run.week > WEEKS_PER_YEAR) {
    run.year++; run.week = 1;
    run.players.forEach(p => p.grade++);
    startRecruit(run, meta);
    return { kind: 'recruit' };
  }
  if (t && t.year === run.year && t.week === run.week) {
    startTournament(run);
    return { kind: 'tournament' };
  }
  return { kind: 'none' };
}
// 夏の大会の後に3年生が引退
// 戻り値: { leaving: 引退した選手, added: 人数不足で自動入部した選手 }
function graduate(run, meta) {
  const leaving = run.players.filter(p => p.grade >= 3);
  run.players = run.players.filter(p => p.grade < 3);
  // 引退した選手も周回の最後にドラフト登録できるよう記録しておく
  run.alumni = (run.alumni || []).concat(leaving);
  const added = autoFill(run, meta);
  return { leaving, added };
}

// ---------- ドラフト登録（周回をまたいだ引き継ぎ） ----------
const draftSlots = rank => ({ S: 3, A: 2 }[rank] || 1);
// 登録候補: 最後のチーム＋途中で引退した選手（同じ選手は能力の高い方）
function draftCandidates(run) {
  const best = {};
  for (const p of run.players.concat(run.alumni || [])) {
    if (!best[p.tid] || overall(p) > overall(best[p.tid])) best[p.tid] = p;
  }
  return Object.values(best).sort((a, b) => overall(b) - overall(a));
}
function registerDraft(meta, p) {
  const old = meta.draft[p.tid];
  meta.draft[p.tid] = { traits: p.traits.slice(), gen: (old ? old.gen : 0) + 1, ovr: Math.round(overall(p)), run: meta.runs };
  saveMeta(meta);
  return meta.draft[p.tid];
}

// ---------- 最終評価 ----------
function finalScore(run) {
  const tp = teamPower(run);
  const best = run.players.slice().sort((a, b) => overall(b) - overall(a))[0];
  const bo = best ? overall(best) : 0;
  let draft = 0, draftText = '指名なし';
  if (bo >= 88) { draft = 1500; draftText = 'ドラフト1位指名！'; }
  else if (bo >= 80) { draft = 1000; draftText = 'ドラフト上位指名！'; }
  else if (bo >= 72) { draft = 500; draftText = 'ドラフト下位指名'; }
  else if (bo >= 65) { draft = 200; draftText = '育成指名'; }
  const parts = [
    { label: `優勝 ${run.titles}回`, v: run.titles * 1000 },
    { label: `大会通算 ${run.gameWins}勝`, v: run.gameWins * 40 },
    { label: `最終チーム力 ${tp}`, v: tp },
    { label: best ? `${best.icon}${best.name}：${draftText}` : draftText, v: draft },
  ];
  const total = parts.reduce((a, x) => a + x.v, 0);
  const rank = total >= 9000 ? 'S' : total >= 7000 ? 'A' : total >= 5000 ? 'B' : total >= 3500 ? 'C' : 'D';
  const school = SCHOOL_TYPES.find(s => s.id === run.school);
  const baseStars = { S: 200, A: 130, B: 90, C: 60, D: 40 }[rank];
  const stars = Math.round(baseStars * school.starMult);
  return { parts, total, rank, stars, teamPower: tp };
}
function completeRun(run, meta) {
  const fs = finalScore(run);
  const before = meta.runs;
  meta.runs++;
  meta.stars += fs.stars;
  const isBest = fs.total > meta.best;
  if (isBest) meta.best = fs.total;
  meta.history.unshift({ no: meta.runs, school: run.school, total: fs.total, rank: fs.rank, titles: run.titles, date: new Date().toISOString().slice(0, 10) });
  meta.history = meta.history.slice(0, 50);
  activeCompats(run).forEach(c => { meta.compats[compatKey(c)] = true; });
  const unlocks = UNLOCK_MESSAGES.filter(u => u.runs > before && u.runs <= meta.runs).map(u => u.text);
  // ドラフト登録待ち（登録が終わるまでメタに保持し、途中でブラウザを閉じても失われないようにする）
  meta.pendingDraft = { slots: draftSlots(fs.rank), rank: fs.rank, cands: draftCandidates(run).slice(0, 12), chosen: [] };
  saveMeta(meta);
  clearRun();
  return Object.assign(fs, { isBest, unlocks });
}

// Node でのテスト用
if (typeof module !== 'undefined') {
  module.exports = { newRun, applyPractice, endOfWeek, rollEvent, advanceWeek, graduate, startTournament, playTournamentGame, finishTournament, finishRecruit, recruitValid, teamPower, overall, finalScore, completeRun, defaultMeta, simulateGame, buildMyTeam, buildRivalTeam, doScout };
}
