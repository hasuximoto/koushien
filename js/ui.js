// ===== ぶんぐナイン 画面 =====
let meta = loadMeta();
let run = loadRun();
if (run) migrateRun(run, meta); // 以前のバージョンのセーブを新形式に変換
const app = document.getElementById('app');
const ui = { view: 'title', setup: null, lastGame: null, dexTab: 'players', achQueue: [] };

const $ = sel => document.querySelector(sel);
const fmt = v => Math.floor(v);
const rankCls = r => 'r-' + r.replace('+', 'p');
const badge = v => { const r = rankOf(v); return `<span class="badge ${rankCls(r)}">${r}</span>`; };
const rbadge = r => `<span class="badge ${rankCls(r)}">${r}</span>`; // ランク文字そのまま
const condIcon = c => ['😫', '😞', '😐', '🙂', '😆'][c + 2];
const condName = c => ['絶不調', '不調', '普通', '好調', '絶好調'][c + 2];
const findP = uid => run.players.find(p => p.uid === uid);
const tmpl = id => PLAYER_TEMPLATES.find(x => x.id === id);
const posText = p => roleLabel(p);
const aptTop = (p, n = 3) => POSITIONS.slice().sort((a, b) => p.apt[b] - p.apt[a]).slice(0, n).map(pos => `${POS_NAME[pos]}${badge(p.apt[pos])}`).join(' ');
const genTag = p => (p.gen ? ` <span class="tag awake" title="ドラフト登録${p.gen}世代目">🎖️${p.gen}</span>` : '');
const traitTag = t => `<span class="tag tr-${t.tier}" title="${t.desc}">${t.name}</span>`;
// 特殊能力を分類ごとにまとめる（本職の分類を先に）
function traitGroups(p) {
  const order = p.role === 'P' ? ['P', 'F', '*'] : ['F', 'P', '*'];
  const list = traitList(p);
  return order.map(cat => ({ cat, list: list.filter(t => TRAIT_FAMILIES[t.fam].role === cat) })).filter(g => g.list.length);
}
const catCls = cat => 'c-' + (cat === '*' ? 'A' : cat);
// 分類ごとに1行（左に分類名、右に特殊能力）
const traitTags = p => { const gs = traitGroups(p); return gs.length ? `<div class="trrows">${gs.map(g => `<div class="trrow"><span class="trrow-l ${catCls(g.cat)}">${TRAIT_CAT[g.cat].short}</span><span class="trrow-t">${g.list.map(traitTag).join('')}</span></div>`).join('')}</div>` : ''; };
const effText = eff => Object.entries(eff).map(([k, v]) => `${STAT_LABEL[k] || SUB_LABEL[k]}${v > 0 ? '+' : ''}${v}`).join('、');
function slotOf(p) {
  if (!run || !run.order) return null;
  const i = run.order.findIndex(s => s.uid === p.uid);
  return i < 0 ? null : { no: i + 1, pos: run.order[i].pos };
}
function save() { if (run) saveRun(run); saveMeta(meta); }

function toast(msg) {
  const t = $('#toast'); t.innerHTML = msg; t.classList.remove('hidden');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.add('hidden'), 2400);
}

// ---------- モーダル ----------
function modal(html, buttons, cls = '') {
  return new Promise(resolve => {
    const box = $('#modal-box');
    $('#modal').onclick = null; // 選択が必要なダイアログは背景タップで閉じない
    box.className = 'modal-box ' + cls;
    box.innerHTML = html + (buttons && buttons.length ? `<div class="modal-actions">${buttons.map((b, i) => `<button data-mi="${i}" class="${b.cls || ''}" ${b.disabled ? 'disabled' : ''}>${b.label}</button>`).join('')}</div>` : '');
    $('#modal').classList.remove('hidden');
    box.scrollTop = 0;
    box.querySelectorAll('[data-mi]').forEach(el => el.onclick = () => {
      $('#modal').classList.add('hidden');
      resolve(buttons[+el.dataset.mi].value);
    });
  });
}
const closeModal = () => $('#modal').classList.add('hidden');

// ---------- 実績の通知 ----------
function queueAch(list) { if (list && list.length) ui.achQueue.push(...list); }
function checkAch(ctx) { queueAch(checkAchievements(meta, ctx)); }
async function flushAch() {
  if (!ui.achQueue.length) return;
  const list = ui.achQueue.splice(0);
  save();
  await modal(`<h2>🏅 実績解除！</h2>${list.map(a => `<div class="ach-get"><b>${a.name}</b><span class="muted">${a.desc}</span><span class="reward">🎁 ${rewardText(a.reward)}</span></div>`).join('')}`, [{ label: 'やったね！', value: 1, cls: 'primary' }], 'gold');
}
// 毎週の育成系実績（総合力・チーム力・特殊能力の段階）
function checkWeekAch() {
  checkAch({ kind: 'week', run, tp: teamPower(run) });
  const maxLv = Math.max(0, ...run.players.flatMap(p => Object.values(p.tr)));
  checkAch({ kind: 'trait', lv: maxLv });
}

// ---------- 描画の振り分け ----------
const VIEWS = {};
function render() { document.body.dataset.view = ui.view; (VIEWS[ui.view] || VIEWS.title)(); window.scrollTo(0, 0); }
function go(view) { ui.view = view; render(); }
function bind(map) {
  app.querySelectorAll('[data-act]').forEach(el => { if (map[el.dataset.act]) el.onclick = map[el.dataset.act]; });
  app.querySelectorAll('[data-team]').forEach(el => el.onclick = () => { ui.orderBack = 'week'; go(el.dataset.team); });
}

// ---------- タイトル ----------
VIEWS.title = function renderTitle() {
  if (meta.pendingDraft) return go('draft');
  const next = UNLOCK_MESSAGES.find(u => u.runs > meta.runs);
  const achDone = Object.keys(meta.ach).length;
  app.innerHTML = `
    <div class="title-logo">
      <div class="icons">✏️📏✂️🖊️</div>
      <div class="big">ぶんぐナイン</div>
      <div class="muted">文房具たちの3年間・高校野球育成ゲーム</div>
      <div class="ver">ver ${GAME_VERSION}</div>
    </div>
    <div class="card stats-strip">
      <div><span class="muted">周回</span><b>${meta.runs}</b></div>
      <div><span class="muted">スター</span><b>⭐${meta.stars}</b></div>
      <div><span class="muted">最高スコア</span><b>${meta.best}</b></div>
    </div>
    <div class="chips" style="justify-content:center"><span class="chip">🎫 スカウト券 ${meta.tickets.scout}</span><span class="chip">🎟️ 裏スカウト券 ${meta.tickets.rscout}</span><span class="chip">🏅 実績 ${achDone}/${ACHIEVEMENTS.length}</span></div>
    ${next ? `<div class="muted" style="text-align:center;margin-top:6px">次の解放：${next.runs}周クリアで新要素</div>` : ''}
    <div class="title-menu">
      ${run ? `<button class="primary" data-act="continue">つづきから（${run.year}年目 第${run.week}週）</button>` : ''}
      <button class="${run ? '' : 'primary'}" data-act="new">あたらしく始める</button>
      <div class="row"><button style="flex:1" data-act="dex">📖 図鑑</button><button style="flex:1" data-act="ach">🏅 実績</button><button style="flex:1" data-act="history">📜 きろく</button></div>
      <button data-act="howto">あそびかた</button>
      <button class="ghost" data-act="settings">設定</button>
    </div>`;
  bind({
    continue: async () => {
      if (run.phase !== 'recruit') { const added = autoFill(run, meta); if (added.length) { save(); await showAutoJoined(added); } }
      go(run.phase === 'recruit' ? 'recruit' : run.phase === 'tournament' ? 'tour' : 'week');
    },
    new: async () => {
      if (run && !(await modal('<h3>進行中のデータがあります</h3><p>あたらしく始めると、いまの周回データは消えます。よろしいですか？</p>', [{ label: 'あたらしく始める', value: true, cls: 'primary' }, { label: 'やめる', value: false }]))) return;
      run = null; clearRun();
      const coaches = shuffle(unlockedCoaches(meta).filter(c => c.cost === 0)).slice(0, 3);
      ui.setup = { school: 'normal', coach: coaches[0].id, coaches };
      go('setup');
    },
    dex: () => { ui.subBack = 'title'; go('dex'); }, ach: () => { ui.subBack = 'title'; go('ach'); }, history: () => { ui.subBack = 'title'; go('history'); },
    howto: showHowto, settings: showSettings,
  });
};

function showHowto() {
  modal(`<h2>あそびかた</h2>
  <p>文房具たちの野球部を3年間育てて、大会優勝を目指すゲームです。</p>
  <h3>📅 1週間の流れ</h3>
  <p>練習メニューを選ぶ →（ミニゲーム）→ イベント → 次の週へ。3年間で大会が5回あり、最後の夏が終わると最終スコアが決まります。</p>
  <h3>⚾ 練習ミニゲーム</h3>
  <p>毎週3球。ボールが黄色いゾーンに入ったら<b>指を離して</b>スイング（押しっぱなしで待てます）。真ん中ほどPERFECT。<b>ゾーンが消える球は「ボール球」</b>で、見逃すとPERFECTです。</p>
  <p>3球とも成功するとChainがつながり、週を重ねるほど成長ボーナスが大きくなります（Chain100で×2.5）。<b>1球でもミスするとその週はChain 0扱い</b>で、Chainも途切れます。ミスしたときは、Pを払って1回だけやり直せます。結果はS〜Gの練習ランクにもなり、伸びに影響します。</p>
  <h3>🏋️ 練習メニュー</h3>
  <p>練習は使うほどレベルが上がり（最大Lv5）、伸びと獲得Pが増えます。監督の<b>得意練習</b>（★）は伸びが1.3倍。イベントや監督・マネージャーで<b>特別練習</b>が開放されます。</p>
  <h3>👔 スタッフ</h3>
  <p>監督は練習難易度・指導力・覚醒力UP・突破力UP・チームスピリットUP・得意練習・作戦方針を、マネージャーは安定感UP・くさりにくさUP・うんUP・偵察を持っています。Pで雇えます（候補は毎年春に入れ替わり）。マネージャーには固有の連続イベントがある人も。</p>
  <h3>💰 P（ポイント）</h3>
  <p>毎週の収入（<b>人気</b>が高いほど多い）、練習、試合の勝利（勝ち進むほど・人気が高いほど多い。優勝で${TITLE_REWARD}P）、<b>偵察</b>（20週ごと。弱小は10週ごと。マネージャーの偵察ランクで増える）で手に入ります。勝つと人気が上がり、さらに稼げるようになります。</p>
  <h3>📈 能力</h3>
  <ul>
    <li><b>基礎能力14種</b>：ミート・パワー・走力・肩力・守備力・捕球／球速・コントロール・スタミナ・球種5種。全員が野手と投手の両方の能力を持ちます。</li>
    <li><b>サブ能力7種</b>：成長力・覚醒力・突破力・安定感・チームスピリット・くさりにくさ・うん。</li>
    <li><b>特殊能力</b>は ×→△→○→◎→<span class="tag tr-gold">金</span>→<span class="tag tr-rainbow">虹</span> と段階が上がります。どの選手もすべての特殊能力を覚えられ、<b class="trc c-F">打撃</b>は打席・守備、<b class="trc c-P">投球</b>は登板したとき、<b class="trc c-A">共通</b>はいつでも効きます。</li>
    <li><b>限界突破</b>（1能力4回まで）や守備適性アップのPは、突破力が高いほど安くなります。チーム → 部員の<b>一括限界突破</b>・<b>くさりかけ一括直し</b>でまとめて強化できます。</li>
    <li><b>ツヤ</b>が0になるとボロボロで成長しません。早めにメンテを。</li>
  </ul>
  <h3>💞 相性</h3>
  <p>特定の選手がそろうと能力が上下します。青・金・虹のレア度があり、3人以上で発動するものも。</p>
  <h3>🔁 周回・実績・図鑑</h3>
  <p>クリアで新しい選手・監督・マネージャー・高校が解放。<b>実績</b>を解除するとスカウト券・裏スカウト券・スターがもらえます。図鑑は選手・監督・マネージャー・相性・特殊能力・イベントの6種類。</p>
  <h3>🎖️ ドラフト登録</h3>
  <p>周回の最後に活躍した選手を登録すると、次の周回以降に特殊能力を引き継いで入部してきます。</p>`, [{ label: 'とじる', value: 1 }]);
}
async function showSettings() {
  const v = await modal(`<h2>設定</h2><p>練習ミニゲーム：<b>${meta.settings.autoPractice ? 'おまかせ（自動）' : '毎回あそぶ'}</b></p>`,
    [{ label: meta.settings.autoPractice ? 'ミニゲームを毎回あそぶ' : 'ミニゲームをおまかせにする', value: 'toggle' },
    { label: `デバッグ機能：${meta.settings.debug ? 'オン → オフにする' : 'オフ → オンにする'}`, value: 'debug' },
    { label: 'すべてのデータを消去', value: 'wipe', cls: 'ghost' }, { label: 'とじる', value: null }]);
  if (v === 'toggle') { meta.settings.autoPractice = !meta.settings.autoPractice; save(); return showSettings(); }
  if (v === 'debug') { meta.settings.debug = !meta.settings.debug; save(); toast(meta.settings.debug ? 'デバッグ機能をオンにしました（部室に「自動で進める」）' : 'デバッグ機能をオフにしました'); return showSettings(); }
  if (v === 'wipe' && await modal('<h3>本当に消去しますか？</h3><p>周回数・スター・図鑑・実績もすべて消えます。</p>', [{ label: '消去する', value: true, cls: 'primary' }, { label: 'やめる', value: false }])) {
    localStorage.removeItem(META_KEY); clearRun(); meta = loadMeta(); run = null; render();
  }
}

