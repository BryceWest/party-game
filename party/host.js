// Host phone: password, questions, players and every game button.
const app = $('#app');
const H = { d: null, qEdit: null, pEdit: null, qDirty: false, pDirty: false, busy: false };
const COLORS = getComputedStyle(document.documentElement).getPropertyValue('--letters').split(',').map(s => s.trim());
const colorOf = l => COLORS[(l.charCodeAt(0) - 65) % COLORS.length];
const PHASE = { answer: 'Answering', vote: 'Voting', reveal: 'Results', final: 'Final scores' };

function hero(sub) { return `<div class="hero"><div class="tree">🎅</div><h1 class="festive">Party Host</h1><div class="sub">${sub}</div></div>`; }

async function start() {
  snow(15);
  let st;
  try { st = await api('host_status'); } catch (e) { app.innerHTML = hero('Cannot reach the server') + `<div class="card">${esc(errText(e.message))}</div>`; return; }
  if (!st.has_password) return showSetup();
  if (!st.signed_in) return showLogin();
  showMain();
}

function showSetup() {
  app.innerHTML = hero('First time here – choose the host password') + `
    <form class="card stack" data-form="setup">
      <label for="pw">Host password</label>
      <input id="pw" type="password" autocomplete="new-password">
      <label for="pw2">Type it again</label>
      <input id="pw2" type="password" autocomplete="new-password">
      <button class="btn block big">Save password</button>
    </form>`;
}
function showLogin(err = '') {
  app.innerHTML = hero('Sign in to run the game') + `
    <form class="card stack" data-form="login">
      <label for="pw">Host password</label>
      <input id="pw" type="password" autocomplete="current-password">
      ${err ? `<div class="pill red">${esc(err)}</div>` : ''}
      <button class="btn block big">Sign in</button>
    </form>`;
  $('#pw').focus();
}

function showMain() {
  app.innerHTML = `
    <div class="hero" style="padding-bottom:4px"><h1 class="festive" style="font-size:1.9rem">Party Host 🎅</h1></div>
    <div id="control"></div>
    <div id="split" class="split" aria-live="polite"></div>
    <div class="card" id="qcard"></div>
    <div class="card" id="pcard"></div>
    <div class="card" id="settings"></div>`;
  poller(load, 2000);
}

async function load(force = false) {
  let d;
  try { d = await api('host'); }
  catch (e) { if (e.message === 'host_only') { store.set('host', ''); return showLogin(); } throw e; }
  if (!force && H.d && d.v === H.d.v) return;
  H.d = d;
  renderControl();
  const locked = d.phase !== 'answer';
  if (!H.qDirty || locked) { H.qEdit = d.questions.map(q => ({ ...q })); H.qDirty = false; if (!$('#qcard').contains(document.activeElement)) renderList('q'); }
  if (!H.pDirty || locked) { H.pEdit = d.players.map(p => ({ id: p.id, name: p.name })); H.pDirty = false; if (!$('#pcard').contains(document.activeElement)) renderList('p'); }
  renderSplit();
  renderSettings();
}

/** Live "questions each" line. Counts the lists as they are being edited, before Save (same math as deal() in api/deal.php). */
function renderSplit() {
  if (!H.qEdit || !H.pEdit) return; // still loading
  const box = $('#split'), max = H.d.max_per_question;
  box.hidden = H.d.phase !== 'answer';
  const nq = H.qEdit.filter(q => q.text.trim()).length;
  const np = new Set(H.pEdit.map(p => p.name.trim().toLowerCase()).filter(Boolean)).size;
  const s = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  let main, sub = `${s(nq, 'question')} · ${s(np, 'player')}`;
  if (!nq || !np) main = `Add ${[!nq && 'questions', !np && 'players'].filter(Boolean).join(' and ')} to see the split`;
  else {
    const each = Math.min(nq, Math.floor(nq * max / np)), total = each ? each * np : nq * max;
    const lo = Math.floor(total / nq), hi = Math.ceil(total / nq);
    main = each ? `Each player answers <b>${s(each, 'question')}</b>` : `Only <b>${total} of ${np}</b> players get a question. Add more questions.`;
    sub += ` · ${lo === hi ? hi : lo + ' or ' + hi} ${hi === 1 ? 'person' : 'people'} per question`;
  }
  box.innerHTML = `<div>${main}</div><small>${sub}${H.qDirty || H.pDirty ? ' · <b>not saved yet</b>' : ''}</small>`;
}

