// ===== 相性 =====
// tier: 'blue'（青） / 'gold'（金） / 'rainbow'（虹）
// members: 対象の選手。need: 何人そろえば発動するか（'all' は全員必須）。省略時は2人
// eff: そろった対象選手全員にかかる能力補正（基礎能力・サブ能力どちらも可。マイナスは不仲）
const COMPATS = [
  // ---- 2人組（青） ----
  { id: 'c01', name: '書いて消して', tier: 'blue', members: ['pencil', 'eraser'], eff: { meet: 4, catch: 3, stab: 4 } },
  { id: 'c02', name: 'とがった絆', tier: 'blue', members: ['pencil', 'sharpener'], eff: { grow: 6, meet: 3, speed: 3 } },
  { id: 'c03', name: '製図コンビ', tier: 'blue', members: ['ruler', 'triangle'], eff: { field: 4, arm: 3 } },
  { id: 'c04', name: '作図の達人', tier: 'blue', members: ['triangle', 'compass'], eff: { field: 3, catch: 3, brk: 5 } },
  { id: 'c05', name: '工作名人', tier: 'blue', members: ['glue', 'scissors'], eff: { meet: 3, power: 3, spirit: 5 } },
  { id: 'c06', name: 'ハンコ押し', tier: 'blue', members: ['stamp', 'note'], eff: { power: 3, stab: 4 } },
  { id: 'c07', name: 'つながる力', tier: 'blue', members: ['clip', 'linkclip'], eff: { speed: 4, field: 3, spirit: 4 } },
  { id: 'c08', name: 'とめ具ライバル', tier: 'blue', members: ['clip', 'safetypin'], eff: { spirit: -4, field: -2, brk: 4 } },
  { id: 'c09', name: '表紙で張り合う', tier: 'blue', members: ['note', 'notebook'], eff: { stab: -5, grow: 4 } },
  { id: 'c10', name: '絵ごころ', tier: 'blue', members: ['palette', 'brush'], eff: { cv: 4, meet: 3, awk: 5 } },
  { id: 'c11', name: 'カラフル', tier: 'blue', members: ['crayon', 'palette'], eff: { luck: 6, meet: 2 } },
  { id: 'c12', name: 'インク仲間', tier: 'blue', members: ['pen', 'fountain'], eff: { ctrl: 4, velo: 2, stab: 4 } },
  { id: 'c13', name: 'メモ魔', tier: 'blue', members: ['memo', 'tag'], eff: { ctrl: 3, meet: 3 } },
  { id: 'c14', name: '予定は完璧', tier: 'blue', members: ['calendar', 'memo'], eff: { stam: 4, stab: 5 } },
  { id: 'c15', name: '世界を測る', tier: 'blue', members: ['globe', 'compass'], eff: { power: 4, field: 3 } },
  { id: 'c16', name: '調べ学習', tier: 'blue', members: ['magnifier', 'books'], eff: { ctrl: 4, meet: 4, grow: 4 } },
  { id: 'c17', name: '出力完了', tier: 'blue', members: ['keyboard', 'printer'], eff: { meet: 4, power: 4 } },
  { id: 'c18', name: '計算ずく', tier: 'blue', members: ['abacus', 'calendar'], eff: { catch: 4, ctrl: 3, stab: 4 } },
  { id: 'c19', name: 'ページの友', tier: 'blue', members: ['bookmark', 'books'], eff: { meet: 3, speed: 3, luck: 4 } },
  { id: 'c20', name: 'テスト前夜', tier: 'blue', members: ['card', 'pencil'], eff: { grow: 7, rot: -4 } },
  { id: 'c21', name: '整理整頓', tier: 'blue', members: ['folder', 'clipboard'], eff: { field: 3, catch: 3, rot: 5 } },
  { id: 'c22', name: 'とがり争い', tier: 'blue', members: ['pushpin', 'pin'], eff: { spirit: -5, velo: 3, speed: 2 } },
  { id: 'c23', name: '消せない印刷', tier: 'blue', members: ['eraser', 'printer'], eff: { stab: -5, luck: -4 } },
  // ---- 2人組（金） ----
  { id: 'g01', name: '書道の心', tier: 'gold', members: ['brush', 'inkstone'], eff: { ctrl: 14, cv: 10, catch: 12, spirit: 14, stab: 10 } },
  { id: 'g02', name: 'お届けバッテリー', tier: 'gold', members: ['envelope', 'postbox'], eff: { velo: 8, ctrl: 10, sk: 10, fk: 10, catch: 10, spirit: 12 } },
  { id: 'g03', name: 'いにしえの書', tier: 'gold', members: ['quill', 'scroll'], eff: { velo: 8, ctrl: 12, sl: 10, cv: 10, awk: 20, brk: 16 } },
  { id: 'g04', name: '重しと紙', tier: 'gold', members: ['trophy', 'note'], eff: { meet: 10, power: 12, stab: 16, rot: 16 } },
  // ---- グループ（3人以上） ----
  { id: 'm01', name: 'とじ具の会', tier: 'blue', members: ['clip', 'linkclip', 'safetypin', 'pin', 'pushpin'], need: 3, eff: { field: 3, catch: 3, spirit: 4 } },
  { id: 'm02', name: '紙もの同盟', tier: 'blue', members: ['note', 'notebook', 'memo', 'tag', 'card', 'calendar', 'envelope', 'folder', 'bookmark'], need: 4, eff: { grow: 5, stab: 4, rot: -2 } },
  { id: 'm03', name: '筆記用具', tier: 'blue', members: ['pencil', 'pen', 'fountain', 'crayon', 'quill', 'nib', 'brush'], need: 3, eff: { meet: 3, ctrl: 3, luck: 4 } },
  { id: 'm04', name: '製図セット', tier: 'gold', members: ['ruler', 'triangle', 'compass'], need: 'all', eff: { field: 14, arm: 12, catch: 12, brk: 20, stab: 12 } },
  { id: 'm05', name: '書道セット', tier: 'gold', members: ['brush', 'inkstone', 'kakizome'], need: 'all', eff: { meet: 12, power: 12, ctrl: 14, fk: 12, awk: 24, spirit: 16 } },
  { id: 'm06', name: '事務用品', tier: 'gold', members: ['stamp', 'clipboard', 'folder', 'keyboard', 'printer'], need: 4, eff: { meet: 10, power: 10, catch: 10, grow: 16, rot: 12 } },
  { id: 'm07', name: '学びの道具', tier: 'blue', members: ['abacus', 'globe', 'magnifier', 'books', 'card'], need: 3, eff: { grow: 6, brk: 5 } },
  { id: 'm08', name: '絵の具箱', tier: 'blue', members: ['crayon', 'palette', 'brush', 'kakizome'], need: 3, eff: { awk: 7, luck: 5, cv: 3 } },
  // ---- 虹（全員必須） ----
  { id: 'r01', name: '文豪', tier: 'rainbow', members: ['fountain', 'quill', 'scroll', 'notebook'], need: 'all', eff: { meet: 25, power: 20, velo: 13, ctrl: 25, sl: 18, cv: 18, grow: 60, awk: 45, brk: 45, spirit: 36, stab: 36 } },
  { id: 'r02', name: '最強の筆箱', tier: 'rainbow', members: ['pencil', 'eraser', 'ruler', 'sharpener', 'scissors', 'glue'], need: 'all', eff: { meet: 23, power: 23, speed: 23, arm: 23, field: 23, catch: 23, grow: 45, spirit: 45, stab: 45, luck: 30 } },

  // ===== 新しい文房具 =====
  { id: 'nb01', name: '芯の通った仲', tier: 'blue', members: ['sharp', 'lead'], eff: { meet: 3, speed: 3 } },
  { id: 'nb02', name: 'けずって育つ', tier: 'blue', members: ['chibipencil', 'sharpener'], eff: { grow: 6, meet: 3 } },
  { id: 'nb03', name: 'えんぴつ一家', tier: 'blue', members: ['pencil', 'pencil2b', 'redpencil', 'colorpencil', 'chibipencil'], need: 3, eff: { meet: 3, power: 3, spirit: 4 } },
  { id: 'nb04', name: '線を引く', tier: 'blue', members: ['highlighter', 'ruler'], eff: { meet: 3, speed: 3 } },
  { id: 'nb05', name: 'マーカーズ', tier: 'blue', members: ['marker', 'highlighter'], eff: { power: 4, meet: 2 } },
  { id: 'nb06', name: '筆の流れ', tier: 'blue', members: ['brushpen', 'brush'], eff: { cv: 4, ctrl: 3 } },
  { id: 'nb07', name: '消しの達人', tier: 'blue', members: ['kneaded', 'eraser'], eff: { field: 3, catch: 3, stab: 4 } },
  { id: 'nb08', name: '修正バッテリー', tier: 'blue', members: ['corrtape', 'corrfluid'], eff: { catch: 3, ctrl: 3, stab: 4 } },
  { id: 'nb09', name: 'のり仲間', tier: 'blue', members: ['glustick', 'liqglue', 'glue'], eff: { meet: 3, ctrl: 2, spirit: 4 } },
  { id: 'nb10', name: 'テープ三兄弟', tier: 'blue', members: ['cellotape', 'gumtape', 'maskingtape'], eff: { catch: 3, power: 2, stab: 2 } },
  { id: 'nb11', name: 'とめる力', tier: 'blue', members: ['stapler', 'staples'], eff: { velo: 3, meet: 3, spirit: 4 } },
  { id: 'nb12', name: '刃と台', tier: 'blue', members: ['cutter', 'cutmat'], eff: { sl: 4, catch: 4 } },
  { id: 'nb13', name: '穴あけ', tier: 'blue', members: ['punch', 'looseleaf'], eff: { power: 3, speed: 3 } },
  { id: 'nb14', name: 'はかる道具', tier: 'blue', members: ['protractor', 'tapemeasure', 'ruler'], eff: { field: 3, arm: 3 } },
  { id: 'nb15', name: 'いろがみ姉妹', tier: 'blue', members: ['origami', 'goldorigami'], eff: { grow: 5, luck: 5, speed: 2 } },
  { id: 'nb16', name: '紙の束', tier: 'blue', members: ['genko', 'gayoshi', 'looseleaf', 'shitajiki'], need: 3, eff: { field: 3, grow: 5 } },
  { id: 'nb17', name: 'ふでばこの中', tier: 'blue', members: ['pencase', 'sharp', 'lead', 'kneaded', 'chibipencil', 'redpencil'], need: 3, eff: { catch: 3, field: 2, spirit: 4 } },
  { id: 'nb18', name: '机の上', tier: 'blue', members: ['penstand', 'pencase'], eff: { power: 3, stab: 5 } },
  { id: 'nb19', name: 'ファイリング', tier: 'blue', members: ['clearfile', 'binder', 'folder'], eff: { field: 3, catch: 3 } },
  { id: 'nb20', name: '計算と記録', tier: 'blue', members: ['calculator', 'labeler'], eff: { ctrl: 3, meet: 3 } },
  { id: 'nb21', name: 'はんこ台', tier: 'blue', members: ['stamppad', 'stamp'], eff: { power: 3, field: 3 } },
  { id: 'nb22', name: '紙の天敵', tier: 'blue', members: ['shredder', 'genko'], eff: { velo: 3, spirit: -5, stab: -2 } },
  { id: 'nb23', name: 'くっつく金属', tier: 'blue', members: ['magnet', 'splitpin', 'staples', 'clip'], eff: { field: 3, speed: 3 } },
  { id: 'nb24', name: 'シャーペン派の筆箱', tier: 'gold', members: ['sharp', 'lead', 'kneaded', 'pencase', 'protractor'], need: 'all', eff: { meet: 12, speed: 10, field: 10, catch: 10, brk: 16, stab: 10 } },
  { id: 'nb25', name: '事務室の主力', tier: 'gold', members: ['shredder', 'stapler', 'punch', 'calculator', 'labeler'], need: 4, eff: { velo: 8, ctrl: 10, meet: 8, power: 10, grow: 12, rot: 12 } },

  // ===== 理科室実業 =====
  { id: 'ri01', name: '火の番', tier: 'blue', members: ['gasburner', 'alcohollamp'], eff: { velo: 3, stam: 3 } },
  { id: 'ri02', name: 'ガラス器具', tier: 'blue', members: ['beaker', 'flask', 'testtube', 'funnel', 'dropper'], need: 3, eff: { ctrl: 3, catch: 2, stab: 4 } },
  { id: 'ri03', name: '観察コンビ', tier: 'blue', members: ['microscope', 'prepara'], eff: { meet: 3, catch: 3, awk: 4 } },
  { id: 'ri04', name: '人体の不思議', tier: 'blue', members: ['anatomy', 'skeleton'], eff: { power: 4, arm: 2 } },
  { id: 'ri05', name: '豆電球の回路', tier: 'blue', members: ['battery', 'bulb'], eff: { stam: 3, meet: 3 } },
  { id: 'ri06', name: '精密作業', tier: 'blue', members: ['tweezers', 'dropper'], eff: { field: 3, catch: 3 } },
  { id: 'ri07', name: 'ゆれとつりあい', tier: 'blue', members: ['pendulum', 'balance'], eff: { meet: 3, field: 3 } },
  { id: 'ri08', name: 'よく見える', tier: 'blue', members: ['loupe', 'microscope', 'goggles', 'magnifier'], eff: { meet: 3, catch: 2 } },
  { id: 'ri09', name: '実験成功', tier: 'gold', members: ['gasburner', 'beaker', 'flask', 'testtube', 'goggles'], need: 4, eff: { velo: 8, ctrl: 12, sl: 10, field: 10, awk: 16, brk: 12 } },

  // ===== 音楽室学園 =====
  { id: 'on01', name: 'リズム隊', tier: 'blue', members: ['metronome', 'gakufu'], eff: { ctrl: 4, catch: 3 } },
  { id: 'on02', name: 'たいこ', tier: 'blue', members: ['odaiko', 'bachi'], eff: { power: 4, speed: 2 } },
  { id: 'on03', name: '打楽器', tier: 'blue', members: ['castanet', 'tambourine', 'triangle_m', 'woodblock', 'cymbal'], need: 3, eff: { speed: 3, spirit: 5 } },
  { id: 'on04', name: '鍵盤', tier: 'blue', members: ['piano', 'melodica', 'accordion'], eff: { velo: 2, stam: 3, power: 2 } },
  { id: 'on05', name: '木と鉄', tier: 'blue', members: ['mokkin', 'tekkin'], eff: { meet: 4, field: 2 } },
  { id: 'on06', name: '吹く楽器', tier: 'blue', members: ['recorder', 'harmonica', 'ocarina', 'melodica'], eff: { stam: 2, speed: 2, ctrl: 2 } },
  { id: 'on07', name: '合奏', tier: 'gold', members: ['piano', 'metronome', 'gakufu', 'odaiko', 'recorder'], need: 4, eff: { velo: 8, ctrl: 12, meet: 10, power: 10, spirit: 16, stab: 12 } },

  // ===== 図工工業 =====
  { id: 'zu01', name: '打ちこむ', tier: 'blue', members: ['hammer', 'nail'], eff: { power: 4, field: 2 } },
  { id: 'zu02', name: 'のこぎり兄弟', tier: 'blue', members: ['saw', 'itonoko'], eff: { sl: 3, sh: 3, ctrl: 2 } },
  { id: 'zu03', name: '穴をあける', tier: 'blue', members: ['drill', 'kiri'], eff: { power: 3, velo: 3 } },
  { id: 'zu04', name: 'ねんど細工', tier: 'blue', members: ['clay', 'claybera'], eff: { catch: 3, field: 3, grow: 4 } },
  { id: 'zu05', name: '工具箱', tier: 'blue', members: ['pliers', 'driver', 'hammer', 'drill'], need: 3, eff: { power: 3, arm: 3 } },
  { id: 'zu06', name: 'くっつける', tier: 'blue', members: ['gluegun', 'bond', 'glue'], eff: { ctrl: 3, meet: 3, stab: 2 } },
  { id: 'zu07', name: '仕上げ', tier: 'blue', members: ['file', 'varnish'], eff: { ctrl: 3, meet: 3 } },
  { id: 'zu08', name: '絵の道具', tier: 'blue', members: ['palette_s', 'fudearai', 'sketchbook', 'palette', 'brush'], need: 3, eff: { meet: 2, field: 2, awk: 5 } },
  { id: 'zu09', name: '彫刻', tier: 'blue', members: ['chisel', 'hammer'], eff: { field: 3, power: 2, awk: 4 } },
  { id: 'zu10', name: '大工の棟梁', tier: 'gold', members: ['drill', 'hammer', 'saw', 'nail', 'pliers'], need: 4, eff: { power: 14, arm: 10, velo: 8, sl: 8, spirit: 14, rot: 10 } },

  // ===== 書道院 =====
  { id: 'sd01', name: '墨と朱', tier: 'blue', members: ['sumi', 'shuzumi'], eff: { cv: 3, ctrl: 3 } },
  { id: 'sd02', name: '大小の筆', tier: 'blue', members: ['taihitsu', 'kofude'], eff: { power: 3, ctrl: 3 } },
  { id: 'sd03', name: '墨をする', tier: 'blue', members: ['sumi', 'inkstone', 'suiteki'], eff: { ctrl: 3, field: 3 } },
  { id: 'sd04', name: '筆の置き場', tier: 'blue', members: ['fudekake', 'fudeoki', 'fudemaki'], eff: { field: 3, stab: 4 } },
  { id: 'sd05', name: '紙と下じき', tier: 'blue', members: ['hanshi', 'mousen'], eff: { meet: 3, catch: 3 } },
  { id: 'sd06', name: '落款', tier: 'blue', members: ['rakkan', 'inniku'], eff: { field: 3, power: 2, stab: 2 } },
  { id: 'sd07', name: '飾る書', tier: 'blue', members: ['kakejiku', 'shikishi', 'tanzaku', 'sensu'], eff: { meet: 2, power: 2, luck: 4 } },
  { id: 'sd08', name: 'お手本どおり', tier: 'blue', members: ['tehon', 'hanshi'], eff: { meet: 3, grow: 5 } },
  { id: 'sd09', name: '墨か墨汁か', tier: 'blue', members: ['bokuju', 'sumi'], eff: { velo: 3, ctrl: -2, spirit: -4 } },
  { id: 'sd10', name: '文房四宝', tier: 'gold', members: ['taihitsu', 'sumi', 'hanshi', 'inkstone'], need: 'all', eff: { meet: 12, power: 10, ctrl: 14, cv: 10, awk: 20, spirit: 16 } },

  // ===== 体育倉庫高校 =====
  { id: 'ta01', name: 'ボール仲間', tier: 'blue', members: ['dodgeball', 'medicineball', 'softball', 'volleyball', 'ballbasket'], need: 3, eff: { velo: 3, power: 2, stam: 2 } },
  { id: 'ta02', name: 'リレー', tier: 'blue', members: ['baton', 'bib', 'stopwatch'], eff: { speed: 4, spirit: 2 } },
  { id: 'ta03', name: '陸上部', tier: 'blue', members: ['hurdle', 'stopwatch', 'linemarker'], eff: { speed: 3, meet: 2 } },
  { id: 'ta04', name: '器械体操', tier: 'blue', members: ['tobibako', 'tetsubo', 'mat'], eff: { field: 3, power: 2, catch: 2 } },
  { id: 'ta05', name: '回る遊び', tier: 'blue', members: ['hulahoop', 'jumprope'], eff: { stam: 3, speed: 3 } },
  { id: 'ta06', name: '審判', tier: 'blue', members: ['whistle', 'cone'], eff: { catch: 3, field: 3 } },
  { id: 'ta07', name: '力くらべ', tier: 'blue', members: ['tsuna', 'medicineball'], eff: { power: 4, stam: 2 } },
  { id: 'ta08', name: '運動会', tier: 'gold', members: ['baton', 'tsuna', 'ballbasket', 'linemarker', 'whistle'], need: 4, eff: { speed: 12, power: 10, stam: 10, meet: 6, spirit: 18, stab: 10 } },

  // ===== 給食センター高校 =====
  { id: 'kk01', name: '食器セット', tier: 'blue', members: ['fork', 'spoon', 'spork'], eff: { fk: 3, cv: 3, ctrl: 2 } },
  { id: 'kk02', name: '牛乳とストロー', tier: 'blue', members: ['milk', 'straw'], eff: { meet: 3, field: 3 } },
  { id: 'kk03', name: 'おはしとはしばこ', tier: 'blue', members: ['ohashi', 'hashibako'], eff: { field: 3, meet: 3 } },
  { id: 'kk04', name: 'よそう係', tier: 'blue', members: ['otama', 'shamoji', 'shokkan'], eff: { catch: 3, power: 3 } },
  { id: 'kk05', name: '給食当番', tier: 'blue', members: ['mask', 'kyushokubukuro', 'napkin', 'haizendai'], need: 3, eff: { spirit: 5, stab: 4, field: 2 } },
  { id: 'kk06', name: 'トレーにのせて', tier: 'blue', members: ['tray', 'lunchmat', 'shiruwan'], eff: { stam: 3, field: 2, catch: 2 } },
  { id: 'kk07', name: '献立どおり', tier: 'blue', members: ['kondate', 'shokkan'], eff: { ctrl: 3, stam: 3, power: 2 } },
  { id: 'kk08', name: 'いただきます', tier: 'gold', members: ['shokkan', 'otama', 'ohashi', 'milk', 'kondate'], need: 4, eff: { stam: 14, power: 10, meet: 10, catch: 10, grow: 14, stab: 12 } },

  // ===== 家庭科室高校 =====
  { id: 'kt01', name: '裁縫セット', tier: 'blue', members: ['mishin', 'nuibari', 'itomaki', 'yubinuki', 'saihoubako'], need: 3, eff: { ctrl: 3, meet: 3, field: 2 } },
  { id: 'kt02', name: 'ボタンつけ', tier: 'blue', members: ['button', 'nuibari'], eff: { meet: 3, ctrl: 3 } },
  { id: 'kt03', name: 'お湯をわかす', tier: 'blue', members: ['yakan', 'pot'], eff: { stam: 3, velo: 2 } },
  { id: 'kt04', name: 'お菓子づくり', tier: 'blue', members: ['awadateki', 'bowl', 'hakari'], eff: { cv: 3, meet: 2, field: 2 } },
  { id: 'kt05', name: '炒めもの', tier: 'blue', members: ['fryingpan', 'nabe'], eff: { power: 3, meet: 3 } },
  { id: 'kt06', name: '台所', tier: 'blue', members: ['manaita', 'zaru', 'fukin'], eff: { catch: 3, field: 3 } },
  { id: 'kt07', name: 'エプロンとアイロン', tier: 'blue', members: ['apron', 'iron'], eff: { field: 3, stab: 4 } },
  { id: 'kt08', name: '家庭科の達人', tier: 'gold', members: ['mishin', 'fryingpan', 'iron', 'saihoubako', 'hakari'], need: 4, eff: { velo: 8, ctrl: 12, meet: 12, power: 8, field: 8, grow: 12 } },

  // ===== 教室大附属 =====
  { id: 'kc01', name: '黒板セット', tier: 'blue', members: ['kokuban', 'chalk', 'kokubankeshi'], eff: { catch: 3, ctrl: 3, field: 2 } },
  { id: 'kc02', name: 'つくえといす', tier: 'blue', members: ['tsukue', 'isu'], eff: { power: 3, meet: 3, stab: 2 } },
  { id: 'kc03', name: '時間割どおり', tier: 'blue', members: ['tokei', 'jikanwari', 'chime'], eff: { ctrl: 3, field: 2, stab: 4 } },
  { id: 'kc04', name: '冷暖房', tier: 'blue', members: ['stove', 'fan', 'aircon'], eff: { velo: 3, stam: 3 } },
  { id: 'kc05', name: '掲示係', tier: 'blue', members: ['keijiban', 'nisshi', 'gakkyubunko'], eff: { meet: 3, grow: 4 } },
  { id: 'kc06', name: '教室のうしろ', tier: 'blue', members: ['locker', 'curtain'], eff: { field: 3, power: 2 } },
  { id: 'kc07', name: '席がえ', tier: 'blue', members: ['kujibiki', 'tsukue'], eff: { luck: 6, meet: 2 } },
  { id: 'kc08', name: '授業開始', tier: 'gold', members: ['chime', 'kokuban', 'tokei', 'tsukue', 'chalk'], need: 4, eff: { meet: 10, ctrl: 12, field: 10, velo: 8, spirit: 14, stab: 14 } },

  // ===== 図書室高校 =====
  { id: 'ts01', name: '辞書三兄弟', tier: 'blue', members: ['jisho', 'kanjijiten', 'eigojisho'], eff: { meet: 3, ctrl: 3 } },
  { id: 'ts02', name: '本棚', tier: 'blue', members: ['hondana', 'bookend'], eff: { field: 3, catch: 3 } },
  { id: 'ts03', name: '返却コーナー', tier: 'blue', members: ['booktruck', 'henkyakubako'], eff: { speed: 3, field: 2, stab: 2 } },
  { id: 'ts04', name: '読みもの', tier: 'blue', members: ['novel', 'manga', 'ehon', 'zasshi', 'shinbun'], need: 3, eff: { meet: 3, awk: 4, luck: 2 } },
  { id: 'ts05', name: '貸し出し', tier: 'blue', members: ['toshocard', 'bookcover', 'pop'], eff: { ctrl: 2, catch: 2, meet: 2, spirit: 4 } },
  { id: 'ts06', name: '調べもの', tier: 'blue', members: ['pasokon', 'chizu', 'books'], eff: { ctrl: 3, field: 3, meet: 2 } },
  { id: 'ts07', name: '教科書とノート', tier: 'blue', members: ['kyokasho', 'note'], eff: { meet: 3, grow: 5 } },
  { id: 'ts08', name: 'まんが禁止', tier: 'blue', members: ['kyokasho', 'manga'], eff: { cv: 3, spirit: -4, stab: -2 } },
  { id: 'ts09', name: '図書委員', tier: 'gold', members: ['novel', 'jisho', 'hondana', 'toshocard', 'kyokasho'], need: 4, eff: { meet: 14, power: 8, ctrl: 10, field: 8, awk: 16, grow: 12 } },

  // ===== 清掃工業 =====
  { id: 'se01', name: 'ほうきとちりとり', tier: 'blue', members: ['houki', 'chiritori'], eff: { field: 4, catch: 3 } },
  { id: 'se02', name: '水まわり', tier: 'blue', members: ['hose', 'bucket', 'mop', 'deckbrush'], eff: { velo: 2, stam: 2, field: 3 } },
  { id: 'se03', name: 'ごしごし', tier: 'blue', members: ['sponge', 'tawashi', 'senzai'], eff: { ctrl: 3, velo: 2, stab: 2 } },
  { id: 'se04', name: 'ぞうきんがけ', tier: 'blue', members: ['zokin', 'bucket'], eff: { field: 3, speed: 3 } },
  { id: 'se05', name: 'ゴミ出し', tier: 'blue', members: ['gomibako', 'gomibukuro', 'gomutebukuro'], eff: { catch: 3, rot: 5 } },
  { id: 'se06', name: '高いところ', tier: 'blue', members: ['hataki', 'squeegee'], eff: { speed: 3, arm: 3 } },
  { id: 'se07', name: '落ち葉そうじ', tier: 'blue', members: ['kumade', 'houki'], eff: { field: 3, arm: 2 } },
  { id: 'se08', name: '当番制', tier: 'blue', members: ['toubanhyo', 'soujiki'], eff: { velo: 2, stab: 5, spirit: 4 } },
  { id: 'se09', name: '大掃除', tier: 'gold', members: ['soujiki', 'houki', 'mop', 'zokin', 'bucket'], need: 4, eff: { velo: 8, stam: 12, field: 14, catch: 10, rot: 16, spirit: 12 } },

  // ===== 保健室学園 =====
  { id: 'hk01', name: '身体測定', tier: 'blue', members: ['shinchokei', 'taijukei', 'shiryoku'], eff: { meet: 3, power: 3, grow: 4 } },
  { id: 'hk02', name: 'けがの手当て', tier: 'blue', members: ['bansoko', 'houtai', 'gauze', 'shodokueki'], eff: { catch: 2, stab: 4, rot: 5 } },
  { id: 'hk03', name: '熱をはかる', tier: 'blue', members: ['taionkei', 'netsusama', 'hyono'], eff: { ctrl: 3, stam: 3 } },
  { id: 'hk04', name: 'ひと休み', tier: 'blue', members: ['bed', 'tsuitate'], eff: { catch: 3, stab: 5 } },
  { id: 'hk05', name: '診察', tier: 'blue', members: ['choshinki', 'kusuribako'], eff: { catch: 3, meet: 3 } },
  { id: 'hk06', name: '急いで運ぶ', tier: 'blue', members: ['tanka', 'bed'], eff: { power: 3, spirit: 4 } },
  { id: 'hk07', name: '目と肩のケア', tier: 'blue', members: ['megusuri', 'shippu'], eff: { ctrl: 3, arm: 3 } },
  { id: 'hk08', name: '保健だより', tier: 'blue', members: ['hokendayori', 'kusuribako'], eff: { meet: 3, luck: 4 } },
  { id: 'hk09', name: '保健室の先生', tier: 'gold', members: ['choshinki', 'kusuribako', 'taionkei', 'houtai', 'bed'], need: 4, eff: { meet: 8, catch: 10, ctrl: 10, stam: 10, stab: 20, rot: 20 } },

  // ===== 通学路高校 =====
  { id: 'tg01', name: '雨の日', tier: 'blue', members: ['kasa', 'kappa', 'nagagutsu'], eff: { field: 2, speed: 2, stab: 4 } },
  { id: 'tg02', name: '安全グッズ', tier: 'blue', members: ['helmet', 'buzzer', 'bell', 'flashlight', 'bosaizukin'], need: 3, eff: { catch: 2, ctrl: 2, speed: 2, spirit: 4 } },
  { id: 'tg03', name: 'ハンカチとティッシュ', tier: 'blue', members: ['handkerchief', 'tissue'], eff: { meet: 3, speed: 3 } },
  { id: 'tg04', name: '1年生セット', tier: 'blue', members: ['randoseru', 'kiiroiboshi', 'nafuda', 'uwabaki'], eff: { speed: 3, grow: 5 } },
  { id: 'tg05', name: '連絡帳', tier: 'blue', members: ['renrakucho', 'randoseru'], eff: { meet: 3, catch: 3 } },
  { id: 'tg06', name: '電車通学', tier: 'blue', members: ['teikiken', 'suito'], eff: { speed: 3, stam: 3 } },
  { id: 'tg07', name: '横断歩道', tier: 'blue', members: ['hata', 'kiiroiboshi'], eff: { power: 3, field: 2, spirit: 4 } },
  { id: 'tg08', name: '交通安全', tier: 'gold', members: ['hata', 'buzzer', 'helmet', 'kiiroiboshi', 'randoseru'], need: 4, eff: { speed: 14, field: 10, catch: 10, ctrl: 10, spirit: 16, stab: 10 } },

  // ===== 職員室学院 =====
  { id: 'sk01', name: '採点', tier: 'blue', members: ['akapen', 'shikenmondai', 'seisekihyo'], eff: { meet: 3, ctrl: 3 } },
  { id: 'sk02', name: '表彰式', tier: 'blue', members: ['shojo', 'hyoshodai', 'kochohanko'], eff: { power: 3, meet: 3, spirit: 4 } },
  { id: 'sk03', name: '印刷室', tier: 'blue', members: ['copyki', 'gakkodayori'], eff: { stam: 3, meet: 3 } },
  { id: 'sk04', name: '職員会議', tier: 'blue', members: ['whiteboard', 'jimuisu', 'yunomi'], eff: { ctrl: 2, field: 2, stab: 4 } },
  { id: 'sk05', name: '校内放送', tier: 'blue', members: ['mic', 'megaphone'], eff: { power: 3, meet: 2, spirit: 4 } },
  { id: 'sk06', name: '出席確認', tier: 'blue', members: ['shussekibo', 'denwa'], eff: { catch: 3, velo: 2, ctrl: 2 } },
  { id: 'sk07', name: '鍵の管理', tier: 'blue', members: ['kagi', 'cabinet'], eff: { speed: 3, field: 3 } },
  { id: 'sk08', name: '学校の顔', tier: 'blue', members: ['kouki', 'kochohanko'], eff: { power: 3, stab: 4 } },
  { id: 'sk09', name: '職員室のぬし', tier: 'rainbow', members: ['kochohanko', 'kagi', 'kouki', 'shussekibo', 'seisekihyo'], need: 'all', eff: { meet: 25, power: 23, speed: 18, field: 18, velo: 13, ctrl: 25, grow: 45, brk: 45, spirit: 36, stab: 36 } },

  // ===== 学校をまたぐ相性 =====
  { id: 'x01', name: '鐘の音', tier: 'blue', members: ['handbell', 'chime'], eff: { ctrl: 3, meet: 3, luck: 4 } },
  { id: 'x02', name: '音量バトル', tier: 'blue', members: ['cymbal', 'megaphone'], eff: { power: 3, spirit: -4, stab: -2 } },
  { id: 'x03', name: '放送部', tier: 'blue', members: ['speaker', 'mic'], eff: { power: 3, meet: 3, spirit: 4 } },
  { id: 'x04', name: '赤ペン先生', tier: 'blue', members: ['akapen', 'redpencil'], eff: { meet: 3, catch: 2 } },
  { id: 'x05', name: 'はかる仲間', tier: 'blue', members: ['hakari', 'balance', 'taijukei'], eff: { field: 2, ctrl: 2, stab: 4 } },
  { id: 'x06', name: '時を刻む', tier: 'blue', members: ['tokei', 'stopwatch', 'metronome', 'calendar'], eff: { ctrl: 3, speed: 2, stab: 2 } },
  { id: 'x07', name: '黒板と消しゴム', tier: 'blue', members: ['kokubankeshi', 'eraser'], eff: { field: 3, catch: 3 } },
];
const COMPAT_TIER_NAME = { blue: '青', gold: '金', rainbow: '虹' };

