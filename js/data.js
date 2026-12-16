// ===== ぶんぐナイン ゲームデータ =====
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
];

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
};

// 守備位置（投手は別枠）
const POSITIONS = ['捕', '一', '二', '三', '遊', '左', '中', '右'];
const POS_NAME = { 投: '投手', 捕: '捕手', 一: '一塁手', 二: '二塁手', 三: '三塁手', 遊: '遊撃手', 左: '左翼手', 中: '中堅手', 右: '右翼手' };
const POS_GROUP = { 捕: 'C', 一: 'IF', 二: 'IF', 三: 'IF', 遊: 'IF', 左: 'OF', 中: 'OF', 右: 'OF' };
// 守備の重要度（チームの守備力を計算するときの重み）
const POS_WEIGHT = { 捕: 1.3, 一: 0.8, 二: 1.1, 三: 1.0, 遊: 1.25, 左: 0.85, 中: 1.15, 右: 0.9 };

const PLAYER_TEMPLATES = PLAYER_TEMPLATES_RAW.map(r => ({
  id: r[0], name: r[1], icon: r[2], role: r[3], pos: r[4], tier: r[5],
  base: r[3] === 'F'
    ? { meet: r[6], power: r[7], speed: r[8], field: r[9] }
    : { velo: r[6], ctrl: r[7], stam: r[8], brk: r[9] },
  grow: r[10], brk: r[11], wear: r[12], traits: r[13], unlock: r[14],
  sub: SUB_STATS[r[0]] ? SUB_STATS[r[0]].slice(0, 4) : null,
  style: SUB_STATS[r[0]] ? SUB_STATS[r[0]][4] : null,
}));

const STAT_KEYS = { F: ['meet', 'power', 'speed', 'field'], P: ['velo', 'ctrl', 'stam', 'brk'] };
const STAT_LABEL = { meet: 'ミート', power: 'パワー', speed: '走力', field: '守備', velo: '球速', ctrl: 'コントロール', stam: 'スタミナ', brk: '変化球' };

// 特殊能力
const TRAITS = {
  // 野手・良い能力
  chance: { name: 'チャンス◎', good: true, role: 'F', desc: '得点圏で打力アップ' },
  slugger: { name: 'アーチスト', good: true, role: 'F', desc: 'ホームランが出やすい' },
  speedster: { name: '韋駄天', good: true, role: 'F', desc: '走塁と内野安打に強い' },
  wall: { name: '鉄壁', good: true, role: 'F', desc: 'チームの守備力アップ' },
  eye: { name: '選球眼', good: true, role: 'F', desc: '四球を選びやすく三振しにくい' },
  clutch: { name: '終盤の鬼', good: true, role: 'F', desc: '7回以降に打力アップ' },
  leadoff: { name: '切り込み隊長', good: true, role: 'F', desc: '先頭打者のとき出塁しやすい' },
  // 野手・悪い能力
  k_man: { name: '三振グセ', good: false, role: 'F', desc: '三振しやすい' },
  error: { name: 'うっかり', good: false, role: 'F', desc: 'チームの守備力ダウン' },
  chance_bad: { name: 'チャンス×', good: false, role: 'F', desc: '得点圏で打力ダウン' },
  // 投手・良い能力
  heavy: { name: '重い球', good: true, role: 'P', desc: '長打を打たれにくい' },
  kshot: { name: '奪三振', good: true, role: 'P', desc: '三振を取りやすい' },
  pinch_p: { name: 'ピンチ◎', good: true, role: 'P', desc: '得点圏で粘る' },
  iron: { name: '鉄腕', good: true, role: 'P', desc: 'スタミナが減りにくい' },
  nobi: { name: 'ノビ◎', good: true, role: 'P', desc: '空振りを奪いやすい' },
  // 投手・悪い能力
  gopher: { name: '一発病', good: false, role: 'P', desc: 'ホームランを打たれやすい' },
  wild: { name: 'ノーコン', good: false, role: 'P', desc: '四球を出しやすい' },
  // 共通
  mood: { name: 'ムードメーカー', good: true, role: '*', desc: 'チームの調子が落ちにくい' },
  mood_bad: { name: 'ムード×', good: false, role: '*', desc: 'チームの調子が落ちやすい' },
};

// 相性: [選手A, 選手B, 能力補正(マイナスは不仲), 名前]
const COMPATS = [
  ['pencil', 'eraser', 8, '書いて消して'],
  ['pencil', 'sharpener', 10, 'とがった絆'],
  ['ruler', 'triangle', 6, '製図コンビ'],
  ['triangle', 'compass', 7, '作図の達人'],
  ['glue', 'scissors', 7, '工作名人'],
  ['brush', 'inkstone', 12, '書道の心'],
  ['stamp', 'note', 5, 'ハンコ押し'],
  ['clip', 'linkclip', 8, 'つながる力'],
  ['clip', 'safetypin', -5, 'とめ具ライバル'],
  ['note', 'notebook', -4, '表紙で張り合う'],
  ['palette', 'brush', 9, '絵ごころ'],
  ['crayon', 'palette', 6, 'カラフル'],
  ['pen', 'fountain', 7, 'インク仲間'],
  ['memo', 'tag', 6, 'メモ魔'],
  ['calendar', 'memo', 5, '予定は完璧'],
  ['envelope', 'postbox', 10, 'お届けバッテリー'],
  ['globe', 'compass', 8, '世界を測る'],
  ['magnifier', 'books', 8, '調べ学習'],
  ['keyboard', 'printer', 9, '出力完了'],
  ['abacus', 'calendar', 6, '計算ずく'],
  ['quill', 'scroll', 12, 'いにしえの書'],
  ['bookmark', 'books', 7, 'ページの友'],
  ['card', 'pencil', 5, 'テスト前夜'],
  ['folder', 'clipboard', 6, '整理整頓'],
  ['pushpin', 'pin', -6, 'とがり争い'],
  ['eraser', 'printer', -5, '消せない印刷'],
  ['trophy', 'note', 10, '重しと紙'],
];

