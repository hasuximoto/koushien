// ===== スタッフ（監督・マネージャー）と練習メニュー =====
// 能力ランクは G < F < E < D < C < B < A < S
const RANKS = ['G', 'F', 'E', 'D', 'C', 'B', 'A', 'S'];
const rankIdx = r => RANKS.indexOf(r);
// スタッフの「〇〇UP」がチーム全員のサブ能力に足す値
const STAFF_BONUS = [0, 3, 6, 9, 12, 16, 20, 26];

// ---------- 練習メニュー ----------
// cat: 種類 / gains: 伸びる能力と重み（サブ能力も可） / wear: ツヤの減り / apt: 守備適性も上がる / special: 特別練習（開放が必要）
// 'pitch' は「持っている球種（上位2つ）」を表す
const PRACTICES = [
  { id: 'suburi', name: '素振り', icon: '🏏', cat: '打撃', gains: { meet: 1, power: 0.6 }, wear: 1, desc: 'ミート・パワー' },
  { id: 'machine', name: 'マシン打撃', icon: '⚙️', cat: '打撃', gains: { meet: 1.4, speed: 0.2 }, wear: 1, desc: 'ミート中心' },
  { id: 'longtee', name: 'ロングティー', icon: '💥', cat: '打撃', gains: { power: 1.4 }, wear: 1.1, desc: 'パワー中心' },
  { id: 'dash', name: 'ダッシュ', icon: '💨', cat: '走塁', gains: { speed: 1.4 }, wear: 1.1, desc: '走力' },
  { id: 'knock', name: 'ノック', icon: '🧤', cat: '守備', gains: { field: 1.1, catch: 0.6 }, wear: 1, apt: true, desc: '守備力・捕球・守備適性' },
  { id: 'catching', name: 'キャッチング', icon: '🫴', cat: '守備', gains: { catch: 1.4, field: 0.4 }, wear: 0.9, apt: true, desc: '捕球・守備適性' },
  { id: 'throwing', name: '遠投', icon: '🎯', cat: '守備', gains: { arm: 1.4, velo: 0.3 }, wear: 1.1, desc: '肩力' },
  { id: 'pitching', name: '投げ込み', icon: '⚾', cat: '投球', gains: { ctrl: 1.1, velo: 0.6 }, wear: 1.1, desc: 'コントロール・球速' },
  { id: 'velotrain', name: '球速トレ', icon: '🔥', cat: '投球', gains: { velo: 1.4 }, wear: 1.2, desc: '球速中心' },
  { id: 'breaking', name: '変化球練習', icon: '🌀', cat: '投球', gains: { pitch: 1.3, ctrl: 0.3 }, wear: 1, learn: true, desc: '変化球（新しい球種を覚えることも）' },
  { id: 'running', name: '走り込み', icon: '🏃', cat: '体力', gains: { stam: 1.3, speed: 0.5 }, wear: 1.3, desc: 'スタミナ中心' },
  { id: 'weight', name: '筋トレ', icon: '🏋️', cat: '体力', gains: { power: 0.8, velo: 0.6, arm: 0.5 }, wear: 1.3, desc: 'パワー・球速・肩力' },
  { id: 'rest', name: '休養', icon: '🛌', cat: '休養', gains: {}, wear: 0, desc: '調子とツヤが回復' },
  // ---- 特別練習（監督の得意練習・マネージャーのイベント・レアイベントで開放） ----
  { id: 'hellknock', name: '地獄ノック', icon: '👹', cat: '特別', special: true, gains: { field: 2, catch: 1.2, arm: 1 }, wear: 2.2, apt: true, desc: '守備系が大きく伸びる（ツヤが大きく減る）' },
  { id: 'cliff', name: '崖登り', icon: '🧗', cat: '特別', special: true, gains: { stam: 1.6, power: 1, speed: 0.8 }, wear: 2, desc: '体力系が大きく伸びる（ツヤが大きく減る）' },
  { id: 'legendbat', name: '伝説の打撃指導', icon: '🌟', cat: '特別', special: true, gains: { meet: 1.6, power: 1.6, awk: 1 }, wear: 1.2, desc: 'ミート・パワー・覚醒力' },
  { id: 'legendpit', name: '伝説の投球指導', icon: '💫', cat: '特別', special: true, gains: { velo: 1.2, ctrl: 1.2, pitch: 1.2, awk: 1 }, wear: 1.2, learn: true, desc: '投手能力・覚醒力' },
  { id: 'zazen', name: '座禅', icon: '🧘', cat: '特別', special: true, gains: { stab: 2, spirit: 1.5, luck: 0.6 }, wear: 0.3, desc: '安定感・チームスピリット・うん（ツヤがほぼ減らない）' },
];
// 練習レベル: 経験値のしきい値（Lv1→2 に4回、…）。レベルごとに伸び×(1+0.12×(Lv-1))、獲得Pも増える
const PRACTICE_LV_XP = [0, 4, 10, 18, 28];
const PRACTICE_LV_MAX = 5;

