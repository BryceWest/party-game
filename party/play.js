// Player phone: join with the party code, pick a name, answer, then vote.
const S = { code: '', pid: '', data: null, screen: '', qi: 0, phase: '', busy: false };
const app = $('#app');
const COLORS = getComputedStyle(document.documentElement).getPropertyValue('--letters').split(',').map(s => s.trim());
const colorOf = letter => COLORS[(letter.charCodeAt(0) - 65) % COLORS.length];

function hero(sub = '') {
  return `<div class="hero"><div class="tree">🎄</div><h1 class="festive">${esc(S.data?.title || 'Christmas Party Game')}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>`;
}
function meBar() {
  const me = S.data?.me;
  return me ? `<div class="row" style="justify-content:space-between;color:#cfe8db;margin-bottom:10px"><span>🎅 <b>${esc(me.name)}</b></span><button class="link" style="color:#cfe8db" data-act="switch">Not you?</button></div>` : '';
}
const answers = () => S.data?.answers || {};
const questions = () => S.data?.questions || [];
const firstUnanswered = () => { const i = questions().findIndex(q => !(answers()[q.id] || '').trim()); return i; };

// ---------- screens ----------
function showCode(err = '') {
  S.screen = 'code';
  app.innerHTML = hero('Get your party code from the TV') + `
    <form class="card stack" data-form="code">
      <label for="code">Party code</label>
      <input id="code" class="code-input" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" value="${esc(S.code)}" placeholder="––––">
      ${err ? `<div class="pill red">${esc(err)}</div>` : ''}
      <button class="btn block big">Join the party</button>
    </form>`;
  $('#code').focus();
}

