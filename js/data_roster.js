// ===== 選手の追加分（新しい文房具＋分野別の相手校13校） =====
// 書式: [id, 名前, 役(F/P), 守備位置, ティア, 得意(形), 特殊能力('系統:段階'), 球種(投手のみ)]
// 得意(形): 野手 m=ミート p=パワー s=走力 d=守備 / 投手 v=球速 c=コントロール t=スタミナ b=変化球。先頭ほど伸びる
// 能力の数値はティア・学校の色・得意から自動で決める（同じidなら毎回同じ値）

// 相手校。lv: 相手として出てくるときの強さの補正 / bias: 選手能力の学校カラー / steal・bunt: 采配のくせ
const RIVAL_SCHOOL_DEFS = [
  { id: 'rika', name: '理科室実業', style: '頭脳派の投手陣', lv: 0, bias: { ctrl: 3, brk: 2 }, steal: -1, bunt: 1 },
  { id: 'ongaku', name: '音楽室学園', style: 'リズムと機動力', lv: 1, bias: { speed: 3, meet: 1 }, steal: 2, bunt: 0 },
  { id: 'zuko', name: '図工工業', style: 'パワー型', lv: 0, bias: { power: 4, velo: 2 }, steal: -1, bunt: -2 },
  { id: 'shodo', name: '書道院', style: '伝統の守備', lv: 1, bias: { field: 4, ctrl: 2 }, steal: -1, bunt: 2 },
  { id: 'taiiku', name: '体育倉庫高校', style: 'パワーと走力', lv: 3, bias: { power: 2, speed: 2, velo: 2 }, steal: 1, bunt: -1 },
  { id: 'kyushoku', name: '給食センター高校', style: 'スタミナ型', lv: 3, bias: { stam: 5, power: 1 }, steal: 0, bunt: 0 },
  { id: 'katei', name: '家庭科室高校', style: '巧打・器用', lv: 0, bias: { meet: 3, field: 1 }, steal: 0, bunt: 1 },
  { id: 'kyoshitsu', name: '教室大附属', style: 'バランス型の強豪', lv: 2, bias: { meet: 1, power: 1, speed: 1, field: 1, velo: 1, ctrl: 1 }, steal: 0, bunt: 0 },
  { id: 'tosho', name: '図書室高校', style: 'ミートと選球眼', lv: -1, bias: { meet: 4, ctrl: 1 }, steal: 0, bunt: 1 },
  { id: 'seiso', name: '清掃工業', style: '泥くさい守備', lv: 4, bias: { field: 4, stam: 2 }, steal: 0, bunt: 1 },
  { id: 'hoken', name: '保健室学園', style: '安定感', lv: 1, bias: { ctrl: 2, field: 2 }, steal: 0, bunt: 0 },
  { id: 'tsugaku', name: '通学路高校', style: '俊足', lv: 4, bias: { speed: 5 }, steal: 2, bunt: 0 },
  { id: 'shokuin', name: '職員室学院', style: '最強の総合力', lv: 5, bias: { meet: 2, power: 2, speed: 2, field: 2, velo: 2, ctrl: 2, stam: 2, brk: 2 }, steal: 1, bunt: 0, boss: true },
];

