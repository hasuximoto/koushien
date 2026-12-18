// ===== ぶんぐナイン ゲームデータ =====
// ゲームのバージョン（更新したら上げる。タイトル画面に表示）
const GAME_VERSION = '0.0.16';
// 選手テンプレート: [id, 名前, アイコン, 役割(P/F), 守備位置, ティア(1-4), 能力a,b,c,d, 成長力, 突破力, すりへりやすさ(1-4), 特殊能力[], 解放周回]
// 野手(F)の能力: ミート, パワー, 走力, 守備 / 投手(P)の能力: 球速, コントロール, スタミナ, 変化球
const PLAYER_TEMPLATES_RAW = [
  // --- 初期から登場 ---
  ['pencil', 'えんぴつ', '✏️', 'F', '二', 1, 34, 26, 36, 34, 1.15, 0.9, 3, [], 0],
  ['eraser', 'けしゴム', '🧽', 'F', '捕', 1, 28, 30, 22, 38, 1.0, 1.0, 3, [], 0],
  ['ruler', 'じょうぎ', '📏', 'F', '一', 1, 32, 34, 24, 30, 1.0, 1.0, 1, [], 0],
  ['triangle', 'さんかくじょうぎ', '📐', 'F', '三', 1, 30, 32, 28, 32, 1.0, 1.0, 1, [], 0],
  ['clip', 'クリップ', '📎', 'F', '遊', 1, 30, 22, 38, 36, 1.05, 0.9, 2, [], 0],
  ['pin', 'がびょう', '📌', 'F', '中', 1, 28, 30, 40, 30, 1.0, 0.9, 2, [], 0],
  ['note', 'ノート', '📒', 'F', '左', 1, 32, 30, 28, 28, 1.1, 0.9, 3, [], 0],
  ['tag', 'ふせん', '🏷️', 'F', '右', 1, 34, 22, 34, 30, 1.0, 1.1, 4, [], 0],
  ['bookmark', 'しおり', '🔖', 'F', '二', 1, 34, 20, 34, 34, 1.0, 1.0, 2, [], 0],
  ['folder', 'ファイル', '📁', 'F', '一', 1, 28, 36, 20, 30, 0.95, 1.1, 2, [], 0],
  ['safetypin', 'あんぜんピン', '🧷', 'F', '遊', 1, 26, 24, 34, 40, 1.0, 1.0, 2, [], 0],
  ['card', 'たんごカード', '📇', 'F', '左', 1, 36, 24, 30, 26, 1.05, 1.0, 3, [], 0],
  ['crayon', 'クレヨン', '🖍️', 'P', '投', 1, 34, 30, 36, 28, 1.1, 0.9, 4, [], 0],
  ['pen', 'ボールペン', '🖊️', 'P', '投', 1, 36, 32, 30, 28, 1.0, 1.0, 2, [], 0],
  ['memo', 'メモちょう', '🗒️', 'P', '投', 1, 30, 36, 32, 30, 1.0, 1.0, 3, [], 0],
  ['calendar', 'カレンダー', '🗓️', 'P', '投', 1, 32, 30, 40, 26, 0.95, 1.05, 1, [], 0],
  ['scissors', 'はさみ', '✂️', 'F', '三', 2, 36, 40, 28, 36, 1.0, 1.1, 2, ['slugger'], 0],
  ['abacus', 'そろばん', '🧮', 'F', '捕', 2, 40, 30, 26, 42, 1.0, 1.0, 1, ['eye'], 0],
  ['stamp', 'ハンコ', '🔏', 'F', '一', 2, 34, 44, 22, 32, 0.95, 1.15, 2, ['slugger', 'k_man'], 0],
  ['brush', 'ふで', '🖌️', 'P', '投', 2, 34, 42, 34, 40, 1.05, 1.0, 3, ['nobi'], 0],
  // --- 周回で解放 ---
  ['sharpener', 'えんぴつけずり', '🗜️', 'F', '中', 2, 38, 34, 42, 36, 1.1, 1.0, 2, ['speedster'], 1],
  ['fountain', 'まんねんひつ', '🖋️', 'P', '投', 2, 42, 40, 36, 38, 1.0, 1.1, 2, ['heavy'], 1],
  ['palette', 'えのぐ', '🎨', 'F', '右', 2, 40, 38, 34, 30, 1.15, 1.0, 4, ['mood'], 2],
  ['compass', 'コンパス', '🧭', 'F', '遊', 2, 38, 30, 38, 46, 1.0, 1.05, 1, ['wall'], 2],
  ['glue', 'のり', '🧴', 'F', '二', 2, 40, 26, 36, 42, 1.1, 1.0, 3, ['chance'], 3],
  ['magnifier', 'むしめがね', '🔍', 'P', '投', 2, 36, 48, 34, 42, 1.0, 1.0, 2, ['pinch_p'], 3],
  ['clipboard', 'クリップボード', '📋', 'F', '捕', 3, 42, 40, 30, 50, 1.0, 1.1, 1, ['wall', 'eye'], 4],
  ['notebook', 'じゆうちょう', '📔', 'F', '左', 3, 46, 44, 38, 34, 1.15, 1.0, 3, ['chance'], 4],
  ['globe', 'ちきゅうぎ', '🌐', 'F', '一', 3, 40, 56, 22, 34, 0.95, 1.2, 1, ['slugger'], 5],
  ['pushpin', 'まちばり', '📍', 'P', '投', 3, 48, 38, 40, 44, 1.0, 1.1, 2, ['kshot'], 5],
  ['linkclip', 'れんけつクリップ', '🖇️', 'F', '中', 3, 44, 36, 52, 44, 1.05, 1.0, 2, ['speedster', 'leadoff'], 6],
  ['envelope', 'ふうとう', '✉️', 'P', '投', 3, 40, 50, 46, 40, 1.05, 1.0, 2, ['iron'], 6],
  ['books', 'ずかん', '📚', 'F', '三', 3, 48, 50, 30, 42, 1.0, 1.15, 1, ['clutch'], 7],
  ['postbox', 'ポスト', '📮', 'P', '投', 3, 54, 36, 48, 36, 1.0, 1.1, 1, ['heavy', 'wild'], 7],
  ['keyboard', 'キーボード', '⌨️', 'F', '二', 3, 52, 34, 46, 46, 1.1, 1.0, 2, ['leadoff', 'eye'], 8],
  ['printer', 'プリンター', '🖨️', 'F', '右', 3, 44, 58, 34, 38, 1.0, 1.1, 3, ['slugger', 'chance'], 9],
  ['scroll', 'まきもの', '📜', 'P', '投', 4, 52, 52, 50, 56, 1.05, 1.15, 2, ['kshot', 'pinch_p'], 10],
  ['inkstone', 'すずり', '🪨', 'F', '捕', 4, 50, 54, 30, 56, 1.0, 1.2, 1, ['wall', 'clutch'], 12],
  ['quill', 'はねペン', '🪶', 'P', '投', 4, 60, 46, 44, 54, 1.1, 1.1, 3, ['nobi', 'kshot'], 15],
  ['nib', 'つけペン', '✒️', 'P', '投', 3, 50, 44, 44, 46, 1.05, 1.1, 2, ['nobi'], 11],
  ['kakizome', 'かきぞめ', '📝', 'F', '右', 3, 46, 52, 40, 38, 1.05, 1.1, 3, ['slugger'], 13],
  ['trophy', 'でんせつのぶんちん', '🏆', 'F', '中', 4, 58, 58, 52, 54, 1.1, 1.2, 1, ['slugger', 'chance', 'speedster'], 20],
].concat(ROSTER_ROWS); // 追加分（新しい文房具・相手校の選手）は data_roster.js

