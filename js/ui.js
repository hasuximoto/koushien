// ===== ぶんぐナイン 画面 =====
let meta = loadMeta();
let run = loadRun();
if (run) migrateRun(run); // 以前のバージョンのセーブを新形式（全能力・守備適性・オーダー）に変換
const app = document.getElementById('app');
const ui = { view: 'title', tab: 'team', setup: null, lastGame: null, dexTab: 'players' };

const $ = sel => document.querySelector(sel);
const fmt = v => Math.floor(v);
const rankCls = r => 'r-' + r.replace('+', 'p');
const badge = v => { const r = rankOf(v); return `<span class="badge ${rankCls(r)}">${r}</span>`; };
const condIcon = c => ['😫', '😞', '😐', '🙂', '😆'][c + 2];
const condName = c => ['絶不調', '不調', '普通', '好調', '絶好調'][c + 2];
const letter = (v, lo, hi) => ['E', 'D', 'C', 'B', 'A', 'S'][clamp(Math.floor((v - lo) / (hi - lo) * 6), 0, 5)];
const findP = uid => run.players.find(p => p.uid === uid);
// 「野手・遊」「投手」「二刀流・投」のような表示
const posText = p => `${roleLabel(p)}・${p.role === 'P' ? '投' : p.pos}`;
// 守備適性の高いポジション上位 n 個（例: 遊A 二C 三D）
const aptTop = (p, n = 3) => POSITIONS.slice().sort((a, b) => p.apt[b] - p.apt[a]).slice(0, n).map(pos => `${pos}${badge(p.apt[pos])}`).join(' ');
// スタメンでの打順と守備位置（スタメン外なら null）
function slotOf(p) {
  if (!run || !run.order) return null;
  const i = run.order.findIndex(s => s.uid === p.uid);
  return i < 0 ? null : { no: i + 1, pos: run.order[i].pos };
}
function save() { if (run) saveRun(run); saveMeta(meta); }

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.add('hidden'), 2200);
}

// ---------- モーダル ----------
function modal(html, buttons, cls = '') {
  return new Promise(resolve => {
    const box = $('#modal-box');
    $('#modal').onclick = null; // 選択が必要なダイアログは背景タップで閉じない
    box.className = 'modal-box ' + cls;
    box.innerHTML = html + (buttons && buttons.length ? `<div class="modal-actions">${buttons.map((b, i) => `<button data-mi="${i}" class="${b.cls || ''}">${b.label}</button>`).join('')}</div>` : '');
    $('#modal').classList.remove('hidden');
    box.querySelectorAll('[data-mi]').forEach(el => el.onclick = () => {
      $('#modal').classList.add('hidden');
      resolve(buttons[+el.dataset.mi].value);
    });
  });
}
const closeModal = () => $('#modal').classList.add('hidden');

// ---------- 描画の振り分け ----------
function render() {
  const v = ui.view;
  if (v === 'title') renderTitle();
  else if (v === 'setup') renderSetup();
  else if (v === 'recruit') renderRecruit();
  else if (v === 'week') renderWeek();
  else if (v === 'tour') renderTour();
  else if (v === 'dex') renderDex();
  else if (v === 'history') renderHistory();
  else if (v === 'draft') renderDraft();
  else if (v === 'order') renderOrder();
  window.scrollTo(0, 0);
}
function go(view) { ui.view = view; render(); }

// ---------- タイトル ----------
function renderTitle() {
  if (meta.pendingDraft) return go('draft');
  const next = UNLOCK_MESSAGES.find(u => u.runs > meta.runs);
  app.innerHTML = `
    <div class="title-logo">
      <div class="icons">✏️📏✂️🖊️</div>
      <div class="big">ぶんぐナイン</div>
      <div class="muted">文房具たちの3年間・高校野球育成ゲーム</div>
    </div>
    <div class="card stats-strip">
      <div><span class="muted">周回</span><b>${meta.runs}</b></div>
      <div><span class="muted">スター</span><b>⭐${meta.stars}</b></div>
      <div><span class="muted">最高スコア</span><b>${meta.best}</b></div>
    </div>
    ${next ? `<div class="muted" style="text-align:center">次の解放：${next.runs}周クリアで新要素</div>` : ''}
    <div class="title-menu">
      ${run ? `<button class="primary" data-act="continue">つづきから（${run.year}年目 第${run.week}週）</button>` : ''}
      <button class="${run ? '' : 'primary'}" data-act="new">あたらしく始める</button>
      <button data-act="dex">図鑑・相性</button>
      <button data-act="history">きろく</button>
      <button data-act="howto">あそびかた</button>
      <button class="ghost" data-act="settings">設定</button>
    </div>`;
  bind({
    continue: async () => {
      // 以前のバージョンのセーブで人数が足りていない場合はここで補充する
      if (run.phase !== 'recruit') { const added = autoFill(run, meta); if (added.length) { save(); await showAutoJoined(added); } }
      go(run.phase === 'recruit' ? 'recruit' : run.phase === 'tournament' ? 'tour' : 'week');
    },
    new: async () => {
      if (run && !(await modal('<h3>進行中のデータがあります</h3><p>あたらしく始めると、いまの周回データは消えます。よろしいですか？</p>', [{ label: 'あたらしく始める', value: true, cls: 'primary' }, { label: 'やめる', value: false }]))) return;
      run = null; clearRun();
      const coaches = shuffle(unlockedCoaches(meta)).slice(0, 3);
      ui.setup = { school: 'normal', coach: coaches[0].id, coaches };
      go('setup');
    },
    dex: () => go('dex'),
    history: () => go('history'),
    howto: showHowto,
    settings: showSettings,
  });
}

function showHowto() {
  modal(`<h2>あそびかた</h2>
  <p>文房具たちの野球部を3年間育てて、大会優勝を目指すゲームです。</p>
  <h3>📅 1週間の流れ</h3>
  <p>練習メニューを選ぶ →（ミニゲーム）→ ランダムイベント → 次の週へ。<br>3年間で大会が5回あります。最後の夏が終わると最終スコアが決まります。</p>
  <h3>⚾ 練習ミニゲーム</h3>
  <p>練習は毎週3球だけ。流れてくるボールが黄色いゾーンに入ったらタップ！ 3球目は止まったり戻ったりする「魔球」が来ます。</p>
  <p><b>3球とも成功するとChainが次の週へつながり</b>、週を重ねるほど成長ボーナスが大きくなります（Chain1ごとに+2.5%、Chain60で最大×2.5）。1球でもミスするとChainは0に戻ります（その週はミス直前のChainで成長）。休養の週はChainが途切れません。</p>
  <h3>📈 育成のポイント</h3>
  <ul>
    <li><b>限界</b>：能力には上限（赤い線）があります。Pを使って「限界突破」できます。</li>
    <li><b>突破力</b>：上限に達した後も、練習で少しずつ上限を押し上げる力です。</li>
    <li><b>ツヤ</b>：練習するとすり減ります。0になると「ボロボロ」になり、もう成長できません。早めにPでメンテしましょう。</li>
    <li><b>覚醒</b>：ときどき選手が覚醒し、4週間急成長します。</li>
    <li><b>相性</b>：特定の組み合わせの選手がそろうと能力が上がります（下がる組み合わせもあります）。</li>
    <li><b>引退</b>：毎年、夏の大会が終わると3年生が引退します。4月には新入生を勧誘しましょう。</li>
  </ul>
  <h3>📋 オーダーと二刀流</h3>
  <p>全員が<b>野手能力と投手能力の両方</b>を持っています（本職でない側は伸びにくい）。両方高い選手は「二刀流」。投手も打席に立つので、打てる投手は上位打線に置けます。</p>
  <p>ポジションごとに<b>守備適性</b>があり、適性50未満だと守備力が大きく下がります。適性はPで上げられるほか、守備・走塁練習で今のポジションの適性が少しずつ上がります（コンバート）。オーダーは「オーダー編集」で自由に変えられ、「おまかせ」なら適性を考えて自動で組みます。</p>
  <h3>🔁 周回</h3>
  <p>クリアするたびに周回数が増え、新しい選手・監督・高校が解放されます。もらったスターでアイテムが使えます。</p>
  <h3>🎖️ ドラフト登録</h3>
  <p>周回の最後に、活躍した選手をドラフト登録できます（ランクSで3人、Aで2人、それ以外は1人）。登録した選手は次の周回以降、<b>特殊能力を引き継いで</b>入部してきます。登録を重ねるたびに世代が上がり、初期能力と限界も上がります。修正テープで悪い能力を消してから再登録すれば、能力を磨き上げられます。</p>`, [{ label: 'とじる', value: 1 }]);
}
async function showSettings() {
  const v = await modal(`<h2>設定</h2>
    <p>練習ミニゲーム：<b>${meta.settings.autoPractice ? 'おまかせ（自動）' : '毎回あそぶ'}</b></p>`,
    [{ label: meta.settings.autoPractice ? 'ミニゲームを毎回あそぶ' : 'ミニゲームをおまかせにする', value: 'toggle' },
    { label: 'すべてのデータを消去', value: 'wipe', cls: 'ghost' }, { label: 'とじる', value: null }]);
  if (v === 'toggle') { meta.settings.autoPractice = !meta.settings.autoPractice; save(); showSettings(); }
  if (v === 'wipe') {
    if (await modal('<h3>本当に消去しますか？</h3><p>周回数・スター・図鑑もすべて消えます。</p>', [{ label: '消去する', value: true, cls: 'primary' }, { label: 'やめる', value: false }])) {
      localStorage.removeItem(META_KEY); clearRun(); meta = loadMeta(); run = null; render();
    }
  }
}