function showName() {
  S.screen = 'name';
  const players = S.data?.players || [];
  const prev = $('#who')?.value || '';
  app.innerHTML = hero('Who are you?') + `
    <form class="card stack" data-form="name">
      <label for="who">Choose your name</label>
      <select id="who">
        <option value="">— Pick your name —</option>
        ${players.map(p => `<option value="${esc(p.id)}" ${p.id === prev ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
      </select>
      ${players.length ? '' : '<div class="muted">The host hasn\'t added any names yet. Hang tight!</div>'}
      <button class="btn block big green">Answer some questions</button>
      <div class="center"><button type="button" class="link" data-act="change-code">Different party code</button></div>
    </form>`;
}

function showQuestion(i, draft = null) {
  const qs = questions();
  if (!qs.length) return showWaiting('No questions for you yet', 'Keep this page open. If you get a question, it will show up here, and you can vote on every answer.');
  S.qi = Math.max(0, Math.min(i, qs.length - 1));
  S.screen = 'q';
  const q = qs[S.qi];
  S.qid = q.id;
  S.ids = qs.map(x => x.id + x.text).join('|');
  const val = draft ?? (answers()[q.id] || '');
  const done = qs.filter(x => (answers()[x.id] || '').trim()).length;
  app.innerHTML = meBar() + `
    <form class="card stack" data-form="answer">
      <div class="row"><span class="qnum grow">Question ${S.qi + 1} of ${qs.length}</span><span class="muted" style="font-size:13px">${done} answered</span></div>
      <div class="progress"><i style="width:${(done / qs.length) * 100}%"></i></div>
      <div class="qtext">${esc(q.text)}</div>
      <textarea id="ans" maxlength="300" placeholder="Type your answer…">${esc(val)}</textarea>
      <div class="row">
        <button type="button" class="btn ghost" data-act="back" ${S.qi === 0 ? 'disabled' : ''}>Back</button>
        <button class="btn grow green" id="next" ${val.trim() ? '' : 'disabled'}>${S.qi === qs.length - 1 ? 'Finish' : 'Next'}</button>
      </div>
      <div class="center"><button type="button" class="link" data-act="all">See all my answers</button></div>
    </form>`;
  const ta = $('#ans');
  ta.addEventListener('input', () => { $('#next').disabled = !ta.value.trim(); });
  ta.focus();
  ta.setSelectionRange(ta.value.length, ta.value.length);
}

function showDone() {
  if (!questions().length) return showQuestion(0);
  S.screen = 'done';
  const qs = questions();
  const missing = firstUnanswered();
  app.innerHTML = meBar() + (missing === -1
    ? `<div class="card center"><div class="big-emoji">🎁</div><h2>All done!</h2><p class="muted">Keep this page open. When voting starts, it will switch by itself. Tap any answer to change it.</p></div>`
    : `<div class="card center"><h2>A few left</h2><p class="muted">You still have questions to answer.</p><button class="btn block green" data-act="goto" data-i="${missing}">Answer the rest</button></div>`) + `
    <div class="card"><h2>Your answers</h2>
      <ul class="answers-list">${qs.map((q, i) => {
        const a = (answers()[q.id] || '').trim();
        return `<li data-act="goto" data-i="${i}"><div class="grow"><div class="q">${i + 1}. ${esc(q.text)}</div><div class="a ${a ? '' : 'empty'}">${a ? esc(a) : 'Not answered yet'}</div></div><span>✏️</span></li>`;
      }).join('')}</ul>
    </div>`;
}

function showWaiting(title, text, emoji = '⏳') {
  S.screen = 'wait';
  app.innerHTML = meBar() + `<div class="card center"><div class="big-emoji">${emoji}</div><h2>${esc(title)}</h2><p class="muted">${esc(text)}</p></div>`;
}

function showVote() {
  const r = S.data.round;
  if (!r) return showWaiting('Hold on…', 'Voting is about to start.');
  S.screen = 'vote';
  app.innerHTML = meBar() + `
    <div class="card">
      <div class="qnum">Question ${r.num} of ${r.total}</div>
      <h2 class="festive" style="font-size:1.8rem;color:var(--red)">Vote for your favorite!</h2>
      <div class="qtext" style="font-size:1.1rem">${esc(r.question)}</div>
      <p class="muted" style="margin-top:-6px">Read the answers on the TV, then tap a letter.${r.mine ? ` Your answer is <b>${esc(r.mine)}</b>.` : ''}</p>
      <div class="letters">${r.options.map(o => `<button class="letter-btn ${o.letter === r.my_vote ? 'sel' : ''} ${o.letter === r.mine ? 'mine' : ''}" style="--c:${colorOf(o.letter)}" data-act="vote" data-l="${esc(o.letter)}">${esc(o.letter)}</button>`).join('')}</div>
      <p class="center" style="margin-bottom:0">${r.my_vote ? `<span class="pill">✓ You voted for ${esc(r.my_vote)}. Tap another letter to change your vote.</span>` : '<span class="pill gold">Tap a letter to vote</span>'}</p>
    </div>`;
}

function showReveal() {
  const r = S.data.round;
  S.screen = 'reveal';
  const p = r?.my_points || 0;
  app.innerHTML = meBar() + `<div class="card center">
    <div class="big-emoji">${p ? '🎉' : '📺'}</div>
    <h2>${p ? `+${p} point${p > 1 ? 's' : ''}!` : 'Look at the TV!'}</h2>
    <p class="muted">${r?.mine ? (p ? 'People loved your answer.' : 'No points for your answer this round.') : r?.asked === false ? 'This one went to other players.' : "You didn't answer this one."}</p>
    <p><span class="pill gold">Your total: ${S.data.total ?? 0} points</span></p>
    </div>`;
}

function showFinal() {
  S.screen = 'final';
  const place = S.data.place, ord = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
  app.innerHTML = meBar() + `<div class="card center">
    <div class="big-emoji">${place === 1 ? '🏆' : place <= 3 ? '🥳' : '🎄'}</div>
    <h2>${place ? `You finished ${ord(place)}!` : 'Game over!'}</h2>
    <p><span class="pill gold">${S.data.total ?? 0} points</span></p>
    <p class="muted">Merry Christmas! 🎅</p></div>`;
}

// ---------- routing ----------
function route(force = false) {
  const d = S.data;
  if (!d) return;
  if (!d.me) { store.set('pid', ''); S.pid = ''; if (S.screen !== 'name' || force) showName(); return; }
  const phaseChanged = d.phase !== S.phase;
  S.phase = d.phase;
  if (d.phase === 'answer') {
    if (force || phaseChanged || !['q', 'done'].includes(S.screen)) {
      const i = firstUnanswered();
      i === -1 ? showDone() : showQuestion(i);
    } else if (S.screen === 'done') showDone();
    else if (S.screen === 'q') {
      // the list changed while this question was open: stay on it (with what's typed), or move on if it's gone
      const i = questions().findIndex(q => q.id === S.qid), ids = questions().map(q => q.id + q.text).join('|');
      if (i === -1) { toast(errText('not_yours')); const n = firstUnanswered(); n === -1 ? showDone() : showQuestion(n); }
      else if (ids !== S.ids) showQuestion(i, $('#ans')?.value ?? null);
    }
  } else if (d.phase === 'vote') showVote();
  else if (d.phase === 'reveal') showReveal();
  else if (d.phase === 'final') showFinal();
}

async function refresh(force = false) {
  if (!S.code) return;
  const d = await api('play', { code: S.code, pid: S.pid });
  const changed = !S.data || d.v !== S.data.v;
  // while typing an answer, keep the local copy of answers we just saved
  S.data = d;
  if (S.screen === 'name') { if (changed && JSON.stringify(d.players) !== JSON.stringify(showName._last)) { showName._last = d.players; showName(); } return; }
  if (force || changed) route(force);
}

let poll = null;
function startPolling() { if (!poll) poll = poller(() => refresh().catch(e => { if (e.message === 'bad_code') { leave(); showCode(errText('bad_code')); } }), 2000); }
function leave() { poll?.stop(); poll = null; }

async function saveCurrent() {
  const q = questions().find(x => x.id === S.qid), ta = $('#ans');
  if (!q || !ta) return true;
  const text = ta.value.trim();
  if (text === (answers()[q.id] || '').trim()) return true;
  try {
    await api('answer', {}, { code: S.code, pid: S.pid, qid: q.id, text });
    S.data.answers = { ...answers(), [q.id]: text };
    return true;
  } catch (e) {
    toast(errText(e.message));
    if (['locked', 'not_yours', 'no_question'].includes(e.message)) refresh(true);
    return false;
  }
}

// ---------- events ----------
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target.dataset.form;
  if (S.busy) return;
  S.busy = true;
  try {
    if (f === 'code') {
      const code = $('#code').value.replace(/\D/g, '');
      if (code.length !== 4) { showCode('Party codes are 4 digits.'); return; }
      try {
        S.data = await api('join', { code });
        S.code = code; store.set('code', code);
        showName._last = S.data.players; showName(); startPolling();
      } catch (err) { showCode(errText(err.message)); }
    } else if (f === 'name') {
      const pid = $('#who').value;
      if (!pid) { toast('Pick your name first'); return; }
      S.pid = pid; store.set('pid', pid);
      S.screen = ''; await refresh(true);
    } else if (f === 'answer') {
      if (!$('#ans').value.trim()) return;
      if (!(await saveCurrent())) return;
      const n = questions().length;
      if (S.qi >= n - 1) showDone(); else showQuestion(S.qi + 1);
      window.scrollTo(0, 0);
    }
  } finally { S.busy = false; }
});

document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  if (act === 'switch') { store.set('pid', ''); S.pid = ''; S.phase = ''; S.data.me = null; showName._last = S.data.players; showName(); }
  else if (act === 'change-code') { leave(); store.set('code', ''); store.set('pid', ''); S.code = ''; S.pid = ''; showCode(); }
  else if (act === 'back') { if (await saveCurrent()) showQuestion(S.qi - 1); }
  else if (act === 'all') { if (await saveCurrent()) showDone(); }
  else if (act === 'goto') { showQuestion(+el.dataset.i); window.scrollTo(0, 0); }
  else if (act === 'vote') {
    const l = el.dataset.l;
    try {
      await api('vote', {}, { code: S.code, pid: S.pid, letter: l });
      S.data.round.my_vote = l; showVote();
      if (navigator.vibrate) navigator.vibrate(30);
    } catch (err) { toast(errText(err.message)); refresh(true); }
  }
});

// ---------- start ----------
(async function start() {
  snow(25);
  const urlCode = new URLSearchParams(location.search).get('code');
  if (urlCode) { history.replaceState(null, '', location.pathname); if (urlCode !== store.get('code')) store.set('pid', ''); store.set('code', urlCode); }
  S.code = store.get('code'); S.pid = store.get('pid');
  if (!S.code) return showCode();
  try {
    S.data = await api('play', { code: S.code, pid: S.pid });
    if (S.data.me) route(true); else { showName._last = S.data.players; showName(); }
    startPolling();
  } catch (e) {
    if (e.message === 'bad_code') { store.set('code', ''); store.set('pid', ''); S.code = ''; showCode(); }
    else { showCode(errText(e.message)); }
  }
})();