// メインでない側の能力（二刀流・準二刀流）。[a,b,c,d, 種別]
// 投手メインなら野手能力(ミート,パワー,走力,守備)、野手メインなら投手能力(球速,コントロール,スタミナ,変化球)
// 指定のない選手は、メインでない側の能力が低め（自動生成）になる
const SUB_STATS = {
  crayon: [32, 30, 34, 26, '準二刀流'],
  brush: [34, 40, 30, 30, '準二刀流'],
  scissors: [38, 30, 34, 30, '準二刀流'],
  postbox: [30, 50, 26, 30, '準二刀流'],
  quill: [48, 40, 46, 40, '準二刀流'],
  nib: [46, 50, 40, 40, '二刀流'],
  kakizome: [52, 40, 44, 40, '二刀流'],
  trophy: [50, 50, 50, 50, '二刀流'],
  ...ROSTER_SUB,
};

// 守備位置（投手は別枠）
const POSITIONS = ['捕', '一', '二', '三', '遊', '左', '中', '右'];
const POS_NAME = { 投: 'ピッチャー', 捕: 'キャッチャー', 一: 'ファースト', 二: 'セカンド', 三: 'サード', 遊: 'ショート', 左: 'レフト', 中: 'センター', 右: 'ライト' };
const POS_GROUP = { 捕: 'C', 一: 'IF', 二: 'IF', 三: 'IF', 遊: 'IF', 左: 'OF', 中: 'OF', 右: 'OF' };
// 守備の重要度（チームの守備力を計算するときの重み）
const POS_WEIGHT = { 捕: 1.3, 一: 0.8, 二: 1.1, 三: 1.0, 遊: 1.25, 左: 0.85, 中: 1.15, 右: 0.9 };

