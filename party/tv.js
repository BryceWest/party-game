// TV screen (laptop mirrored to the TV). Display only – every button lives on the host's phone.
const app = $('#app');
const T = { d: null, key: '' };
const COLORS = getComputedStyle(document.documentElement).getPropertyValue('--letters').split(',').map(s => s.trim());
const colorOf = l => COLORS[(l.charCodeAt(0) - 65) % COLORS.length];

function showLogin(err = '') {
  app.innerHTML = `<form class="card stack tv-login" data-form="login">
    <h2>📺 TV screen</h2>
    <p class="muted">Sign in once with the host password. After that, this screen only shows the game.</p>
    <input id="pw" type="password" placeholder="Host password" autocomplete="current-password">
    ${err ? `<div class="pill red">${esc(err)}</div>` : ''}
    <button class="btn block big">Show the game</button>
    <p class="muted" style="font-size:13px;margin:0">Tip: press F11 (or Ctrl+Cmd+F on a Mac) for full screen.</p>
  </form>`;
  $('#pw').focus();
}


function gridStyle(opts) {
  const n = opts.length, long = Math.max(0, ...opts.map(o => (o.text || '').length));
  const cols = n <= 3 ? 1 : n <= 8 ? 2 : 3;
  const rows = Math.ceil(n / cols);
  let fs = rows <= 2 ? 4.2 : rows <= 3 ? 3.6 : rows <= 4 ? 3 : 2.4;
  if (long > 120) fs *= 0.8;
  return `--cols:${cols};--fs:${fs.toFixed(2)}vh`;
}

// Shrink text until everything fits on screen (many players / long answers).
function fit() {
  const g = $('.tv-grid');
  if (g) { let fs = parseFloat(g.style.getPropertyValue('--fs')) || 3.4; for (let i = 0; i < 30 && g.scrollHeight > g.clientHeight + 1 && fs > 1.3; i++) { fs *= 0.92; g.style.setProperty('--fs', fs.toFixed(2) + 'vh'); } }
  for (const b of [$('.board'), $('.tv-players')]) if (b) { let k = 1; b.style.setProperty('--k', 1); for (let i = 0; i < 30 && b.scrollHeight > b.clientHeight + 1 && k > 0.3; i++) { k *= 0.92; b.style.setProperty('--k', k.toFixed(3)); } }
}
addEventListener('resize', () => { T.key = ''; if (T.d) render(); });

function render() {
  const d = T.d, r = d.round;
  const key = d.phase + ':' + (r ? r.num : '') + ':' + (d.phase === 'answer' ? d.code + d.players.map(p => p.id + p.name).join() + d.title : '');
  const same = key === T.key;
  T.key = key;
  if (d.phase === 'answer') return same ? updateLobby() : lobby();
  if (d.phase === 'vote' && r) { if (same) $('#foot').innerHTML = voteFoot(r); else { vote(r); fit(); } return; }
  if (d.phase === 'reveal' && r) { if (!same) { reveal(r); fit(); } return; }
  if (d.phase === 'final' && !same) { final(); fit(); }
  if (d.phase !== 'final') Celebrate.stop();
}

function lobby() {
  const d = T.d, url = joinUrl();
  app.innerHTML = `<div class="tv-screen">
    <h1 class="tv-title festive">${window.EMOJI?.tree || '🎄'} ${esc(d.title)} ${window.EMOJI?.tree || '🎄'}</h1>
    <div class="tv-sub">Grab your phone and answer the questions!</div>
    <div class="join">
      <div class="box"><div class="url">${esc(url)}</div><div class="muted" style="font-size:2.6vh;margin-top:1vh">Party code</div><div class="code">${esc(d.code)}</div></div>
    </div>
    <div class="tv-players" id="players"></div>
    <div class="tv-foot" id="foot"></div>
  </div>`;
  updateLobby();
}
function updateLobby() {
  const d = T.d, nq = d.questions;
  $('#players').innerHTML = d.players.map(p => {
    const done = nq && p.answered >= nq;
    return `<div class="tv-player ${done ? 'done' : ''}">${done ? '✅ ' : ''}${esc(p.name)}<div class="progress"><i style="width:${nq ? (p.answered / nq) * 100 : 0}%"></i></div></div>`;
  }).join('');
  const fin = d.players.filter(p => nq && p.answered >= nq).length;
  fit();
  $('#foot').innerHTML = d.players.length ? `<b>${fin}</b> of <b>${d.players.length}</b> players have answered all ${nq} questions` : 'Waiting for the host to add players…';
}

function voteFoot(r) { return `<b>${r.votes_in}</b> of <b>${r.voters}</b> votes in · Vote on your phone!`; }

function vote(r) {
  app.innerHTML = `<div class="tv-screen">
    <h1 class="tv-title festive">Vote for your favorite!</h1>
    <div class="tv-sub">Question ${r.num} of ${r.total}</div>
    <div class="tv-q">${esc(r.question)}</div>
    <div class="tv-grid" style="${gridStyle(r.options)}">
      ${r.options.map((o, i) => `<div class="tv-ans" style="--c:${colorOf(o.letter)};animation-delay:${i * 0.12}s"><span class="l">${esc(o.letter)}</span><span class="txt">${esc(o.text)}</span></div>`).join('')}
    </div>
    <div class="tv-foot" id="foot">${voteFoot(r)}</div>
  </div>`;
}