// ---------- 開始設定 ----------
function renderSetup() {
  const s = ui.setup;
  const schools = SCHOOL_TYPES.map(sc => {
    const locked = sc.unlock > meta.runs;
    return `<button class="choice ${s.school === sc.id ? 'sel' : ''}" data-school="${sc.id}" ${locked ? 'disabled' : ''}>
      <div class="t">${sc.name}${locked ? `（${sc.unlock}周で解放）` : ''}</div><div class="muted">${sc.desc}／初期P ${sc.startP}</div></button>`;
  }).join('');
  const coaches = s.coaches.map(c => `<button class="choice ${s.coach === c.id ? 'sel' : ''}" data-coach="${c.id}">
      <div class="t">${c.icon} ${c.name}</div><div class="muted">${c.desc}<br>指導力 ${letter(c.teach, 0.85, 1.4)}／練習難易度 ${['', 'やさしい', 'ふつう', 'きびしい'][c.diff]}</div></button>`).join('');
  app.innerHTML = `
    <h2>📝 ${meta.runs + 1}周目の準備</h2>
    <h3>高校をえらぶ</h3>${schools}
    <h3>監督をえらぶ</h3>${coaches}
    <div class="sticky-bottom row"><button class="ghost" data-act="back">もどる</button><span class="spacer"></span><button class="primary" data-act="start">入学式へ！</button></div>`;
  app.querySelectorAll('[data-school]').forEach(el => el.onclick = () => { s.school = el.dataset.school; renderSetup(); });
  app.querySelectorAll('[data-coach]').forEach(el => el.onclick = () => { s.coach = el.dataset.coach; renderSetup(); });
  bind({
    back: () => go('title'),
    start: () => { run = newRun(meta, s.school, s.coach); save(); go('recruit'); },
  });
}

// ---------- 勧誘 ----------
// 能力の短い見出し（ミニ表の列見出し用）
const STAT_SHORT = { meet: 'ミート', power: 'パワー', speed: '走力', field: '守備', velo: '球速', ctrl: '制球', stam: 'スタミナ', brk: '変化球' };
// 選手カード（勧誘・ドラフト共通）: 列のそろったミニ表で能力を表示
// opts: { sel, attr: 'data-cand="12"', note: カード下部に追加するHTML }
function playerCard(c, opts = {}) {
  const row = (label, keys, ov, main) => `<div class="ms-row ${main ? 'main' : ''}">
      <div class="ms-l">${label}</div>
      <div class="ms-c ov"><small>総合</small>${badge(ov)}</div>
      ${keys.map(k => `<div class="ms-c"><small>${STAT_SHORT[k]}</small>${badge(c.s[k])}</div>`).join('')}
    </div>`;
  const rows = [row('野手', STAT_KEYS.F, overallF(c), c.role === 'F'), row('投手', STAT_KEYS.P, overallP(c), c.role === 'P')];
  if (c.role === 'P') rows.reverse();
  return `<button class="choice pcard ${opts.sel ? 'sel' : ''}" ${opts.attr || ''}>
    <div class="pc-head">
      <span class="ic">${c.icon}</span>
      <div class="pc-name"><b>${c.name}</b>${genTag(c)}<span class="role">${posText(c)}</span></div>
      <div class="check">${opts.sel ? '✓' : ''}</div>
    </div>
    <div class="mini-stats">${rows.join('')}</div>
    <div class="pc-meta">
      <span>守備 ${aptTop(c)}</span>
      <span>成長<b>${letter(c.grow, 0.8, 1.35)}</b> 突破<b>${letter(c.brk, 0.8, 1.35)}</b> すりへり<b class="wear">${'●'.repeat(c.wear)}${'○'.repeat(4 - c.wear)}</b></span>
    </div>
    ${c.traits.length ? `<div class="traits">${traitTags(c)}</div>` : ''}
    ${opts.note || ''}
  </button>`;
}
function traitTags(p) {
  return p.traits.map(k => `<span class="tag ${TRAITS[k].good ? 'good' : 'bad'}">${TRAITS[k].name}</span>`).join('');
}
function renderRecruit() {
  const r = run.recruit;
  const chosen = r.candidates.filter(c => r.chosen.includes(c.uid));
  const err = recruitValid(run);
  // 並べ替え: 総合順 / 野手順 / 投手順
  const sortKey = ui.recSort || 'all';
  const sortFn = { all: overall, F: overallF, P: overallP }[sortKey];
  const sortedC = r.candidates.slice().sort((a, b) => sortFn(b) - sortFn(a));
  const cands = sortedC.map(c => playerCard(c, { sel: r.chosen.includes(c.uid), attr: `data-cand="${c.uid}"` })).join('');
  const sortBar = `<div class="tabs sortbar"><span class="muted">並び</span>${[['all', '総合'], ['F', '野手'], ['P', '投手']].map(([k, l]) => `<button class="${sortKey === k ? 'on' : ''}" data-sort="${k}">${l}順</button>`).join('')}</div>`;
  app.innerHTML = `
    ${topbar()}
    <h2>🌸 ${run.year}年目 新入部員の勧誘</h2>
    <p class="muted">入部してもらう1年生をえらぼう。部員は最大${MAX_ROSTER}人。いまの部員 ${run.players.length}人＋えらんだ ${chosen.length}人。</p>
    ${(() => { const s = shortage(run.players.concat(chosen)); return s.F + s.P ? `<p class="muted" style="color:var(--red)">このままだと試合の人数（9人）に${s.F ? `野手${s.F}人` : ''}${s.F && s.P ? '・' : ''}${s.P ? `投手${s.P}人` : ''}足りません。足りない分は能力の低い選手が自動で入部します。</p>` : ''; })()}
    <p class="muted">※夏の大会のあとに3年生が引退します。引退で人数が足りなくなった場合も、能力の低い選手が自動で入部します。</p>
    ${run.players.length ? `<details class="card"><summary>いまの部員（${run.players.length}人）</summary>${run.players.map(p => `<div>${p.icon} ${p.name}（${p.grade}年・${posText(p)}）${badge(overall(p))}</div>`).join('')}</details>` : ''}
    <div class="row wrap">
      <button class="small" data-act="scout" ${r.scouted || run.P < 80 ? 'disabled' : ''}>🔎 スカウト（80P）</button>
      ${legendScoutUnlocked(meta) ? `<button class="small" data-act="legend" ${r.legend || run.P < 200 ? 'disabled' : ''}>🌟 伝説のスカウト（200P）</button>` : ''}
    </div>
    ${sortBar}
    ${cands}
    <div class="sticky-bottom">
      ${err ? `<div class="muted" style="color:var(--red)">${err}</div>` : ''}
      <button class="primary" style="width:100%" data-act="done" ${err ? 'disabled' : ''}>この${chosen.length}人で決定</button>
    </div>`;
  app.querySelectorAll('[data-sort]').forEach(el => el.onclick = () => { ui.recSort = el.dataset.sort; const y = window.scrollY; renderRecruit(); window.scrollTo(0, y); });
  app.querySelectorAll('[data-cand]').forEach(el => el.onclick = () => {
    const uid = +el.dataset.cand;
    r.chosen = r.chosen.includes(uid) ? r.chosen.filter(x => x !== uid) : r.chosen.concat(uid);
    const y = window.scrollY; renderRecruit(); window.scrollTo(0, y);
  });
  bind({
    scout: () => { doScout(run, meta, false); save(); renderRecruit(); toast('スカウトが3人の有望株を連れてきた！'); },
    legend: () => { doScout(run, meta, true); save(); renderRecruit(); toast('伝説のスカウトが逸材を連れてきた！'); },
    done: async () => { const added = finishRecruit(run, meta); save(); await showAutoJoined(added); go('week'); },
  });
}