// ---------- 能力の定義 ----------
// 基礎能力14種: 野手6種＋投手3種＋球種5種（球種は0なら「持っていない」）
const PITCH_KEYS = ['sl', 'cv', 'fk', 'sk', 'sh'];
const STAT_KEYS = {
  F: ['meet', 'power', 'speed', 'arm', 'field', 'catch'],
  P: ['velo', 'ctrl', 'stam'].concat(PITCH_KEYS),
};
const STAT_LABEL = {
  meet: 'ミート', power: 'パワー', speed: '走力', arm: '肩力', field: '守備力', catch: '捕球',
  velo: '球速', ctrl: 'コントロール', stam: 'スタミナ',
  sl: 'スライダー', cv: 'カーブ', fk: 'フォーク', sk: 'シンカー', sh: 'シュート',
};
// サブ能力7種（0〜100）
const SUB_KEYS = ['grow', 'awk', 'brk', 'stab', 'spirit', 'rot', 'luck'];
const SUB_LABEL = { grow: '成長力', awk: '覚醒力', brk: '突破力', stab: '安定感', spirit: 'チームスピリット', rot: 'くさりにくさ', luck: 'うん' };
const SUB_DESC = {
  grow: '練習での伸びやすさと特殊能力の覚えやすさ', awk: '覚醒のしやすさ', brk: '限界を超えて伸びる力。限界突破と守備適性アップのPも安くなる',
  stab: '調子の安定しやすさ', spirit: '試合終盤の粘り（主将は2倍でチームに効く）', rot: 'ツヤの減りにくさ', luck: 'レアイベントの起きやすさと、試合での運',
};

// 投手の球種（[得意な球種, 2つ目, 3つ目]）。値は テンプレートの「変化球」をもとに 得意>2つ目>3つ目 の順に割り振る
const PITCH_SET = {
  crayon: ['cv', 'sk'], pen: ['sl', 'cv'], memo: ['cv', 'fk'], calendar: ['sh', 'sl'], brush: ['cv', 'fk'],
  fountain: ['sl', 'sh'], magnifier: ['sl', 'cv'], pushpin: ['fk', 'sl'], envelope: ['sk', 'sh'], postbox: ['fk'],
  scroll: ['cv', 'sl', 'fk'], quill: ['sl', 'fk'], nib: ['sl', 'sh'],
  // 野手メインの二刀流・準二刀流
  scissors: ['sl'], kakizome: ['fk'], trophy: ['sl', 'cv'],
  ...ROSTER_PITCH,
};
// 守備位置ごとの肩力・捕球の傾向（野手の守備力からの差）
const ARM_BY_POS = { 捕: 4, 一: -6, 二: -2, 三: 6, 遊: 4, 左: -2, 中: 4, 右: 8 };
const CATCH_BY_POS = { 捕: 8, 一: 6, 二: 2, 三: 0, 遊: 2, 左: -2, 中: 0, 右: -2 };

function expandF(meet, power, speed, field, pos) {
  return { meet, power, speed, arm: field + (ARM_BY_POS[pos] || 0), field, catch: field + (CATCH_BY_POS[pos] || 0) };
}
function expandP(id, velo, ctrl, stam, brk) {
  const o = { velo, ctrl, stam, sl: 0, cv: 0, fk: 0, sk: 0, sh: 0 };
  (PITCH_SET[id] || ['sl']).forEach((k, i) => { o[k] = brk - i * 8; });
  return o;
}