function reveal(r) {
  const rows = [...r.options].sort((a, b) => b.votes - a.votes || a.letter.localeCompare(b.letter));
  const top = T.d.standings.slice(0, 3).filter(s => s.points > 0);
  app.innerHTML = `<div class="tv-screen">
    <h1 class="tv-title festive">The results are in!</h1>
    <div class="tv-sub">Question ${r.num} of ${r.total}</div>
    <div class="tv-q" style="font-size:4vh">${esc(r.question)}</div>
    <div class="tv-grid" style="${gridStyle(rows)}">
      ${rows.map((o, i) => `<div class="tv-ans ${o.points === 3 ? 'win' : ''}" style="--c:${colorOf(o.letter)};animation-delay:${(rows.length - i) * 0.25}s">
        <span class="l">${esc(o.letter)}</span>
        <div class="txt">${esc(o.text)}<div class="who">— ${esc(o.name)}</div></div>
        <div class="votes"><b>${o.votes}</b>vote${o.votes === 1 ? '' : 's'}</div>
        ${o.points ? `<span class="pts" style="animation-delay:${(rows.length - i) * 0.25 + 0.4}s">+${o.points}</span>` : ''}
      </div>`).join('')}
    </div>
    <div class="tv-foot">${top.length ? 'Leaders: ' + top.map(s => `<b>${esc(s.name)}</b> ${s.points}`).join(' · ') : ''}</div>
  </div>`;
}

function winnersLine(s) {
  const w = s.filter(x => x.place === 1 && x.points > 0).map(x => x.name);
  if (!w.length) return '';
  const names = w.length === 1 ? w[0] : w.slice(0, -1).join(', ') + ' & ' + w[w.length - 1];
  return { names, verb: w.length === 1 ? 'is' : 'are', title: w.length === 1 ? 'Who-ville Cheermeister' : 'Who-ville Cheermeisters' };
}

function final() {
  const w = winnersLine(T.d.standings);
  Celebrate.fireworks(30);
  Celebrate.music(2);
  if (!w) return finalBoard();
  app.innerHTML = `<div class="tv-screen cheer">
    <div class="cheer-trophy">🏆</div>
    <div class="cheer-names festive">${esc(w.names)}</div>
    <div class="cheer-line">${w.verb} this year's</div>
    <div class="cheer-title festive">${w.title}!</div>
  </div>`;
  clearTimeout(final._t);
  final._t = setTimeout(() => { if (T.d?.phase === 'final') { finalBoard(); fit(); } }, 11000);
}

function finalBoard() {
  const s = T.d.standings, w = winnersLine(s);
  app.innerHTML = `<div class="tv-screen">
    <h1 class="tv-title festive" style="font-size:7vh">🏆 Final Scores 🏆</h1>
    ${w ? `<div class="tv-sub" style="font-size:3.2vh">${esc(w.names)} ${w.verb} this year's <b>${w.title}</b>!</div>` : ''}
    <div class="board">${s.map((x, i) => `<div class="r ${x.place <= 3 && x.points > 0 ? 'top' + x.place : ''}" style="animation-delay:${(s.length - i) * 0.35}s"><span class="p">${x.place}</span><span class="n">${esc(x.name)}</span><span class="s">${x.points}</span></div>`).join('')}</div>
    <div class="tv-foot">${window.EMOJI?.sign || 'Merry Christmas! 🎅'}</div>
  </div>`;
  confetti();
}

function confetti() {
  const box = document.createElement('div'); box.className = 'confetti';
  const cols = ['#d62839', '#f6c453', '#1f7a4d', '#fff', '#2563eb'];
  for (let i = 0; i < 120; i++) {
    const c = document.createElement('i');
    c.style.left = Math.random() * 100 + '%';
    c.style.background = cols[i % cols.length];
    c.style.animationDuration = 3 + Math.random() * 4 + 's';
    c.style.animationDelay = Math.random() * 3 + 's';
    box.appendChild(c);
  }
  app.appendChild(box);
}

async function load() {
  let d;
  try { d = await api('tv'); }
  catch (e) { if (e.message === 'host_only') { store.set('host', ''); poll?.stop(); poll = null; return showLogin(); } throw e; }
  if (T.d && d.v === T.d.v) return;
  T.d = d; render();
}

let poll = null;
document.addEventListener('submit', async e => {
  e.preventDefault();
  try {
    const r = await api('host_login', {}, { password: $('#pw').value });
    store.set('host', r.token); T.key = ''; T.d = null;
    poll = poller(load, 1500);
  } catch (err) { showLogin(errText(err.message)); }
});

snow(45);
Celebrate.soundChip();
if (!store.get('host')) showLogin(); else poll = poller(load, 1500);
