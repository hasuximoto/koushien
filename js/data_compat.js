// ===== 相性 =====
// tier: 'blue'（青） / 'gold'（金） / 'rainbow'（虹）
// members: 対象の選手。need: 何人そろえば発動するか（'all' は全員必須）。省略時は2人
// eff: そろった対象選手全員にかかる能力補正（基礎能力・サブ能力どちらも可。マイナスは不仲）
const COMPATS = [
  // ---- 2人組（青） ----
  { id: 'c01', name: '書いて消して', tier: 'blue', members: ['pencil', 'eraser'], eff: { meet: 8, catch: 6, stab: 6 } },
  { id: 'c02', name: 'とがった絆', tier: 'blue', members: ['pencil', 'sharpener'], eff: { grow: 10, meet: 6, speed: 6 } },
  { id: 'c03', name: '製図コンビ', tier: 'blue', members: ['ruler', 'triangle'], eff: { field: 8, arm: 6 } },
  { id: 'c04', name: '作図の達人', tier: 'blue', members: ['triangle', 'compass'], eff: { field: 6, catch: 6, brk: 8 } },
  { id: 'c05', name: '工作名人', tier: 'blue', members: ['glue', 'scissors'], eff: { meet: 6, power: 6, spirit: 8 } },
  { id: 'c06', name: 'ハンコ押し', tier: 'blue', members: ['stamp', 'note'], eff: { power: 6, stab: 6 } },
  { id: 'c07', name: 'つながる力', tier: 'blue', members: ['clip', 'linkclip'], eff: { speed: 8, field: 6, spirit: 6 } },
  { id: 'c08', name: 'とめ具ライバル', tier: 'blue', members: ['clip', 'safetypin'], eff: { spirit: -6, field: -4, brk: 6 } },
  { id: 'c09', name: '表紙で張り合う', tier: 'blue', members: ['note', 'notebook'], eff: { stab: -8, grow: 6 } },
  { id: 'c10', name: '絵ごころ', tier: 'blue', members: ['palette', 'brush'], eff: { cv: 8, meet: 6, awk: 8 } },
  { id: 'c11', name: 'カラフル', tier: 'blue', members: ['crayon', 'palette'], eff: { luck: 10, meet: 4 } },
  { id: 'c12', name: 'インク仲間', tier: 'blue', members: ['pen', 'fountain'], eff: { ctrl: 8, velo: 4, stab: 6 } },
  { id: 'c13', name: 'メモ魔', tier: 'blue', members: ['memo', 'tag'], eff: { ctrl: 6, meet: 6 } },
  { id: 'c14', name: '予定は完璧', tier: 'blue', members: ['calendar', 'memo'], eff: { stam: 8, stab: 8 } },
  { id: 'c15', name: '世界を測る', tier: 'blue', members: ['globe', 'compass'], eff: { power: 8, field: 6 } },
  { id: 'c16', name: '調べ学習', tier: 'blue', members: ['magnifier', 'books'], eff: { ctrl: 8, meet: 8, grow: 6 } },
  { id: 'c17', name: '出力完了', tier: 'blue', members: ['keyboard', 'printer'], eff: { meet: 8, power: 8 } },
  { id: 'c18', name: '計算ずく', tier: 'blue', members: ['abacus', 'calendar'], eff: { catch: 8, ctrl: 6, stab: 6 } },
  { id: 'c19', name: 'ページの友', tier: 'blue', members: ['bookmark', 'books'], eff: { meet: 6, speed: 6, luck: 6 } },
  { id: 'c20', name: 'テスト前夜', tier: 'blue', members: ['card', 'pencil'], eff: { grow: 12, rot: -6 } },
  { id: 'c21', name: '整理整頓', tier: 'blue', members: ['folder', 'clipboard'], eff: { field: 6, catch: 6, rot: 8 } },
  { id: 'c22', name: 'とがり争い', tier: 'blue', members: ['pushpin', 'pin'], eff: { spirit: -8, velo: 6, speed: 4 } },
  { id: 'c23', name: '消せない印刷', tier: 'blue', members: ['eraser', 'printer'], eff: { stab: -8, luck: -6 } },
  // ---- 2人組（金） ----
  { id: 'g01', name: '書道の心', tier: 'gold', members: ['brush', 'inkstone'], eff: { ctrl: 14, cv: 10, catch: 12, spirit: 14, stab: 10 } },
  { id: 'g02', name: 'お届けバッテリー', tier: 'gold', members: ['envelope', 'postbox'], eff: { velo: 8, ctrl: 10, sk: 10, fk: 10, catch: 10, spirit: 12 } },
  { id: 'g03', name: 'いにしえの書', tier: 'gold', members: ['quill', 'scroll'], eff: { velo: 8, ctrl: 12, sl: 10, cv: 10, awk: 20, brk: 16 } },
  { id: 'g04', name: '重しと紙', tier: 'gold', members: ['trophy', 'note'], eff: { meet: 10, power: 12, stab: 16, rot: 16 } },
  // ---- グループ（3人以上） ----
  { id: 'm01', name: 'とじ具の会', tier: 'blue', members: ['clip', 'linkclip', 'safetypin', 'pin', 'pushpin'], need: 3, eff: { field: 6, catch: 6, spirit: 6 } },
  { id: 'm02', name: '紙もの同盟', tier: 'blue', members: ['note', 'notebook', 'memo', 'tag', 'card', 'calendar', 'envelope', 'folder', 'bookmark'], need: 4, eff: { grow: 8, stab: 6, rot: -4 } },
  { id: 'm03', name: '筆記用具', tier: 'blue', members: ['pencil', 'pen', 'fountain', 'crayon', 'quill', 'nib', 'brush'], need: 3, eff: { meet: 6, ctrl: 6, luck: 6 } },
  { id: 'm04', name: '製図セット', tier: 'gold', members: ['ruler', 'triangle', 'compass'], need: 'all', eff: { field: 14, arm: 12, catch: 12, brk: 20, stab: 12 } },
  { id: 'm05', name: '書道セット', tier: 'gold', members: ['brush', 'inkstone', 'kakizome'], need: 'all', eff: { meet: 12, power: 12, ctrl: 14, fk: 12, awk: 24, spirit: 16 } },
  { id: 'm06', name: '事務用品', tier: 'gold', members: ['stamp', 'clipboard', 'folder', 'keyboard', 'printer'], need: 4, eff: { meet: 10, power: 10, catch: 10, grow: 16, rot: 12 } },
  { id: 'm07', name: '学びの道具', tier: 'blue', members: ['abacus', 'globe', 'magnifier', 'books', 'card'], need: 3, eff: { grow: 10, brk: 8 } },
  { id: 'm08', name: '絵の具箱', tier: 'blue', members: ['crayon', 'palette', 'brush', 'kakizome'], need: 3, eff: { awk: 12, luck: 8, cv: 6 } },
  // ---- 虹（全員必須） ----
  { id: 'r01', name: '文豪', tier: 'rainbow', members: ['fountain', 'quill', 'scroll', 'notebook'], need: 'all', eff: { meet: 20, power: 16, velo: 10, ctrl: 20, sl: 14, cv: 14, grow: 40, awk: 30, brk: 30, spirit: 24, stab: 24 } },
  { id: 'r02', name: '最強の筆箱', tier: 'rainbow', members: ['pencil', 'eraser', 'ruler', 'sharpener', 'scissors', 'glue'], need: 'all', eff: { meet: 18, power: 18, speed: 18, arm: 18, field: 18, catch: 18, grow: 30, spirit: 30, stab: 30, luck: 20 } },
];
const COMPAT_TIER_NAME = { blue: '青', gold: '金', rainbow: '虹' };