// 監督: 指導力(成長倍率), 練習難易度(ミニゲームの当たり判定の広さ 1=広い〜3=狭い)
const COACHES = [
  { id: 'c1', name: 'のんびり鉛筆監督', icon: '✏️', teach: 0.95, diff: 1, unlock: 0, desc: '練習はやさしいが伸びはそこそこ' },
  { id: 'c2', name: 'きっちり定規監督', icon: '📏', teach: 1.05, diff: 2, unlock: 0, desc: 'バランス型' },
  { id: 'c3', name: '熱血マーカー監督', icon: '🖍️', teach: 1.2, diff: 3, unlock: 0, desc: '練習は厳しいがよく伸びる' },
  { id: 'c4', name: '名伯楽まんねんひつ監督', icon: '🖋️', teach: 1.15, diff: 1, unlock: 4, desc: 'やさしく、よく伸ばす名将' },
  { id: 'c5', name: '鬼の朱肉監督', icon: '🔴', teach: 1.35, diff: 3, unlock: 8, desc: '最高の指導力、最高の難易度' },
];

// 対戦校の名前
const RIVAL_SCHOOLS = [
  '筆箱学園', '製図工業', '書道館', '印刷大附属', '学習帳高校', '画材実業', '紙問屋商業', '消しカス第一',
  '鉛筆山高校', '定規ヶ丘', '文鎮学院', '墨田インク', '方眼紙北', 'セロハン南', '朱肉商業', '原稿用紙学園',
  'ホッチキス工業', 'マーカー台', '黒板中央', 'チョーク学園', 'クレパス実業', '白紙高校',
];
const CHAMPION_SCHOOL = '王者・万年筆学院';

const SCHOOL_TYPES = [
  { id: 'normal', name: 'ふつうの高校', desc: '標準的な難易度', unlock: 0, startP: 150, pop: 30, tierBonus: 0, starMult: 1 },
  { id: 'strong', name: '強豪校', desc: '有望な選手がそろう。人気も高い', unlock: 3, startP: 250, pop: 60, tierBonus: 1, starMult: 0.8 },
  { id: 'weak', name: '弱小校', desc: '選手もお金も足りない。スターの報酬1.5倍', unlock: 5, startP: 60, pop: 10, tierBonus: -1, starMult: 1.5 },
];

// 年間スケジュール (1年=30週、3年目は14週の大会で終了)
const WEEKS_PER_YEAR = 30;
const TOURNAMENTS = [
  { year: 1, week: 14, name: '1年目 夏の大会' },
  { year: 1, week: 26, name: '1年目 秋の大会' },
  { year: 2, week: 14, name: '2年目 夏の大会' },
  { year: 2, week: 26, name: '2年目 秋の大会' },
  { year: 3, week: 14, name: '3年目 最後の夏' },
];
const ROUND_NAMES = ['1回戦', '2回戦', '準々決勝', '準決勝', '決勝'];

// 練習メニュー
const PRACTICES = [
  { id: 'bat', name: '打撃練習', icon: '🏏', gains: { meet: 1, power: 1 }, wear: 1, desc: 'ミート・パワー' },
  { id: 'def', name: '守備・走塁', icon: '🧤', gains: { speed: 1, field: 1 }, wear: 1, desc: '走力・守備' },
  { id: 'pit', name: '投球練習', icon: '⚾', gains: { velo: 1, ctrl: 1, brk: 1 }, wear: 1, desc: '球速・コントロール・変化球' },
  { id: 'run', name: '体力づくり', icon: '🏃', gains: { stam: 1.3, power: 0.5, speed: 0.5 }, wear: 1.4, desc: 'スタミナ中心（すりへりやすい）' },
  { id: 'rest', name: '休養', icon: '🛌', gains: {}, wear: 0, desc: '調子とツヤが回復' },
];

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

// スターで買えるアイテム(周回中に使う)
const ITEMS = [
  { id: 'notebook', name: 'ひらめきノート', icon: '💡', cost: 120, desc: '選手1人の全能力+4、良い特殊能力を1つ習得' },
  { id: 'fix', name: '修正テープ', icon: '🩹', cost: 60, desc: '選手1人の悪い特殊能力を1つ消す' },
  { id: 'polish', name: 'ピカピカクロス', icon: '✨', cost: 40, desc: '選手1人のツヤを全回復し、絶好調にする' },
];