const PLAYER_TEMPLATES = PLAYER_TEMPLATES_RAW.map(r => {
  const sub = SUB_STATS[r[0]];
  const F = r[3] === 'F', id = r[0];
  return {
    id, name: r[1], icon: iconTag(id) || r[2], role: r[3], pos: r[4], tier: r[5],
    base: F ? expandF(r[6], r[7], r[8], r[9], r[4]) : expandP(id, r[6], r[7], r[8], r[9]),
    // メインでない側の能力（二刀流・準二刀流のみ指定あり）
    sub: sub ? (F ? expandP(id, sub[0], sub[1], sub[2], sub[3]) : expandF(sub[0], sub[1], sub[2], sub[3], '中')) : null,
    style: sub ? sub[4] : null,
    grow: r[10], brk: r[11], wear: r[12], traits: r[13], unlock: r[14],
    school: r[15] || null, // 相手校の選手（その学校に勝った次の周回から入部できる）
  };
});

// 対戦校（分野ごとの13校。定義は data_roster.js の RIVAL_SCHOOL_DEFS）
const RIVAL_SCHOOLS = RIVAL_SCHOOL_DEFS.filter(s => !s.boss).map(s => s.name);
const CHAMPION_SCHOOL = RIVAL_SCHOOL_DEFS.find(s => s.boss).name;
const rivalDefByName = name => RIVAL_SCHOOL_DEFS.find(s => s.name === name) || null;

const SCHOOL_TYPES = [
  // plv: 練習レベルの初期値 / judge: 練習の判定（PERFECTゾーンの広さ倍率） / popMul: 人気の上がりやすさ
  // menus: 最初から使える練習（null なら全部）
  { id: 'normal', name: 'ふつうの高校', desc: '標準的な難易度。練習はひととおりそろっている', unlock: 0, startP: 150, pop: 30, tierBonus: 0, starMult: 1, plv: 1, judge: 1, popMul: 1, menus: null },
  { id: 'strong', name: '強豪校', desc: '有望な選手がそろい、練習レベルも高い。ただし判定は厳しく、人気も上がりにくい', unlock: 3, startP: 250, pop: 60, tierBonus: 1, starMult: 0.8, plv: 2, judge: 0.7, popMul: 0.6, menus: null },
  { id: 'weak', name: '弱小校', desc: '選手もお金も練習メニューも足りない。判定は甘い。スターの報酬1.5倍', unlock: 5, startP: 60, pop: 10, tierBonus: -1, starMult: 1.5, plv: 1, judge: 1.4, popMul: 1.4, menus: ['suburi', 'dash', 'knock', 'pitching', 'running', 'rest'] },
];