// ---------- スタッフ表示 ----------
function coachStats(c) {
  return `<div class="staff-stats">
    <span>練習難易度${rbadge(c.diff)}</span><span>指導力${rbadge(c.teach)}</span><span>覚醒力UP${rbadge(c.awkUp)}</span><span>突破力UP${rbadge(c.brkUp)}</span><span>スピリットUP${rbadge(c.spiritUp)}</span>
  </div>
  <div class="muted" style="font-size:12px">得意練習：${c.fav.length ? c.fav.map(id => PRACTICES.find(p => p.id === id).name).join('・') : 'なし'}｜バント${c.bunt > 0 ? '+' : ''}${c.bunt}・盗塁${c.steal > 0 ? '+' : ''}${c.steal}</div>`;
}
function managerStats(m) {
  return `<div class="staff-stats"><span>安定感UP${rbadge(m.stabUp)}</span><span>くさりにくさUP${rbadge(m.rotUp)}</span><span>うんUP${rbadge(m.luckUp)}</span><span>偵察${rbadge(m.scout)}</span></div>
  ${m.story ? '<div class="muted" style="font-size:12px">📖 固有の連続イベントあり</div>' : ''}`;
}

// ---------- 開始設定 ----------
VIEWS.setup = function renderSetup() {
  const s = ui.setup;
  const schools = SCHOOL_TYPES.map(sc => {
    const locked = sc.unlock > meta.runs;
    return `<button class="choice ${s.school === sc.id ? 'sel' : ''}" data-school="${sc.id}" ${locked ? 'disabled' : ''}>
      <div class="t">${sc.name}${locked ? `（${sc.unlock}周で解放）` : ''}</div><div class="muted">${sc.desc}／初期P ${sc.startP}</div></button>`;
  }).join('');
  const coaches = s.coaches.map(c => `<button class="choice ${s.coach === c.id ? 'sel' : ''}" data-coach="${c.id}">
      <div class="t">${c.icon} ${c.name}</div><div class="muted">${c.desc}</div>${coachStats(c)}</button>`).join('');
  const step = s.step || 'school';
  // 選んだときは再描画せず、選択の見た目だけ切り替える（スクロール位置を保つ）
  const pickIn = (attr, key) => app.querySelectorAll(`[${attr}]`).forEach(el => el.onclick = () => {
    s[key] = el.getAttribute(attr);
    app.querySelectorAll(`[${attr}]`).forEach(x => x.classList.toggle('sel', x === el));
  });
  if (step === 'school') {
    app.innerHTML = `
    <h2>📝 ${meta.runs + 1}周目の準備</h2>
    <p class="muted">ステップ 1／2</p>
    <h3>高校をえらぶ</h3>${schools}
    <div class="sticky-bottom row"><button class="ghost" data-act="back">もどる</button><span class="spacer"></span><button class="primary" data-act="next">監督をえらぶ ▶</button></div>`;
    pickIn('data-school', 'school');
    bind({ back: () => go('title'), next: () => { s.step = 'coach'; render(); window.scrollTo(0, 0); } });
  } else {
    const sc = SCHOOL_TYPES.find(x => x.id === s.school);
    app.innerHTML = `
    <h2>📝 ${meta.runs + 1}周目の準備</h2>
    <p class="muted">ステップ 2／2　高校：<b>${sc ? sc.name : ''}</b></p>
    <h3>最初の監督をえらぶ</h3><p class="muted">もっと良い監督やマネージャーは、Pを貯めて「スタッフ」から雇えます。</p>${coaches}
    <div class="sticky-bottom row"><button class="ghost" data-act="back">◀ 高校えらび</button><span class="spacer"></span><button class="primary" data-act="start">入学式へ！</button></div>`;
    pickIn('data-coach', 'coach');
    bind({ back: () => { s.step = 'school'; render(); window.scrollTo(0, 0); }, start: () => { run = newRun(meta, s.school, s.coach); save(); go('recruit'); } });
  }
};

// ---------- 選手カード（勧誘・ドラフト共通） ----------
const STAT_SHORT = { meet: 'ミート', power: 'パワー', speed: '走力', arm: '肩力', field: '守備', catch: '捕球', velo: '球速', ctrl: '制球', stam: 'スタミナ', pitch: '変化球' };
function playerCard(c, opts = {}) {
  const fRow = `<div class="ms-row ${c.role === 'F' ? 'main' : ''}"><div class="ms-l">野手</div><div class="ms-c ov"><small>総合</small>${badge(overallF(c))}</div>
    ${STAT_KEYS.F.map(k => `<div class="ms-c"><small>${STAT_SHORT[k]}</small>${badge(c.s[k])}</div>`).join('')}</div>`;
  const pl = learnedPitches(c);
  const pRow = `<div class="ms-row ${c.role === 'P' ? 'main' : ''}"><div class="ms-l">投手</div><div class="ms-c ov"><small>総合</small>${badge(overallP(c))}</div>
    ${['velo', 'ctrl', 'stam'].map(k => `<div class="ms-c"><small>${STAT_SHORT[k]}</small>${badge(c.s[k])}</div>`).join('')}
    <div class="ms-c wide"><small>変化球${pl.length ? `（${pl.length}種）` : ''}</small>${pl.length ? badge(pitchValue(c.s)) : '<span class="muted">-</span>'}</div></div>`;
  const rows = c.role === 'P' ? [pRow, fRow] : [fRow, pRow];
  return `<button class="choice pcard ${opts.sel ? 'sel' : ''}" ${opts.attr || ''}>
    <div class="pc-head"><span class="ic">${c.icon}</span>
      <div class="pc-name"><b>${c.name}</b>${genTag(c)}<span class="role">${posText(c)}</span></div>
      <div class="check">${opts.sel ? '✓' : ''}</div></div>
    <div class="mini-stats">${rows.join('')}</div>
    <div class="pc-meta"><span>守備 ${aptTop(c)}</span><span>成長${badge(c.sub.grow)} 突破${badge(c.sub.brk)} くさりにくさ${badge(c.sub.rot)}</span></div>
    ${traitList(c).length ? `<div class="traits">${traitTags(c)}</div>` : ''}
    ${opts.note || ''}
  </button>`;
}

// ---------- 勧誘 ----------
VIEWS.recruit = function renderRecruit() {
  const r = run.recruit;
  const chosen = r.candidates.filter(c => r.chosen.includes(c.uid));
  const err = recruitValid(run);
  const sortKey = ui.recSort || 'all';
  const sortFn = { all: overall, F: overallF, P: overallP }[sortKey];
  const cands = r.candidates.slice().sort((a, b) => sortFn(b) - sortFn(a)).map(c => playerCard(c, { sel: r.chosen.includes(c.uid), attr: `data-cand="${c.uid}"` })).join('');
  const sortBar = `<div class="tabs sortbar"><span class="muted">並び</span>${[['all', '総合'], ['F', '野手'], ['P', '投手']].map(([k, l]) => `<button class="${sortKey === k ? 'on' : ''}" data-sort="${k}">${l}順</button>`).join('')}</div>`;
  const scoutBtns = Object.entries(SCOUTS).filter(([k]) => k !== 'legend' || legendScoutUnlocked(meta)).map(([k, sc]) => {
    const opts = [];
    if (sc.ticket) opts.push(`<button class="small" data-scout="${k}" data-how="ticket" ${canScout(run, meta, k, 'ticket') ? '' : 'disabled'}>${sc.ticket === 'scout' ? '🎫' : '🎟️'}券（${meta.tickets[sc.ticket]}枚）</button>`);
    if (sc.p) opts.push(`<button class="small" data-scout="${k}" data-how="P" ${canScout(run, meta, k, 'P') ? '' : 'disabled'}>${sc.p}P</button>`);
    if (sc.stars) opts.push(`<button class="small" data-scout="${k}" data-how="stars" ${canScout(run, meta, k, 'stars') ? '' : 'disabled'}>⭐${sc.stars}</button>`);
    return `<div class="scout-row"><span><b>${sc.icon} ${sc.name}</b><br><small class="muted">${sc.desc}</small></span><span class="row">${opts.join('')}</span></div>`;
  }).join('');
  const sh = shortage(run.players.concat(chosen));
  app.innerHTML = `
    ${topbar()}
    <h2>🌸 ${run.year}年目 新入部員の勧誘</h2>
    <p class="muted">入部してもらう1年生をえらぼう。部員は最大${MAX_ROSTER}人。いまの部員 ${run.players.length}人＋えらんだ ${chosen.length}人。</p>
    ${sh.F + sh.P ? `<p class="muted" style="color:var(--red)">このままだと試合の人数（9人）に${sh.F + sh.P}人足りません。足りない分は能力の低い選手が自動で入部します。</p>` : ''}
    <p class="muted">※夏の大会のあとに3年生が引退します。</p>
    ${run.players.length ? `<details class="card"><summary>いまの部員（${run.players.length}人）</summary>${run.players.map(p => `<div>${p.icon} ${p.name}（${p.grade}年・${posText(p)}）${badge(overall(p))}</div>`).join('')}</details>` : ''}
    <div class="card">${scoutBtns}</div>
    ${sortBar}
    ${cands}
    <div class="sticky-bottom">
      ${err ? `<div class="muted" style="color:var(--red)">${err}</div>` : ''}
      <button class="primary" style="width:100%" data-act="done" ${err ? 'disabled' : ''}>この${chosen.length}人で決定</button>
    </div>`;
  const keep = () => { const y = window.scrollY; render(); window.scrollTo(0, y); };
  app.querySelectorAll('[data-sort]').forEach(el => el.onclick = () => { ui.recSort = el.dataset.sort; keep(); });
  app.querySelectorAll('[data-cand]').forEach(el => el.onclick = () => {
    const uid = +el.dataset.cand;
    r.chosen = r.chosen.includes(uid) ? r.chosen.filter(x => x !== uid) : r.chosen.concat(uid);
    keep();
  });
  app.querySelectorAll('[data-scout]').forEach(el => el.onclick = () => {
    if (doScout(run, meta, el.dataset.scout, el.dataset.how)) { save(); keep(); toast(`${SCOUTS[el.dataset.scout].name}が${SCOUTS[el.dataset.scout].n}人を連れてきた！`); }
  });
  bind({ done: async () => { const added = finishRecruit(run, meta); checkAch({ kind: 'dex' }); save(); await showAutoJoined(added); await flushAch(); go('week'); } });
};
async function showAutoJoined(added) {
  if (!added || !added.length) return;
  await modal(`<h2>🙋 部員が足りない！</h2><p>試合に出られる人数（9人）に足りないため、次の選手が入部してくれた。</p>
    <ul>${added.map(p => `<li>${p.icon}${p.name}（${posText(p)}）${badge(overall(p))}</li>`).join('')}</ul>
    <p class="muted">能力は低めだけど、育てればきっと戦力になる！</p>`, [{ label: 'よろしく！', value: 1, cls: 'primary' }]);
}