// ===== 自動でできる青相性（同じ特徴を持つ2人） =====
// 1つ1つは小さい（能力+4前後）が、1人あたり4〜8件あるので、チームを組むといくつも同時に発動して積み重なる。
// 特徴ごとに「その特徴を持つ選手」を並べる。相手校の選手は同じ学校どうしも組み合わせの候補になる。
const COMPAT_TAGS = {
  paper: ['紙', 'note notebook memo tag card calendar envelope folder bookmark origami goldorigami gayoshi genko looseleaf hanshi shikishi tanzaku tehon kakejiku sketchbook gakufu books scroll ehon novel shinbun zasshi manga kyokasho jisho kanjijiten eigojisho toshocard pop chizu nisshi gakkyubunko jikanwari kondate renrakucho hokendayori gakkodayori shojo shikenmondai seisekihyo shussekibo toubanhyo shiryoku tissue kujibiki milk kakizome'],
  write: ['筆記', 'pencil pen fountain crayon quill nib brush sharp lead chibipencil pencil2b redpencil colorpencil highlighter marker brushpen taihitsu kofude chalk akapen whiteboard kokuban labeler printer keyboard'],
  erase: ['消しもの', 'eraser kneaded corrtape corrfluid kokubankeshi whiteboard sponge zokin'],
  measure: ['計測', 'ruler triangle compass protractor tapemeasure abacus calculator balance hakari taionkei shinchokei taijukei stopwatch tokei metronome shiryoku choshinki pendulum'],
  cut: ['刃物', 'scissors cutter cutmat sharpener saw itonoko chisel file kiri shredder punch manaita drill'],
  stick: ['とめ具', 'glue glustick liqglue cellotape gumtape maskingtape stapler staples clip linkclip safetypin pin pushpin splitpin magnet bond gluegun nail binder clipboard bansoko button'],
  metal: ['金属', 'clip linkclip safetypin pin pushpin splitpin staples stapler scissors cutter magnet compass nail hammer saw pliers driver drill kiri tekkin triangle_m cymbal bell kagi fork spoon spork yakan nabe fryingpan nuibari yubinuki tetsubo locker cabinet shokkan otama bowl trophy'],
  glass: ['ガラス・せともの', 'beaker flask testtube prepara bulb loupe magnifier taionkei goggles yunomi suiteki inkstone megusuri flashlight'],
  wood: ['木', 'pencil abacus mokkin woodblock tsukue isu hondana shamoji ohashi hashibako tobibako bachi sensu fudekake fudeoki kumade houki deckbrush chiritori baton tsuitate bookend'],
  cloth: ['布', 'apron napkin lunchmat fukin zokin mask handkerchief kyushokubukuro bib mousen curtain fudemaki bosaizukin houtai gauze mat bookcover kappa iron saihoubako'],
  water: ['水', 'hose bucket mop sponge senzai tawashi suiteki bokuju fudearai yakan pot milk straw suito kappa nagagutsu kasa megusuri shodokueki hyono liqglue corrfluid squeegee'],
  heat: ['火・熱', 'gasburner alcohollamp stove iron fryingpan nabe yakan pot gluegun netsusama taionkei bulb'],
  elec: ['電気', 'battery bulb pasokon printer keyboard copyki denwa speaker mic chime soujiki aircon fan stove mishin labeler calculator shredder flashlight buzzer drill'],
  sound: ['音', 'piano metronome melodica handbell ocarina recorder castanet triangle_m tambourine odaiko cymbal mokkin tekkin gakufu bachi harmonica accordion woodblock whistle chime bell buzzer speaker mic megaphone denwa'],
  sport: ['運動', 'dodgeball medicineball softball volleyball ballbasket hulahoop baton hurdle jumprope tetsubo tsuna mat tobibako cone linemarker bib stopwatch whistle suito helmet'],
  food: ['食器', 'fork spoon spork ohashi shiruwan shokkan otama shamoji milk straw tray haizendai hashibako kondate lunchmat napkin yunomi fryingpan nabe bowl zaru manaita awadateki yakan pot'],
  clean: ['そうじ', 'soujiki houki chiritori mop deckbrush zokin bucket hataki gomibako gomutebukuro gomibukuro squeegee kumade toubanhyo sponge tawashi senzai fukin kokubankeshi eraser'],
  body: ['手当て', 'anatomy skeleton bansoko houtai gauze shippu megusuri shodokueki tanka bed tsuitate hyono netsusama kusuribako choshinki mask shinchokei taijukei'],
  box: ['入れもの', 'pencase penstand folder clearfile binder envelope postbox saihoubako kusuribako cabinet locker hondana booktruck henkyakubako ballbasket gomibako randoseru kyushokubukuro hashibako fudemaki bucket bowl suito beaker flask'],
  red: ['赤', 'redpencil akapen shuzumi stamppad inniku stamp rakkan kochohanko postbox cone gasburner hata colorpencil crayon'],
  loud: ['ド派手', 'highlighter marker pop kiiroiboshi hata megaphone keijiban whiteboard shojo hyoshodai trophy goldorigami tambourine'],
  see: ['観察', 'bulb flashlight loupe magnifier microscope goggles megusuri shiryoku globe chizu'],
  road: ['通学', 'randoseru suito helmet bell flashlight kappa buzzer uwabaki nafuda kiiroiboshi kasa nagagutsu renrakucho teikiken hata bosaizukin handkerchief tissue'],
  stamp: ['はんこ', 'stamp kochohanko rakkan inniku stamppad labeler'],
  book: ['本', 'books ehon novel jisho kanjijiten eigojisho kyokasho manga zasshi shinbun chizu tehon scroll notebook bookmark bookcover bookend'],
  art: ['絵・工作', 'palette crayon colorpencil brush sketchbook gayoshi palette_s fudearai clay claybera origami scissors glue cutter'],
  tool: ['工具', 'hammer saw pliers driver drill kiri nail chisel file itonoko'],
  sew: ['さいほう', 'nuibari mishin itomaki yubinuki button saihoubako iron apron pin pushpin safetypin'],
  sharp: ['とんがり', 'pin pushpin compass nuibari kiri nail cutter sharp pencil fork tweezers sharpener'],
  round: ['まんまる', 'dodgeball softball volleyball medicineball hulahoop button globe tokei bowl zaru odaiko tambourine castanet battery magnet'],
  ink: ['すみ・インク', 'sumi bokuju shuzumi inkstone fountain pen nib quill brushpen marker stamppad inniku'],
  old: ['伝統', 'abacus scroll inkstone quill kakejiku sensu kakizome kouki odaiko'],
};
(() => {
  const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const rand = (s, salt) => (hash(s + '#' + salt) % 10000) / 10000;
  const by = PLAYER_TEMPLATES_BY_ID;
  // 特徴 → 選手。相手校は「同じ学校」も特徴として扱う
  const tags = Object.entries(COMPAT_TAGS).map(([k, [label, ids]]) => ({ k, label, ids: ids.split(' ').filter(id => by[id]) }));
  for (const d of RIVAL_SCHOOL_DEFS) tags.push({ k: 'sc_' + d.id, label: d.name.replace(/(実業|学園|工業|院|高校|大附属|学院)$/, ''), ids: PLAYER_TEMPLATES.filter(t => t.school === d.id).map(t => t.id) });
  // 手作りの2人相性と同じ組み合わせは作らない
  const made = new Set(COMPATS.filter(c => c.members.length === 2).map(c => c.members.slice().sort().join('+')));
  const cand = new Map();
  for (const t of tags) for (let i = 0; i < t.ids.length; i++) for (let j = i + 1; j < t.ids.length; j++) {
    const key = [t.ids[i], t.ids[j]].sort().join('+');
    if (!made.has(key) && !cand.has(key)) cand.set(key, t);
  }
  // 1人あたりの目安件数（4〜8）。乱数順に、両方とも目安に届いていない組み合わせから採用する
  const want = id => 4 + Math.floor(rand(id, 'deg') * 5);
  const deg = {};
  const keys = [...cand.keys()].sort((a, b) => rand(a, 'ord') - rand(b, 'ord'));
  const picked = [], pickedSet = new Set();
  for (const pass of [0, 1]) for (const key of keys) {
    if (pickedSet.has(key)) continue;
    const [a, b] = key.split('+'), da = deg[a] || 0, db = deg[b] || 0;
    const ok = pass === 0 ? da < want(a) && db < want(b) : (da < 3 && db < want(b) + 2) || (db < 3 && da < want(a) + 2);
    if (!ok) continue;
    picked.push(key); pickedSet.add(key); deg[a] = da + 1; deg[b] = db + 1;
  }
  // 効果：本家の青と同じくらいの大きさ（合計+4が中心、ときどき+6・+8、まれにサブ能力つき・マイナスつき）
  const F = ['meet', 'power', 'speed', 'arm', 'field', 'catch'], P = ['velo', 'ctrl', 'stam', 'pitch'];
  const pick = (arr, key, salt) => arr[Math.floor(rand(key, salt) * arr.length)];
  const SUBS = ['grow', 'brk', 'awk', 'stab', 'spirit', 'luck', 'rot'];
  const NAMES = ['の仲間', 'の名コンビ', 'の大親友'];
  for (const key of picked) {
    const [a, b] = key.split('+'), tag = cand.get(key);
    const ra = by[a].role, rb = by[b].role;
    const pool = ra === rb ? (ra === 'F' ? F : P) : null;
    const x = rand(key, 'lv');
    const lv = x < 0.7 ? 0 : x < 0.9 ? 1 : 2;
    const eff = {};
    const add = (k, v) => {
      if (k === 'pitch') for (const pk of PITCH_KEYS) eff[pk] = (eff[pk] || 0) + v; // 全球種
      else eff[k] = (eff[k] || 0) + v;
    };
    const s1 = pool ? pick(pool, key, 's1') : pick(F, key, 's1'), s2 = pool ? pick(pool, key, 's2') : pick(P, key, 's2');
    if (lv === 0) { if (pool && rand(key, 'one') < 0.5) add(s1, 4); else { add(s1, 2); add(s2, 2); } }
    else if (lv === 1) { add(s1, 4); add(s2, 2); }
    else { add(s1, 4); add(s2, 4); }
    if (rand(key, 'sub') < 0.15) add(pick(SUBS, key, 'sk'), 4 + Math.floor(rand(key, 'sv') * 3) * 2);
    const neg = rand(key, 'neg') < 0.05;
    if (neg) add(pick(SUBS, key, 'nk'), -2 - Math.floor(rand(key, 'nv') * 2) * 2);
    COMPATS.push({ id: 'a' + hash(key).toString(36), name: tag.label + (neg ? 'のライバル' : NAMES[lv]), tier: 'blue', auto: true, members: [a, b], eff });
  }
})();
