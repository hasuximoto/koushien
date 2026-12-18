// ===== 特殊能力（系統と段階） =====
// 各系統は段階（レベル）を持つ: -2=×, -1=△, 1=○, 2=◎, 3=金, 4=虹（0は「持っていない」）
// names に無い段階にはならない（例: 悪い段階が無い系統は、悪い方向へは下がらない）
// 段階が上がるほど試合での効果が大きくなる。習得・スカウト・アイテムで1段階ずつ上がる
// role は効く場面の分類（F=打撃・守備、P=投球、*=共通）。どの選手もすべての系統を覚えられる
const TRAIT_FAMILIES = {
  // ---- 打撃・守備（打席に立つとき・守備につくときに効く） ----
  chance: { role: 'F', desc: '得点圏での打撃', names: { '-2': 'チャンス×', '-1': 'チャンス△', 1: 'チャンス○', 2: 'チャンス◎', 3: '勝負師', 4: '千両役者' } },
  hr: { role: 'F', desc: 'ホームランの出やすさ', names: { 1: 'パワーヒッター', 2: 'アーチスト', 3: '極・アーチスト', 4: '神のアーチ' } },
  contact: { role: 'F', desc: '三振のしにくさ', names: { '-2': '扇風機', '-1': '三振', 1: 'アベレージヒッター', 2: '安打製造機', 3: '天才打者', 4: '打撃の神様' } },
  run: { role: 'F', desc: '走塁・内野安打・盗塁', names: { '-2': '走塁×', '-1': '走塁△', 1: '走塁○', 2: '韋駄天', 3: '疾風迅雷', 4: '光速' } },
  defense: { role: 'F', desc: 'チームの守備力', names: { '-2': 'エラー', '-1': '守備△', 1: '守備職人', 2: '鉄壁', 3: '伝説の名手', 4: '守護神' } },
  eye: { role: 'F', desc: '四球の選びやすさ', names: { 1: '選球眼', 2: '見極め◎', 3: '神の眼', 4: '千里眼' } },
  clutch: { role: 'F', desc: '7回以降の打撃', names: { 1: '終盤○', 2: '終盤の鬼', 3: 'ミラクル男', 4: '伝説のサヨナラ' } },
  leadoff: { role: 'F', desc: '先頭打者での出塁', names: { 1: 'チャンスメーカー', 2: '切り込み隊長', 3: '不動の1番', 4: '核弾頭' } },
  catcher: { role: 'F', desc: '捕手としてのリード（捕手のときだけ効く）', names: { '-2': 'キャッチャー×', '-1': 'キャッチャー△', 1: 'キャッチャー○', 2: 'キャッチャー◎', 3: '秀抜のリード', 4: '扇の要' } },
  // ---- 投球（マウンドに上がったときに効く） ----
  nobi: { role: 'P', desc: '空振りの奪いやすさ', names: { '-2': 'ノビ×', '-1': 'ノビ△', 1: 'ノビ○', 2: 'ノビ◎', 3: '化けノビ', 4: '極・化けノビ' } },
  heavy: { role: 'P', desc: '長打の打たれにくさ', names: { '-2': '一発病', '-1': '軽い球', 1: '重い球', 2: '鉄球', 3: '鉄球の威力', 4: '不沈艦' } },
  kshot: { role: 'P', desc: '三振の取りやすさ', names: { 1: '奪三振', 2: 'ドクターK', 3: '奪三振マシン', 4: '奪三振王' } },
  pinch: { role: 'P', desc: 'ピンチでの粘り', names: { '-2': 'ノミの心臓', '-1': 'ピンチ△', 1: 'ピンチ○', 2: 'ピンチ◎', 3: '不動の信念', 4: '鉄の心臓' } },
  control: { role: 'P', desc: '四球の出しにくさ', names: { '-2': '乱調', '-1': '四球', 1: '制球○', 2: '精密機械', 3: '制球マシン', 4: '針の穴' } },
  iron: { role: 'P', desc: 'スタミナの持ち', names: { '-1': 'スロースターター', 1: '鉄腕', 2: '無尽蔵', 3: '完全燃焼', 4: '無限の鉄腕' } },
  // ---- 共通 ----
  mood: { role: '*', desc: 'チームの調子の安定', names: { '-2': 'ムード×', '-1': '気分屋', 1: 'ムード○', 2: 'ムードメーカー', 3: '精神的支柱', 4: 'カリスマ' } },
  growth: { role: '*', desc: '練習での伸び', names: { 1: '練習の虫', 2: '努力家', 3: '不屈の努力', 4: '天賦の才' } },
};
// 特殊能力の分類（表示用）
const TRAIT_CAT = {
  F: { label: '打撃・守備', short: '打撃', when: '打席・守備で効く' },
  P: { label: '投球', short: '投球', when: '登板したときに効く' },
  '*': { label: '共通', short: '共通', when: 'いつでも効く' },
};
const TRAIT_LV_MIN = -2, TRAIT_LV_MAX = 4;
// 段階の表示種別
const traitTier = lv => (lv < 0 ? 'bad' : lv >= 4 ? 'rainbow' : lv >= 3 ? 'gold' : 'good');
const traitName = (fam, lv) => TRAIT_FAMILIES[fam].names[lv];

// 旧バージョンの特殊能力キー → [系統, 段階]（テンプレートと旧セーブデータの変換用）
const OLD_TRAIT_MAP = {
  chance: ['chance', 2], chance_bad: ['chance', -2], slugger: ['hr', 2], speedster: ['run', 2], wall: ['defense', 2],
  eye: ['eye', 1], clutch: ['clutch', 2], leadoff: ['leadoff', 2], k_man: ['contact', -1], error: ['defense', -2],
  heavy: ['heavy', 1], kshot: ['kshot', 1], pinch_p: ['pinch', 2], iron: ['iron', 1], nobi: ['nobi', 2],
  gopher: ['heavy', -2], wild: ['control', -1], mood: ['mood', 2], mood_bad: ['mood', -2],
};
// 旧形式（キーの配列）→ 新形式（{系統: 段階}）
function convertOldTraits(arr) {
  const tr = {};
  for (const k of arr || []) {
    // '系統:段階' 形式（data_roster.js）
    if (k.includes(':')) { const [f, lv] = k.split(':'); if (TRAIT_FAMILIES[f]) tr[f] = +lv; continue; }
    const m = OLD_TRAIT_MAP[k]; if (m) tr[m[0]] = m[1];
  }
  return tr;
}