// ---------- メイン（週） ----------
// 画面上部のスコアボード（ホーム以外の画面でも使う）
function topbar() {
  return `<div class="topbar sboard">
    <div class="sb-top"><span class="sb-when">${run.year}<small>年目</small> 第${run.week}<small>週</small></span><span class="sb-run">${run.runNo}周目・${SCHOOL_TYPES.find(s => s.id === run.school).name}</span></div>
    <div class="sb-cells">
      <div><small>ポイント</small><b>${fmt(run.P)}</b></div>
      <div><small>人気</small><b>${run.pop}</b></div>
      <div><small>CHAIN</small><b>${run.chain || 0}</b></div>
      <div><small>優勝</small><b>${run.titles}</b></div>
      <div><small>スター</small><b>${meta.stars}</b></div>
    </div>
  </div>`;
}
// 画面の見出し（もどるボタン付き）
const pageHead = (title, sub = '') => `<div class="page-h"><button class="back" data-act="back" aria-label="もどる">◀</button><h2>${title}</h2>${sub ? `<span class="muted">${sub}</span>` : ''}</div>`;
function nextEventInfo() {
  const t = TOURNAMENTS[run.tIndex];
  if (!t) return { text: '最終評価まで あと少し', weeks: 0 };
  const weeks = t.year === run.year ? t.week - run.week : (WEEKS_PER_YEAR - run.week) + (t.year - run.year - 1) * WEEKS_PER_YEAR + t.week;
  return { text: `${t.name}まで`, weeks };
}
function playerRow(p) {
  const low = p.tsuya < 30;
  const s = slotOf(p);
  const trs = traitList(p);
  return `<button class="prow ${p.worn ? 'worn' : ''}" data-p="${p.uid}">
    <div class="ic">${p.icon}</div>
    <div><div class="nm">${p.name}${genTag(p)} <span class="muted">${p.grade}年・${posText(p)}</span></div>
      <div class="sub">${s ? `<span class="tag good">${s.no}番 ${POS_NAME[s.pos]}</span>` : '<span class="tag">控え</span>'}<span class="cond" title="${condName(p.cond)}">${condIcon(p.cond)}</span>
        ${p.worn ? '<span class="tag bad">ボロボロ</span>' : `<span class="bar ${low ? 'low' : ''}"><i style="width:${p.tsuya}%"></i></span>${low ? '<span class="tag bad">ツヤ注意</span>' : ''}`}
        ${p.awake ? '<span class="tag awake">覚醒中</span>' : ''}
        ${(() => { const n = p.worn ? 0 : breakableKeys(p).length; return n ? `<span class="tag cap" title="限界突破できる能力の数">限界${n}</span>` : ''; })()}
        ${trs.length ? `<span class="tr-dots">${trs.map(t => `<i class="d-${t.tier}"></i>`).join('')}</span>` : ''}
      </div></div>
    <div class="ranks" style="flex-direction:column;align-items:flex-end;gap:2px;font-size:11px"><span>野手${badge(overallF(p))}</span><span>投手${badge(overallP(p))}</span></div>
  </button>`;
}
// 大会画面で使うスタメン一覧
function orderSummary() {
  const ord = orderPlayers(run);
  return `<div class="card">
    <div class="row"><b>スタメン</b><span class="muted">（${run.orderMode === 'manual' ? '手動' : 'おまかせ'}）</span><span class="spacer"></span><button class="small" data-act="order">📋 オーダー編集</button></div>
    <div class="order-mini">${ord.map(({ p, pos }, i) => `<div><span class="muted">${i + 1}</span> <b>${POS_NAME[pos]}</b> ${p.icon}${p.name}${pos !== '投' && p.apt[pos] < 50 ? ' <span class="tag bad">不慣れ</span>' : ''}</div>`).join('')}</div>
  </div>`;
}
function practiceButton(pr) {
  if (pr.id === 'rest') return `<button class="pbtn" data-practice="rest"><span class="ic">${pr.icon}</span><b>${pr.name}</b><span class="d">${pr.desc}</span></button>`;
  const st = run.plv[pr.id] || { lv: 1, xp: 0 };
  const next = PRACTICE_LV_XP[st.lv] ?? null;
  const fav = isFav(run, pr.id);
  return `<button class="pbtn ${pr.special ? 'special' : ''}" data-practice="${pr.id}">
    <span class="lv">Lv${st.lv}${fav ? '<i title="監督の得意練習">★</i>' : ''}</span>
    <span class="ic">${pr.icon}</span><b>${pr.name}</b><span class="d">${pr.desc}</span>
    <span class="xp"><i style="width:${next === null ? 100 : (st.xp - PRACTICE_LV_XP[st.lv - 1]) / (next - PRACTICE_LV_XP[st.lv - 1]) * 100}%"></i></span>
  </button>`;
}
// ホーム画面: スクロールなしで、すべての機能にここから行ける
VIEWS.week = function renderWeek() {
  const ne = nextEventInfo();
  const coach = coachOf(run), mgr = managerOf(run);
  const comps = activeCompats(run);
  const starters = orderPlayers(run);
  const capN = run.players.filter(p => !p.worn && breakableKeys(p).length).length;
  const lowN = run.players.filter(p => !p.worn && p.tsuya < 30).length;
  const alert = capN ? `限界${capN}人` : lowN ? `ツヤ注意${lowN}人` : '';
  app.innerHTML = `
    <div class="home">
    ${topbar()}
    <div class="banner ${ne.weeks <= 2 ? 'urgent' : ''}"><span>${ne.text}</span><b>${ne.weeks > 0 ? `あと<em>${ne.weeks}</em>週` : 'まもなく'}</b></div>
    <button class="team-panel" data-act="order">
      <div class="tp-row"><span class="tp-power"><small>チーム力</small>${teamPower(run)}</span>
        <span class="tp-staff"><span>${coach.icon}${coach.name}</span><span>${mgr ? `${mgr.icon}${mgr.name}` : '<span class="muted">マネージャーなし</span>'}</span></span>
        <span class="tp-side"><span>💞${comps.length}組</span><span>🔭あと${scoutWeeksLeft(run)}週</span></span></div>
      ${fieldHTML(starters)}
    </button>
    <button class="go-practice" data-act="practice"><span class="ic">🔥</span><span><b>練習する</b><small>${run.chain ? `Chain ${run.chain} 継続中！` : '3球成功でChainがつながる'}</small></span><span class="arrow">▶</span></button>
    <div class="hub">
      <button class="hub-btn team" data-act="members"><span class="ic">🧢</span><span><b>チーム</b><small>部員・オーダー・スタッフ・相性</small></span>${alert ? `<i class="alert">${alert}</i>` : ''}</button>
      <button class="hub-btn club" data-act="club"><span class="ic">🏫</span><span><b>部室</b><small>図鑑・実績・きろく・設定</small></span></button>
    </div>
    </div>`;
  bind({ practice: () => go('practice'), members: () => go('members'), order: () => { ui.orderBack = 'week'; go('order'); }, club: () => go('club') });
};
// 守備位置ごとの、グラウンド図の上の位置（%）
const FIELD_POS = { 捕: [50, 90], 投: [50, 64], 一: [71, 60], 二: [61, 41], 遊: [39, 41], 三: [29, 60], 左: [17, 25], 中: [50, 14], 右: [83, 25] };
function fieldHTML(starters) {
  const marks = starters.map(({ p, pos }) => {
    const [x, y] = FIELD_POS[pos] || [50, 50];
    const cond = p.cond >= 1 ? '<em class="up">▲</em>' : p.cond <= -1 ? '<em class="dn">▼</em>' : '';
    return `<span class="fm ${p.worn ? 'worn' : ''}" style="left:${x}%;top:${y}%"><i>${p.icon}</i>${cond}<small>${p.name}</small></span>`;
  }).join('');
  return `<div class="field-wrap"><div class="field">
    <svg viewBox="0 0 120 90" aria-hidden="true">
      <path d="M60 86 L3 29 A82 82 0 0 1 117 29 Z" class="grass"/>
      <path d="M60 86 L35 61 A36 36 0 0 1 85 61 Z" class="dirt"/>
      <polygon points="60,80 77,63 60,46 43,63" class="infield"/>
      <circle cx="60" cy="63" r="3.2" class="dirt"/>
      <path d="M60 86 L3 29 M60 86 L117 29" class="line"/>
      <rect x="58.6" y="78.6" width="2.8" height="2.8" class="base"/><rect x="75.6" y="61.6" width="2.8" height="2.8" class="base" transform="rotate(45 77 63)"/>
      <rect x="58.6" y="44.6" width="2.8" height="2.8" class="base" transform="rotate(45 60 46)"/><rect x="41.6" y="61.6" width="2.8" height="2.8" class="base" transform="rotate(45 43 63)"/>
    </svg>${marks}</div></div>`;
}

// ---------- チーム（部員・オーダー・スタッフ・相性をタブでまとめる） ----------
const TEAM_TABS = [['members', '🧢', '部員'], ['order', '📋', 'オーダー'], ['staff', '👔', 'スタッフ'], ['compat', '💞', '相性']];
const teamHead = active => `${pageHead('チーム')}<div class="team-tabs">${TEAM_TABS.map(([v, ic, n]) => `<button class="${v === active ? 'on' : ''}" data-team="${v}"><span>${ic}</span>${n}</button>`).join('')}</div>`;

// ---------- 部室（ゲーム本編以外のもの） ----------
VIEWS.club = function renderClub() {
  const pct = Math.floor(['players', 'coaches', 'managers', 'compats', 'traits', 'events'].reduce((a, k) => a + dexPct(meta, k), 0) / 6);
  const item = (act, ic, name, sub) => `<button class="club-item" data-act="${act}"><span class="ic">${ic}</span><span><b>${name}</b><small>${sub}</small></span><span class="arrow">▶</span></button>`;
  app.innerHTML = `${topbar()}
    ${pageHead('🏫 部室')}
    <div class="club-list">
      ${item('dex', '📖', '図鑑', `選手・監督・特殊能力などの記録（${pct}%）`)}
      ${item('ach', '🏅', '実績', `${Object.keys(meta.ach).length} / ${ACHIEVEMENTS.length} 達成`)}
      ${item('history', '📜', 'きろく', `これまでの周回の成績（${meta.runs}周クリア）`)}
      ${item('howto', '❓', 'あそびかた', '遊び方とルール')}
      ${item('settings', '⚙️', '設定', '練習のオートなど')}
      ${meta.settings.debug ? item('auto', '⏩', '自動で進める（デバッグ）', '練習・イベント・大会を自動で進める') : ''}
      ${item('title', '🚪', 'タイトルへもどる', 'データは毎週自動でセーブされます')}
    </div>`;
  bind({
    back: () => go('week'),
    dex: () => { ui.subBack = 'club'; go('dex'); }, ach: () => { ui.subBack = 'club'; go('ach'); }, history: () => { ui.subBack = 'club'; go('history'); },
    howto: showHowto, settings: async () => { await showSettings(); render(); }, title: () => { save(); go('title'); }, auto: showAutoAdvance,
  });
};
// 練習を選ぶ画面
VIEWS.practice = function renderPractice() {
  app.innerHTML = `${topbar()}
    ${pageHead('今週の練習', '★＝監督の得意練習')}
    <div class="practice-grid">${availablePractices(run).map(practiceButton).join('')}</div>`;
  app.querySelectorAll('[data-practice]').forEach(el => el.onclick = () => doPractice(el.dataset.practice));
  bind({ back: () => go('week') });
};
// 部員一覧
VIEWS.members = function renderMembers() {
  const order = orderPlayers(run).map(x => x.p);
  const sorted = order.concat(run.players.filter(p => !order.includes(p)).sort((a, b) => overall(b) - overall(a)));
  app.innerHTML = `${topbar()}
    ${teamHead('members')}
    ${bulkBar()}
    <p class="muted">部員 ${run.players.length}人。タップで詳細・強化</p>
    <div class="plist">${sorted.map(playerRow).join('')}</div>`;
  app.querySelectorAll('[data-p]').forEach(el => el.onclick = () => showPlayer(+el.dataset.p));
  bind({ back: () => go('week'), bulkLb: doBulkLimit, bulkRot: doBulkMaintain });
};
// 一括強化のボタン（部員タブの上）。押すと対象を選ぶ画面へ
const sumCost = ts => ts.reduce((a, t) => a + t.cost, 0);
function bulkBar() {
  const lb = bulkLimitTargets(run), rot = bulkMaintainTargets(run);
  return `<div class="bulk-bar">
    <button class="bulk ${lb.length ? 'hot' : ''}" data-act="bulkLb"><b>💥 一括限界突破</b><small>${lb.length ? `対象${lb.length}件` : '対象なし'}</small></button>
    <button class="bulk ${rot.length ? 'hot' : ''}" data-act="bulkRot"><b>✨ くさりかけ一括直し</b><small>${rot.length ? `ツヤ${ROT_LINE}未満 ${rot.length}人` : `ツヤ${ROT_LINE}未満なし`}</small></button>
  </div>`;
}
const openBulk = kind => { ui.bulk = { kind, grades: [1, 2, 3], slots: ['st', 'bench'], sides: ['F', 'P'], line: ROT_LINE, off: [] }; go('bulk'); };
const doBulkLimit = () => openBulk('lb');
const doBulkMaintain = () => openBulk('rot');