// 人数不足で自動入部した選手の告知
async function showAutoJoined(added) {
  if (!added || !added.length) return;
  await modal(`<h2>🙋 部員が足りない！</h2><p>試合に出られる人数（9人）に足りないため、次の選手が入部してくれた。</p>
    <ul>${added.map(p => `<li>${p.icon}${p.name}（${posText(p)}）${badge(overall(p))}</li>`).join('')}</ul>
    <p class="muted">能力は低めだけど、育てればきっと戦力になる！</p>`, [{ label: 'よろしく！', value: 1, cls: 'primary' }]);
}

// ---------- メイン（週） ----------
function topbar() {
  return `<div class="topbar">
    <div class="row"><span class="when">${run.runNo}周目｜${run.year}年目 第${run.week}週</span><span class="spacer"></span><button class="small ghost" data-act="menu">☰</button></div>
    <div class="chips"><span class="chip p">💰 ${fmt(run.P)}P</span><span class="chip">📣 人気 ${run.pop}</span><span class="chip star">⭐ ${meta.stars}</span><span class="chip">🏆 ${run.titles}</span><span class="chip">🔗 Chain ${run.chain || 0}</span></div>
  </div>`;
}
function nextEventInfo() {
  const t = TOURNAMENTS[run.tIndex];
  if (!t) return { text: '最終評価まで あと少し', weeks: 0 };
  const weeks = t.year === run.year ? t.week - run.week : (WEEKS_PER_YEAR - run.week) + (t.year - run.year - 1) * WEEKS_PER_YEAR + t.week;
  return { text: `${t.name}まで`, weeks };
}
function playerRow(p, sel) {
  const low = p.tsuya < 30;
  return `<button class="prow ${p.worn ? 'worn' : ''} ${sel ? 'sel' : ''}" data-p="${p.uid}">
    <div class="ic">${p.icon}</div>
    <div><div class="nm">${p.name}${genTag(p)} <span class="muted">${p.grade}年・${posText(p)}</span></div>
      <div class="sub">${(() => { const s = slotOf(p); return s ? `<span class="tag good">${s.no}番 ${s.pos}</span>` : '<span class="tag">控え</span>'; })()}<span class="cond" title="${condName(p.cond)}">${condIcon(p.cond)}</span>
        ${p.worn ? '<span class="tag bad">ボロボロ</span>' : `<span class="bar ${low ? 'low' : ''}"><i style="width:${p.tsuya}%"></i></span>${low ? '<span class="tag bad">ツヤ注意</span>' : ''}`}
        ${p.awake ? '<span class="tag awake">覚醒中</span>' : ''}
        ${p.traits.length ? `<span>${p.traits.map(k => TRAITS[k].good ? '🔹' : '🔻').join('')}</span>` : ''}
      </div></div>
    <div class="ranks" style="flex-direction:column;align-items:flex-end;gap:2px;font-size:11px">
      <span>野手${badge(overallF(p))}</span><span>投手${badge(overallP(p))}</span></div>
  </button>`;
}
// スタメン一覧（週の画面・大会画面用）
function orderSummary() {
  const ord = orderPlayers(run);
  return `<div class="card">
    <div class="row"><b>スタメン</b><span class="muted">（${run.orderMode === 'manual' ? '手動' : 'おまかせ'}）</span><span class="spacer"></span><button class="small" data-act="order">📋 オーダー編集</button></div>
    <div class="order-mini">${ord.map(({ p, pos }, i) => `<div><span class="muted">${i + 1}</span> <b>${pos}</b> ${p.icon}${p.name}${pos !== '投' && p.apt[pos] < 50 ? ' <span class="tag bad">不慣れ</span>' : ''}</div>`).join('')}</div>
  </div>`;
}
function renderWeek() {
  const ne = nextEventInfo();
  const coach = coachOf(run);
  const comps = activeCompats(run);
  // スタメン（打順順）→ 控え（総合順）
  const order = orderPlayers(run).map(x => x.p);
  const sorted = order.concat(run.players.filter(p => !order.includes(p)).sort((a, b) => overall(b) - overall(a)));
  app.innerHTML = `
    ${topbar()}
    <div class="next-event ${ne.weeks <= 2 ? 'urgent' : ''}"><span>🏟️ ${ne.text}</span><span>${ne.weeks > 0 ? `あと${ne.weeks}週` : 'まもなく'}</span></div>
    <div class="card">
      <div class="row"><b>チーム力 ${teamPower(run)}</b><span class="spacer"></span><span class="muted">${coach.icon} ${coach.name}</span></div>
      ${comps.length ? `<div class="muted">相性 ${comps.length}組 発動中</div>` : ''}
    </div>
    ${orderSummary()}
    <h3>今週の練習</h3>
    <div class="practice-grid">
      ${PRACTICES.map(p => `<button data-practice="${p.id}"><span class="ic">${p.icon}</span>${p.name}<span class="d">${p.desc}</span></button>`).join('')}
      <button data-act="compat"><span class="ic">💞</span>相性<span class="d">いまの組み合わせ</span></button>
    </div>
    <h3>部員（${run.players.length}人）<span class="muted">タップで詳細・強化</span></h3>
    <div class="plist">${sorted.map(p => playerRow(p)).join('')}</div>`;
  app.querySelectorAll('[data-practice]').forEach(el => el.onclick = () => doPractice(el.dataset.practice));
  app.querySelectorAll('[data-p]').forEach(el => el.onclick = () => showPlayer(+el.dataset.p));
  bind({ compat: showCompats, order: () => { ui.orderBack = 'week'; go('order'); } });
}
function bindTopMenu() {
  const m = app.querySelector('[data-act="menu"]');
  if (m) m.onclick = async () => {
    const v = await modal(`<h3>メニュー</h3><p class="muted">データは毎週自動でセーブされます。</p>`, [{ label: 'あそびかた', value: 'howto' }, { label: '設定', value: 'settings' }, { label: 'タイトルへもどる', value: 'title' }, { label: 'とじる', value: null }]);
    if (v === 'howto') showHowto();
    if (v === 'settings') showSettings();
    if (v === 'title') { save(); go('title'); }
  };
}