// ===== 年間スケジュール =====
// 1年 = 4月1日〜翌3月31日（day 0〜364）。ふだんは半月ごとに1ターン。大会中は試合の日ごとに1ターン（毎ターン練習してから試合）
// 3年目は夏が終わったら引退（周回終了）
const MONTH_DAYS = [30, 31, 30, 31, 31, 30, 31, 30, 31, 31, 28, 31]; // 4月〜3月
const YEAR_DAYS = 365;
const TURN_DAYS = 15;
function dayOf(month, date) {
  const mi = (month + 8) % 12; // 4月→0
  let d = 0;
  for (let i = 0; i < mi; i++) d += MONTH_DAYS[i];
  return d + date - 1;
}
function dateOf(day) {
  let mi = 0;
  while (mi < 11 && day >= MONTH_DAYS[mi]) { day -= MONTH_DAYS[mi]; mi++; }
  return { m: ((mi + 3) % 12) + 1, d: day + 1 };
}
const dateLabel = day => { const x = dateOf(day); return `${x.m}月${x.d}日`; };
// 大会。entry: どうやって出場するか（auto=毎年、ほかは前の大会の結果しだい）
// lv: 相手の強さの上乗せ / step: 1回戦ごとの上がり幅 / national: 全国大会
const COMPS = {
  natsu: { name: '夏の地方大会', short: '夏の予選', icon: '🌻', rounds: ['1回戦', '2回戦', '3回戦', '準々決勝', '準決勝', '決勝'], dates: [[7, 6], [7, 10], [7, 14], [7, 18], [7, 22], [7, 26]], lv: -5, step: 3.6, title: '県大会優勝・甲子園出場！', reward: 300, pop: 8, pts: 60, titlePts: 500 },
  koshien: { name: '夏の甲子園', short: '甲子園', icon: '🏟️', rounds: ['1回戦', '2回戦', '3回戦', '準々決勝', '準決勝', '決勝'], dates: [[8, 8], [8, 11], [8, 14], [8, 17], [8, 20], [8, 22]], lv: 12, step: 2.6, national: true, title: '全国制覇！ 夏の甲子園優勝！', reward: 1200, pop: 20, pts: 220, titlePts: 2000 },
  aki: { name: '秋季県大会', short: '秋の県大会', icon: '🍁', rounds: ['準決勝', '決勝'], dates: [[9, 21], [9, 28]], lv: 9, step: 3.4, title: '秋季県大会優勝！', reward: 200, pop: 4, pts: 60, titlePts: 200 },
  chiku: { name: '秋季地区大会', short: '地区大会', icon: '🍂', rounds: ['準決勝', '決勝'], dates: [[10, 24], [10, 30]], lv: 13, step: 2.6, title: '地区大会優勝・神宮大会出場！', reward: 350, pop: 6, pts: 120, titlePts: 400 },
  jingu: { name: '明治神宮大会', short: '神宮大会', icon: '⛩️', rounds: ['準々決勝', '準決勝', '決勝'], dates: [[11, 15], [11, 18], [11, 20]], lv: 14, step: 2.4, national: true, title: '神宮大会優勝！ 秋の日本一！', reward: 800, pop: 12, pts: 160, titlePts: 1000 },
  senbatsu: { name: '春の選抜', short: '選抜', icon: '🌸', rounds: ['1回戦', '2回戦', '準々決勝', '準決勝', '決勝'], dates: [[3, 19], [3, 23], [3, 26], [3, 29], [3, 31]], lv: 12, step: 2.6, national: true, title: '春の選抜優勝！ 紫紺の優勝旗！', reward: 1000, pop: 18, pts: 200, titlePts: 1600 },
};
const COMP_ORDER = ['natsu', 'koshien', 'aki', 'chiku', 'jingu', 'senbatsu'];
const SENBATSU_ANNOUNCE = [1, 24]; // 選抜の出場校発表
// 大会の試合は2試合ずつ1ターンにまとめる（週の前半・後半に1試合ずつのイメージ）。round 番目の試合をするターンの日
const roundTurnDay = (id, round) => dayOf(...COMPS[id].dates[round - (round % 2)]);
// 1年のターン（練習する日）。勝ち負けに関係なく毎年同じで、練習回数は固定（年31回）。
// ふだんは半月ごと。大会期間中は2試合ごとに1ターン。負けて大会を去っても、その期間のターンは練習だけで進む
const TOUR_WINDOWS = [['natsu', 'koshien'], ['aki', 'aki'], ['chiku', 'jingu'], ['senbatsu', 'senbatsu']];
const TURN_DAYS_OF_YEAR = (() => {
  const set = new Set();
  const wins = TOUR_WINDOWS.map(([a, b]) => [dayOf(...COMPS[a].dates[0]), dayOf(...COMPS[b].dates[COMPS[b].dates.length - 1])]);
  for (let x = 0; x < YEAR_DAYS; x += TURN_DAYS) if (!wins.some(([s, e]) => x > s - 6 && x < e + 6)) set.add(x);
  for (const id of COMP_ORDER) COMPS[id].dates.forEach((_, i) => set.add(roundTurnDay(id, i)));
  return [...set].sort((a, b) => a - b);
})();

// 周回解放の告知
const UNLOCK_MESSAGES = [
  { runs: 1, text: '新選手「えんぴつけずり」「まんねんひつ」が登場！' },
  { runs: 2, text: '新選手「えのぐ」「コンパス」が登場！' },
  { runs: 3, text: '新選手「のり」「むしめがね」が登場！ 強豪校でスタートできるように！' },
  { runs: 4, text: '新選手「クリップボード」「じゆうちょう」が登場！ 伝説のスカウトと新しい監督が解放！' },
  { runs: 5, text: '新選手「ちきゅうぎ」「まちばり」が登場！ 弱小校でスタートできるように！' },
  { runs: 6, text: '新選手「れんけつクリップ」「ふうとう」が登場！' },
  { runs: 7, text: '新選手「ずかん」「ポスト」が登場！' },
  { runs: 8, text: '新選手「キーボード」が登場！ 鬼の朱肉監督が解放！' },
  { runs: 9, text: '新選手「プリンター」が登場！' },
  { runs: 10, text: '幻の投手「まきもの」が登場！' },
  { runs: 11, text: '二刀流「つけペン」が登場！' },
  { runs: 12, text: '伝説の捕手「すずり」が登場！' },
  { runs: 13, text: '二刀流スラッガー「かきぞめ」が登場！' },
  { runs: 15, text: '天才投手「はねペン」が登場！' },
  { runs: 20, text: '「でんせつのぶんちん」が登場……！' },
];