// 一括強化: 対象を選ぶ画面
VIEWS.bulk = function renderBulk() {
  const b = ui.bulk;
  const isLb = b.kind === 'lb';
  const starters = new Set(orderPlayers(run).map(x => x.p.uid));
  const slotKey = p => (starters.has(p.uid) ? 'st' : 'bench');
  const sideOf = k => (STAT_KEYS.F.includes(k) ? 'F' : 'P');
  const keyOf = t => (isLb ? `${t.p.uid}:${t.k}` : `${t.p.uid}`);
  // しぼりこみ条件に合う対象
  const all = isLb ? bulkLimitTargets(run) : bulkMaintainTargets(run, b.line);
  const shown = all.filter(t => b.grades.includes(t.p.grade) && b.slots.includes(slotKey(t.p)) && (!isLb || b.sides.includes(sideOf(t.k))));
  const picked = shown.filter(t => !b.off.includes(keyOf(t)));
  const total = sumCost(picked);
  const chip = (group, val, label, on) => `<button class="fchip ${on ? 'on' : ''}" data-f="${group}:${val}">${label}</button>`;
  // 選手ごとにまとめる
  const groups = [];
  for (const t of shown) { let g = groups.find(x => x.p === t.p); if (!g) groups.push(g = { p: t.p, ts: [] }); g.ts.push(t); }
  const body = groups.map(({ p, ts }) => {
    const allOn = ts.every(t => !b.off.includes(keyOf(t)));
    const head = `<button class="bk-p ${allOn ? 'on' : ''}" data-pk="${p.uid}"><span class="ck">${allOn ? '✔' : ''}</span><span class="ic">${p.icon}</span><span class="nm"><b>${p.name}</b><small>${p.grade}年・${posText(p)}${starters.has(p.uid) ? '・スタメン' : ''}</small></span>
      ${isLb ? '' : `<span class="bk-r"><span class="bar ${p.tsuya < 30 ? 'low' : ''}"><i style="width:${p.tsuya}%"></i></span><small>ツヤ${Math.floor(p.tsuya)}・${ts[0].cost}P</small></span>`}</button>`;
    const stats = isLb ? `<div class="bk-stats">${ts.map(t => { const on = !b.off.includes(keyOf(t)); return `<button class="fchip ${on ? 'on' : ''}" data-k="${keyOf(t)}">${STAT_LABEL[t.k]} ${Math.round(p.cap[t.k])}→${Math.min(STAT_MAX, Math.round(p.cap[t.k]) + 5)}<small>${t.cost}P</small></button>`; }).join('')}</div>` : '';
    return `<div class="card bk-card">${head}${stats}</div>`;
  }).join('');
  app.innerHTML = `${topbar()}
    ${pageHead(isLb ? '💥 一括限界突破' : '✨ くさりかけ一括直し')}
    <div class="card bk-filter">
      <div class="frow"><span>学年</span>${[1, 2, 3].map(g => chip('grades', g, `${g}年`, b.grades.includes(g))).join('')}</div>
      <div class="frow"><span>立場</span>${chip('slots', 'st', 'スタメン', b.slots.includes('st'))}${chip('slots', 'bench', '控え', b.slots.includes('bench'))}</div>
      ${isLb ? `<div class="frow"><span>能力</span>${chip('sides', 'F', '野手能力', b.sides.includes('F'))}${chip('sides', 'P', '投手能力', b.sides.includes('P'))}</div>`
        : `<div class="frow"><span>ツヤ</span>${[40, 60, 80, 100].map(v => chip('line', v, `${v}未満`, b.line === v)).join('')}</div>`}
      <div class="frow"><span></span><button class="small" data-act="selAll">すべて選ぶ</button><button class="small" data-act="selNone">すべて外す</button></div>
    </div>
    ${body || `<p class="muted" style="text-align:center;margin:24px 0">条件に合う${isLb ? '能力' : '選手'}はいません。</p>`}
    <div class="sticky-bottom bk-foot">
      <div><b>${picked.length}${isLb ? '件' : '人'}・${total}P</b><small>所持 ${fmt(run.P)}P${run.P < total ? '　<span class="cb">P不足：上から順に払えるぶんだけ</span>' : ''}</small></div>
      <button class="primary" data-act="exec" ${picked.length && run.P >= Math.min(...picked.map(t => t.cost)) ? '' : 'disabled'}>${isLb ? '突破する' : '直す'}</button>
    </div>`;
  const rerender = () => { const y = window.scrollY; render(); window.scrollTo(0, y); };
  app.querySelectorAll('[data-f]').forEach(el => el.onclick = () => {
    const [grp, v] = el.dataset.f.split(':');
    if (grp === 'line') b.line = +v;
    else { const val = grp === 'grades' ? +v : v; const arr = b[grp]; const i = arr.indexOf(val); if (i >= 0) arr.splice(i, 1); else arr.push(val); }
    rerender();
  });
  const toggle = (keys, on) => { b.off = b.off.filter(k => !keys.includes(k)); if (!on) b.off.push(...keys); };
  app.querySelectorAll('[data-k]').forEach(el => el.onclick = () => { const k = el.dataset.k; toggle([k], b.off.includes(k)); rerender(); });
  app.querySelectorAll('[data-pk]').forEach(el => el.onclick = () => {
    const ks = shown.filter(t => t.p.uid === +el.dataset.pk).map(keyOf);
    toggle(ks, !ks.every(k => !b.off.includes(k))); rerender();
  });
  bind({
    back: () => go('members'),
    selAll: () => { toggle(shown.map(keyOf), true); rerender(); },
    selNone: () => { toggle(shown.map(keyOf), false); rerender(); },
    exec: () => {
      const r = runBulk(run, picked, t => (isLb ? limitBreak(run, t.p, t.k) : maintain(run, t.p)));
      save(); toast(isLb ? `${r.n}件を限界突破した！（${r.spent}P）` : `${r.n}人のツヤを回復した！（${r.spent}P）`);
      b.off = []; rerender();
    },
  });
};
function renderWeekIfActive() { if (['week', 'tour', 'members', 'practice'].includes(ui.view)) { const y = window.scrollY; render(); window.scrollTo(0, y); } }

VIEWS.compat = function renderCompat() {
  const comps = activeCompats(run);
  const nameOf = id => { const t = tmpl(id); return `${t.icon}${t.name}`; };
  const have = new Set(run.players.map(p => p.tid));
  comps.forEach(c => dexAdd(meta, 'compats', c.id));
  checkAch({ kind: 'dex' });
  save();
  app.innerHTML = `${topbar()}
    ${teamHead('compat')}
    <p class="muted">特定の選手がそろうと能力が上下します。3人以上で発動するものや、全員そろわないと発動しないものも。見つけた相性は図鑑に記録されます。</p>
    ${comps.length ? comps.map(c => `<div class="card compat-card tier-${c.tier}"><div class="row"><b>${c.name}</b><span class="tag tr-${c.tier === 'blue' ? 'good' : c.tier}">${COMPAT_TIER_NAME[c.tier]}</span></div>
      <div style="font-size:13px">${c.members.filter(m => have.has(m)).map(nameOf).join(' × ')}</div>
      <div class="muted" style="font-size:12px">${effText(c.eff)}</div></div>`).join('') : '<p>いまのチームには発動している相性がありません。</p>'}`;
  bind({ back: () => go('week') });
  flushAch();
};

// ---------- スタッフ ----------
VIEWS.staff = function renderStaff() {
  const coach = coachOf(run), mgr = managerOf(run);
  const offer = run.staffOffer || { coaches: [], managers: [] };
  const card = (s, kind, hire) => `<div class="card staff-card">
    <div class="row"><span class="ic">${s.icon}</span><div style="flex:1"><b>${s.name}</b><div class="muted" style="font-size:12px">${s.desc}</div></div>
      ${hire ? `<button class="small primary" data-hire="${kind}:${s.id}" ${run.P < s.cost ? 'disabled' : ''}>雇う<br>${s.cost}P</button>` : '<span class="tag good">在籍中</span>'}</div>
    ${kind === 'coach' ? coachStats(s) : managerStats(s)}
  </div>`;
  app.innerHTML = `
    ${topbar()}
    ${teamHead('staff')}
    <p class="muted">「〇〇UP」はチーム全員のサブ能力に加算されます。候補は毎年春に入れ替わります。</p>
    <h3>いまの監督</h3>${card(coach, 'coach', false)}
    <h3>いまのマネージャー</h3>${mgr ? card(mgr, 'manager', false) : '<p class="muted">いません。</p>'}
    ${mgr && mgr.story && run.story ? `<p class="muted">📖 連続イベントの進み具合：${run.story.step} / 3</p>` : ''}
    <h3>監督の候補</h3>${offer.coaches.map(id => card(COACHES.find(c => c.id === id), 'coach', true)).join('') || '<p class="muted">いまは候補がいません。</p>'}
    <h3>マネージャーの候補</h3>${offer.managers.map(id => card(MANAGERS.find(c => c.id === id), 'manager', true)).join('') || '<p class="muted">いまは候補がいません。</p>'}`;
  app.querySelectorAll('[data-hire]').forEach(el => el.onclick = async () => {
    const [kind, id] = el.dataset.hire.split(':');
    const s = (kind === 'coach' ? COACHES : MANAGERS).find(x => x.id === id);
    const cur = kind === 'coach' ? coach : mgr;
    if (!(await modal(`<h3>${s.icon}${s.name}を雇いますか？</h3><p>${s.cost}P かかります。${cur ? `いまの${kind === 'coach' ? '監督' : 'マネージャー'}（${cur.name}）とは交代になります。` : ''}</p>`, [{ label: '雇う', value: true, cls: 'primary' }, { label: 'やめる', value: false }]))) return;
    if (hireStaff(run, meta, kind, id)) { checkAch({ kind: 'dex' }); save(); toast(`${s.name}が${kind === 'coach' ? '監督' : 'マネージャー'}になった！`); render(); await flushAch(); }
  });
  bind({ back: () => go('week') });
};

