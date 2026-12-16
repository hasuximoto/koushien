// ===== ぶんぐナイン 画面 =====
let meta = loadMeta();
let run = loadRun();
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
function save() { if (run) saveRun(run); saveMeta(meta); }

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.add('hidden'), 2200);
}

// ---------- モーダル ----------
function modal(html, buttons, cls = '') {
  return new Promise(resolve => {
    const box = $('#modal-box');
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
    continue: () => go(run.phase === 'recruit' ? 'recruit' : run.phase === 'tournament' ? 'tour' : 'week'),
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
function statMini(p) {
  return STAT_KEYS[p.role].map(k => `${STAT_LABEL[k].slice(0, 3)}${badge(p.s[k])}`).join(' ');
}
function traitTags(p) {
  return p.traits.map(k => `<span class="tag ${TRAITS[k].good ? 'good' : 'bad'}">${TRAITS[k].name}</span>`).join('');
}
function renderRecruit() {
  const r = run.recruit;
  const chosen = r.candidates.filter(c => r.chosen.includes(c.uid));
  const err = recruitValid(run);
  const cands = r.candidates.map(c => `
    <button class="choice ${r.chosen.includes(c.uid) ? 'sel' : ''}" data-cand="${c.uid}">
      <div class="cand"><div class="ic">${c.icon}</div>
        <div><div class="t">${c.name}${genTag(c)} <span class="muted">${c.role === 'P' ? '投手' : c.pos + '手'}・成長${letter(c.grow, 0.8, 1.35)}・突破${letter(c.brk, 0.8, 1.35)}・すりへり${'●'.repeat(c.wear)}</span></div>
          <div class="muted">${statMini(c)}</div><div class="traits">${traitTags(c)}</div></div>
        <div class="check">${r.chosen.includes(c.uid) ? '✓' : ''}</div></div>
    </button>`).join('');
  app.innerHTML = `
    ${topbar()}
    <h2>🌸 ${run.year}年目 新入部員の勧誘</h2>
    <p class="muted">入部してもらう1年生をえらぼう。部員は最大${MAX_ROSTER}人。いまの部員 ${run.players.length}人＋えらんだ ${chosen.length}人。</p>
    ${run.players.length ? `<details class="card"><summary>いまの部員（${run.players.length}人）</summary>${run.players.map(p => `<div>${p.icon} ${p.name}（${p.grade}年・${p.role === 'P' ? '投' : p.pos}）${badge(overall(p))}</div>`).join('')}</details>` : ''}
    <div class="row wrap">
      <button class="small" data-act="scout" ${r.scouted || run.P < 80 ? 'disabled' : ''}>🔎 スカウト（80P）</button>
      ${legendScoutUnlocked(meta) ? `<button class="small" data-act="legend" ${r.legend || run.P < 200 ? 'disabled' : ''}>🌟 伝説のスカウト（200P）</button>` : ''}
    </div>
    ${cands}
    <div class="sticky-bottom">
      ${err ? `<div class="muted" style="color:var(--red)">${err}</div>` : ''}
      <button class="primary" style="width:100%" data-act="done" ${err ? 'disabled' : ''}>この${chosen.length}人で決定</button>
    </div>`;
  app.querySelectorAll('[data-cand]').forEach(el => el.onclick = () => {
    const uid = +el.dataset.cand;
    r.chosen = r.chosen.includes(uid) ? r.chosen.filter(x => x !== uid) : r.chosen.concat(uid);
    const y = window.scrollY; renderRecruit(); window.scrollTo(0, y);
  });
  bind({
    scout: () => { doScout(run, meta, false); save(); renderRecruit(); toast('スカウトが3人の有望株を連れてきた！'); },
    legend: () => { doScout(run, meta, true); save(); renderRecruit(); toast('伝説のスカウトが逸材を連れてきた！'); },
    done: () => { finishRecruit(run, meta); save(); go('week'); },
  });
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
    <div><div class="nm">${p.name}${genTag(p)} <span class="muted">${p.grade}年・${p.role === 'P' ? '投' : p.pos}</span></div>
      <div class="sub"><span class="cond" title="${condName(p.cond)}">${condIcon(p.cond)}</span>
        ${p.worn ? '<span class="tag bad">ボロボロ</span>' : `<span class="bar ${low ? 'low' : ''}"><i style="width:${p.tsuya}%"></i></span>${low ? '<span class="tag bad">ツヤ注意</span>' : ''}`}
        ${p.awake ? '<span class="tag awake">覚醒中</span>' : ''}
        ${p.traits.length ? `<span>${p.traits.map(k => TRAITS[k].good ? '🔹' : '🔻').join('')}</span>` : ''}
      </div></div>
    <div class="ranks">${STAT_KEYS[p.role].map(k => badge(p.s[k])).join('')}</div>
  </button>`;
}
function renderWeek() {
  const ne = nextEventInfo();
  const coach = coachOf(run);
  const { starters, pitchers } = lineup(run);
  const comps = activeCompats(run);
  const sorted = run.players.slice().sort((a, b) => (a.role === b.role ? overall(b) - overall(a) : a.role === 'P' ? -1 : 1));
  app.innerHTML = `
    ${topbar()}
    <div class="next-event ${ne.weeks <= 2 ? 'urgent' : ''}"><span>🏟️ ${ne.text}</span><span>${ne.weeks > 0 ? `あと${ne.weeks}週` : 'まもなく'}</span></div>
    <div class="card">
      <div class="row"><b>チーム力 ${teamPower(run)}</b><span class="spacer"></span><span class="muted">${coach.icon} ${coach.name}</span></div>
      <div class="muted">エース：${pitchers[0] ? pitchers[0].icon + pitchers[0].name : '<span style="color:var(--red)">投手なし！</span>'}｜野手 ${starters.length}/8人${comps.length ? `｜相性 ${comps.length}組` : ''}</div>
    </div>
    <h3>今週の練習</h3>
    <div class="practice-grid">
      ${PRACTICES.map(p => `<button data-practice="${p.id}"><span class="ic">${p.icon}</span>${p.name}<span class="d">${p.desc}</span></button>`).join('')}
      <button data-act="compat"><span class="ic">💞</span>相性<span class="d">いまの組み合わせ</span></button>
    </div>
    <h3>部員（${run.players.length}人）<span class="muted">タップで詳細・強化</span></h3>
    <div class="plist">${sorted.map(p => playerRow(p)).join('')}</div>`;
  app.querySelectorAll('[data-practice]').forEach(el => el.onclick = () => doPractice(el.dataset.practice));
  app.querySelectorAll('[data-p]').forEach(el => el.onclick = () => showPlayer(+el.dataset.p));
  bind({ compat: showCompats });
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
async function showPlayer(uid) {
  const p = findP(uid);
  const keys = STAT_KEYS[p.role];
  const cb = compatBonus(run, p);
  const html = `
    <div class="pd-head"><div class="ic">${p.icon}</div><div>
      <h2 style="margin:0">${p.name}${genTag(p)}</h2>
      <div class="muted">${p.grade}年・${p.role === 'P' ? '投手' : p.pos + '手'}｜成長力 ${letter(p.grow, 0.8, 1.35)}｜突破力 ${letter(p.brk, 0.8, 1.35)}｜すりへり ${'●'.repeat(p.wear)}${'○'.repeat(4 - p.wear)}</div>
      <div>${condIcon(p.cond)} ${condName(p.cond)} ${p.awake ? `<span class="tag awake">覚醒中 あと${p.awake}週</span>` : ''} ${cb ? `<span class="tag ${cb > 0 ? 'good' : 'bad'}">相性 ${cb > 0 ? '+' : ''}${cb}</span>` : ''}</div>
    </div></div>
    <div class="card">
      <div class="row"><b>ツヤ</b><span class="spacer"></span>${p.worn ? '<span class="tag bad">ボロボロ（成長しない）</span>' : `${fmt(p.tsuya)} / 100`}</div>
      ${p.worn ? '' : `<div class="sbar" style="margin-top:4px"><i style="width:${p.tsuya}%;${p.tsuya < 30 ? 'background:var(--red)' : ''}"></i></div>
      <div class="row" style="margin-top:8px"><span class="muted">メンテでツヤが全回復</span><span class="spacer"></span><button class="small" data-pa="maint" ${run.P < maintainCost(p) ? 'disabled' : ''}>🧴 メンテ ${maintainCost(p)}P</button></div>`}
    </div>
    <div class="card">
      ${keys.map(k => `<div class="stat-row">
        <span>${STAT_LABEL[k]}${k === 'velo' ? `<br><span class="muted">${veloKmh(p.s[k])}km/h</span>` : ''}</span>
        ${badge(p.s[k])}
        <div><div class="sbar"><i style="width:${p.s[k] / STAT_MAX * 100}%"></i><b style="left:${p.cap[k] / STAT_MAX * 100}%"></b></div>
          <div class="muted" style="font-size:11px">${fmt(p.s[k])} / 限界 ${fmt(p.cap[k])}</div></div>
        <button class="small" data-lb="${k}" ${run.P < limitBreakCost(p, k) || p.cap[k] >= STAT_MAX ? 'disabled' : ''}>限界+5<br>${limitBreakCost(p, k)}P</button>
      </div>`).join('')}
    </div>
    <h3>特殊能力</h3>
    <div class="traits">${p.traits.length ? p.traits.map(k => `<span class="tag ${TRAITS[k].good ? 'good' : 'bad'}" title="${TRAITS[k].desc}">${TRAITS[k].name}：${TRAITS[k].desc}</span>`).join('') : '<span class="muted">なし</span>'}</div>
    <h3>アイテム <span class="muted">（⭐${meta.stars}）</span></h3>
    ${ITEMS.map(it => `<div class="row" style="margin:4px 0"><span>${it.icon} ${it.name}<br><span class="muted">${it.desc}</span></span><span class="spacer"></span><button class="small" data-item="${it.id}" ${meta.stars < it.cost ? 'disabled' : ''}>⭐${it.cost}</button></div>`).join('')}
    <div class="modal-actions"><button data-pa="close">とじる</button></div>`;
  const box = $('#modal-box');
  box.className = 'modal-box';
  box.innerHTML = html;
  $('#modal').classList.remove('hidden');
  const refresh = () => { const y = box.scrollTop; save(); showPlayer(uid); $('#modal-box').scrollTop = y; renderWeekIfActive(); };
  box.querySelector('[data-pa="close"]').onclick = () => { closeModal(); renderWeekIfActive(); };
  const m = box.querySelector('[data-pa="maint"]');
  if (m) m.onclick = () => { if (maintain(run, p)) toast(`${p.name} がピカピカになった！`); refresh(); };
  box.querySelectorAll('[data-lb]').forEach(el => el.onclick = () => { if (limitBreak(run, p, el.dataset.lb)) toast(`${STAT_LABEL[el.dataset.lb]}の限界が上がった！`); refresh(); });
  box.querySelectorAll('[data-item]').forEach(el => el.onclick = () => { const r = useItem(run, meta, el.dataset.item, p); toast(r.msg); refresh(); });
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
    <h3>部員の調子</h3>
    <div class="plist">${run.players.slice().sort((a, b) => overall(b) - overall(a)).map(p => playerRow(p)).join('')}</div>`;
  app.querySelectorAll('[data-p]').forEach(el => el.onclick = () => showPlayer(+el.dataset.p));
  bind({
    play: () => { ui.lastGame = playTournamentGame(run); save(); render(); },
    end: async () => {
      const summer = tour.name.includes('夏');
      finishTournament(run);
      ui.lastGame = null;
      if (summer && run.year < 3) {
        const leaving = graduate(run);
        if (leaving.length) await modal(`<h2>🎓 3年生の引退</h2><p>夏の大会を最後に、3年生が引退します。おつかれさま！</p><ul>${leaving.map(p => `<li>${p.icon}${p.name} ${badge(overall(p))}</li>`).join('')}</ul>${run.players.filter(p => p.role === 'P').length ? '' : '<p style="color:var(--red)">⚠️ 投手がいなくなった！ 次の大会は野手が緊急登板します。</p>'}`, [{ label: 'ありがとう！', value: 1, cls: 'primary' }]);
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
    return `<button class="choice ${sel ? 'sel' : ''}" data-dc="${c.uid}">
      <div class="cand"><div class="ic">${c.icon}</div>
        <div><div class="t">${c.name}${genTag(c)} ${badge(overall(c))} <span class="muted">${c.grade}年・${c.role === 'P' ? '投手' : c.pos + '手'}</span></div>
          <div class="traits">${traitTags(c) || '<span class="muted">特殊能力なし</span>'}</div>
          <div class="muted">${old ? `登録済み（${old.gen}世代目）→ <b>${old.gen + 1}世代目</b>に上書き${lost.length ? `<br><span style="color:var(--red)">消える能力：${lost.map(k => TRAITS[k].name).join('、')}</span>` : ''}` : '新規登録 → 1世代目'}</div>
        </div>
        <div class="check">${sel ? '✓' : ''}</div></div>
    </button>`;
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
        return `<div class="${seen ? '' : 'locked'}"><span class="ic">${seen ? t.icon : '❔'}</span>${seen ? t.name : unlocked ? '未遭遇' : `${t.unlock}周で解放`}<br><span class="muted">${seen ? (t.role === 'P' ? '投手' : t.pos + '手') + '・★' + t.tier : ''}</span></div>`;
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