// ---------- 監督 ----------
// diff: 練習難易度（低いほど判定が甘い。Sが一番きびしい） / teach: 指導力 / awkUp・brkUp・spiritUp: チームのサブ能力に加算
// fav: 得意練習（レベルが上がった状態で始まり、伸びも1.3倍。特別練習なら使えるようになる）
// bunt・steal: 作戦方針（-3 消極的 〜 +3 積極的） / cost: 雇うのに必要なP
const COACHES = [
  { id: 'k01', name: 'ひまな消しゴム先生', icon: '🧽', diff: 'G', teach: 'G', awkUp: 'G', brkUp: 'G', spiritUp: 'F', fav: [], bunt: 1, steal: 0, cost: 0, unlock: 0, desc: '用務員さん。人がいいだけで野球は素人' },
  { id: 'k02', name: 'のんびり鉛筆先生', icon: '✏️', diff: 'F', teach: 'F', awkUp: 'F', brkUp: 'G', spiritUp: 'F', fav: ['suburi'], bunt: 0, steal: 0, cost: 0, unlock: 0, desc: '国語の先生。素振りだけはやたら熱心' },
  { id: 'k03', name: 'きっちり定規先生', icon: '📏', diff: 'E', teach: 'E', awkUp: 'G', brkUp: 'F', spiritUp: 'F', fav: ['knock'], bunt: 2, steal: -1, cost: 0, unlock: 0, desc: '数学の先生。守備のフォーメーションにうるさい' },
  { id: 'k04', name: '熱血マーカー先生', icon: '🖍️', diff: 'D', teach: 'D', awkUp: 'E', brkUp: 'F', spiritUp: 'D', fav: ['running', 'dash'], bunt: -1, steal: 2, cost: 0, unlock: 0, desc: '体育の先生。走れば何とかなると思っている' },
  { id: 'k05', name: 'まじめな下敷き監督', icon: '🟦', diff: 'E', teach: 'D', awkUp: 'F', brkUp: 'E', spiritUp: 'E', fav: ['pitching'], bunt: 1, steal: 0, cost: 120, unlock: 0, desc: '元・社会人野球の控え投手。基本に忠実' },
  { id: 'k06', name: '理論派そろばん監督', icon: '🧮', diff: 'D', teach: 'C', awkUp: 'F', brkUp: 'D', spiritUp: 'F', fav: ['machine', 'catching'], bunt: 0, steal: -2, cost: 180, unlock: 1, desc: 'データ野球の信奉者。打率の計算が速い' },
  { id: 'k07', name: '豪快ハンマー監督', icon: '🔨', diff: 'C', teach: 'C', awkUp: 'E', brkUp: 'D', spiritUp: 'E', fav: ['longtee', 'weight'], bunt: -3, steal: -1, cost: 220, unlock: 2, desc: 'とにかく振れ！ が口ぐせ。バントは嫌い' },
  { id: 'k08', name: 'しなやかゴム監督', icon: '➰', diff: 'D', teach: 'C', awkUp: 'D', brkUp: 'C', spiritUp: 'E', fav: ['breaking', 'throwing'], bunt: 0, steal: 1, cost: 240, unlock: 3, desc: '元・変化球投手。指先の感覚を大事にする' },
  { id: 'k09', name: '鬼のホッチキス監督', icon: '📎', diff: 'B', teach: 'B', awkUp: 'E', brkUp: 'C', spiritUp: 'D', fav: ['hellknock'], bunt: 2, steal: 0, cost: 300, unlock: 4, desc: '地獄ノックで有名。選手はみんな泣いている' },
  { id: 'k10', name: '名伯楽まんねんひつ監督', icon: '🖋️', diff: 'D', teach: 'B', awkUp: 'C', brkUp: 'C', spiritUp: 'C', fav: ['suburi', 'pitching'], bunt: 1, steal: 1, cost: 360, unlock: 4, desc: 'やさしく、よく伸ばす名将' },
  { id: 'k11', name: '登山家ピッケル監督', icon: '⛏️', diff: 'C', teach: 'C', awkUp: 'D', brkUp: 'B', spiritUp: 'C', fav: ['cliff', 'running'], bunt: 0, steal: 2, cost: 320, unlock: 5, desc: '休日は必ず山にいる。練習も山でやる' },
  { id: 'k12', name: '禅僧すずり監督', icon: '🪨', diff: 'E', teach: 'C', awkUp: 'B', brkUp: 'D', spiritUp: 'B', fav: ['zazen'], bunt: 1, steal: -2, cost: 300, unlock: 6, desc: '心を整えれば球も整う。練習の半分は座禅' },
  { id: 'k13', name: '甲子園常連インク監督', icon: '🖊️', diff: 'C', teach: 'B', awkUp: 'C', brkUp: 'C', spiritUp: 'B', fav: ['machine', 'knock'], bunt: 2, steal: 1, cost: 420, unlock: 7, desc: '出場30回の大ベテラン。采配は手堅い' },
  { id: 'k14', name: 'プロ帰りの金のペン監督', icon: '🏅', diff: 'B', teach: 'A', awkUp: 'C', brkUp: 'B', spiritUp: 'C', fav: ['legendbat'], bunt: -1, steal: 1, cost: 520, unlock: 9, desc: 'プロで首位打者を取った男。打撃指導は本物' },
  { id: 'k15', name: '伝説の右腕まきもの監督', icon: '📜', diff: 'B', teach: 'A', awkUp: 'B', brkUp: 'C', spiritUp: 'C', fav: ['legendpit', 'velotrain'], bunt: 0, steal: 0, cost: 520, unlock: 11, desc: '平成の怪物と呼ばれた元エース' },
  { id: 'k16', name: '鬼の朱肉監督', icon: '🔴', diff: 'S', teach: 'S', awkUp: 'A', brkUp: 'A', spiritUp: 'D', fav: ['hellknock', 'cliff'], bunt: 3, steal: 3, cost: 650, unlock: 13, desc: '全国制覇6回。すべてにおいて厳しすぎる' },
  { id: 'k17', name: 'カリスマ地球儀監督', icon: '🌐', diff: 'B', teach: 'S', awkUp: 'S', brkUp: 'A', spiritUp: 'S', fav: ['zazen', 'legendbat'], bunt: -1, steal: 3, cost: 700, unlock: 16, desc: '巧みな話術で選手の心をつかむ謎の人物' },
  { id: 'k18', name: '天才でんせつのぶんちん監督', icon: '🏆', diff: 'D', teach: 'S', awkUp: 'S', brkUp: 'S', spiritUp: 'S', fav: [], bunt: 0, steal: 0, cost: 800, unlock: 20, desc: 'ケガでプロ入りを断念した天才。教え方も天才的' },
];