// ---------- 選手詳細 ----------
function playerListOrder() {
  const order = orderPlayers(run).map(x => x.p);
  return order.concat(run.players.filter(p => !order.includes(p)).sort((a, b) => overall(b) - overall(a)));
}
function showPlayer(uid, tab) {
  const p = findP(uid);
  if (!p) return closeModal();
  const ce = compatEff(run, p);
  const slot = slotOf(p);
  const list = playerListOrder();
  const idx = list.indexOf(p);
  if (!tab) tab = ui.pdTab && ui.pdUid === uid ? ui.pdTab : (p.role === 'P' ? 'P' : 'F');
  ui.pdTab = tab; ui.pdUid = uid;

  const statRow = k => {
    const learned = !PITCH_KEYS.includes(k) || p.s[k] > 0;
    if (!learned) return '';
    const cost = limitBreakCost(p, k, run);
    const lb = p.lb[k] || 0;
    return `<div class="srow">
      <div class="sl">${STAT_LABEL[k]}${atCap(p, k) ? '<small class="maxmark">MAX</small>' : ''}${k === 'velo' ? `<small>${veloKmh(p.s[k])}km/h</small>` : ''}${ce[k] ? `<small class="${ce[k] > 0 ? 'cg' : 'cb'}">相性${ce[k] > 0 ? '+' : ''}${ce[k]}</small>` : ''}</div>
      ${badge(p.s[k])}
      <div class="sb"><div class="sbar"><i style="width:${p.s[k] / STAT_MAX * 100}%"></i><b style="left:${p.cap[k] / STAT_MAX * 100}%"></b></div>
        <small>${fmt(p.s[k])}<span class="muted"> / 限界${fmt(p.cap[k])}</span></small></div>
      <button class="small lb ${atCap(p, k) && canLimitBreak(p, k) ? 'hot' : ''}" data-lb="${k}" ${run.P < cost || !canLimitBreak(p, k) ? 'disabled' : ''}>${lb >= LB_MAX ? '突破済' : `限界+5<small>${cost}P (${lb}/${LB_MAX})</small>`}</button>
    </div>`;
  };
  const subNote = role => (p.role !== role && !p.twoWay) ? `<p class="muted note">本職ではないため、練習での伸びは×${p.subGrow}です。</p>` : '';
  const unlearned = PITCH_KEYS.filter(k => !(p.s[k] > 0));
  const panes = {};
  panes.F = `<div class="pd-sum">野手総合 ${badge(overallF(p))}<span class="muted">守備適性の上位3つも含む</span></div>${STAT_KEYS.F.map(statRow).join('')}${subNote('F')}`;
  panes.P = `<div class="pd-sum">投手総合 ${badge(overallP(p))}<span class="muted">変化球 ${badge(pitchValue(p.s))}</span></div>${STAT_KEYS.P.map(statRow).join('')}
    ${unlearned.length ? `<p class="muted note">未習得の球種：${unlearned.map(k => STAT_LABEL[k]).join('・')}（変化球練習で覚えることがあります）</p>` : ''}${subNote('P')}`;
  panes.D = `
    <div class="apt-grid">${POSITIONS.map(pos => `<div class="apt ${slot && slot.pos === pos ? 'now' : ''} ${p.apt[pos] < 50 ? 'weak' : ''}">
      <div class="apt-h"><b>${POS_NAME[pos]}</b>${badge(p.apt[pos])}</div>
      <small class="muted">${fmt(p.apt[pos])}${slot && slot.pos === pos ? '・いま' : ''}</small>
      <button class="small" data-apt="${pos}" ${run.P < aptUpCost(p, pos, run) || p.apt[pos] >= 100 ? 'disabled' : ''}>+10<small>${aptUpCost(p, pos, run)}P</small></button>
    </div>`).join('')}</div>
    <p class="muted note">適性50未満（薄い赤）は不慣れで守備力が大きく下がります。ノックなどの守備練習で、いま守っているポジションの適性が上がります。突破力が高いほど安く上げられます。</p>`;
  const trs = traitList(p);
  panes.T = `
    <div class="sec-h">特殊能力</div>
    <div class="trait-box">${trs.length ? traitGroups(p).map(g => `<div class="trait-cat ${catCls(g.cat)}"><b>${TRAIT_CAT[g.cat].label}</b><small class="muted">${TRAIT_CAT[g.cat].when}</small></div><div class="trait-grid">${g.list.map(t => `<div class="trait tr-${t.tier}"><b>${t.name}</b><span>${t.desc}</span></div>`).join('')}</div>`).join('') : '<span class="muted">なし</span>'}</div>
    <div class="sec-h">サブ能力</div>
    <div class="sub-grid">${SUB_KEYS.map(k => { const v = subv(run, p, k), bonus = v - p.sub[k]; return `<div title="${SUB_DESC[k]}"><span>${k === 'spirit' ? 'スピリット' : SUB_LABEL[k]}</span>${badge(v)}${bonus ? `<small class="${bonus > 0 ? 'cg' : 'cb'}">${bonus > 0 ? '+' : ''}${Math.round(bonus)}</small>` : ''}</div>`; }).join('')}</div>
    <div class="sec-h">アイテム <span class="muted">（所持 ⭐${meta.stars}）</span></div>
    <div class="item-grid">${ITEMS.map(it => `<button class="item-tile" data-item="${it.id}" ${meta.stars < it.cost ? 'disabled' : ''}>
      <span class="ic">${it.icon}</span><b>${it.name}</b><small>${it.desc}</small><span class="cost">⭐${it.cost}</span></button>`).join('')}</div>`;

  const tabs = [['F', `野手 ${rankOf(overallF(p))}`], ['P', `投手 ${rankOf(overallP(p))}`], ['D', '守備'], ['T', `特能${trs.length ? `(${trs.length})` : ''}`]];
  const html = `
    <div class="pd-top">
      <div class="pd-head">
        <button class="nav" data-nav="-1" ${idx <= 0 ? 'disabled' : ''} aria-label="前の選手">◀</button>
        <div class="ic">${p.icon}</div>
        <div class="pd-name"><b>${p.name}${genTag(p)}</b><small class="muted">${p.grade}年・${posText(p)}｜${slot ? `${slot.no}番 ${POS_NAME[slot.pos]}` : '控え'}</small></div>
        <button class="nav" data-nav="1" ${idx >= list.length - 1 ? 'disabled' : ''} aria-label="次の選手">▶</button>
        <button class="close" data-pa="close" aria-label="閉じる">✕</button>
      </div>
      <div class="pd-status">
        <span title="調子">${condIcon(p.cond)}${condName(p.cond)}</span>
        ${p.worn ? '<span class="tag bad">ボロボロ</span>' : `<span class="tsuya">ツヤ<span class="bar ${p.tsuya < 30 ? 'low' : ''}"><i style="width:${p.tsuya}%"></i></span>${fmt(p.tsuya)}</span>
          <button class="small" data-pa="maint" ${run.P < maintainCost(p, run) || p.tsuya >= 100 ? 'disabled' : ''}>メンテ ${maintainCost(p, run)}P</button>`}
        ${p.awake ? `<span class="tag awake">覚醒 あと${p.awake}週</span>` : ''}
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
  const close = () => { $('#modal').onclick = null; closeModal(); renderWeekIfActive(); flushAch(); };
  $('#modal').onclick = e => { if (e.target.id === 'modal') close(); };
  const refresh = () => { save(); ui.pdKeepScroll = true; showPlayer(uid, tab); };
  box.querySelector('[data-pa="close"]').onclick = close;
  box.querySelectorAll('[data-nav]').forEach(el => el.onclick = () => { const q = list[idx + +el.dataset.nav]; if (q) showPlayer(q.uid, tab); });
  box.querySelectorAll('[data-tab]').forEach(el => el.onclick = () => {
    tab = ui.pdTab = el.dataset.tab;
    box.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b === el));
    box.querySelectorAll('[data-pane]').forEach(x => x.classList.toggle('on', x.dataset.pane === tab));
  });
  const m = box.querySelector('[data-pa="maint"]');
  if (m) m.onclick = () => { if (maintain(run, p)) toast(`${p.name} がピカピカになった！`); refresh(); };
  box.querySelectorAll('[data-lb]').forEach(el => el.onclick = () => { if (limitBreak(run, p, el.dataset.lb)) toast(`${STAT_LABEL[el.dataset.lb]}の限界が上がった！`); refresh(); });
  box.querySelectorAll('[data-item]').forEach(el => el.onclick = () => {
    const r = useItem(run, meta, el.dataset.item, p); toast(r.msg);
    if (r.gained) checkAch({ kind: 'trait', lv: r.gained.to });
    refresh();
  });
  box.querySelectorAll('[data-apt]').forEach(el => el.onclick = () => { if (aptUp(run, p, el.dataset.apt)) toast(`${POS_NAME[el.dataset.apt]}の適性が上がった！`); refresh(); });
}

// ---------- オーダー編集 ----------
VIEWS.order = function renderOrder() {
  const ord = orderPlayers(run);
  const inOrder = new Set(ord.map(x => x.p.uid));
  const rows = ord.map(({ p, pos }, i) => {
    const fit = pos === '投' ? `投手${badge(overallP(p))}` : `適性${badge(p.apt[pos])}${p.apt[pos] < 50 ? '<span class="tag bad">不慣れ</span>' : ''}`;
    return `<div class="order-row">
      <div class="ob"><button class="small ghost" data-up="${i}" ${i === 0 ? 'disabled' : ''}>▲</button><button class="small ghost" data-down="${i}" ${i === ord.length - 1 ? 'disabled' : ''}>▼</button></div>
      <div class="no">${i + 1}</div>
      <button class="small pos-btn" data-pos="${i}">${POS_NAME[pos]}</button>
      <button class="player-btn" data-pick="${i}"><span class="ic">${p.icon}</span><span><b>${p.name}</b> <span class="muted">${roleLabel(p)}</span><br>
        <span class="muted" style="font-size:11px">ミ${badge(p.s.meet)} パ${badge(p.s.power)} 走${badge(p.s.speed)} ${fit}</span></span></button>
    </div>`;
  }).join('');
  const bench = run.players.filter(p => !inOrder.has(p.uid)).sort((a, b) => overall(b) - overall(a));
  const coach = coachOf(run);
  app.innerHTML = `
    ${topbar()}
    ${ui.orderBack === 'tour' ? pageHead('📋 オーダー') : teamHead('order')}
    <p class="muted" style="margin:0">チーム力 <b>${teamPower(run)}</b></p>
    <p class="muted">守備位置（左のボタン）や選手をタップして入れ替え。▲▼で打順を変更。投手も打席に立ちます。作戦方針は監督しだい（バント${coach.bunt > 0 ? '+' : ''}${coach.bunt}・盗塁${coach.steal > 0 ? '+' : ''}${coach.steal}）。</p>
    <div class="row"><button class="small ${run.orderMode === 'manual' ? '' : 'primary'}" data-act="auto">🤖 おまかせにする</button><span class="muted">${run.orderMode === 'manual' ? '手動で編集中' : 'おまかせ中（自動で最適化）'}</span></div>
    <div class="order-list">${rows}</div>
    <h3>控え（${bench.length}人）</h3>
    <div class="muted">${bench.map(p => `${p.icon}${p.name}（${roleLabel(p)}・野手${badge(overallF(p))} 投手${badge(overallP(p))}）`).join('<br>') || 'なし'}</div>
    <p class="muted">※控えの投手能力のある選手は、試合で継投に使われます。</p>
    ${ui.orderBack === 'tour' ? '<div class="sticky-bottom"><button class="primary" style="width:100%" data-act="back">決定</button></div>' : ''}`;
  const rerender = () => { save(); const y = window.scrollY; render(); window.scrollTo(0, y); };
  app.querySelectorAll('[data-up]').forEach(el => el.onclick = () => { moveOrder(run, +el.dataset.up, -1); rerender(); });
  app.querySelectorAll('[data-down]').forEach(el => el.onclick = () => { moveOrder(run, +el.dataset.down, 1); rerender(); });
  app.querySelectorAll('[data-pos]').forEach(el => el.onclick = async () => {
    const i = +el.dataset.pos;
    const p = findP(run.order[i].uid);
    const v = await modal(`<h3>${p.icon}${p.name} の守備位置</h3><p class="muted">選んだポジションの選手と入れ替わります。</p>`,
      ORDER_POS.map(pos => ({ label: `${POS_NAME[pos]}　${pos === '投' ? '投手' + rankOf(overallP(p)) : '適性' + rankOf(p.apt[pos])}${run.order[i].pos === pos ? '　← いま' : ''}`, value: pos })).concat([{ label: 'やめる', value: null }]));
    if (v) { setOrderPos(run, i, v); rerender(); }
  });
  app.querySelectorAll('[data-pick]').forEach(el => el.onclick = async () => {
    const i = +el.dataset.pick;
    const pos = run.order[i].pos;
    const cands = run.players.slice().sort((a, b) => posValue(b, pos) - posValue(a, pos));
    const v = await modal(`<h3>${i + 1}番・${POS_NAME[pos]} に入れる選手</h3><p class="muted">スタメンの選手を選ぶと入れ替わります。</p>`,
      cands.map(p => {
        const s = slotOf(p);
        const fit = pos === '投' ? `投手${rankOf(overallP(p))}` : `適性${rankOf(p.apt[pos])}`;
        return { label: `${p.icon}${p.name}　${fit}・打撃${rankOf(batValue(p))}${s ? `　（${s.no}番 ${POS_NAME[s.pos]}）` : ''}${p.worn ? '　ボロボロ' : ''}`, value: p.uid };
      }).concat([{ label: 'やめる', value: null }]));
    if (v) { setOrderPlayer(run, i, v); rerender(); }
  });
  bind({ auto: () => { run.orderMode = 'auto'; rerender(); toast('おまかせオーダーにしました'); }, back: () => go(ui.orderBack || 'week') });
};

// ---------- 練習の流れ ----------
let busy = false;
async function doPractice(id) {
  if (busy) return; busy = true;
  try {
    const pr = PRACTICES.find(x => x.id === id);
    let ch = { prev: run.chain || 0, chain: run.chain || 0, hits: 0, broken: false, rank: 'C', results: [] };
    let redo = false;
    if (id !== 'rest') {
      const play = () => (meta.settings.autoPractice ? Promise.resolve(autoAttempt(run)) : runMinigame(pr, run.chain || 0));
      let results = await play();
      // ミスしたら、Pを払って1回だけやり直せる
      if (results.includes('M')) {
        const cost = redoCost(run.chain || 0);
        const v = await modal(`<h2>😣 ミス！</h2><p>このままだと今週の練習は <b>Chain 0 扱い</b>になり、いまの Chain ${run.chain || 0} も途切れます。</p><p>${cost}P で練習をやり直しますか？（今週1回だけ）</p>`,
          [{ label: `やり直す（${cost}P）`, value: true, cls: 'primary', disabled: run.P < cost }, { label: 'あきらめる', value: false }]);
        if (v && run.P >= cost) { run.P -= cost; redo = true; results = await play(); }
      }
      ch = resolveChain(run, results);
    }
    const rep = applyPractice(run, meta, id, ch.chain, ch.rank);
    rep.chainInfo = ch;
    if (id !== 'rest') checkAch({ kind: 'practice', chain: run.chain, rank: ch.rank, redo, school: run.school });
    rep.traits.filter(t => !t.worn).forEach(t => checkAch({ kind: 'trait', lv: t.to }));
    await showPracticeReport(rep);
    const ev = rollEvent(run, meta);
    if (ev) await showEvent(ev);
    const notes = endOfWeek(run, meta);
    for (const n of notes) {
      if (n.kind === 'scout') await modal(`<h2>🔭 偵察</h2><p>${n.text}</p>`, [{ label: 'OK', value: 1, cls: 'primary' }]);
      else await modal(`<h2>✨ 覚醒！</h2><p>${n.text}</p>`, [{ label: 'すごい！', value: 1, cls: 'primary' }], 'gold');
    }
    checkWeekAch();
    const nx = advanceWeek(run, meta);
    save();
    await flushAch();
    if (nx.kind === 'final') return await showFinal();
    if (nx.kind === 'recruit') { await modal(`<h2>🌸 ${run.year}年目の春</h2><p>新しい年が始まった！ 新入生を勧誘しよう。スタッフの候補も入れ替わったよ。</p>`, [{ label: '勧誘へ', value: 1, cls: 'primary' }]); return go('recruit'); }
    if (nx.kind === 'tournament') { ui.lastGame = null; await modal(`<h2>🏟️ ${run.tour.name} 開幕！</h2><p>5連勝で優勝だ！</p>`, [{ label: 'いざ出陣！', value: 1, cls: 'primary' }]); return go('tour'); }
    go('week');
  } finally { busy = false; }
}

async function showPracticeReport(rep) {
  const pr = rep.practice;
  if (pr.id === 'rest') { await modal(`<h2>🛌 休養</h2><p>みんなゆっくり休んで、調子とツヤが回復した。Chain はそのまま。</p>`, [{ label: 'OK', value: 1, cls: 'primary' }]); return; }
  const ci = rep.chainInfo;
  const top = rep.gains.slice().sort((a, b) => b.total - a.total).slice(0, 5);
  const traitLines = rep.traits.map(t => {
    const p = findP(t.uid);
    if (t.worn) return `<li style="color:var(--red)">${p.icon}${p.name} がボロボロになってしまった……</li>`;
    return `<li>${p.icon}${p.name} が <span class="tag tr-${traitTier(t.to)}">${traitName(t.fam, t.to)}</span> に！</li>`;
  }).join('');
  // 今週はじめて限界に達した本職の能力（選手ごとにまとめる）
  const capBy = {};
  for (const c of rep.capped) (capBy[c.uid] = capBy[c.uid] || []).push(STAT_LABEL[c.k]);
  const capLines = Object.entries(capBy).map(([uid, ks]) => { const p = findP(+uid); return `<li>${p.icon}${p.name}：${ks.join('・')}</li>`; }).join('');
  const learned = rep.learned.map(l => { const p = findP(l.uid); return `<li>${p.icon}${p.name} が<b>${STAT_LABEL[l.k]}</b>を覚えた！</li>`; }).join('');
  const brks = [...new Set(rep.breaks)].map(uid => findP(uid)).filter(Boolean);
  const res = ci.results.map(r => ({ P: '<span class="rs p">PERFECT</span>', G: '<span class="rs g">GOOD</span>', M: '<span class="rs m">MISS</span>' }[r])).join('');
  await modal(`<h2>${pr.icon} ${pr.name} <span class="muted" style="font-size:14px">Lv${practiceLv(run, pr.id)}</span></h2>
    <div class="prac-res"><span class="rank-chip">${rbadge(ci.rank)}<small>練習ランク</small></span><div>${res}</div></div>
    <p><b>🔗 Chain ${ci.chain}</b> → ×${chainMultiplier(ci.chain).toFixed(2)}｜ランク ×${RANK_MUL[ci.rank]}｜💰 +${rep.P}P</p>
    ${ci.broken ? `<p style="color:var(--red)">ミス……今週は Chain 0 扱い。Chain も途切れた。</p>` : `<p style="color:var(--green)">3球すべて成功！ Chain は来週へつながる！</p>`}
    ${rep.levelUp ? `<p class="lvup">⬆️ ${pr.name}の練習レベルが Lv${practiceLv(run, pr.id)} に上がった！</p>` : ''}
    <h3>よく伸びた選手</h3>
    <ul>${top.map(g => { const p = findP(g.uid); return `<li>${p.icon}${p.name} +${g.total.toFixed(1)}</li>`; }).join('') || '<li>伸びた選手はいなかった……</li>'}</ul>
    ${brks.length ? `<p>💥 限界突破：${brks.map(p => p.icon + p.name).join('、')}</p>` : ''}
    ${traitLines || learned ? `<ul>${traitLines}${learned}</ul>` : ''}
    ${capLines ? `<div class="cap-note"><b>📈 限界に到達！</b><ul>${capLines}</ul><small>このままでは伸びにくくなります。選手詳細の「限界+5」で限界突破しましょう。</small></div>` : ''}`, [{ label: 'OK', value: 1, cls: 'primary' }]);
}

async function showEvent(ev) {
  const cls = ev.rarity === 'gold' ? 'gold' : ev.rarity === 'rare' || ev.rarity === 'story' ? 'rare' : '';
  const head = { gold: '🌟 ', rare: '🔷 ', story: '📖 ' }[ev.rarity] || '📝 ';
  const before = JSON.stringify(run.players.map(p => p.tr));
  let result;
  if (ev.choices) {
    const i = await modal(`<h2>${head}${ev.title}</h2><p>${ev.text}</p>`, ev.choices.map((c, i) => ({ label: c.label, value: i })), cls);
    result = ev.choices[i].apply();
  } else {
    await modal(`<h2>${head}${ev.title}</h2><p>${ev.text}</p>`, [{ label: 'つぎへ', value: 1 }], cls);
    result = ev.apply();
  }
  if (JSON.stringify(run.players.map(p => p.tr)) !== before) checkAch({ kind: 'trait', lv: Math.max(0, ...run.players.flatMap(p => Object.values(p.tr))) });
  checkAch({ kind: 'dex' });
  await modal(`<h2>${head}${ev.title}</h2><p><b>${result}</b></p>`, [{ label: 'OK', value: 1, cls: 'primary' }], cls);
}

// ---------- 練習ミニゲーム ----------
// 1週3球。戻り値: 各球の結果 ['P'|'G'|'M']。指を離した瞬間に判定（押しっぱなしで待てる）
// ゾーンが消える球は「ボール球」で、見逃すと PERFECT
function runMinigame(pr, startChain) {
  return new Promise(resolve => {
    const root = $('#game');
    const { half, core } = judgeParams(run);
    const center = 0.78;
    const steps = [
      { name: 'STEP 1', kinds: ['normal'], ballRate: 0 },
      { name: 'STEP 2', kinds: ['fast', 'accel', 'normal'], ballRate: 0.12 },
      { name: 'STEP 3 魔球', kinds: ['stop', 'back', 'zigzag', 'accel', 'fast'], ballRate: 0.2 },
    ];
    let si = 0, results = [], ball = null, waiting = 0, done = false, raf = 0, fbTimer = 0, holding = false;
    root.innerHTML = `
      <div class="mg-top"><span>${pr.icon} ${pr.name}</span><span id="mg-count"></span></div>
      <div class="mg-chain"><span id="mg-chain">${startChain}</span> <small>Chain</small></div>
      <div class="mg-step" id="mg-step"></div>
      <div class="lane" id="mg-lane">
        <div class="zone" id="mg-zone" style="left:${(center - half) * 100}%;width:${half * 200}%"><div class="core" style="left:${50 - core * 50}%;width:${core * 100}%"></div></div>
        <div class="ball hidden" id="mg-ball">⚾</div>
      </div>
      <div class="mg-feedback" id="mg-fb"></div>
      <div class="mg-hint">押して待ち、ゾーンに入ったら<b>指を離して</b>スイング（PCはスペースキー）<br>ゾーンが消えたら「ボール球」→ 見逃せばPERFECT</div>
      <div class="mg-dots" id="mg-dots"></div>
      <div class="mg-bottom"><button id="mg-skip">おまかせ</button></div>`;
    root.classList.remove('hidden');
    const ballEl = $('#mg-ball'), fb = $('#mg-fb'), zone = $('#mg-zone');
    const dots = () => { $('#mg-dots').innerHTML = [0, 1, 2].map(i => `<i class="${results[i] ? 'r' + results[i] : ''}"></i>`).join(''); };
    dots();

    function newBall() {
      const st = steps[si];
      const kind = pick(st.kinds);
      const baseT = [1500, 1150, 1100][si] * rnd(0.85, 1.15);
      ball = { kind, T: kind === 'fast' ? baseT * 0.7 : baseT, t0: performance.now(), stopAt: rnd(0.45, 0.62), stopMs: rnd(250, 750), isBall: chance(st.ballRate) };
      ballEl.classList.remove('hidden');
      ballEl.textContent = si === 2 ? '🌀' : '⚾';
      zone.classList.toggle('off', ball.isBall);
      $('#mg-step').textContent = st.name;
      $('#mg-count').textContent = `${si + 1} / ${steps.length}球`;
    }
    function posAt(b, now) {
      const t = now - b.t0, u = t / b.T;
      switch (b.kind) {
        case 'accel': return Math.pow(u, 2.1) * 1.1;
        case 'stop': { const tStop = b.stopAt * b.T; if (t < tStop) return t / b.T; if (t < tStop + b.stopMs) return b.stopAt; return b.stopAt + (t - tStop - b.stopMs) / (b.T * 0.6); }
        case 'back': { if (u < 0.6) return u; if (u < 0.85) return 0.6 - (u - 0.6) * 1.2; return 0.3 + (u - 0.85) * 1.6; }
        case 'zigzag': return u + Math.sin(u * 14) * 0.05;
        default: return u;
      }
    }
    function feedback(text, cls) {
      fb.textContent = text; fb.className = 'mg-feedback ' + cls;
      clearTimeout(fbTimer); fbTimer = setTimeout(() => { fb.textContent = ''; }, 650);
    }
    function finish() {
      if (done) return; done = true;
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onDown); document.removeEventListener('keyup', onUp);
      setTimeout(() => { root.classList.add('hidden'); root.innerHTML = ''; resolve(results); }, results.includes('M') ? 1100 : 900);
    }
    function record(r, text, cls) {
      results.push(r); dots();
      feedback(text, cls);
      ball = null; ballEl.classList.add('hidden'); zone.classList.remove('off');
      if (r === 'M') { $('#mg-step').textContent = 'ミス……'; return finish(); }
      $('#mg-chain').textContent = startChain + results.length;
      si++;
      if (si >= steps.length) { $('#mg-step').textContent = 'Chain 継続！ 来週へつながる'; return finish(); }
      waiting = performance.now() + 450;
    }
    // ボールの半径（レーン幅に対する割合）。判定は見た目どおり「ボールがゾーンに重なっているか」で行う
    const ballR = () => (ballEl.offsetWidth / 2) / Math.max(1, $('#mg-lane').clientWidth);
    function swing() {
      if (done || !ball) return;
      if (ball.isBall) return record('M', 'ボール球！', 'bad');
      const x = posAt(ball, performance.now());
      const d = Math.abs(x - center);
      // PERFECT: ボールの中心がゾーン中央の濃い部分 / GOOD: ボールの一部でもゾーンに重なっている
      if (d <= half * core) record('P', 'PERFECT!', 'perfect');
      else if (d <= half + ballR()) record('G', 'GOOD!', 'good');
      else record('M', x < center ? 'はやい！' : 'おそい！', 'bad');
    }
    function loop(now) {
      if (done) return;
      if (!ball && now >= waiting) newBall();
      if (ball) {
        const x = posAt(ball, now);
        ballEl.style.left = (clamp(x, -0.05, 1.05) * 100) + '%';
        // ボール全体がゾーンの右端を抜けたら見逃し
        const passed = x > center + half + ballR() && (ball.kind !== 'back' || now - ball.t0 > ball.T * 0.85);
        if (passed) { if (ball.isBall) record('P', '見逃しPERFECT!', 'perfect'); else record('M', '見逃し！', 'bad'); }
      }
      raf = requestAnimationFrame(loop);
    }
    const onDown = e => { if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); holding = true; root.classList.add('holding'); } };
    const onUp = e => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (holding) { holding = false; root.classList.remove('holding'); swing(); } } };
    document.addEventListener('keydown', onDown); document.addEventListener('keyup', onUp);
    // 押して待ち、離した瞬間にスイング（おまかせボタン以外）
    root.onpointerdown = e => { if (e.target.closest('#mg-skip')) return; e.preventDefault(); holding = true; root.classList.add('holding'); };
    root.onpointerup = e => { if (e.target.closest('#mg-skip') || !holding) return; e.preventDefault(); holding = false; root.classList.remove('holding'); swing(); };
    root.onpointercancel = () => { holding = false; root.classList.remove('holding'); };
    $('#mg-skip').onclick = e => {
      e.stopPropagation(); if (done) return;
      done = true; cancelAnimationFrame(raf); document.removeEventListener('keydown', onDown); document.removeEventListener('keyup', onUp);
      results = results.concat(autoAttempt(run, si));
      root.classList.add('hidden'); root.innerHTML = '';
      resolve(results);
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
VIEWS.tour = function renderTour() {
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
      <div class="result-big ${g.winnerMine ? 'win' : 'lose'}">${g.winnerMine ? '勝利！' : '敗戦……'}</div>${g.winnerMine && g.reward ? `<p style="text-align:center;margin:0">💰 +${g.reward}P</p>` : ''}
      ${scoreboardHTML(g)}
      <ul class="gamelog">${g.log.map(l => `<li class="${l.mine ? 'mine' : ''}">${l.text}</li>`).join('') || '<li>両チーム無得点の投手戦</li>'}</ul>
    </div>` : `<div class="card"><p>わが校のチーム力：<b>${teamPower(run)}</b></p><p class="muted">試合はオートで進みます。調子の良い選手が多いほど有利！</p></div>`}
    ${tour.over
      ? `<div class="card" style="text-align:center">${tour.won ? `<div class="result-big win">🏆 優勝！！</div><p>おめでとう！ ${TITLE_REWARD}P と人気を獲得！</p>` : `<p>${ROUND_NAMES[tour.round]}で敗退……。次こそは！</p>`}</div>
         <button class="primary" style="width:100%" data-act="end">大会を終える</button>`
      : `<button class="primary" style="width:100%" data-act="play">${ROUND_NAMES[tour.round]} vs ${opp}　プレイボール！</button>`}
    ${tour.over ? '' : orderSummary()}
    <h3>部員の調子</h3>
    <div class="plist">${run.players.slice().sort((a, b) => overall(b) - overall(a)).map(playerRow).join('')}</div>`;
  app.querySelectorAll('[data-p]').forEach(el => el.onclick = () => showPlayer(+el.dataset.p));
  bind({
    play: async () => {
      ui.lastGame = playTournamentGame(run);
      checkAch({ kind: 'game', g: ui.lastGame });
      if (run.tour.won) checkAch({ kind: 'title', school: run.school });
      save(); render(); await flushAch();
    },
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
};

// ---------- 最終評価 ----------
async function showFinal() {
  const before = meta.runs;
  const res = completeRun(run, meta);
  const school = schoolOf(run);
  const results = run.results;
  const maxChain = run.maxChain || 0;
  run = null;
  ui.view = 'final';
  app.innerHTML = `
    <h2 style="text-align:center">🎓 3年間おつかれさま！</h2>
    <div class="card">
      <div class="muted" style="text-align:center">${before + 1}周目・${school.name}</div>
      <div class="rank-big"><span class="badge ${rankCls(res.rank)}" style="font-size:72px;padding:4px 24px;border-radius:16px">${res.rank}</span></div>
      <div style="text-align:center;font-size:28px;font-weight:900">${res.total} 点 ${res.isBest ? '<span class="tag awake">ベスト更新！</span>' : ''}</div>
      <table class="score-table">${res.parts.map(x => `<tr><td>${x.label}</td><td>${x.v}</td></tr>`).join('')}</table>
    </div>
    <div class="card"><h3>大会成績</h3>${results.map(r => `<div>${r.name}：<b>${r.result}</b></div>`).join('')}<div class="muted">最高Chain：${maxChain}</div></div>
    <div class="card" style="text-align:center"><b>⭐ ${res.stars} スター獲得！</b><br><span class="muted">合計 ⭐${meta.stars}</span></div>
    ${res.achs.length ? `<div class="card" style="border-color:var(--gold)"><h3>🏅 実績解除</h3>${res.achs.map(a => `<div>${a.name}　<span class="muted">${rewardText(a.reward)}</span></div>`).join('')}</div>` : ''}
    ${res.unlocks.length ? `<div class="card" style="border-color:var(--gold)"><h3>🔓 ${meta.runs}周クリア！ 新要素解放</h3>${res.unlocks.map(u => `<p>${u}</p>`).join('')}</div>` : ''}
    <button class="primary" style="width:100%" data-act="draft">🎖️ ドラフト登録へ</button>`;
  window.scrollTo(0, 0);
  bind({ draft: () => go('draft') });
}

// ---------- ドラフト登録 ----------
VIEWS.draft = function renderDraft() {
  const pd = meta.pendingDraft;
  if (!pd) return go('title');
  const cards = pd.cands.map(c => {
    const old = meta.draft[c.tid];
    const sel = pd.chosen.includes(c.uid);
    const lost = old ? Object.entries(old.traits).filter(([f, lv]) => (c.tr[f] || 0) < lv && lv > 0).map(([f, lv]) => traitName(f, lv)) : [];
    const note = `<span class="pc-detail" role="button" data-dd="${c.uid}">🔍 詳細・登録前後の比較</span><div class="pc-note">${traitList(c).length ? '' : '<span class="muted">特殊能力なし</span><br>'}${old ? `登録済み（${old.gen}世代目）→ <b>${old.gen + 1}世代目</b>に上書き${lost.length ? `<br><span style="color:var(--red)">弱くなる・消える能力：${lost.join('、')}</span>` : ''}` : '新規登録 → 1世代目'}</div>`;
    return playerCard(c, { sel, attr: `data-dc="${c.uid}"`, note });
  }).join('');
  app.innerHTML = `
    <h2>🎖️ ドラフト登録</h2>
    <p>登録した選手は、次の周回以降に<b>特殊能力を引き継いで</b>入部してきます。登録を重ねるほど世代が上がり、初期能力と限界も上がります（1世代ごとに+2、最大+10）。</p>
    <p class="muted">ランク${pd.rank}なので <b>${pd.slots}人</b> まで登録できます（S：3人／A：2人／それ以外：1人）。</p>
    ${cards}
    <div class="sticky-bottom row"><button class="ghost" data-act="skip">登録しない</button><span class="spacer"></span>
      <button class="primary" data-act="ok" ${pd.chosen.length ? '' : 'disabled'}>${pd.chosen.length}人を登録する</button></div>`;
  app.querySelectorAll('[data-dd]').forEach(el => el.onclick = ev => { ev.stopPropagation(); showDraftCompare(pd.cands.find(c => c.uid === +el.dataset.dd)); });
  app.querySelectorAll('[data-dc]').forEach(el => el.onclick = () => {
    const uid = +el.dataset.dc;
    if (pd.chosen.includes(uid)) pd.chosen = pd.chosen.filter(x => x !== uid);
    else if (pd.chosen.length < pd.slots) pd.chosen.push(uid);
    else return toast(`登録できるのは${pd.slots}人までです`);
    saveMeta(meta);
    const y = window.scrollY; render(); window.scrollTo(0, y);
  });
  bind({
    skip: async () => {
      if (!(await modal('<h3>登録せずに終わりますか？</h3><p>今回の選手は引き継がれません。</p>', [{ label: '登録しない', value: true }, { label: 'もどる', value: false, cls: 'primary' }]))) return;
      delete meta.pendingDraft; saveMeta(meta); go('title');
    },
    ok: async () => {
      const regs = pd.cands.filter(c => pd.chosen.includes(c.uid)).map(c => ({ c, d: registerDraft(meta, c) }));
      delete meta.pendingDraft; saveMeta(meta);
      await modal(`<h2>🎖️ 登録完了！</h2>${regs.map(({ c, d }) => `<p>${c.icon}<b>${c.name}</b>：${d.gen}世代目<br><span class="muted">引き継ぐ能力：${Object.entries(d.traits).filter(([f, lv]) => lv && traitName(f, lv)).map(([f, lv]) => traitName(f, lv)).join('、') || 'なし'}</span></p>`).join('')}<p class="muted">次の周回で会えるのを楽しみに！</p>`, [{ label: 'タイトルへ', value: 1, cls: 'primary' }], 'gold');
      go('title');
    },
  });
};

// ---------- 図鑑 ----------
VIEWS.dex = function renderDex() {
  const tab = ui.dexTab;
  const d = meta.dex;
  const tabs = [['players', '選手'], ['coaches', '監督'], ['managers', 'マネ'], ['compats', '相性'], ['traits', '特能'], ['events', 'イベント'], ['draft', '🎖️']];
  const pct = k => (k === 'draft' ? '' : `${Math.floor(dexPct(meta, k))}%`);
  const nameOf = id => { const t = tmpl(id); return d.players[id] ? `${t.icon}${t.name}` : '？？？'; };
  let body = '';
  if (tab === 'players') body = `<div class="dex">${PLAYER_TEMPLATES.map(t => {
    const seen = d.players[t.id], unlocked = t.unlock <= meta.runs;
    const gen = meta.draft[t.id] ? meta.draft[t.id].gen : 0;
    return `<div class="${seen ? 'tap' : 'locked'}" ${seen ? `data-tpl="${t.id}"` : ''}>${gen ? `<i class="dgen">🎖️${gen}</i>` : ''}<span class="ic">${seen ? t.icon : '❔'}</span>${seen ? t.name : unlocked ? '未遭遇' : `${t.unlock}周で解放`}<br><span class="muted">${seen ? (t.style || (t.role === 'P' ? '投手' : '野手')) + '・★' + t.tier : ''}</span></div>`;
  }).join('')}</div>`;
  else if (tab === 'coaches' || tab === 'managers') {
    const list = tab === 'coaches' ? COACHES : MANAGERS;
    body = list.map(s => d[tab][s.id]
      ? `<div class="card staff-card"><div class="row"><span class="ic">${s.icon}</span><div><b>${s.name}</b><div class="muted" style="font-size:12px">${s.desc}</div></div></div>${tab === 'coaches' ? coachStats(s) : managerStats(s)}</div>`
      : `<div class="card muted">？？？ ${s.unlock > meta.runs ? `（${s.unlock}周で登場）` : '── まだ出会っていない'}</div>`).join('');
  } else if (tab === 'compats') body = COMPATS.map(c => d.compats[c.id]
    ? `<div class="card compat-card tier-${c.tier}"><div class="row"><b>${c.name}</b><span class="tag tr-${c.tier === 'blue' ? 'good' : c.tier}">${COMPAT_TIER_NAME[c.tier]}</span><span class="muted" style="font-size:12px">${c.need === 'all' ? '全員必須' : `${c.need || 2}人以上`}</span></div>
       <div style="font-size:13px">${c.members.map(nameOf).join('・')}</div><div class="muted" style="font-size:12px">${effText(c.eff)}</div></div>`
    : `<div class="card muted">？？？ ── <span class="tag tr-${c.tier === 'blue' ? 'good' : c.tier}">${COMPAT_TIER_NAME[c.tier]}</span> 選手の組み合わせを試して見つけよう</div>`).join('');
  else if (tab === 'traits') body = ['F', 'P', '*'].map(cat => `<div class="trait-cat ${catCls(cat)}"><b>${TRAIT_CAT[cat].label}</b><small class="muted">${TRAIT_CAT[cat].when}</small></div>` + Object.entries(TRAIT_FAMILIES).filter(([, fam]) => fam.role === cat).map(([f, fam]) => `<div class="card"><div class="muted" style="font-size:12px">${fam.desc}</div><div class="traits">${Object.keys(fam.names).map(Number).sort((a, b) => a - b).map(lv => d.traits[`${f}:${lv}`] ? `<span class="tag tr-${traitTier(lv)}">${fam.names[lv]}</span>` : '<span class="tag">？？？</span>').join('')}</div></div>`).join('')).join('');
  else if (tab === 'events') body = `<div class="ev-list">${EVENT_IDS().map(id => `<div class="${d.events[id] ? '' : 'locked'}">${d.events[id] ? eventTitle(id) : '？？？'}</div>`).join('')}</div>`;
  else {
    const dl = Object.entries(meta.draft || {}).sort((a, b) => b[1].gen - a[1].gen || b[1].ovr - a[1].ovr);
    body = `<p class="muted">登録した選手は特殊能力を引き継いで入部してきます。</p>` + (dl.length ? dl.map(([id, x]) => { const t = tmpl(id); return `<div class="card"><b>${t.icon}${t.name}</b> <span class="tag awake">🎖️${x.gen}世代目</span> <span class="muted">登録時 ${badge(x.ovr)}・能力ボーナス+${draftBonus(x.gen)}</span>
      <div class="traits">${Object.entries(x.traits).filter(([f, lv]) => lv && traitName(f, lv)).map(([f, lv]) => `<span class="tag tr-${traitTier(lv)}">${traitName(f, lv)}</span>`).join('') || '<span class="muted">特殊能力なし</span>'}</div></div>`; }).join('') : '<p class="muted">まだ登録した選手はいません。</p>');
  }
  app.innerHTML = `${pageHead('📖 図鑑')}
    <div class="tabs dex-tabs">${tabs.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-tab="${k}">${l}<small>${pct(k)}</small></button>`).join('')}</div>
    ${body}`;
  app.querySelectorAll('[data-tab]').forEach(el => el.onclick = () => { ui.dexTab = el.dataset.tab; render(); });
  app.querySelectorAll('[data-tpl]').forEach(el => el.onclick = () => showTemplate(el.dataset.tpl));
  if (tab === 'players') app.querySelector('.dex').insertAdjacentHTML('beforebegin', '<p class="muted">選手をタップすると、初期能力とドラフト登録で強くなった現在の能力を見比べられます。</p>');
  bind({ back: () => go(run && ui.subBack === 'club' ? 'club' : 'title') });
};

