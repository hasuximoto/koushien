// 選手能力一覧（初期能力・限界・限界突破後）を docs/player_stats.md と docs/player_stats.csv に書き出す
// 使い方: node tools/player_stats.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const store = {};
const ctx = { console, JSON, Object, Array, Set, Map, Date, Number, String, localStorage: { getItem: k => store[k] || null, setItem: (k, v) => (store[k] = v), removeItem: k => delete store[k] } };
// 乱数はすべて中央値（守備適性・本職でない側の能力などのブレを平均的な値にする）
ctx.Math = Object.create(Math); ctx.Math.random = () => 0.5;
vm.createContext(ctx);
const files = ['icons.js', 'data_roster.js', 'data.js', 'data_traits.js', 'data_compat.js', 'data_staff.js', 'data_achieve.js', 'game.js'];
vm.runInContext(files.map(f => fs.readFileSync(path.join(root, 'js', f), 'utf8')).join('\n;\n') + `
;globalThis.__out = (() => {
  const rows = [];
  for (const tpl of PLAYER_TEMPLATES) {
    const main = STAT_KEYS[tpl.role], other = STAT_KEYS[otherRole(tpl.role)];
    const st = {};
    // 1回の限界突破の量は突破力しだい（突破力はテンプレートの値から作る目安）
    const step = lbStep({ sub: { brk: clamp(Math.round((tpl.brk - 0.5) * 100), 5, 100) } });
    const put = (k, src) => {
      const b = src[k];
      if (b === null || b === undefined || (PITCH_KEYS.includes(k) && !(b > 0))) return;
      const cap = tplCap(tpl, k, src), n = tpl.lbMax[k] || 0;
      st[k] = { ini: b, cap, n, lb: Math.min(STAT_MAX, cap + n * step) };
    };
    for (const k of main) put(k, tpl.base);
    if (tpl.sub) for (const k of other) put(k, tpl.sub);
    // 総合値（特殊能力込み）。守備適性は乱数中央値で生成
    const mk = which => {
      const s = {};
      for (const k of ALL_KEYS) s[k] = st[k] ? st[k][which] : 0;
      return { s, apt: genApt(tpl, 0), tr: convertOldTraits(tpl.traits), role: tpl.role, style: tpl.style };
    };
    const a = mk('ini'), z = mk('lb');
    const hasF = tpl.role === 'F' || !!tpl.sub, hasP = tpl.role === 'P' || !!tpl.sub;
    const school = tpl.school ? (RIVAL_SCHOOL_DEFS.find(d => d.id === tpl.school) || {}).name || tpl.school : '文房具';
    rows.push({
      id: tpl.id, name: tpl.name, school, role: tpl.role, pos: tpl.pos, tier: tpl.rank, step, gtype: tpl.gtype ? GROWTH_TYPES[tpl.gtype].name : '', style: tpl.style || '',
      unlock: tpl.school ? '勝利の次周' : tpl.unlock + '周',
      traits: traitList({ tr: convertOldTraits(tpl.traits) }).map(t => t.name).join('・'),
      st,
      ovF: hasF ? [overallF(a), overallF(z)] : null,
      ovP: hasP ? [overallP(a), overallP(z)] : null,
    });
  }
  return JSON.stringify({ rows, keys: ALL_KEYS, label: STAT_LABEL, fKeys: STAT_KEYS.F, pKeys: STAT_KEYS.P, pitch: PITCH_KEYS, LB_MAX, STAT_MAX, ver: GAME_VERSION });
})();`, ctx);
const D = JSON.parse(ctx.__out);
const r0 = v => Math.round(v);
const rk = v => { const x = r0(v); return x >= 100 ? 'S+' : x >= 90 ? 'S' : x >= 80 ? 'A' : x >= 70 ? 'B' : x >= 60 ? 'C' : x >= 50 ? 'D' : x >= 40 ? 'E' : x >= 30 ? 'F' : 'G'; };
const cell = s => (s ? `${s.ini}→${s.lb}` : '－');
const ov = o => (o ? `${rk(o[0])}${r0(o[0])}→${rk(o[1])}${r0(o[1])}` : '－');
const pitchCell = st => D.pitch.filter(k => st[k]).map(k => `${D.label[k]}${st[k].ini}→${st[k].lb}`).join(' ') || '－';