function showCompats() {
  const comps = activeCompats(run);
  const nameOf = id => { const t = PLAYER_TEMPLATES.find(x => x.id === id); return t.icon + t.name; };
  modal(`<h2>💞 相性</h2>
    ${comps.length ? comps.map(c => { meta.compats[compatKey(c)] = true; return `<div class="card"><b>${c[3]}</b> <span class="tag ${c[2] > 0 ? 'good' : 'bad'}">${c[2] > 0 ? '+' : ''}${c[2]}</span><br>${nameOf(c[0])} × ${nameOf(c[1])}</div>`; }).join('') : '<p>いまのチームには相性の組み合わせがありません。</p>'}
    <p class="muted">相性のある2人がそろうと、2人とも全能力が上下します。見つけた相性は図鑑に記録されます。</p>`, [{ label: 'とじる', value: 1 }]);
  save();
}

// ---------- 選手詳細 ----------
// 週の画面と同じ並び（スタメン打順→控え）。選手詳細の ◀ ▶ 切り替えに使う
function playerListOrder() {
  const order = orderPlayers(run).map(x => x.p);
  return order.concat(run.players.filter(p => !order.includes(p)).sort((a, b) => overall(b) - overall(a)));
}

// 選手詳細: 上部（名前・状態・閉じる・タブ）を固定し、中身だけスクロールする
function showPlayer(uid, tab) {
  const p = findP(uid);
  if (!p) return closeModal();
  const cb = compatBonus(run, p);
  const slot = slotOf(p);
  const list = playerListOrder();
  const idx = list.indexOf(p);
  if (!tab) tab = ui.pdTab && ui.pdUid === uid ? ui.pdTab : (p.role === 'P' ? 'P' : 'F');
  ui.pdTab = tab; ui.pdUid = uid;

  const statRows = keys => keys.map(k => {
    const cost = limitBreakCost(p, k);
    return `<div class="srow">
      <div class="sl">${STAT_LABEL[k]}${k === 'velo' ? `<small>${veloKmh(p.s[k])}km/h</small>` : ''}</div>
      ${badge(p.s[k])}
      <div class="sb"><div class="sbar"><i style="width:${p.s[k] / STAT_MAX * 100}%"></i><b style="left:${p.cap[k] / STAT_MAX * 100}%"></b></div>
        <small>${fmt(p.s[k])}<span class="muted"> / 限界${fmt(p.cap[k])}</span></small></div>
      <button class="small lb" data-lb="${k}" ${run.P < cost || p.cap[k] >= STAT_MAX ? 'disabled' : ''}>限界+5<small>${cost}P</small></button>
    </div>`;
  }).join('');
  const subNote = role => (p.role !== role && !p.twoWay) ? `<p class="muted note">本職ではないため、練習での伸びは×${p.subGrow}です。</p>` : '';

  // 4タブの中身をすべて描画して同じ場所に重ね、表示中以外は透明にする（高さは一番長いタブに合わせて固定される）
  const panes = {};
  panes.F = `<div class="pd-sum">野手総合 ${badge(overallF(p))}<span class="muted">守備適性の上位3つも含む</span></div>${statRows(STAT_KEYS.F)}${subNote('F')}`;
  panes.P = `<div class="pd-sum">投手総合 ${badge(overallP(p))}</div>${statRows(STAT_KEYS.P)}${subNote('P')}`;
  panes.D = `
    <div class="apt-grid">${POSITIONS.map(pos => `<div class="apt ${slot && slot.pos === pos ? 'now' : ''} ${p.apt[pos] < 50 ? 'weak' : ''}">
      <div class="apt-h"><b>${pos}</b>${badge(p.apt[pos])}</div>
      <small class="muted">${fmt(p.apt[pos])}${slot && slot.pos === pos ? '・いま' : ''}</small>
      <button class="small" data-apt="${pos}" ${run.P < aptUpCost(p, pos) || p.apt[pos] >= 100 ? 'disabled' : ''}>+10<small>${aptUpCost(p, pos)}P</small></button>
    </div>`).join('')}</div>
    <p class="muted note">適性50未満（薄い赤）は不慣れで守備力が大きく下がります。守備・走塁練習で、いま守っているポジションの適性が上がります。</p>`;
  panes.T = `
    <div class="sec-h">特殊能力</div>
    <div class="trait-grid">${p.traits.length ? p.traits.map(k => `<div class="trait ${TRAITS[k].good ? 'good' : 'bad'}"><b>${TRAITS[k].name}</b><span>${TRAITS[k].desc}</span></div>`).join('') : '<span class="muted">なし</span>'}</div>
    <div class="sec-h">アイテム <span class="muted">（所持 ⭐${meta.stars}）</span></div>
    <div class="item-grid">${ITEMS.map(it => `<button class="item-tile" data-item="${it.id}" ${meta.stars < it.cost ? 'disabled' : ''}>
      <span class="ic">${it.icon}</span><b>${it.name}</b><small>${it.desc}</small><span class="cost">⭐${it.cost}</span></button>`).join('')}</div>
    <div class="sec-h">そのほか</div>
    <div class="muted" style="font-size:12px">成長力 <b>${letter(p.grow, 0.8, 1.35)}</b>／突破力 <b>${letter(p.brk, 0.8, 1.35)}</b>／すりへり ${'●'.repeat(p.wear)}${'○'.repeat(4 - p.wear)}${p.gen ? `／ドラフト${p.gen}世代目` : ''}</div>`;

  const tabs = [['F', `野手 ${rankOf(overallF(p))}`], ['P', `投手 ${rankOf(overallP(p))}`], ['D', '守備'], ['T', `特能${p.traits.length ? `(${p.traits.length})` : ''}`]];
  const html = `
    <div class="pd-top">
      <div class="pd-head">
        <button class="nav" data-nav="-1" ${idx <= 0 ? 'disabled' : ''} aria-label="前の選手">◀</button>
        <div class="ic">${p.icon}</div>
        <div class="pd-name">
          <b>${p.name}${genTag(p)}</b>
          <small class="muted">${p.grade}年・${posText(p)}｜${slot ? `${slot.no}番 ${slot.pos}` : '控え'}</small>
        </div>
        <button class="nav" data-nav="1" ${idx >= list.length - 1 ? 'disabled' : ''} aria-label="次の選手">▶</button>
        <button class="close" data-pa="close" aria-label="閉じる">✕</button>
      </div>
      <div class="pd-status">
        <span title="調子">${condIcon(p.cond)}${condName(p.cond)}</span>
        ${p.worn ? '<span class="tag bad">ボロボロ</span>' : `<span class="tsuya">ツヤ<span class="bar ${p.tsuya < 30 ? 'low' : ''}"><i style="width:${p.tsuya}%"></i></span>${fmt(p.tsuya)}</span>
          <button class="small" data-pa="maint" ${run.P < maintainCost(p) || p.tsuya >= 100 ? 'disabled' : ''}>メンテ ${maintainCost(p)}P</button>`}
        ${p.awake ? `<span class="tag awake">覚醒 あと${p.awake}週</span>` : ''}
        ${cb ? `<span class="tag ${cb > 0 ? 'good' : 'bad'}">相性${cb > 0 ? '+' : ''}${cb}</span>` : ''}
        <span class="spacer"></span><span class="chip p">💰${fmt(run.P)}P</span>
      </div>
      <div class="tabs pd-tabs">${tabs.map(([id, label]) => `<button class="${tab === id ? 'on' : ''}" data-tab="${id}">${label}</button>`).join('')}</div>
    </div>
    <div class="pd-body">${Object.entries(panes).map(([id, h]) => `<div class="pane ${tab === id ? 'on' : ''}" data-pane="${id}">${h}</div>`).join('')}</div>`;

  const box = $('#modal-box');
  const prevScroll = box.querySelector('.pd-body') && ui.pdKeepScroll ? box.querySelector('.pd-body').scrollTop : 0;
  box.className = 'modal-box pd';
  box.innerHTML = html;
  box.querySelector('.pd-body').scrollTop = prevScroll;
  ui.pdKeepScroll = false;
  $('#modal').classList.remove('hidden');
  // 背景タップでも閉じる
  $('#modal').onclick = e => { if (e.target.id === 'modal') close(); };
  const close = () => { $('#modal').onclick = null; closeModal(); renderWeekIfActive(); };
  const refresh = () => { save(); ui.pdKeepScroll = true; showPlayer(uid, tab); renderWeekIfActive(); };
  box.querySelector('[data-pa="close"]').onclick = close;
  box.querySelectorAll('[data-nav]').forEach(el => el.onclick = () => { const q = list[idx + +el.dataset.nav]; if (q) showPlayer(q.uid, tab); });
  // タブ切り替えは表示の切り替えだけ（再描画しないので大きさも変わらない）
  box.querySelectorAll('[data-tab]').forEach(el => el.onclick = () => {
    tab = ui.pdTab = el.dataset.tab;
    box.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b === el));
    box.querySelectorAll('[data-pane]').forEach(x => x.classList.toggle('on', x.dataset.pane === tab));
  });
  const m = box.querySelector('[data-pa="maint"]');
  if (m) m.onclick = () => { if (maintain(run, p)) toast(`${p.name} がピカピカになった！`); refresh(); };
  box.querySelectorAll('[data-lb]').forEach(el => el.onclick = () => { if (limitBreak(run, p, el.dataset.lb)) toast(`${STAT_LABEL[el.dataset.lb]}の限界が上がった！`); refresh(); });
  box.querySelectorAll('[data-item]').forEach(el => el.onclick = () => { const r = useItem(run, meta, el.dataset.item, p); toast(r.msg); refresh(); });
  box.querySelectorAll('[data-apt]').forEach(el => el.onclick = () => { if (aptUp(run, p, el.dataset.apt)) toast(`${POS_NAME[el.dataset.apt]}の適性が上がった！`); refresh(); });
}