// 図鑑: 選手の初期能力と現在の能力（ドラフト登録の補正込み）
// ドラフト候補の詳細: 今回の能力と、登録前・登録後の「次の周回で入部するときの目安」を比べる
function showDraftCompare(c) {
  const t = tmpl(c.tid);
  const old = meta.draft[c.tid];
  const before = templateProfile(t, meta);
  const after = templateProfile(t, { draft: Object.assign({}, meta.draft, { [c.tid]: { traits: Object.assign({}, c.tr), gen: (old ? old.gen : 0) + 1 } }) });
  const arrow = (a, b) => (b === a ? `${a}` : `${a} → <b class="${b > a ? 'cg' : 'cb'}">${b}</b>`);
  const row = k => {
    const bs = before.stat[k], as = after.stat[k];
    const cur = c.s[k] > 0 ? `${badge(c.s[k])}<small>${fmt(c.s[k])}</small>` : '<span class="muted">-</span>';
    if (!bs) return PITCH_KEYS.includes(k) && !(c.s[k] > 0) ? '' : `<tr><td>${STAT_LABEL[k]}</td><td>${cur}</td><td colspan="2" class="muted">低め（個体差）</td></tr>`;
    return `<tr><td>${STAT_LABEL[k]}</td><td>${cur}</td><td>${arrow(bs.now, as.now)}</td><td class="muted">${arrow(before.cap[k].now, after.cap[k].now)}</td></tr>`;
  };
  const section = (title, keys) => `<tr class="sec"><th colspan="4">${title}</th></tr>${keys.map(row).join('')}`;
  const sections = [section('野手能力', STAT_KEYS.F), section('投手能力', STAT_KEYS.P)];
  if (t.role === 'P') sections.reverse();
  // 特殊能力: 登録後に増える・上がる（緑）／下がる・消える（赤）
  const fams = [...new Set(Object.keys(before.trNow).concat(Object.keys(after.trNow)))].filter(f => TRAIT_FAMILIES[f]);
  const changes = fams.map(f => {
    const a = before.trNow[f] || 0, b = after.trNow[f] || 0;
    if (a === b) return null;
    const better = b > a;
    return `<li class="${better ? 'cg' : 'cb'}">${a ? traitName(f, a) : 'なし'} → ${b ? traitName(f, b) : 'なし'}</li>`;
  }).filter(Boolean);
  const trTags = tr => traitTags({ tr, role: c.role }) || '<span class="muted">なし</span>';
  modal(`
    <button class="dd-close" data-mi="0" aria-label="とじる">✕</button><div class="tp-head"><span class="ic">${c.icon}</span><div><h2 style="margin:0">${c.name}</h2>
      <div class="muted">${c.grade}年・${posText(c)}・総合${badge(overall(c))}　${old ? `🎖️${old.gen}世代目 → <b>${old.gen + 1}世代目</b>` : '新規登録 → <b>1世代目</b>'}</div></div></div>
    <p class="muted" style="font-size:12px">「今回」はこの周回で育てた能力。「次の初期」「限界」は、次の周回以降に1年生で入部してくるときの目安です（登録前 → 登録後）。</p>
    <table class="tp-table">
      <tr><th>能力</th><th>今回</th><th>次の初期</th><th>限界</th></tr>
      ${sections.join('')}
    </table>
    <h3>特殊能力</h3>
    <div class="tp-tr"><span class="muted">今回</span><div class="traits">${trTags(c.tr)}</div></div>
    <div class="tp-tr"><span class="muted">登録前</span><div class="traits">${trTags(before.trNow)}</div></div>
    <div class="tp-tr"><span class="muted">登録後</span><div class="traits">${trTags(after.trNow)}</div></div>
    ${changes.length ? `<ul class="dd-changes">${changes.join('')}</ul>` : '<p class="muted" style="font-size:12px">引き継ぐ特殊能力は変わりません。</p>'}`,
    [{ label: 'とじる', value: 1 }]);
}
// ---------- デバッグ: 自動で進める ----------
// 1週ぶんを自動で進める。戻り値は advanceWeek の結果（大会があれば自動で戦う）
function autoWeek(opts) {
  // ツヤが減った選手はPがあれば直す（ボロボロ防止）
  runBulk(run, bulkMaintainTargets(run, 30), t => maintain(run, t.p));
  const prs = availablePractices(run).filter(p => p.id !== 'rest');
  const id = run.week % 7 === 0 ? 'rest' : prs[(run.week + run.year) % prs.length].id;
  let ch = { chain: run.chain || 0, rank: 'C' };
  if (id !== 'rest') { ch = resolveChain(run, autoAttempt(run)); checkAch({ kind: 'practice', chain: run.chain, rank: ch.rank, redo: false, school: run.school }); }
  applyPractice(run, meta, id, ch.chain, ch.rank);
  const ev = rollEvent(run, meta);
  if (ev) { if (ev.choices) ev.choices[0].apply(); else ev.apply(); checkAch({ kind: 'dex' }); }
  endOfWeek(run, meta);
  checkWeekAch();
  const nx = advanceWeek(run, meta);
  if (nx.kind === 'recruit') {
    const cands = run.recruit.candidates.slice().sort((a, b) => overall(b) - overall(a));
    for (const c of cands) { if (run.players.length + run.recruit.chosen.length >= MAX_ROSTER) break; run.recruit.chosen.push(c.uid); }
    finishRecruit(run, meta); checkAch({ kind: 'dex' });
  }
  if (nx.kind === 'tournament' && !(opts && opts.stopAtTour)) {
    while (!run.tour.over) {
      const g = playTournamentGame(run);
      checkAch({ kind: 'game', g });
      if (run.tour.won) checkAch({ kind: 'title', school: run.school });
    }
    const summer = run.tour.name.includes('夏');
    finishTournament(run);
    if (summer && run.year < 3) graduate(run, meta);
    if (run.year === 3 && run.tIndex >= TOURNAMENTS.length) return { kind: 'final' };
  }
  return nx;
}
async function showAutoAdvance() {
  const ne = nextEventInfo();
  const v = await modal(`<h2>⏩ 自動で進める</h2><p class="muted">デバッグ用です。練習（おまかせ判定）・イベント（最初の選択肢）・新入生（能力の高い順）・大会をすべて自動で進めます。ツヤが30未満の選手はPがあれば直します。スタッフの雇用や限界突破はしません。</p>`,
    [{ label: '1週', value: 'w1' }, { label: '5週', value: 'w5' }, { label: '10週', value: 'w10' },
    { label: `次の大会の直前まで（${ne.text} あと${ne.weeks}週）`, value: 'tour', disabled: !(ne.weeks > 0) },
    { label: '周回の最後まで（ドラフトへ）', value: 'end', cls: 'primary' }, { label: 'やめる', value: null }]);
  if (!v) return;
  const startY = run.year, startW = run.week;
  let weeks = 0, nx = { kind: 'none' };
  const limit = v === 'end' ? 999 : v === 'tour' ? Math.max(0, ne.weeks - 1) : +v.slice(1);
  while (weeks < limit) {
    nx = autoWeek();
    weeks++;
    if (nx.kind === 'final' || run.year > 3) break; // 念のため3年を超えたら止める
  }
  save();
  if (nx.kind === 'final') { ui.achQueue = []; return showFinal(); } // 周回の最後の実績は最終結果の画面にまとめて出る
  toast(`${weeks}週進めた（${startY}年目 第${startW}週 → ${run.year}年目 第${run.week}週）`);
  go('week');
  await flushAch();
}
function showTemplate(id) {
  const t = tmpl(id);
  const pf = templateProfile(t, meta);
  const diff = (a, b) => (b > a ? `<small class="cg">+${b - a}</small>` : '');
  const row = k => {
    const st = pf.stat[k], cp = pf.cap[k];
    if (!st) return PITCH_KEYS.includes(k) ? '' : `<tr><td>${STAT_LABEL[k]}</td><td colspan="3" class="muted">低め（個体差）</td></tr>`;
    return `<tr><td>${STAT_LABEL[k]}</td><td>${badge(st.base)}<small>${st.base}</small></td><td>${badge(st.now)}<small>${st.now}</small>${diff(st.base, st.now)}</td><td class="muted">${cp.base}${cp.now > cp.base ? ` → <b class="cg">${cp.now}</b>` : ''}</td></tr>`;
  };
  const section = (title, keys) => `<tr class="sec"><th colspan="4">${title}</th></tr>${keys.map(row).join('')}`;
  const sections = [section('野手能力', STAT_KEYS.F), section('投手能力', STAT_KEYS.P)];
  if (t.role === 'P') sections.reverse();
  const trTags = tr => traitTags({ tr, role: t.role }) || '<span class="muted">なし</span>';
  const pitchNone = t.role === 'P' || t.sub ? PITCH_KEYS.filter(k => !pf.stat[k]).map(k => STAT_LABEL[k]) : [];
  modal(`
    <div class="tp-head"><span class="ic">${t.icon}</span><div><h2 style="margin:0">${t.name}${pf.gen ? ` <span class="tag awake">🎖️${pf.gen}世代目</span>` : ''}</h2>
      <div class="muted">${t.style || (t.role === 'P' ? '投手' : '野手')}・★${t.tier}${t.unlock ? `・${t.unlock}周で解放` : ''}</div></div></div>
    <p class="muted" style="font-size:12px">1年生が入部希望で入ってくるときの目安です（実際は個体差やスカウトの種類で上下します）。<br>
      ${pf.gen ? `ドラフト登録${pf.gen}世代目なので、本職の初期能力と限界が<b>+${pf.db}</b>されています。` : 'まだドラフト登録されていないので、初期＝現在です。'}</p>
    <table class="tp-table">
      <tr><th>能力</th><th>初期</th><th>現在</th><th>限界の目安</th></tr>
      ${sections.join('')}
    </table>
    ${pitchNone.length ? `<p class="muted" style="font-size:12px">持っていない球種：${pitchNone.join('・')}</p>` : ''}
    <h3>サブ能力の目安</h3>
    <div class="sub-grid">${['grow', 'brk', 'rot'].map(k => `<div><span>${SUB_LABEL[k]}</span>${badge(pf.sub[k])}</div>`).join('')}</div>
    <p class="muted" style="font-size:12px">覚醒力・安定感・チームスピリット・うんは個体差が大きい能力です。</p>
    <h3>特殊能力</h3>
    <div class="tp-tr"><span class="muted">初期</span><div class="traits">${trTags(pf.trBase)}</div></div>
    <div class="tp-tr"><span class="muted">現在</span><div class="traits">${trTags(pf.trNow)}</div></div>
    ${pf.gen ? '<p class="muted" style="font-size:12px">「現在」はドラフト登録で引き継いだ特殊能力を含みます。</p>' : ''}`,
    [{ label: 'とじる', value: 1 }]);
}

