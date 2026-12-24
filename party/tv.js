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


// Every answer gets the same size box: up to 3 stacked, 4–6 in two columns, more in three (9 = 3 × 3).
function gridStyle(n) {
  const cols = n <= 3 ? 1 : n <= 6 ? 2 : n <= 12 ? 3 : 4;
  return `--cols:${cols};--rows:${Math.ceil(n / cols)};--fs:${cols === 1 ? 4.4 : cols === 2 ? 3.8 : 3.4}vh`;
}
/** Centers a last row that isn't full (the grid has two tracks per column). */
function tileStyle(i, n) {
  const cols = n <= 3 ? 1 : n <= 6 ? 2 : n <= 12 ? 3 : 4, left = n % cols;
  return left && i === n - left ? `grid-column:${cols - left + 1} / span 2;` : '';
}

/** Shrink text until it fits: each answer inside its own box, and long player lists on the screen. */
function fit() {
  const q = $('.tv-q');
  if (q) { q.style.fontSize = ''; shrink(q, () => q.offsetHeight > innerHeight * 0.19); }
  for (const el of document.querySelectorAll('.tv-ans')) {
    const t = $('.txt', el), css = getComputedStyle(el);
    el.style.fontSize = '';
    shrink(el, () => t.offsetHeight > el.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom));
  }
  for (const b of [$('.board'), $('.tv-players')]) if (b) {
    let k = 1; b.style.setProperty('--k', k);
    while (b.scrollHeight > b.clientHeight + 1 && k > 0.3) b.style.setProperty('--k', k *= 0.95);
  }
}
function shrink(el, tooBig) {
  let px = parseFloat(getComputedStyle(el).fontSize);
  while (tooBig() && px > 8) el.style.fontSize = (px *= 0.95) + 'px';
}
addEventListener('resize', fit);
document.fonts?.ready.then(fit);

function render() {
  const d = T.d, r = d.round;
  const key = d.phase + ':' + (r ? r.num : '') + ':' + (d.phase === 'answer' ? d.code + d.players.map(p => p.id + p.name).join() + d.title : '');
  const same = key === T.key;
  T.key = key;
  if (d.phase === 'answer') return same ? updateLobby() : lobby();
  if (d.phase === 'vote' && r) return same ? ($('#foot').innerHTML = voteFoot(r)) : (vote(r), fit());
  if (d.phase === 'reveal' && r) return same ? null : (reveal(r), fit());
  if (d.phase === 'final') return same ? null : (final(), fit());
}

function lobby() {
  const d = T.d, url = joinUrl();
  app.innerHTML = `<div class="tv-screen">
    <h1 class="tv-title festive">🎄 ${esc(d.title)} 🎄</h1>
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
  const d = T.d;
  $('#players').innerHTML = d.players.map(p => {
    const done = p.assigned && p.answered >= p.assigned;
    return `<div class="tv-player ${done ? 'done' : ''}">${done ? '✅ ' : ''}${esc(p.name)}<div class="progress"><i style="width:${p.assigned ? (p.answered / p.assigned) * 100 : 0}%"></i></div></div>`;
  }).join('');
  fit();
  const fin = d.players.filter(p => p.assigned && p.answered >= p.assigned).length;
  $('#foot').innerHTML = d.players.length ? `<b>${fin}</b> of <b>${d.players.length}</b> players have answered all their questions` : 'Waiting for the host to add players…';
}

function voteFoot(r) { return `<b>${r.votes_in}</b> of <b>${r.voters}</b> votes in · Vote on your phone!`; }

function vote(r) {
  app.innerHTML = `<div class="tv-screen">
    <h1 class="tv-title festive">Vote for your favorite!</h1>
    <div class="tv-sub">Question ${r.num} of ${r.total}</div>
    <div class="tv-q">${esc(r.question)}</div>
    <div class="tv-grid" style="${gridStyle(r.options.length)}">
      ${r.options.map((o, i) => `<div class="tv-ans" style="${tileStyle(i, r.options.length)}--c:${colorOf(o.letter)};animation-delay:${i * 0.12}s"><span class="l">${esc(o.letter)}</span><span class="txt">${esc(o.text)}</span></div>`).join('')}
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
    <div class="tv-q">${esc(r.question)}</div>
    <div class="tv-grid" style="${gridStyle(rows.length)}">
      ${rows.map((o, i) => `<div class="tv-ans ${o.points === 3 ? 'win' : ''}" style="${tileStyle(i, rows.length)}--c:${colorOf(o.letter)};animation-delay:${(rows.length - i) * 0.25}s">
        <span class="l">${esc(o.letter)}</span>
        <div class="txt">${esc(o.text)}<div class="who">— ${esc(o.name)}</div></div>
        <div class="votes"><b>${o.votes}</b>vote${o.votes === 1 ? '' : 's'}</div>
        ${o.points ? `<span class="pts" style="animation-delay:${(rows.length - i) * 0.25 + 0.4}s">+${o.points}</span>` : ''}
      </div>`).join('')}
    </div>
    <div class="tv-foot">${top.length ? 'Leaders: ' + top.map(s => `<b>${esc(s.name)}</b> ${s.points}`).join(' · ') : ''}</div>
  </div>`;
}

function final() {
  const s = T.d.standings;
  app.innerHTML = `<div class="tv-screen">
    <h1 class="tv-title festive" style="font-size:8vh">🏆 Final Scores 🏆</h1>
    <div class="board ${s.length > 10 ? 'two' : ''}" style="--rows:${Math.ceil(s.length / 2)}">${s.map((x, i) => `<div class="r ${x.place <= 3 && x.points > 0 ? 'top' + x.place : ''}" style="animation-delay:${(s.length - i) * 0.35}s"><span class="p">${x.place}</span><span class="n">${esc(x.name)}</span><span class="s">${x.points}</span></div>`).join('')}</div>
    <div class="tv-foot">Merry Christmas! 🎅</div>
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
if (!store.get('host')) showLogin(); else poll = poller(load, 1500);