function renderControl() {
  const d = H.d, r = d.round, nq = d.questions.length;
  let body = '';
  if (d.phase === 'answer') {
    const done = d.players.filter(p => p.assigned && p.answered >= p.assigned).length;
    body = `
      <h2>Players are answering</h2>
      <p class="muted">${done} of ${d.players.length} finished their questions.</p>
      <ul class="people">${d.players.map(p => `<li><span>${esc(p.name)}</span><span class="pill ${p.answered >= p.assigned && p.assigned ? '' : 'gold'}">${p.answered}/${p.assigned}${p.answered >= p.assigned && p.assigned ? ' ✓' : ''}</span></li>`).join('') || '<li class="muted">Add players below.</li>'}</ul>
      <button class="btn block big green" style="margin-top:14px" data-act="start_voting" ${d.votable ? '' : 'disabled'}>Start voting</button>
      <p class="muted center" style="font-size:13px;margin-bottom:0">${d.votable ? `${d.votable} question${d.votable === 1 ? '' : 's'} have answers to vote on. Answers lock when voting starts.` : 'Voting can start once someone has answered.'}</p>`;
  } else if (d.phase === 'vote' && r) {
    body = `
      <div class="qnum">Question ${r.num} of ${r.total}</div>
      <div class="qtext" style="font-size:1.15rem">${esc(r.question)}</div>
      <p><span class="pill gold">${r.votes_in} of ${r.voters} votes in</span></p>
      <p class="muted" style="font-size:14px">${r.voted.length ? 'Voted: ' + r.voted.map(esc).join(', ') : 'Nobody has voted yet.'}</p>
      <button class="btn block big" data-act="close_votes">All answers are in</button>`;
  } else if (d.phase === 'reveal' && r) {
    const rows = [...r.options].sort((a, b) => b.votes - a.votes);
    body = `
      <div class="qnum">Results · Question ${r.num} of ${r.total}</div>
      <div class="qtext" style="font-size:1.15rem">${esc(r.question)}</div>
      ${rows.map(o => `<div class="result-row"><span class="l" style="--c:${colorOf(o.letter)}">${esc(o.letter)}</span><div class="grow"><b>${esc(o.name)}</b><div class="muted" style="font-size:14px">${esc(o.text)}</div></div><span>${o.votes} vote${o.votes === 1 ? '' : 's'}</span>${o.points ? `<span class="pill gold">+${o.points}</span>` : ''}</div>`).join('')}
      <button class="btn block big green" style="margin-top:14px" data-act="next">${r.last ? 'Show final scores' : 'Next question'}</button>
      <div class="center"><button class="link" data-act="reopen_votes">Oops – reopen voting on this question</button></div>`;
  } else if (d.phase === 'final') {
    body = `<h2>🏆 Final scores</h2>
      ${d.standings.map(s => `<div class="result-row"><b style="width:28px">${s.place}.</b><span class="grow">${esc(s.name)}</span><span class="pill gold">${s.points} pts</span></div>`).join('')}
      <p class="muted" style="font-size:13px">To play again, use "Back to answering" or "Clear all answers" in Settings below.</p>`;
  }
  $('#control').innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;margin-bottom:10px"><span class="phase-tag">${PHASE[d.phase]}</span><span class="muted">Code <b style="color:var(--red);letter-spacing:2px">${esc(d.code)}</b></span></div>${body}</div>`;
}

function renderList(kind) {
  const isQ = kind === 'q', list = isQ ? H.qEdit : H.pEdit, locked = H.d.phase !== 'answer';
  const box = $(isQ ? '#qcard' : '#pcard'), dirty = isQ ? H.qDirty : H.pDirty;
  renderSplit();
  box.innerHTML = `
    <details ${H['open_' + kind] ? 'open' : ''} data-kind="${kind}">
      <summary>${isQ ? 'Questions' : 'Players'} (${list.length})</summary>
      ${locked ? `<p class="muted" style="font-size:14px">Locked while the game is running. Use "Back to answering" in Settings to change it.</p>` : ''}
      <div class="edit-list" style="margin-top:10px">
        ${list.map((x, i) => `<div class="item">
          <input type="text" data-kind="${kind}" data-i="${i}" value="${esc(isQ ? x.text : x.name)}" maxlength="${isQ ? 200 : 40}" ${locked ? 'disabled' : ''} placeholder="${isQ ? 'Question' : 'Name'}">
          ${locked ? '' : `${isQ ? `<button class="icon-btn" data-act="up" data-kind="${kind}" data-i="${i}" title="Move up">↑</button>` : ''}<button class="icon-btn del" data-act="del" data-kind="${kind}" data-i="${i}" title="Remove">✕</button>`}
        </div>`).join('')}
      </div>
      ${locked ? '' : `<div class="row">
        <button class="btn small ghost" data-act="add" data-kind="${kind}">+ Add ${isQ ? 'question' : 'player'}</button>
        <span class="grow"></span>
        <button class="btn small green" data-act="save" data-kind="${kind}" ${dirty ? '' : 'disabled'}>Save</button>
      </div>`}
      ${isQ && !locked ? '<p class="muted" style="font-size:13px;margin-bottom:0">Questions are split evenly and at random, with at most 9 players on each. Changing the list deals them again. Removing a question also removes its answers from the game.</p>' : ''}
      ${!isQ && !locked ? '<p class="muted" style="font-size:13px;margin-bottom:0">Players pick their name from this list on their phone. Adding or removing someone after people start answering re-splits the questions, so finish this list first.</p>' : ''}
    </details>`;
}