// ---------- 実績 ----------
VIEWS.ach = function renderAch() {
  const cats = [...new Set(ACHIEVEMENTS.map(a => a.cat))];
  const done = Object.keys(meta.ach).length;
  app.innerHTML = `${pageHead('🏅 実績')}
    <p class="muted">${done} / ${ACHIEVEMENTS.length} 解除。報酬のスカウト券・裏スカウト券は勧誘のときに使えます（所持：🎫${meta.tickets.scout}・🎟️${meta.tickets.rscout}）。</p>
    ${cats.map(cat => `<h3>${cat}</h3><div class="ach-list">${ACHIEVEMENTS.filter(a => a.cat === cat).map(a => `<div class="ach ${meta.ach[a.id] ? 'done' : ''}">
      <span class="ck">${meta.ach[a.id] ? '✅' : '⬜'}</span><span><b>${a.name}</b><br><small class="muted">${a.desc}</small></span><span class="reward">${rewardText(a.reward)}</span></div>`).join('')}</div>`).join('')}`;
  bind({ back: () => go(run && ui.subBack === 'club' ? 'club' : 'title') });
};

// ---------- きろく ----------
VIEWS.history = function renderHistory() {
  const sn = id => SCHOOL_TYPES.find(s => s.id === id).name;
  app.innerHTML = `${pageHead('📜 きろく')}
    <div class="card stats-strip"><div><span class="muted">周回</span><b>${meta.runs}</b></div><div><span class="muted">最高スコア</span><b>${meta.best}</b></div><div><span class="muted">通算優勝</span><b>${meta.history.reduce((a, h) => a + h.titles, 0)}</b></div></div>
    ${meta.history.length ? `<table class="score-table">${meta.history.map(h => `<tr><td>${h.no}周目 <span class="muted">${sn(h.school)}・${h.date}</span><br>🏆×${h.titles}${h.chain ? `　🔗最高${h.chain}` : ''}</td><td><span class="badge ${rankCls(h.rank)}">${h.rank}</span> ${h.total}</td></tr>`).join('')}</table>` : '<p class="muted">まだ記録がありません。</p>'}`;
  bind({ back: () => go(run && ui.subBack === 'club' ? 'club' : 'title') });
};

render();