// ---------- マネージャー ----------
// stabUp: 安定感UP / rotUp: くさりにくさUP / luckUp: うんUP / scout: 偵察ボーナス（偵察で得るPと毎週の収入が増える）
// story: 固有の連続イベント（3段階）。最後まで進むと特別練習などのごほうび
const MANAGERS = [
  { id: 'm01', name: 'やる気ゼロの付箋さん', icon: '🏷️', stabUp: 'G', rotUp: 'G', luckUp: 'G', scout: 'F', cost: 0, unlock: 0, desc: 'いつ辞めてもおかしくない。はがれやすい' },
  { id: 'm02', name: '図書委員のしおりさん', icon: '🔖', stabUp: 'F', rotUp: 'G', luckUp: 'F', scout: 'G', cost: 60, unlock: 0, desc: '放課後のほとんどを図書室ですごす' },
  { id: 'm03', name: 'うっかりメモ帳さん', icon: '🗒️', stabUp: 'G', rotUp: 'F', luckUp: 'E', scout: 'F', cost: 80, unlock: 0, desc: 'スコアをつけるのをよく忘れる。でも運はいい' },
  { id: 'm04', name: '世話好きの絆創膏さん', icon: '🩹', stabUp: 'E', rotUp: 'D', luckUp: 'F', scout: 'F', cost: 140, unlock: 1, desc: '救急箱を常に持ち歩いている', story: 'bandage' },
  { id: 'm05', name: '情報通のクリアファイルさん', icon: '📂', stabUp: 'F', rotUp: 'E', luckUp: 'F', scout: 'C', cost: 160, unlock: 2, desc: '他校の情報をなぜか知っている。偵察が得意' },
  { id: 'm06', name: 'まじめなノリさん', icon: '🧴', stabUp: 'D', rotUp: 'D', luckUp: 'E', scout: 'E', cost: 180, unlock: 2, desc: '部員の悩みをよく聞いてくれる' },
  { id: 'm07', name: '元ソフト部のバットケースさん', icon: '🎒', stabUp: 'C', rotUp: 'E', luckUp: 'E', scout: 'D', cost: 220, unlock: 3, desc: '経験をいかしたアドバイスが少しウザい', story: 'softball' },
  { id: 'm08', name: 'お守り好きの風鈴さん', icon: '🎐', stabUp: 'E', rotUp: 'E', luckUp: 'B', scout: 'E', cost: 220, unlock: 4, desc: '神社めぐりが趣味。カバンはお守りだらけ' },
  { id: 'm09', name: 'しっかり者の筆箱さん', icon: '👝', stabUp: 'C', rotUp: 'C', luckUp: 'D', scout: 'D', cost: 280, unlock: 5, desc: '部の備品管理を一手に引き受ける' },
  { id: 'm10', name: 'ドローン使いのカメラさん', icon: '📷', stabUp: 'D', rotUp: 'D', luckUp: 'D', scout: 'A', cost: 320, unlock: 6, desc: '最新機材で偵察する。たまにやりすぎる', story: 'drone' },
  { id: 'm11', name: '変化球博士の鉛筆キャップさん', icon: '🧢', stabUp: 'C', rotUp: 'D', luckUp: 'C', scout: 'C', cost: 340, unlock: 8, desc: '握りにやたら詳しい。最近ムービングを覚えた', story: 'grip' },
  { id: 'm12', name: '手作りサプリの水筒さん', icon: '🧃', stabUp: 'B', rotUp: 'A', luckUp: 'D', scout: 'C', cost: 380, unlock: 10, desc: '差し入れの疲労回復効果が高すぎる' },
  { id: 'm13', name: 'みんなのアイドル・ラメペンさん', icon: '✨', stabUp: 'B', rotUp: 'B', luckUp: 'A', scout: 'B', cost: 450, unlock: 12, desc: '明るくて優しい。部員のやる気が上がる' },
  { id: 'm14', name: '名門の令嬢・金箔さん', icon: '🪙', stabUp: 'S', rotUp: 'S', luckUp: 'A', scout: 'A', cost: 600, unlock: 15, desc: '伝統と品格を重んじる才女' },
  { id: 'm15', name: '謎の転校生・ホログラムさん', icon: '🌈', stabUp: 'A', rotUp: 'S', luckUp: 'S', scout: 'S', cost: 700, unlock: 18, desc: '成績も人気もトップ。出席日数はゼロ' },
];