// ---- Markdown ----
const groups = [...new Set(D.rows.map(r => r.school))];
let md = `# 選手能力一覧（v${D.ver} 時点・全${D.rows.length}人）

\`node tools/player_stats.js\` で自動生成しています（手で編集しないでください）。

## 数値の見かた

- **ラ** はランク（1〜7、ゲーム中は非公開の隠しパラメータ）。人数は上位ほど少ないピラミッド型です。
- 各能力は **初期 → 限界突破後** です。限界の値と限界突破できる回数は CSV 版 [player_stats.csv](player_stats.csv) にあります。
- **初期**：1年生・入部希望で入ってきたときの能力（乱数 ±2 を除く）。
  2年生は能力ごとに +5〜15、3年生は +11〜20、スカウトは +1〜10、裏スカウトは +3〜15、伝説のスカウトは +5〜20 が乗ります（球速は半分）。
- **限界**：選手・能力ごとに決まった値（上限100）。得意な能力ほど伸びしろが大きく、ランクが高いほど全体に高めです。実際は ±4 の乱数とスカウトの補正があります。
- **限界突破後**：限界 + 1回の量 × できる回数（上限100）。回数は選手・能力ごとに 0〜4回、1回の量は突破力で 2〜10 です（突破力は入部時に少しぶれるので目安）。
  練習中に限界を超えて伸びる分は含みません。
- **総合**：特殊能力込みの野手総合・投手総合（ランク＋数値）。初期と、全能力が限界突破後の値に達したときの値。守備適性は乱数の中央値で計算しています。
- 名前の後ろの **〔〕** は成長タイプ（名前のイメージで決めた伸び方）。大器晩成＝初期低め・伸びしろ大・突破しやすい／突破型＝限界突破の回数が多く1回の量も大きい／完成型＝初期高め・伸びしろ小・突破しにくい／割れもの＝伸びしろはあるが限界突破はほとんどできない。〔〕のない選手は能力ごとにランダムです。
- 本職でない側の能力は、二刀流・準二刀流の選手だけ載せています（それ以外は入部時にランダムで低め）。
`;
for (const g of groups) {
  const rs = D.rows.filter(r => r.school === g);
  md += `\n## ${g}（${rs.length}人）\n`;
  const F = rs.filter(r => r.role === 'F'), P = rs.filter(r => r.role === 'P');
  if (F.length) {
    md += `\n### 野手\n\n| 名前 | 守 | ラ | 解放 | 野手総合 | ${D.fKeys.map(k => D.label[k]).join(' | ')} | 特殊能力 | 投手側（二刀流） |\n|${'---|'.repeat(6 + D.fKeys.length + 1)}\n`;
    for (const r of F) md += `| ${r.name}${r.style ? `（${r.style}）` : ''}${r.gtype ? ` 〔${r.gtype}〕` : ''} | ${r.pos} | ${r.tier} | ${r.unlock} | ${ov(r.ovF)} | ${D.fKeys.map(k => cell(r.st[k])).join(' | ')} | ${r.traits || '－'} | ${r.ovP ? `投手総合${ov(r.ovP)} 球速${cell(r.st.velo)} 制球${cell(r.st.ctrl)} スタ${cell(r.st.stam)} ${pitchCell(r.st)}` : '－'} |\n`;
  }
  if (P.length) {
    md += `\n### 投手\n\n| 名前 | ラ | 解放 | 投手総合 | 球速 | コントロール | スタミナ | 変化球 | 特殊能力 | 野手側（二刀流） |\n|${'---|'.repeat(10)}\n`;
    for (const r of P) md += `| ${r.name}${r.style ? `（${r.style}）` : ''}${r.gtype ? ` 〔${r.gtype}〕` : ''} | ${r.tier} | ${r.unlock} | ${ov(r.ovP)} | ${cell(r.st.velo)} | ${cell(r.st.ctrl)} | ${cell(r.st.stam)} | ${pitchCell(r.st)} | ${r.traits || '－'} | ${r.ovF ? `野手総合${ov(r.ovF)} ${D.fKeys.map(k => D.label[k] + cell(r.st[k])).join(' ')}` : '－'} |\n`;
  }
}
fs.writeFileSync(path.join(root, 'docs', 'player_stats.md'), md);

// ---- CSV（Excel で開けるよう BOM 付き） ----
const head = ['id', '名前', '所属', '投野', '守備位置', 'ランク', '成長タイプ', 'タイプ', '解放', '特殊能力', '野手総合_初期', '野手総合_突破後', '投手総合_初期', '投手総合_突破後'];
for (const k of D.keys) head.push(`${D.label[k]}_初期`, `${D.label[k]}_限界`, `${D.label[k]}_突破回数`, `${D.label[k]}_突破後`);
const esc = v => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v);
const lines = [head.join(',')];
for (const r of D.rows) {
  const row = [r.id, r.name, r.school, r.role === 'F' ? '野手' : '投手', r.pos, r.tier, r.gtype, r.style, r.unlock, r.traits,
    r.ovF ? r0(r.ovF[0]) : '', r.ovF ? r0(r.ovF[1]) : '', r.ovP ? r0(r.ovP[0]) : '', r.ovP ? r0(r.ovP[1]) : ''];
  for (const k of D.keys) { const s = r.st[k]; row.push(s ? s.ini : '', s ? s.cap : '', s ? s.n : '', s ? s.lb : ''); }
  lines.push(row.map(esc).join(','));
}
fs.writeFileSync(path.join(root, 'docs', 'player_stats.csv'), '﻿' + lines.join('\r\n') + '\r\n');
console.log(`書き出し: ${D.rows.length}人 → docs/player_stats.md, docs/player_stats.csv`);