// ---------- オーダー編集 ----------
function renderOrder() {
  const ord = orderPlayers(run);
  const inOrder = new Set(ord.map(x => x.p.uid));
  const rows = ord.map(({ p, pos }, i) => {
    const fit = pos === '投' ? `投手${badge(overallP(p))}` : `適性${badge(p.apt[pos])}${p.apt[pos] < 50 ? '<span class="tag bad">不慣れ</span>' : ''}`;
    return `<div class="order-row">
      <div class="ob"><button class="small ghost" data-up="${i}" ${i === 0 ? 'disabled' : ''}>▲</button><button class="small ghost" data-down="${i}" ${i === ord.length - 1 ? 'disabled' : ''}>▼</button></div>
      <div class="no">${i + 1}</div>
      <button class="small pos-btn" data-pos="${i}">${pos}</button>
      <button class="player-btn" data-pick="${i}"><span class="ic">${p.icon}</span><span><b>${p.name}</b> <span class="muted">${roleLabel(p)}</span><br>
        <span class="muted" style="font-size:11px">ミ${badge(p.s.meet)} パ${badge(p.s.power)} 走${badge(p.s.speed)} ${fit}</span></span></button>
    </div>`;
  }).join('');
  const bench = run.players.filter(p => !inOrder.has(p.uid)).sort((a, b) => overall(b) - overall(a));
  app.innerHTML = `
    ${topbar()}
    <div class="row"><h2>📋 オーダー</h2><span class="spacer"></span><span class="muted">チーム力 <b>${teamPower(run)}</b></span></div>
    <p class="muted">守備位置（左のボタン）や選手をタップして入れ替え。▲▼で打順を変更。投手も打席に立つので、打てる投手（二刀流）は上位打線にも置けます。</p>
    <div class="row"><button class="small ${run.orderMode === 'manual' ? '' : 'primary'}" data-act="auto">🤖 おまかせにする</button><span class="muted">${run.orderMode === 'manual' ? '手動で編集中' : 'おまかせ中（自動で最適化）'}</span></div>
    <div class="order-list">${rows}</div>
    <h3>控え（${bench.length}人）</h3>
    <div class="muted">${bench.map(p => `${p.icon}${p.name}（${roleLabel(p)}・野手${badge(overallF(p))} 投手${badge(overallP(p))}）`).join('<br>') || 'なし'}</div>
    <p class="muted">※控えの投手能力のある選手は、試合で継投に使われます。</p>
    <div class="sticky-bottom"><button class="primary" style="width:100%" data-act="back">決定</button></div>`;
  const rerender = () => { save(); const y = window.scrollY; renderOrder(); window.scrollTo(0, y); };
  app.querySelectorAll('[data-up]').forEach(el => el.onclick = () => { moveOrder(run, +el.dataset.up, -1); rerender(); });
  app.querySelectorAll('[data-down]').forEach(el => el.onclick = () => { moveOrder(run, +el.dataset.down, 1); rerender(); });
  app.querySelectorAll('[data-pos]').forEach(el => el.onclick = async () => {
    const i = +el.dataset.pos;
    const p = findP(run.order[i].uid);
    const v = await modal(`<h3>${p.icon}${p.name} の守備位置</h3><p class="muted">選んだポジションの選手と入れ替わります。</p>`,
      ORDER_POS.map(pos => ({ label: `${POS_NAME[pos]}（${pos}）　${pos === '投' ? '投手' + rankOf(overallP(p)) : '適性' + rankOf(p.apt[pos])}${run.order[i].pos === pos ? '　← いま' : ''}`, value: pos })).concat([{ label: 'やめる', value: null }]));
    if (v) { setOrderPos(run, i, v); rerender(); }
  });
  app.querySelectorAll('[data-pick]').forEach(el => el.onclick = async () => {
    const i = +el.dataset.pick;
    const pos = run.order[i].pos;
    // そのポジションへの向きが高い順
    const cands = run.players.slice().sort((a, b) => posValue(b, pos) - posValue(a, pos));
    const v = await modal(`<h3>${i + 1}番・${POS_NAME[pos]} に入れる選手</h3><p class="muted">スタメンの選手を選ぶと入れ替わります。</p>`,
      cands.map(p => {
        const s = slotOf(p);
        const fit = pos === '投' ? `投手${rankOf(overallP(p))}` : `適性${rankOf(p.apt[pos])}`;
        return { label: `${p.icon}${p.name}　${fit}・打撃${rankOf(batValue(p))}${s ? `　（${s.no}番${s.pos}）` : ''}${p.worn ? '　ボロボロ' : ''}`, value: p.uid };
      }).concat([{ label: 'やめる', value: null }]));
    if (v) { setOrderPlayer(run, i, v); rerender(); }
  });
  bind({
    auto: () => { run.orderMode = 'auto'; rerender(); toast('おまかせオーダーにしました'); },
    back: () => go(ui.orderBack || 'week'),
  });
}
function renderWeekIfActive() { if (ui.view === 'week') { const y = window.scrollY; renderWeek(); bindTopMenu(); window.scrollTo(0, y); } }