const ROSTER_SPEC = {
  // ---- 新しい文房具（自分のチームの候補。周回数で解放） ----
  '': [
    ['sharp', 'シャーペン', 'F', '遊', 2, 'sd', 'defense:1'], ['lead', 'シャーしん', 'F', '二', 1, 'm', 'contact:1'],
    ['chibipencil', 'ちびえんぴつ', 'F', '二', 1, 'm', 'growth:2'], ['pencil2b', '2Bえんぴつ', 'F', '一', 2, 'p', 'hr:1'],
    ['redpencil', 'あかえんぴつ', 'F', '左', 1, 'm', 'eye:1'], ['colorpencil', 'いろえんぴつ', 'F', '中', 2, 'msd', 'mood:1'],
    ['highlighter', 'けいこうペン', 'F', '右', 2, 'sm', 'leadoff:1'], ['marker', 'マジック', 'F', '一', 2, 'p', 'hr:1 contact:-1'],
    ['brushpen', 'ふでペン', 'P', '投', 2, 'b', 'nobi:1', 'cv sk'], ['corrtape', 'しゅうせいテープ', 'F', '捕', 2, 'd', 'catcher:1'],
    ['corrfluid', 'しゅうせいえき', 'P', '投', 1, 'v', 'control:-1', 'sl'], ['kneaded', 'ねりけし', 'F', '遊', 2, 'd', 'defense:1'],
    ['glustick', 'スティックのり', 'F', '二', 1, 'm', 'chance:1'], ['liqglue', 'えきたいのり', 'P', '投', 1, 'b', '', 'cv'],
    ['cellotape', 'セロテープ', 'F', '一', 1, '', 'mood:-1'], ['gumtape', 'ガムテープ', 'F', '一', 2, 'p', 'hr:1'],
    ['maskingtape', 'マスキングテープ', 'F', '右', 2, 'ms', ''], ['stapler', 'ホッチキス', 'P', '投', 2, 'v', 'heavy:1', 'sl'],
    ['staples', 'ホッチキスのしん', 'F', '二', 1, 'm', ''], ['splitpin', 'わりピン', 'F', '遊', 1, 'd', ''],
    ['magnet', 'マグネット', 'F', '中', 2, 'ds', 'defense:1'], ['cutter', 'カッター', 'P', '投', 3, 'bv', 'kshot:1 nobi:1', 'sl sh'],
    ['cutmat', 'カッターマット', 'F', '捕', 2, 'd', 'catcher:1'], ['punch', 'パンチ', 'F', '一', 3, 'p', 'hr:2'],
    ['protractor', 'ぶんどき', 'F', '三', 2, 'md', 'eye:1'], ['tapemeasure', 'まきじゃく', 'F', '中', 2, 'sd', 'run:1'],
    ['looseleaf', 'ルーズリーフ', 'F', '左', 1, 's', ''], ['genko', 'げんこうようし', 'F', '二', 1, 'd', ''],
    ['origami', 'いろがみ', 'F', '右', 1, '', 'growth:1'], ['goldorigami', 'きんいろのいろがみ', 'F', '中', 3, 'msd', 'mood:2 growth:1'],
    ['gayoshi', 'がようし', 'F', '中', 1, 'd', ''], ['pencase', 'ふでばこ', 'F', '捕', 2, 'd', 'mood:1 catcher:1'],
    ['penstand', 'ペンたて', 'F', '一', 1, 'p', ''], ['clearfile', 'クリアファイル', 'F', '三', 1, 'd', ''],
    ['binder', 'バインダー', 'F', '捕', 1, 'd', ''], ['calculator', 'でんたく', 'P', '投', 2, 'c', 'control:1', 'cv sl'],
    ['stamppad', 'スタンプだい', 'F', '三', 1, 'd', ''], ['labeler', 'ラベルライター', 'F', '二', 2, 'm', 'eye:1'],
    ['shredder', 'シュレッダー', 'P', '投', 3, 'v', 'kshot:1 heavy:1', 'fk sl'], ['shitajiki', 'したじき', 'F', '三', 1, 'd', ''],
  ],
  rika: [
    ['gasburner', 'ガスバーナー', 'P', '投', 4, 'v', 'nobi:2 kshot:1', 'sl fk cv'], ['alcohollamp', 'アルコールランプ', 'P', '投', 2, 'c', 'iron:1', 'cv sl'],
    ['beaker', 'ビーカー', 'P', '投', 2, 'c', 'control:2', 'sl sk'], ['flask', 'フラスコ', 'P', '投', 2, 'b', '', 'sk cv'],
    ['testtube', 'しけんかん', 'P', '投', 1, 'c', '', 'sl'], ['battery', 'かんでんち', 'P', '投', 1, 't', '', 'sl'],
    ['microscope', 'けんびきょう', 'F', '捕', 3, 'md', 'catcher:2 eye:1'], ['balance', 'てんびん', 'F', '三', 2, 'md', ''],
    ['goggles', 'じっけんようゴーグル', 'F', '中', 2, 'd', 'eye:1'], ['anatomy', 'じんたいもけい', 'F', '一', 3, 'p', 'hr:2'],
    ['skeleton', 'ほねのもけい', 'F', '左', 2, 'p', ''], ['tweezers', 'ピンセット', 'F', '二', 1, 'd', 'defense:1'],
    ['dropper', 'スポイト', 'F', '遊', 1, 'd', ''], ['funnel', 'ろうと', 'F', '一', 1, 'd', ''],
    ['prepara', 'プレパラート', 'F', '右', 1, 'm', 'mood:-1'], ['bulb', 'でんきゅう', 'F', '右', 1, 'm', 'chance:1'],
    ['pendulum', 'ふりこ', 'F', '左', 2, 'm', 'contact:1'], ['loupe', 'ルーペ', 'F', '中', 1, 'm', 'eye:1'],
  ],
  ongaku: [
    ['piano', 'グランドピアノ', 'P', '投', 4, 'vt', 'heavy:2 iron:1', 'cv fk sl'], ['metronome', 'メトロノーム', 'P', '投', 3, 'c', 'control:2', 'sl cv'],
    ['melodica', 'けんばんハーモニカ', 'P', '投', 2, 't', 'iron:1', 'cv'], ['handbell', 'ハンドベル', 'P', '投', 2, 'c', '', 'cv sl'],
    ['ocarina', 'オカリナ', 'P', '投', 1, 'b', '', 'cv'], ['recorder', 'リコーダー', 'F', '遊', 2, 'sd', 'run:1'],
    ['castanet', 'カスタネット', 'F', '二', 1, 's', ''], ['triangle_m', 'トライアングル', 'F', '三', 1, 'd', ''],
    ['tambourine', 'タンバリン', 'F', '中', 2, 's', 'mood:2'], ['odaiko', 'おおだいこ', 'F', '一', 3, 'p', 'hr:2'],
    ['cymbal', 'シンバル', 'F', '三', 2, 'p', 'hr:1'], ['mokkin', 'もっきん', 'F', '右', 1, 'm', ''],
    ['tekkin', 'てっきん', 'F', '左', 2, 'm', 'contact:1'], ['gakufu', 'がくふ', 'F', '捕', 2, 'd', 'catcher:1'],
    ['bachi', 'たいこのバチ', 'F', '二', 1, 's', 'run:1'], ['harmonica', 'ハーモニカ', 'F', '遊', 1, 'd', ''],
    ['accordion', 'アコーディオン', 'F', '一', 2, 'p', ''], ['woodblock', 'ウッドブロック', 'F', '捕', 1, 'd', ''],
  ],
  zuko: [
    ['drill', 'でんどうドリル', 'F', '一', 4, 'pm', 'hr:3 chance:1'], ['hammer', 'かなづち', 'F', '三', 3, 'p', 'hr:2'],
    ['saw', 'のこぎり', 'P', '投', 2, 'b', 'nobi:1', 'sh sl'], ['itonoko', 'いとのこ', 'P', '投', 1, 'b', '', 'sl'],
    ['gluegun', 'グルーガン', 'P', '投', 3, 'v', 'heavy:1', 'sl fk'], ['kiri', 'きり', 'P', '投', 1, 'v', '', 'sh'],
    ['varnish', 'ニス', 'P', '投', 1, 'c', '', 'cv'], ['chisel', 'ほうちょうとう', 'F', '遊', 2, 'md', ''],
    ['nail', 'くぎ', 'F', '二', 1, 'd', ''], ['clay', 'ねんど', 'F', '捕', 1, 'd', 'catcher:1'],
    ['claybera', 'ねんどべら', 'F', '三', 1, 'd', ''], ['pliers', 'ペンチ', 'F', '一', 2, 'p', ''],
    ['driver', 'ドライバー', 'F', '中', 2, 'p', ''], ['file', 'やすり', 'F', '左', 1, 'm', 'growth:1'],
    ['bond', 'ボンド', 'F', '二', 2, 'm', 'chance:1'], ['palette_s', 'パレット', 'F', '二', 1, 'm', ''],
    ['fudearai', 'ふであらい', 'F', '捕', 1, 'd', ''], ['sketchbook', 'スケッチブック', 'F', '左', 1, 'd', ''],
  ],
  shodo: [
    ['taihitsu', 'たいひつ', 'F', '一', 3, 'p', 'hr:2'], ['sumi', 'すみ', 'P', '投', 2, 'b', 'heavy:1', 'fk cv'],
    ['bokuju', 'ぼくじゅう', 'P', '投', 2, 'v', '', 'sl'], ['shuzumi', 'しゅずみ', 'P', '投', 2, 'v', '', 'sl sh'],
    ['kofude', 'こふで', 'P', '投', 1, 'c', 'control:1', 'cv'], ['fudekake', 'ふでかけ', 'P', '投', 1, 'b', '', 'cv sk'],
    ['hanshi', 'はんし', 'F', '右', 1, 'm', ''], ['mousen', 'もうせん', 'F', '捕', 1, 'd', 'catcher:1'],
    ['fudeoki', 'ふでおき', 'F', '二', 1, 'd', ''], ['suiteki', 'すいてき', 'F', '遊', 1, 'd', 'defense:1'],
    ['rakkan', 'らっかん', 'F', '三', 2, 'd', 'clutch:1'], ['fudemaki', 'ふでまき', 'F', '中', 1, 'd', ''],
    ['kakejiku', 'かけじく', 'F', '一', 3, 'pd', 'hr:1 defense:1'], ['tehon', 'てほん', 'F', '中', 2, 'md', 'mood:1'],
    ['sensu', 'せんす', 'F', '遊', 2, 'd', 'defense:2'], ['inniku', 'いんにく', 'F', '三', 1, 'd', ''],
    ['tanzaku', 'たんざく', 'F', '右', 1, 'm', 'clutch:1'], ['shikishi', 'しきし', 'F', '左', 1, 'm', 'mood:1'],
  ],
  taiiku: [
    ['tobibako', 'とびばこ', 'F', '一', 3, 'p', 'hr:2'], ['dodgeball', 'ドッジボール', 'P', '投', 2, 'v', 'control:-1', 'sh'],
    ['medicineball', 'メディシンボール', 'P', '投', 3, 'v', 'heavy:2', 'fk'], ['softball', 'ソフトボール', 'P', '投', 2, 'b', '', 'cv'],
    ['volleyball', 'バレーボール', 'P', '投', 2, 'v', 'nobi:1', 'sl'], ['hulahoop', 'フラフープ', 'P', '投', 1, 'b', '', 'cv sk'],
    ['baton', 'バトン', 'F', '遊', 2, 's', 'run:2'], ['hurdle', 'ハードル', 'F', '中', 2, 's', 'run:1'],
    ['stopwatch', 'ストップウォッチ', 'F', '二', 2, 's', 'run:1'], ['whistle', 'ホイッスル', 'F', '捕', 2, 'd', 'mood:1 catcher:1'],
    ['jumprope', 'なわとび', 'F', '右', 2, 's', ''], ['tetsubo', 'てつぼう', 'F', '三', 2, 'd', 'defense:1'],
    ['tsuna', 'つなひきのつな', 'F', '一', 2, 'p', ''], ['mat', 'マット', 'F', '捕', 1, 'd', ''],
    ['ballbasket', 'ボールかご', 'F', '三', 1, 'p', ''], ['linemarker', 'ラインひき', 'F', '左', 1, 's', ''],
    ['cone', 'コーン', 'F', '左', 1, '', ''], ['bib', 'ゼッケン', 'F', '二', 1, 's', ''],
  ],
  kyushoku: [
    ['fork', 'フォーク', 'P', '投', 3, 'b', 'kshot:2', 'fk cv'], ['spoon', 'スプーン', 'P', '投', 1, 'b', '', 'cv'],
    ['spork', 'さきわれスプーン', 'P', '投', 2, 'b', '', 'sl sh'], ['kondate', 'こんだてひょう', 'P', '投', 2, 'c', 'control:1', 'sl cv'],
    ['shiruwan', 'しるわん', 'P', '投', 1, 't', 'iron:1', 'cv'], ['shokkan', 'しょっかん', 'F', '一', 3, 'p', 'hr:1 growth:1'],
    ['otama', 'おたま', 'F', '捕', 2, 'd', 'catcher:1'], ['shamoji', 'しゃもじ', 'F', '一', 2, 'd', ''],
    ['ohashi', 'おはし', 'F', '二', 2, 'md', 'contact:1'], ['milk', 'ぎゅうにゅうパック', 'F', '中', 2, 'd', ''],
    ['straw', 'ストロー', 'F', '二', 1, 'm', ''], ['tray', 'トレー', 'F', '遊', 1, 'd', ''],
    ['haizendai', 'はいぜんだい', 'F', '三', 1, 'd', ''], ['hashibako', 'はしばこ', 'F', '右', 1, '', ''],
    ['kyushokubukuro', 'きゅうしょくぶくろ', 'F', '左', 1, 's', ''], ['lunchmat', 'ランチョンマット', 'F', '右', 1, 'd', ''],
    ['napkin', 'ナプキン', 'F', '遊', 1, 'd', ''], ['mask', 'マスク', 'F', '中', 1, '', ''],
  ],
  katei: [
    ['mishin', 'ミシン', 'P', '投', 3, 'v', 'kshot:1 iron:1', 'sl sh'], ['nuibari', 'ぬいばり', 'P', '投', 1, 'c', 'control:1', 'sl'],
    ['yakan', 'やかん', 'P', '投', 2, 'v', '', 'sh'], ['awadateki', 'あわだてき', 'P', '投', 2, 'b', '', 'cv sk'],
    ['pot', 'ポット', 'P', '投', 1, 't', 'iron:1', 'sl'], ['iron', 'アイロン', 'F', '捕', 2, 'd', 'catcher:1 mood:1'],
    ['saihoubako', 'さいほうばこ', 'F', '一', 2, 'm', ''], ['fryingpan', 'フライパン', 'F', '一', 2, 'p', ''],
    ['nabe', 'なべ', 'F', '三', 1, 'm', ''], ['manaita', 'まないた', 'F', '捕', 1, 'd', ''],
    ['yubinuki', 'ゆびぬき', 'F', '二', 1, 'd', 'defense:1'], ['itomaki', 'いとまき', 'F', '遊', 1, 'd', ''],
    ['apron', 'エプロン', 'F', '中', 1, 'd', ''], ['button', 'ボタン', 'F', '右', 1, 'm', ''],
    ['zaru', 'ざる', 'F', '二', 1, 'd', 'defense:-1'], ['bowl', 'ボウル', 'F', '三', 1, 'd', ''],
    ['hakari', 'はかり', 'F', '左', 2, 'm', 'eye:1'], ['fukin', 'ふきん', 'F', '中', 1, 'd', ''],
  ],
  kyoshitsu: [
    ['chime', 'チャイム', 'F', '中', 4, 'msd', 'leadoff:2 clutch:2 run:1'], ['kokuban', 'こくばん', 'F', '捕', 3, 'md', 'catcher:2'],
    ['tokei', 'とけい', 'P', '投', 3, 'c', 'control:2', 'sl cv sk'], ['chalk', 'チョーク', 'P', '投', 2, 'b', '', 'cv sl'],
    ['stove', 'ストーブ', 'P', '投', 3, 'v', 'heavy:1', 'sl fk'], ['fan', 'せんぷうき', 'P', '投', 2, 'b', '', 'sh sl'],
    ['aircon', 'エアコン', 'P', '投', 2, 'c', 'pinch:1', 'cv'], ['kokubankeshi', 'こくばんけし', 'F', '二', 1, 'd', ''],
    ['tsukue', 'つくえ', 'F', '一', 2, 'p', ''], ['isu', 'いす', 'F', '三', 1, 'm', ''],
    ['jikanwari', 'じかんわり', 'F', '遊', 2, 'd', 'defense:1'], ['nisshi', 'がっきゅうにっし', 'F', '左', 1, 'm', 'growth:1'],
    ['locker', 'ロッカー', 'F', '一', 1, 'p', ''], ['speaker', 'スピーカー', 'F', '右', 2, 'p', 'mood:1'],
    ['kujibiki', 'くじびき', 'F', '中', 1, '', 'chance:1'], ['keijiban', 'けいじばん', 'F', '左', 1, 'm', ''],
    ['gakkyubunko', 'がっきゅうぶんこ', 'F', '右', 1, 'm', 'contact:1'], ['curtain', 'カーテン', 'F', '中', 1, 'd', ''],
  ],
  tosho: [
    ['novel', 'ぶあついしょうせつ', 'F', '一', 3, 'pm', 'hr:1 eye:1'], ['jisho', 'じしょ', 'F', '三', 2, 'm', 'eye:1'],
    ['kanjijiten', 'かんじじてん', 'F', '二', 2, 'm', 'contact:1'], ['chizu', 'ちず', 'F', '中', 2, 'd', 'defense:1'],
    ['bookend', 'ブックエンド', 'F', '捕', 2, 'd', 'defense:1'], ['booktruck', 'ブックトラック', 'F', '左', 2, 's', 'run:1'],
    ['shinbun', 'しんぶん', 'F', '右', 1, 'm', 'eye:1'], ['ehon', 'えほん', 'F', '左', 1, '', 'mood:1'],
    ['hondana', 'ほんだな', 'F', '一', 1, 'p', ''], ['kyokasho', 'きょうかしょ', 'F', '二', 2, 'md', ''],
    ['bookcover', 'ブックカバー', 'F', '捕', 1, 'd', ''], ['henkyakubako', 'へんきゃくばこ', 'F', '三', 1, 'd', ''],
    ['pop', 'ポップ', 'F', '右', 1, 's', ''], ['toshocard', 'としょカード', 'P', '投', 1, 'c', '', 'cv'],
    ['pasokon', 'パソコン', 'P', '投', 3, 'c', 'control:2 pinch:1', 'sl cv fk'], ['manga', 'まんが', 'P', '投', 2, 'b', 'nobi:1', 'sk fk'],
    ['eigojisho', 'えいごじしょ', 'P', '投', 1, 'b', '', 'sh'], ['zasshi', 'ざっし', 'P', '投', 1, 'b', '', 'cv sl'],
  ],
  seiso: [
    ['soujiki', 'そうじき', 'P', '投', 3, 'v', 'kshot:2', 'fk sl'], ['hose', 'ホース', 'P', '投', 2, 'v', '', 'sl'],
    ['senzai', 'せんざい', 'P', '投', 2, 'b', '', 'sk cv'], ['sponge', 'スポンジ', 'P', '投', 1, 'c', '', 'cv'],
    ['tawashi', 'たわし', 'P', '投', 1, 'v', '', 'sh'], ['houki', 'ほうき', 'F', '遊', 2, 'd', 'defense:1'],
    ['chiritori', 'ちりとり', 'F', '捕', 2, 'd', 'defense:1'], ['mop', 'モップ', 'F', '三', 2, 'd', ''],
    ['deckbrush', 'デッキブラシ', 'F', '一', 2, 'p', ''], ['zokin', 'ぞうきん', 'F', '二', 1, 'd', 'growth:1'],
    ['bucket', 'バケツ', 'F', '一', 1, 'd', ''], ['hataki', 'はたき', 'F', '中', 1, 's', ''],
    ['gomibako', 'ゴミばこ', 'F', '捕', 1, 'd', ''], ['gomutebukuro', 'ゴムてぶくろ', 'F', '捕', 1, 'd', ''],
    ['gomibukuro', 'ゴミぶくろ', 'F', '左', 1, 'd', ''], ['squeegee', 'ガラスふき', 'F', '右', 1, 's', ''],
    ['kumade', 'くまで', 'F', '遊', 1, 'd', ''], ['toubanhyo', 'そうじとうばんひょう', 'F', '中', 1, '', ''],
  ],
  hoken: [
    ['choshinki', 'ちょうしんき', 'F', '捕', 3, 'md', 'catcher:2 eye:1'], ['taionkei', 'たいおんけい', 'P', '投', 2, 'c', '', 'sl cv'],
    ['hyono', 'ひょうのう', 'P', '投', 1, 'c', 'pinch:1', 'cv'], ['shodokueki', 'しょうどくえき', 'P', '投', 2, 'b', '', 'sl sh'],
    ['megusuri', 'めぐすり', 'P', '投', 1, 'b', '', 'sk'], ['gauze', 'ガーゼ', 'P', '投', 1, 'c', '', 'cv'],
    ['tanka', 'たんか', 'F', '一', 2, 'p', ''], ['shinchokei', 'しんちょうけい', 'F', '中', 2, 'd', ''],
    ['taijukei', 'たいじゅうけい', 'F', '一', 2, 'p', 'hr:1'], ['shiryoku', 'しりょくけんさひょう', 'F', '左', 2, 'm', 'eye:2'],
    ['bansoko', 'ばんそうこう', 'F', '二', 1, 'd', ''], ['houtai', 'ほうたい', 'F', '遊', 1, 'd', ''],
    ['shippu', 'しっぷ', 'F', '三', 1, 'd', ''], ['kusuribako', 'くすりばこ', 'F', '中', 2, 'msd', 'mood:1'],
    ['bed', 'ベッド', 'F', '一', 2, 'p', 'growth:1'], ['tsuitate', 'ついたて', 'F', '捕', 1, 'd', ''],
    ['netsusama', 'ねつさましシート', 'F', '三', 1, 'd', ''], ['hokendayori', 'ほけんだより', 'F', '右', 1, 'm', ''],
  ],
  tsugaku: [
    ['randoseru', 'ランドセル', 'F', '捕', 2, 'd', 'catcher:1'], ['suito', 'すいとう', 'P', '投', 2, 't', 'iron:2', 'cv sl'],
    ['helmet', 'ヘルメット', 'P', '投', 2, 'c', '', 'sl'], ['bell', 'じてんしゃのベル', 'P', '投', 1, 'v', '', 'sl'],
    ['flashlight', 'かいちゅうでんとう', 'P', '投', 1, 'c', '', 'cv'], ['kappa', 'あまがっぱ', 'P', '投', 1, 'b', '', 'sk'],
    ['buzzer', 'ぼうはんブザー', 'F', '中', 2, 's', 'leadoff:1'], ['uwabaki', 'うわばき', 'F', '遊', 1, 's', 'run:1'],
    ['nafuda', 'なふだ', 'F', '二', 1, '', ''], ['kiiroiboshi', 'きいろいぼうし', 'F', '左', 1, 's', ''],
    ['kasa', 'かさ', 'F', '右', 1, 'm', ''], ['nagagutsu', 'ながぐつ', 'F', '三', 1, 'd', ''],
    ['renrakucho', 'れんらくちょう', 'F', '一', 1, 'm', ''], ['teikiken', 'ていきけん', 'F', '遊', 2, 's', 'run:2'],
    ['hata', 'こうつうあんぜんのはた', 'F', '一', 2, 'p', 'mood:1'], ['bosaizukin', 'ぼうさいずきん', 'F', '捕', 1, 'd', ''],
    ['handkerchief', 'ハンカチ', 'F', '二', 1, 'm', ''], ['tissue', 'ティッシュ', 'F', '中', 1, 's', ''],
  ],
  shokuin: [
    ['kochohanko', 'こうちょうのハンコ', 'P', '投', 4, 'cv', 'control:2 pinch:2 heavy:1', 'fk sl cv'], ['seisekihyo', 'せいせきひょう', 'P', '投', 2, 'c', 'control:1', 'sl cv'],
    ['copyki', 'コピーき', 'P', '投', 3, 't', 'iron:2', 'sl sh'], ['whiteboard', 'ホワイトボード', 'P', '投', 2, 'b', '', 'cv sl'],
    ['denwa', 'でんわ', 'P', '投', 2, 'v', '', 'sh'], ['yunomi', 'ゆのみ', 'P', '投', 2, 'c', 'pinch:1', 'cv'],
    ['shussekibo', 'しゅっせきぼ', 'F', '捕', 3, 'md', 'catcher:2'], ['kouki', 'こうき', 'F', '一', 3, 'p', 'hr:2 mood:1'],
    ['shojo', 'しょうじょう', 'F', '中', 3, 'ms', 'clutch:2'], ['kagi', 'がっこうのかぎ', 'F', '遊', 3, 'sd', 'defense:2 run:1'],
    ['shikenmondai', 'しけんもんだい', 'F', '三', 3, 'm', 'contact:2'], ['hyoshodai', 'ひょうしょうだい', 'F', '右', 3, 'p', 'clutch:1 hr:1'],
    ['megaphone', 'メガホン', 'F', '三', 2, 'p', 'mood:2'], ['mic', 'ほうそうマイク', 'F', '右', 2, 'm', ''],
    ['akapen', 'あかペン', 'F', '左', 2, 'm', 'eye:1'], ['jimuisu', 'じむいす', 'F', '二', 2, 'd', ''],
    ['cabinet', 'キャビネット', 'F', '一', 2, 'd', 'defense:1'], ['gakkodayori', 'がっこうだより', 'F', '右', 2, 'm', ''],
  ],
};
// 二刀流・準二刀流（メインでない側の能力）
const ROSTER_SUB = { spork: [36, 30, 36, 30, '準二刀流'], drill: [44, 38, 40, 36, '準二刀流'], kochohanko: [46, 44, 40, 42, '準二刀流'] };

