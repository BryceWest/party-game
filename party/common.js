// Shared helpers for the player, host and TV pages.
// Folder of the game (…/party/), worked out from where common.js is loaded, so pages in subfolders work too.
const ROOT = new URL('.', document.currentScript.src);
const API = ROOT.href + 'api/';
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get: k => { try { return localStorage.getItem('party_' + k) || ''; } catch { return ''; } },
  set: (k, v) => { try { v ? localStorage.setItem('party_' + k, v) : localStorage.removeItem('party_' + k); } catch {} },
};

const ERR = {
  bad_code: "That party code doesn't match. Check the TV!",
  no_player: "We couldn't find your name. Pick it again.",
  locked: 'Answers are locked – voting has started.',
  not_voting: 'Voting is closed for this one.',
  wrong_password: 'Wrong password.',
  short_password: 'Use at least 4 characters.',
  no_answers: 'Nobody has answered anything yet.',
  game_running: 'Go back to answering first to change this.',
  network: 'No connection – trying again…',
};
const errText = e => ERR[e] || ('Something went wrong (' + e + ').');

async function api(action, params = {}, post = null) {
  const qs = new URLSearchParams({ a: action, ...params }).toString();
  const headers = { 'X-Party': '1' };
  const tok = store.get('host');
  if (tok) headers['X-Host'] = tok;
  let res;
  try {
    res = await fetch(API + '?' + qs, post ? { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(post) } : { headers, cache: 'no-store' });
  } catch { throw new Error('network'); }
  let data = null;
  try { data = await res.json(); } catch { throw new Error('server'); }
  if (data && data.error) throw new Error(data.error);
  return data;
}

function toast(msg) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2600);
}

/** Poll fn every ms; fn returns a promise. Never overlaps. */
function poller(fn, ms) {
  let stop = false, timer;
  const tick = async () => { if (stop) return; try { await fn(); } catch (e) { console.warn(e); } timer = setTimeout(tick, ms); };
  tick();
  return { now() { clearTimeout(timer); tick(); }, stop() { stop = true; clearTimeout(timer); } };
}

function joinUrl() {
  return ROOT.host + ROOT.pathname.replace(/\/$/, '');
}

function snow(n = 40) {
  const box = document.createElement('div'); box.className = 'snow'; box.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < n; i++) {
    const f = document.createElement('i');
    f.style.left = Math.random() * 100 + '%';
    f.style.animationDuration = 6 + Math.random() * 10 + 's';
    f.style.animationDelay = -Math.random() * 16 + 's';
    f.style.opacity = 0.3 + Math.random() * 0.6;
    f.style.fontSize = 8 + Math.random() * 14 + 'px';
    f.textContent = '❄';
    box.appendChild(f);
  }
  document.body.prepend(box);
}

// Theme: ?theme=grinch (preview). Remembered on this device.
(function () {
  const t = new URLSearchParams(location.search).get('theme');
  if (t !== null) store.set('theme', t === 'classic' ? '' : t);
  const th = store.get('theme');
  if (th) document.body.classList.add('theme-' + th);
  if (th === 'grinch') {
    window.EMOJI = { tree: '💚', santa: '🎅', gift: '🎁', sign: 'Merry Grinchmas!' };
  }
})();