// ---------- 練習の流れ ----------
let busy = false;
async function doPractice(id) {
  if (busy) return; busy = true;
  try {
    const pr = PRACTICES.find(x => x.id === id);
    // 休養の週はミニゲームなし（Chainは途切れずそのまま）
    let ch = { prev: run.chain || 0, peak: run.chain || 0, hits: 0, broken: false };
    if (id !== 'rest') {
      const coach = coachOf(run);
      const r = meta.settings.autoPractice ? autoAttempt(coach.diff) : await runMinigame(coach.diff, pr, run.chain || 0);
      ch = resolveChain(run, r.hits, r.missed);
    }
    const rep = applyPractice(run, meta, id, ch.peak);
    rep.chainInfo = ch;
    await showPracticeReport(rep);
    const ev = rollEvent(run);
    if (ev) await showEvent(ev);
    const notes = endOfWeek(run);
    for (const n of notes) await modal(`<h2>✨ 覚醒！</h2><p>${n}</p>`, [{ label: 'すごい！', value: 1, cls: 'primary' }], 'gold');
    const nx = advanceWeek(run, meta);
    save();
    if (nx.kind === 'final') return await showFinal();
    if (nx.kind === 'recruit') { await modal(`<h2>🌸 ${run.year}年目の春</h2><p>新しい年が始まった！ 新入生を勧誘しよう。</p>`, [{ label: '勧誘へ', value: 1, cls: 'primary' }]); return go('recruit'); }
    if (nx.kind === 'tournament') { ui.lastGame = null; await modal(`<h2>🏟️ ${run.tour.name} 開幕！</h2><p>5連勝で優勝だ！</p>`, [{ label: 'いざ出陣！', value: 1, cls: 'primary' }]); return go('tour'); }
    renderWeekIfActive();
  } finally { busy = false; }
}

async function showPracticeReport(rep) {
  const pr = rep.practice;
  if (pr.id === 'rest') { await modal(`<h2>🛌 休養</h2><p>みんなゆっくり休んで、調子とツヤが回復した。</p>`, [{ label: 'OK', value: 1, cls: 'primary' }]); return; }
  const top = rep.gains.slice().sort((a, b) => b.total - a.total).slice(0, 5);
  const traitLines = rep.traits.map(t => {
    const p = findP(t.uid);
    if (t.worn) return `<li style="color:var(--red)">${p.icon}${p.name} がボロボロになってしまった……</li>`;
    return `<li style="color:var(--blue)">${p.icon}${p.name} が「${TRAITS[t.k].name}」を習得！</li>`;
  }).join('');
  const brks = [...new Set(rep.breaks)].map(uid => findP(uid)).filter(Boolean);
  await modal(`<h2>${pr.icon} ${pr.name}</h2>
    <p><b>🔗 Chain ${rep.chain}</b> → 成長ボーナス ×${chainMultiplier(rep.chain).toFixed(2)}</p>
    ${rep.chainInfo.broken
      ? `<p style="color:var(--red)">${rep.chainInfo.hits + 1}球目でミス……Chainが途切れた！ 来週は0からやり直し。</p>`
      : `<p style="color:var(--green)">3球すべて成功！ Chainは来週へつながる！</p>`}
    <h3>よく伸びた選手</h3>
    <ul>${top.map(g => { const p = findP(g.uid); return `<li>${p.icon}${p.name} +${g.total.toFixed(1)}</li>`; }).join('') || '<li>伸びた選手はいなかった……</li>'}</ul>
    ${brks.length ? `<p>💥 限界突破：${brks.map(p => p.icon + p.name).join('、')}</p>` : ''}
    ${traitLines ? `<ul>${traitLines}</ul>` : ''}`, [{ label: 'OK', value: 1, cls: 'primary' }]);
}

async function showEvent(ev) {
  const cls = ev.rarity === 'gold' ? 'gold' : ev.rarity === 'rare' ? 'rare' : '';
  const head = ev.rarity === 'gold' ? '🌟 ' : ev.rarity === 'rare' ? '🔷 ' : '📝 ';
  let result;
  if (ev.choices) {
    const i = await modal(`<h2>${head}${ev.title}</h2><p>${ev.text}</p>`, ev.choices.map((c, i) => ({ label: c.label, value: i })), cls);
    result = ev.choices[i].apply();
  } else {
    await modal(`<h2>${head}${ev.title}</h2><p>${ev.text}</p>`, [{ label: 'つぎへ', value: 1 }], cls);
    result = ev.apply();
  }
  await modal(`<h2>${head}${ev.title}</h2><p><b>${result}</b></p>`, [{ label: 'OK', value: 1, cls: 'primary' }], cls);
}

// ---------- 練習ミニゲーム ----------
// 1週3球。戻り値 { hits: 成功数, missed: ミスしたか }
function runMinigame(diff, pr, startChain) {
  return new Promise(resolve => {
    const root = $('#game');
    const half = [0, 0.085, 0.068, 0.054][diff];
    const center = 0.78;
    const steps = [
      { name: 'STEP 1', kinds: ['normal'] },
      { name: 'STEP 2', kinds: ['fast', 'accel', 'normal'] },
      { name: 'STEP 3 魔球', kinds: ['stop', 'back', 'zigzag', 'accel', 'fast'] },
    ];
    let si = 0, hits = 0, ball = null, waiting = 0, done = false, raf = 0, fbTimer = 0;
    root.innerHTML = `
      <div class="mg-top"><span>${pr.icon} ${pr.name}</span><span id="mg-count"></span></div>
      <div class="mg-chain"><span id="mg-chain">${startChain}</span> <small>Chain</small></div>
      <div class="mg-step" id="mg-step"></div>
      <div class="lane" id="mg-lane">
        <div class="zone" style="left:${(center - half) * 100}%;width:${half * 200}%"><div class="core" style="left:35%;width:30%"></div></div>
        <div class="ball hidden" id="mg-ball">⚾</div>
      </div>
      <div class="mg-feedback" id="mg-fb"></div>
      <div class="mg-hint">ボールが黄色いゾーンに入ったらタップ！（PCはスペースキーでもOK）<br>3球とも成功するとChainが来週へつながる。ミスすると0に戻る</div>
      <div class="mg-bottom"><button id="mg-skip">おまかせ</button></div>`;
    root.classList.remove('hidden');
    const ballEl = $('#mg-ball'), fb = $('#mg-fb');

    function newBall() {
      const st = steps[si];
      const kind = pick(st.kinds);
      const baseT = [1500, 1150, 1100][si] * rnd(0.85, 1.15);
      ball = { kind, T: kind === 'fast' ? baseT * 0.7 : baseT, t0: performance.now(), stopAt: rnd(0.45, 0.62), stopMs: rnd(250, 750), swung: false };
      ballEl.classList.remove('hidden');
      ballEl.textContent = si === 2 ? '🌀' : '⚾';
      $('#mg-step').textContent = st.name;
      $('#mg-count').textContent = `${si + 1} / ${steps.length}球`;
    }
    function posAt(b, now) {
      const t = now - b.t0, u = t / b.T;
      switch (b.kind) {
        case 'accel': return Math.pow(u, 2.1) * 1.1;
        case 'stop': {
          const tStop = b.stopAt * b.T;
          if (t < tStop) return t / b.T;
          if (t < tStop + b.stopMs) return b.stopAt;
          return b.stopAt + (t - tStop - b.stopMs) / (b.T * 0.6);
        }
        case 'back': {
          if (u < 0.6) return u;
          if (u < 0.85) return 0.6 - (u - 0.6) * 1.2;
          return 0.3 + (u - 0.85) * 1.6;
        }
        case 'zigzag': return u + Math.sin(u * 14) * 0.05;
        default: return u;
      }
    }
    function feedback(text, cls) {
      fb.textContent = text; fb.className = 'mg-feedback ' + cls;
      clearTimeout(fbTimer); fbTimer = setTimeout(() => { fb.textContent = ''; }, 600);
    }
    function finish(missed) {
      if (done) return; done = true;
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey);
      setTimeout(() => { root.classList.add('hidden'); root.innerHTML = ''; resolve({ hits, missed }); }, missed ? 1100 : 900);
    }
    function miss(text) {
      feedback(text, 'bad'); ball = null; ballEl.classList.add('hidden');
      $('#mg-step').textContent = 'Chain が途切れた……';
      finish(true);
    }
    function nextBall() {
      ball = null; ballEl.classList.add('hidden');
      si++;
      if (si >= steps.length) { $('#mg-step').textContent = 'Chain 継続！ 来週へつながる'; return finish(false); }
      waiting = performance.now() + 450;
    }
    function swing() {
      if (done || !ball) return;
      const x = posAt(ball, performance.now());
      const d = Math.abs(x - center);
      if (d <= half) {
        hits++;
        $('#mg-chain').textContent = startChain + hits;
        feedback(d <= half * 0.3 ? 'PERFECT!' : 'NICE!', d <= half * 0.3 ? 'perfect' : 'good');
        nextBall();
      } else miss(x < center ? 'はやい！' : 'おそい！');
    }
    function loop(now) {
      if (done) return;
      if (!ball && now >= waiting) newBall();
      if (ball) {
        const x = posAt(ball, now);
        ballEl.style.left = (clamp(x, -0.05, 1.05) * 100) + '%';
        if (x > center + half + 0.02 && (ball.kind !== 'back' || now - ball.t0 > ball.T * 0.85)) miss('見逃し！');
      }
      raf = requestAnimationFrame(loop);
    }
    const onKey = e => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); swing(); } };
    document.addEventListener('keydown', onKey);
    // 画面のどこをタップしてもスイング（おまかせボタン以外）
    root.onpointerdown = e => { if (e.target.closest('#mg-skip')) return; e.preventDefault(); swing(); };
    // おまかせ: まだ投げていない球を自動判定（すでにミスしていれば何もしない）
    $('#mg-skip').onclick = e => {
      e.stopPropagation(); if (done) return;
      done = true; cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey);
      const auto = autoAttempt(diff, si);
      root.classList.add('hidden'); root.innerHTML = '';
      resolve({ hits: hits + auto.hits, missed: auto.missed });
    };
    waiting = performance.now() + 600;
    raf = requestAnimationFrame(loop);
  });
}