// ---- 能力の自動生成 ----
const ROSTER_PITCH = {};
const ROSTER_ROWS = (() => {
  const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const BASE = { 1: 30, 2: 37, 3: 45, 4: 54 };
  const F_KEYS = { m: 0, p: 1, s: 2, d: 3 }, P_KEYS = { v: 0, c: 1, t: 2, b: 3 };
  const F_BIAS = ['meet', 'power', 'speed', 'field'], P_BIAS = ['velo', 'ctrl', 'stam', 'brk'];
  const rows = [];
  for (const [school, list] of Object.entries(ROSTER_SPEC)) {
    const sd = RIVAL_SCHOOL_DEFS.find(s => s.id === school);
    list.forEach(([id, name, role, pos, tier, shape, traits, pitches], i) => {
      let h = hash(id);
      const rnd = () => { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; return (h % 1000) / 1000; };
      const keys = role === 'F' ? F_KEYS : P_KEYS, bias = role === 'F' ? F_BIAS : P_BIAS;
      const st = [0, 1, 2, 3].map(k => {
        let v = BASE[tier] + Math.round(rnd() * 6 - 3);
        const at = shape.split('').findIndex(c => keys[c] === k);
        v += at === 0 ? 9 : at === 1 ? 5 : at === 2 ? 3 : shape ? -3 : 0;
        if (sd) v += sd.bias[bias[k]] || 0;
        return Math.max(12, v);
      });
      const grow = Math.round((0.95 + rnd() * 0.2) * 100) / 100, brk = Math.round((0.95 + tier * 0.04 + rnd() * 0.08) * 100) / 100;
      const wear = school === 'hoken' ? 1 : 1 + Math.floor(rnd() * 3);
      // 新しい文房具は周回数で解放（相手校の選手は「その学校に勝った次の周回から」）
      const unlock = sd ? 0 : tier === 1 ? 0 : tier === 2 ? 1 + (i % 4) : 4 + (i % 7);
      rows.push([id, name, '', role, pos, tier, ...st, grow, brk, wear, traits ? traits.split(' ') : [], unlock, school || null]);
      if (pitches) ROSTER_PITCH[id] = pitches.split(' ');
    });
  }
  return rows;
})();
