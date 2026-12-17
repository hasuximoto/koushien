// ===== 実績とアイテム =====
// 実績: check(meta, ctx) が true になったら解除。報酬は reward（stars: スター / scout: スカウト券 / rscout: 裏スカウト券）
// ctx.kind: 'game'（試合後: ctx.g） / 'practice'（練習後: ctx.chain, ctx.school, ctx.redo） / 'week'（毎週: ctx.run）
//           'final'（周回終了: ctx.fs, ctx.run） / 'dex'（図鑑更新） / 'trait'（特殊能力習得: ctx.lv）
//           'title'（大会優勝: ctx.id, ctx.school, ctx.renpa） / 'senbatsu_in'（選抜に選ばれた）
const dexPct = (meta, kind) => {
  const total = { players: PLAYER_TEMPLATES.length, coaches: COACHES.length, managers: MANAGERS.length, compats: COMPATS.length, traits: TRAIT_DEX_TOTAL(), events: EVENT_DEX_TOTAL() }[kind];
  const have = Object.keys((meta.dex && meta.dex[kind]) || {}).length;
  return total ? have / total * 100 : 0;
};
const A = (id, name, cat, desc, reward, check) => ({ id, name, cat, desc, reward, check });
const gameAch = (id, name, desc, reward, f) => A(id, name, '試合', desc, reward, (m, c) => c.kind === 'game' && c.g.winnerMine && f(c.g.my, c.g));
const ACHIEVEMENTS = [
  // ---- 試合 ----
  gameAch('g_first', '初勝利', '公式戦で初めて勝つ', { scout: 1 }, () => true),
  gameAch('g_10diff', '大差の勝利', '10点差以上で勝つ', { scout: 1 }, s => s.runs - s.oppRuns >= 10),
  gameAch('g_shutout', '完封勝利', '相手を0点に抑えて勝つ', { scout: 2 }, s => s.oppRuns === 0),
  gameAch('g_nohit', 'ノーヒットノーラン', '相手を無安打無得点に抑えて勝つ', { rscout: 3 }, s => s.oppRuns === 0 && s.oppHits === 0),
  gameAch('g_perfect', '完全試合', '相手をひとりも出塁させずに勝つ', { rscout: 5 }, s => s.oppBaserunners === 0),
  gameAch('g_walkoffhr', 'サヨナラホームラン', 'サヨナラホームランで勝つ', { scout: 1 }, s => s.walkoffHR),
  gameAch('g_10k', '10奪三振', '先発投手が1試合で10個の三振を奪って勝つ', { scout: 1 }, s => s.starterK >= 10),
  gameAch('g_15k', '15奪三振', '先発投手が1試合で15個の三振を奪って勝つ', { scout: 3 }, s => s.starterK >= 15),
  gameAch('g_hits10', '二桁安打', '1試合で10本以上ヒットを打って勝つ', { scout: 1 }, s => s.hits >= 10),
  gameAch('g_hits20', '20安打', '1試合で20本以上ヒットを打って勝つ', { rscout: 1 }, s => s.hits >= 20),
  gameAch('g_runs10', '二桁得点', '1試合で10点以上取って勝つ', { scout: 1 }, s => s.runs >= 10),
  gameAch('g_extra', '延長戦の勝利', '延長戦で勝つ', { scout: 1 }, (s, g) => g.innings > 9),
  gameAch('g_comeback5', '大逆転', '5点差以上を逆転して勝つ', { scout: 5 }, s => s.maxDeficit >= 5),
  gameAch('g_slam', '満塁ホームラン', '満塁ホームランを打って勝つ', { scout: 2 }, s => s.grandSlam),
  gameAch('g_3hr', '1試合3本塁打', '1試合で3本以上ホームランを打って勝つ', { scout: 1 }, s => s.hr >= 3),
  gameAch('g_5hr', '1試合5本塁打', '1試合で5本以上ホームランを打って勝つ', { rscout: 1 }, s => s.hr >= 5),
  // ---- 大会 ----（ctx.kind 'title': 大会で優勝 ctx.id, ctx.school / 'senbatsu_in': 選抜に選ばれた）
  A('t_normal', 'ふつうの高校で全国制覇', '大会', 'ふつうの高校で全国大会（甲子園・選抜・神宮）に優勝する', { rscout: 1 }, (m, c) => c.kind === 'title' && COMPS[c.id].national && c.school === 'normal'),
  A('t_strong', '強豪校で全国制覇', '大会', '強豪校で全国大会に優勝する', { rscout: 2 }, (m, c) => c.kind === 'title' && COMPS[c.id].national && c.school === 'strong'),
  A('t_weak', '弱小校で全国制覇', '大会', '弱小校で全国大会に優勝する', { stars: 100 }, (m, c) => c.kind === 'title' && COMPS[c.id].national && c.school === 'weak'),
  A('t_natsu', '甲子園出場', '大会', '夏の地方大会で優勝して甲子園に出る', { scout: 2 }, (m, c) => c.kind === 'title' && c.id === 'natsu'),
  A('t_koshien', '夏の甲子園優勝', '大会', '夏の甲子園で優勝する', { rscout: 2 }, (m, c) => c.kind === 'title' && c.id === 'koshien'),
  A('t_sb_in', '選抜出場', '大会', '春の選抜に選ばれる', { scout: 2 }, (m, c) => c.kind === 'senbatsu_in'),
  A('t_senbatsu', '選抜優勝', '大会', '春の選抜で優勝する', { rscout: 2 }, (m, c) => c.kind === 'title' && c.id === 'senbatsu'),
  A('t_jingu', '神宮大会優勝', '大会', '明治神宮大会で優勝する', { rscout: 1 }, (m, c) => c.kind === 'title' && c.id === 'jingu'),
  A('t_renpa', '春夏連覇', '大会', '春の選抜と夏の甲子園を続けて優勝する', { stars: 300 }, (m, c) => c.kind === 'title' && c.renpa),
  A('t_all', '全国大会完全制覇', '大会', '1周のうちに、夏の甲子園・春の選抜・神宮大会のすべてで優勝する', { stars: 500 }, (m, c) => c.kind === 'final' && ['koshien', 'senbatsu', 'jingu'].every(k => (c.run.natTitles || {})[k])),
  // ---- 練習（Chain） ----
  ...[30, 60, 100, 150, 200].map((n, i) => A(`c_${n}`, `${n} Chain`, '練習', `Chainを${n}までつなぐ`, n >= 150 ? { stars: n } : { scout: i + 1 }, (m, c) => c.kind === 'practice' && c.chain >= n)),
  A('c_redo', '練習のやり直し', '練習', 'ミスした練習をやり直す', { scout: 1 }, (m, c) => c.kind === 'practice' && c.redo),
  A('c_perfect', 'オールパーフェクト', '練習', '1回の練習で3球すべてPERFECTを取る', { scout: 1 }, (m, c) => c.kind === 'practice' && c.rank === 'S'),
  // ---- 育成 ----
  ...[['B', 70], ['A', 80], ['S', 90]].map(([r, v], i) => A(`f_${r}`, `野手総合${r}`, '育成', `野手総合力${r}（${v}以上）の選手を育てる`, i === 2 ? { rscout: 1 } : { scout: i + 1 }, (m, c) => c.kind === 'week' && c.run.players.some(p => overallF(p) >= v))),
  ...[['B', 70], ['A', 80], ['S', 90]].map(([r, v], i) => A(`p_${r}`, `投手総合${r}`, '育成', `投手総合力${r}（${v}以上）の選手を育てる`, i === 2 ? { rscout: 1 } : { scout: i + 1 }, (m, c) => c.kind === 'week' && c.run.players.some(p => overallP(p) >= v))),
  A('tr_gold', '金色の特殊能力', '育成', '金の特殊能力を習得する', { scout: 3 }, (m, c) => c.kind === 'trait' && c.lv >= 3),
  A('tr_rainbow', '虹色の特殊能力', '育成', '虹の特殊能力を習得する', { rscout: 3 }, (m, c) => c.kind === 'trait' && c.lv >= 4),
  A('two_way', '本物の二刀流', '育成', '野手総合・投手総合がどちらも70以上の選手を育てる', { rscout: 2 }, (m, c) => c.kind === 'week' && c.run.players.some(p => overallF(p) >= 70 && overallP(p) >= 70)),
  ...[2500, 3000, 3500, 4000].map(n => A(`tp_${n}`, `チーム力${n}`, '育成', `チーム力${n}を達成する`, { stars: n >= 4000 ? 300 : Math.round(n / 20) }, (m, c) => c.kind === 'week' && c.tp >= n)),
  // ---- 周回・最終評価 ----
  ...[1, 5, 10, 20, 30, 50].map(n => A(`r_${n}`, `${n}周クリア`, '周回', `ストーリーを${n}周する`, n >= 50 ? { stars: 500 } : { rscout: Math.max(1, Math.round(n / 10)) }, (m, c) => c.kind === 'final' && m.runs >= n)),
  A('d_1', 'ドラフト1位', '周回', 'ドラフト1位指名を受ける', { rscout: 3 }, (m, c) => c.kind === 'final' && c.fs.draftRank === 1),
  ...['B', 'A', 'S'].map((r, i) => A(`s_${r}`, `最終スコア${r}`, '周回', `最終スコアでランク${r}以上を取る`, { stars: [100, 200, 400][i] }, (m, c) => c.kind === 'final' && 'SAB'.indexOf(c.fs.rank) >= 0 && 'SAB'.indexOf(c.fs.rank) <= 2 - i)),
  // ---- 図鑑 ----
  ...[['players', '選手'], ['coaches', '監督'], ['managers', 'マネージャー'], ['compats', '相性'], ['traits', '特殊能力'], ['events', 'イベント']].flatMap(([k, label]) =>
    [25, 50, 75, 100].map(pct => A(`x_${k}_${pct}`, `${label}図鑑${pct}%`, '図鑑', `${label}図鑑を${pct}%うめる`, pct === 100 ? { stars: 300 } : pct === 50 ? { rscout: 1 } : { scout: pct === 75 ? 2 : 1 }, m => dexPct(m, k) >= pct))),
];

// スターで買えるアイテム（周回中に選手に使う）
const ITEMS = [
  { id: 'notebook', name: 'ひらめきノート', icon: '💡', cost: 120, desc: '本職の能力+4、良い特殊能力を1段階アップ（または習得）' },
  { id: 'fix', name: '修正テープ', icon: '🩹', cost: 60, desc: '悪い特殊能力をひとつ消す' },
  { id: 'polish', name: 'ピカピカクロス', icon: '✨', cost: 40, desc: 'ツヤを全回復し、絶好調にする' },
];