// ---------- 大会 ----------
function scoreboardHTML(g) {
  const n = Math.max(9, g.away.line.length, g.home.line.length);
  const cells = line => Array.from({ length: n }, (_, i) => `<td>${line[i] === undefined ? '' : line[i]}</td>`).join('');
  return `<div class="sb-wrap"><table class="scoreboard">
    <tr><th></th>${Array.from({ length: n }, (_, i) => `<th>${i + 1}</th>`).join('')}<th>R</th><th>H</th></tr>
    <tr class="${g.away.mine ? 'mine' : ''}"><td class="tn">${g.away.name}</td>${cells(g.away.line)}<td class="r">${g.away.runs}</td><td>${g.away.hits}</td></tr>
    <tr class="${g.home.mine ? 'mine' : ''}"><td class="tn">${g.home.name}</td>${cells(g.home.line)}<td class="r">${g.home.runs}</td><td>${g.home.hits}</td></tr>
  </table></div>`;
}
function renderTour() {
  const tour = run.tour;
  const g = ui.lastGame;
  const bracket = ROUND_NAMES.map((r, i) => {
    let cls = '';
    if (i < tour.round) cls = 'done';
    else if (i === tour.round && tour.over && !tour.won) cls = 'lost';
    else if (i === tour.round && !tour.over) cls = 'now';
    return `<div class="${cls}">${r}</div>`;
  }).join('');
  const opp = tour.opponents[tour.round];
  app.innerHTML = `
    ${topbar()}
    <h2>🏟️ ${tour.name}</h2>
    <div class="bracket">${bracket}</div>
    ${g ? `<div class="card">
      <div class="muted">${g.round}　vs ${g.home.mine ? g.away.name : g.home.name}（相手の強さ ${badge(g.rivalLevel)}）</div>
      <div class="result-big ${g.winnerMine ? 'win' : 'lose'}">${g.winnerMine ? '勝利！' : '敗戦……'}</div>
      ${scoreboardHTML(g)}
      <ul class="gamelog">${g.log.map(l => `<li class="${l.mine ? 'mine' : ''}">${l.text}</li>`).join('') || '<li>両チーム無得点の投手戦</li>'}</ul>
    </div>` : `<div class="card"><p>わが校のチーム力：<b>${teamPower(run)}</b></p><p class="muted">試合はオートで進みます。調子の良い選手が多いほど有利！</p></div>`}
    ${tour.over
      ? `<div class="card" style="text-align:center">${tour.won ? `<div class="result-big win">🏆 優勝！！</div><p>おめでとう！ 150P と人気を獲得！</p>` : `<p>${ROUND_NAMES[tour.round]}で敗退……。次こそは！</p>`}</div>
         <button class="primary" style="width:100%" data-act="end">大会を終える</button>`
      : `<button class="primary" style="width:100%" data-act="play">${ROUND_NAMES[tour.round]} vs ${opp}　プレイボール！</button>`}
    ${tour.over ? '' : orderSummary()}
    <h3>部員の調子</h3>
    <div class="plist">${run.players.slice().sort((a, b) => overall(b) - overall(a)).map(p => playerRow(p)).join('')}</div>`;
  app.querySelectorAll('[data-p]').forEach(el => el.onclick = () => showPlayer(+el.dataset.p));
  bind({
    play: () => { ui.lastGame = playTournamentGame(run); save(); render(); },
    order: () => { ui.orderBack = 'tour'; go('order'); },
    end: async () => {
      const summer = tour.name.includes('夏');
      finishTournament(run);
      ui.lastGame = null;
      if (summer && run.year < 3) {
        const { leaving, added } = graduate(run, meta);
        if (leaving.length) await modal(`<h2>🎓 3年生の引退</h2><p>夏の大会を最後に、3年生が引退します。おつかれさま！</p><ul>${leaving.map(p => `<li>${p.icon}${p.name} ${badge(overall(p))}</li>`).join('')}</ul>`, [{ label: 'ありがとう！', value: 1, cls: 'primary' }]);
        await showAutoJoined(added);
      }
      save();
      if (run.year === 3 && run.tIndex >= TOURNAMENTS.length) return showFinal();
      go('week');
    },
  });
}

// ---------- 最終評価 ----------
async function showFinal() {
  const before = meta.runs;
  const res = completeRun(run, meta);
  const school = SCHOOL_TYPES.find(s => s.id === run.school);
  const results = run.results;
  run = null;
  app.innerHTML = `
    <h2 style="text-align:center">🎓 3年間おつかれさま！</h2>
    <div class="card">
      <div class="muted" style="text-align:center">${before + 1}周目・${school.name}</div>
      <div class="rank-big"><span class="badge ${rankCls(res.rank)}" style="font-size:72px;padding:4px 24px;border-radius:16px">${res.rank}</span></div>
      <div style="text-align:center;font-size:28px;font-weight:900">${res.total} 点 ${res.isBest ? '<span class="tag awake">ベスト更新！</span>' : ''}</div>
      <table class="score-table">${res.parts.map(x => `<tr><td>${x.label}</td><td>${x.v}</td></tr>`).join('')}</table>
    </div>
    <div class="card"><h3>大会成績</h3>${results.map(r => `<div>${r.name}：<b>${r.result}</b></div>`).join('')}</div>
    <div class="card" style="text-align:center"><b>⭐ ${res.stars} スター獲得！</b><br><span class="muted">合計 ⭐${meta.stars}</span></div>
    ${res.unlocks.length ? `<div class="card" style="border-color:var(--gold)"><h3>🔓 ${meta.runs}周クリア！ 新要素解放</h3>${res.unlocks.map(u => `<p>${u}</p>`).join('')}</div>` : ''}
    <button class="primary" style="width:100%" data-act="draft">🎖️ ドラフト登録へ</button>`;
  window.scrollTo(0, 0);
  bind({ draft: () => go('draft') });
}