function renderSettings() {
  const d = H.d, tv = ROOT.href + 'tv';
  if ($('#settings').contains(document.activeElement)) return;
  $('#settings').innerHTML = `
    <details ${H.open_s ? 'open' : ''} data-kind="s">
      <summary>Settings</summary>
      <div class="stack" style="margin-top:10px">
        <div><b>TV screen:</b> open <a href="${esc(tv)}" target="_blank">${esc(tv.replace(/^https?:\/\//, ''))}</a> on the laptop. Sign in there once with the host password.</div>
        <div class="row"><span class="grow">Party code: <b style="letter-spacing:2px">${esc(d.code)}</b></span><button class="btn small ghost" data-act="new_code">New code</button></div>
        <div class="row"><input type="text" id="title" class="grow" value="${esc(d.title)}" maxlength="60" style="padding:10px 12px;font-size:16px"><button class="btn small ghost" data-act="title">Rename</button></div>
        <div class="row"><input type="password" id="newpw" class="grow" placeholder="New host password" autocomplete="new-password" style="padding:10px 12px;font-size:16px"><button class="btn small ghost" data-act="password">Change</button></div>
        <hr style="border:0;border-top:1px solid var(--line);width:100%">
        <button class="btn small danger" data-act="back_to_answering">Back to answering (keeps answers, clears votes)</button>
        <button class="btn small danger" data-act="clear_answers">Clear all answers and votes</button>
        <button class="btn small ghost" data-act="signout">Sign out on this phone</button>
        <div class="muted" style="font-size:12px">Version ${esc(d.version)}</div>
      </div>
    </details>`;
}

async function doIt(action, extra = {}) {
  if (H.busy) return;
  H.busy = true;
  try { await api('host_do', {}, { do: action, ...extra }); await load(true); return true; }
  catch (e) { toast(errText(e.message)); return false; }
  finally { H.busy = false; }
}

const CONFIRM = {
  start_voting: 'Start voting? Answers lock and the TV moves to the first question.',
  back_to_answering: 'Go back to answering? All votes and scores are cleared. Answers are kept.',
  clear_answers: 'Clear ALL answers and votes? This cannot be undone.',
  new_code: 'Make a new party code? Phones already playing will need the new code.',
};

document.addEventListener('toggle', e => { const k = e.target.dataset?.kind; if (k) H['open_' + k] = e.target.open; }, true);

document.addEventListener('input', e => {
  const el = e.target, k = el.dataset.kind;
  if (k !== 'q' && k !== 'p') return;
  const list = k === 'q' ? H.qEdit : H.pEdit;
  list[+el.dataset.i][k === 'q' ? 'text' : 'name'] = el.value;
  H[k + 'Dirty'] = true;
  const save = $(`[data-act=save][data-kind=${k}]`); if (save) save.disabled = false;
  renderSplit();
});

document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act, k = el.dataset.kind, i = +el.dataset.i;
  const list = k === 'q' ? H.qEdit : H.pEdit;
  if (act === 'add') {
    list.push(k === 'q' ? { id: '', text: '' } : { id: '', name: '' });
    H[k + 'Dirty'] = true; renderList(k);
    const inputs = document.querySelectorAll(`input[data-kind=${k}]`); inputs[inputs.length - 1]?.focus();
  } else if (act === 'del') {
    const name = k === 'q' ? list[i].text : list[i].name;
    if (list[i].id && !confirm(`Remove "${name || 'this'}"?${k === 'p' ? ' Their answers will not be in the game.' : ' Its answers will not be in the game.'}`)) return;
    list.splice(i, 1); H[k + 'Dirty'] = true; renderList(k);
  } else if (act === 'up') {
    if (i > 0) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; H.qDirty = true; renderList('q'); }
  } else if (act === 'save') {
    const ok = await (k === 'q' ? doIt('questions', { questions: H.qEdit }) : doIt('players', { players: H.pEdit }));
    if (ok) { H[k + 'Dirty'] = false; await load(true); renderList(k); toast('Saved'); }
  } else if (act === 'title') {
    if (await doIt('title', { title: $('#title').value })) toast('Renamed');
  } else if (act === 'password') {
    const pw = $('#newpw').value;
    if (await doIt('password', { password: pw })) toast('Password changed. Other devices are signed out.');
  } else if (act === 'signout') {
    store.set('host', ''); location.reload();
  } else if (['start_voting', 'close_votes', 'next', 'reopen_votes', 'back_to_answering', 'clear_answers', 'new_code'].includes(act)) {
    if (CONFIRM[act] && !confirm(CONFIRM[act])) return;
    await doIt(act);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
});

document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target.dataset.form, pw = $('#pw').value;
  try {
    if (f === 'setup') {
      if (pw !== $('#pw2').value) return toast("The passwords don't match");
      const r = await api('host_setup', {}, { password: pw });
      store.set('host', r.token); showMain();
    } else if (f === 'login') {
      const r = await api('host_login', {}, { password: pw });
      store.set('host', r.token); showMain();
    }
  } catch (err) { f === 'login' ? showLogin(errText(err.message)) : toast(errText(err.message)); }
});

start();