// ---------- ドラフト登録 ----------
const genTag = p => p.gen ? ` <span class="tag awake" title="ドラフト登録${p.gen}世代目">🎖️${p.gen}</span>` : '';
function renderDraft() {
  const pd = meta.pendingDraft;
  if (!pd) return go('title');
  const cards = pd.cands.map(c => {
    const old = meta.draft[c.tid];
    const sel = pd.chosen.includes(c.uid);
    const lost = old ? old.traits.filter(k => !c.traits.includes(k)) : [];
    const note = `<div class="pc-note">${c.traits.length ? '' : '<span class="muted">特殊能力なし</span><br>'}${old ? `登録済み（${old.gen}世代目）→ <b>${old.gen + 1}世代目</b>に上書き${lost.length ? `<br><span style="color:var(--red)">消える能力：${lost.map(k => TRAITS[k].name).join('、')}</span>` : ''}` : '新規登録 → 1世代目'}</div>`;
    return playerCard(c, { sel, attr: `data-dc="${c.uid}"`, note });
  }).join('');
  app.innerHTML = `
    <h2>🎖️ ドラフト登録</h2>
    <p>登録した選手は、次の周回以降に<b>特殊能力を引き継いで</b>入部してきます。登録を重ねるほど世代が上がり、初期能力と限界も上がります（1世代ごとに+2、最大+10）。</p>
    <p class="muted">ランク${pd.rank}なので <b>${pd.slots}人</b> まで登録できます（S：3人／A：2人／それ以外：1人）。</p>
    ${cards}
    <div class="sticky-bottom row">
      <button class="ghost" data-act="skip">登録しない</button><span class="spacer"></span>
      <button class="primary" data-act="ok" ${pd.chosen.length ? '' : 'disabled'}>${pd.chosen.length}人を登録する</button>
    </div>`;
  app.querySelectorAll('[data-dc]').forEach(el => el.onclick = () => {
    const uid = +el.dataset.dc;
    if (pd.chosen.includes(uid)) pd.chosen = pd.chosen.filter(x => x !== uid);
    else if (pd.chosen.length < pd.slots) pd.chosen.push(uid);
    else return toast(`登録できるのは${pd.slots}人までです`);
    saveMeta(meta);
    const y = window.scrollY; renderDraft(); window.scrollTo(0, y);
  });
  bind({
    skip: async () => {
      if (!(await modal('<h3>登録せずに終わりますか？</h3><p>今回の選手は引き継がれません。</p>', [{ label: '登録しない', value: true }, { label: 'もどる', value: false, cls: 'primary' }]))) return;
      delete meta.pendingDraft; saveMeta(meta); go('title');
    },
    ok: async () => {
      const regs = pd.cands.filter(c => pd.chosen.includes(c.uid)).map(c => ({ c, d: registerDraft(meta, c) }));
      delete meta.pendingDraft; saveMeta(meta);
      await modal(`<h2>🎖️ 登録完了！</h2>${regs.map(({ c, d }) => `<p>${c.icon}<b>${c.name}</b>：${d.gen}世代目<br><span class="muted">引き継ぐ能力：${d.traits.map(k => TRAITS[k].name).join('、') || 'なし'}</span></p>`).join('')}<p class="muted">次の周回で会えるのを楽しみに！</p>`, [{ label: 'タイトルへ', value: 1, cls: 'primary' }], 'gold');
      go('title');
    },
  });
}

// ---------- 図鑑・記録 ----------
function renderDex() {
  const tab = ui.dexTab;
  const nameOf = id => { const t = PLAYER_TEMPLATES.find(x => x.id === id); return meta.seen[id] ? t.icon + t.name : '？？？'; };
  const draftList = Object.entries(meta.draft || {}).sort((a, b) => b[1].gen - a[1].gen || b[1].ovr - a[1].ovr);
  const body = tab === 'draft'
    ? `<p class="muted">登録した選手は特殊能力を引き継いで入部してきます。</p>
       ${draftList.length ? draftList.map(([id, d]) => { const t = PLAYER_TEMPLATES.find(x => x.id === id); return `<div class="card"><b>${t.icon}${t.name}</b> <span class="tag awake">🎖️${d.gen}世代目</span> <span class="muted">登録時 ${badge(d.ovr)}・能力ボーナス+${draftBonus(d.gen)}</span>
         <div class="traits">${d.traits.map(k => `<span class="tag ${TRAITS[k].good ? 'good' : 'bad'}">${TRAITS[k].name}</span>`).join('') || '<span class="muted">特殊能力なし</span>'}</div></div>`; }).join('') : '<p class="muted">まだ登録した選手はいません。周回の最後にドラフト登録できます。</p>'}`
    : tab === 'players'
    ? `<p class="muted">出会った選手 ${Object.keys(meta.seen).length} / ${PLAYER_TEMPLATES.length}</p>
       <div class="dex">${PLAYER_TEMPLATES.map(t => {
        const unlocked = t.unlock <= meta.runs, seen = meta.seen[t.id];
        return `<div class="${seen ? '' : 'locked'}"><span class="ic">${seen ? t.icon : '❔'}</span>${seen ? t.name : unlocked ? '未遭遇' : `${t.unlock}周で解放`}<br><span class="muted">${seen ? (t.style || (t.role === 'P' ? '投手' : t.pos + '手')) + '・★' + t.tier : ''}</span></div>`;
      }).join('')}</div>`
    : `<p class="muted">見つけた相性 ${Object.keys(meta.compats).length} / ${COMPATS.length}</p>
       ${COMPATS.map(c => meta.compats[compatKey(c)]
      ? `<div class="card"><b>${c[3]}</b> <span class="tag ${c[2] > 0 ? 'good' : 'bad'}">${c[2] > 0 ? '+' : ''}${c[2]}</span><br>${nameOf(c[0])} × ${nameOf(c[1])}</div>`
      : `<div class="card muted">？？？ ── 選手の組み合わせを試して見つけよう</div>`).join('')}`;
  app.innerHTML = `<div class="row"><h2>📖 図鑑</h2><span class="spacer"></span><button class="small" data-act="back">もどる</button></div>
    <div class="tabs"><button class="${tab === 'players' ? 'on' : ''}" data-tab="players">選手</button><button class="${tab === 'compat' ? 'on' : ''}" data-tab="compat">相性</button><button class="${tab === 'draft' ? 'on' : ''}" data-tab="draft">🎖️ドラフト</button></div>
    ${body}`;
  app.querySelectorAll('[data-tab]').forEach(el => el.onclick = () => { ui.dexTab = el.dataset.tab; renderDex(); });
  bind({ back: () => go('title') });
}
function renderHistory() {
  const sn = id => SCHOOL_TYPES.find(s => s.id === id).name;
  app.innerHTML = `<div class="row"><h2>📜 きろく</h2><span class="spacer"></span><button class="small" data-act="back">もどる</button></div>
    <div class="card stats-strip"><div><span class="muted">周回</span><b>${meta.runs}</b></div><div><span class="muted">最高スコア</span><b>${meta.best}</b></div><div><span class="muted">通算優勝</span><b>${meta.history.reduce((a, h) => a + h.titles, 0)}</b></div></div>
    ${meta.history.length ? `<table class="score-table">${meta.history.map(h => `<tr><td>${h.no}周目 <span class="muted">${sn(h.school)}・${h.date}</span><br>🏆×${h.titles}</td><td><span class="badge ${rankCls(h.rank)}">${h.rank}</span> ${h.total}</td></tr>`).join('')}</table>` : '<p class="muted">まだ記録がありません。</p>'}`;
  bind({ back: () => go('title') });
}

// ---------- 共通 ----------
function bind(map) {
  app.querySelectorAll('[data-act]').forEach(el => { if (map[el.dataset.act]) el.onclick = map[el.dataset.act]; });
  bindTopMenu();
}

render();
