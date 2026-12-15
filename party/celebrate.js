// End-of-game celebration for the TV: canvas fireworks + an upbeat synthesized "Jingle Bells" (public-domain tune).
// Browsers only play sound after someone clicks the page once, so the TV shows a small "turn on sound" chip until then.
const Celebrate = (() => {
  let ctx = null, canvas = null, raf = 0, rockets = [], sparks = [], until = 0, launchTimer = 0, playing = null;

  // ---------- sound unlock ----------
  function audio() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function soundChip() {
    if (document.getElementById('sound-chip')) return;
    const b = document.createElement('button');
    b.id = 'sound-chip'; b.textContent = '🔊 Click once to turn on sound';
    document.body.appendChild(b);
    const on = () => { audio(); b.remove(); removeEventListener('pointerdown', on); removeEventListener('keydown', on); };
    addEventListener('pointerdown', on); addEventListener('keydown', on);
  }

  // ---------- music ----------
  const N = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, C3: 130.81, F3: 174.61, G3: 196, E3: 164.81, D3: 146.83 };
  // Jingle Bells chorus (James Lord Pierpont, 1857 – public domain). [note, beats]
  const MELODY = [
    ['E5',1],['E5',1],['E5',2], ['E5',1],['E5',1],['E5',2], ['E5',1],['G5',1],['C5',1.5],['D5',.5], ['E5',4],
    ['F5',1],['F5',1],['F5',1.5],['F5',.5], ['F5',1],['E5',1],['E5',1],['E5',.5],['E5',.5], ['E5',1],['D5',1],['D5',1],['E5',1], ['D5',2],['G5',2],
    ['E5',1],['E5',1],['E5',2], ['E5',1],['E5',1],['E5',2], ['E5',1],['G5',1],['C5',1.5],['D5',.5], ['E5',4],
    ['F5',1],['F5',1],['F5',1.5],['F5',.5], ['F5',1],['E5',1],['E5',1],['E5',.5],['E5',.5], ['G5',1],['G5',1],['F5',1],['D5',1], ['C5',4],
  ];
  const BASS = ['C3','G3','C3','G3','C3','G3','C3','G3','F3','C3','C3','G3','D3','G3','G3','D3', 'C3','G3','C3','G3','C3','G3','C3','G3','F3','C3','C3','G3','G3','D3','C3','G3'];

  function out(a) { // shared master: gentle compressor so nothing distorts
    if (!a._master) {
      const c = a.createDynamicsCompressor(), g = a.createGain();
      c.threshold.value = -14; c.ratio.value = 6; c.attack.value = 0.003; c.release.value = 0.15; g.gain.value = 0.9;
      c.connect(g).connect(a.destination); a._master = c;
    }
    return a._master;
  }
  function tone(a, f, t, dur, type, vol) {
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(out(a)); o.start(t); o.stop(t + dur + 0.05);
  }
  function bell(a, t, vol) { // sleigh-bell jingle: short burst of filtered noise
    const len = 0.12, buf = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const s = a.createBufferSource(), hp = a.createBiquadFilter(), g = a.createGain();
    s.buffer = buf; hp.type = 'highpass'; hp.frequency.value = 6000; g.gain.value = vol;
    s.connect(hp).connect(g).connect(out(a)); s.start(t);
  }
  function kick(a, t, vol) {
    const o = a.createOscillator(), g = a.createGain();
    o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g).connect(out(a)); o.start(t); o.stop(t + 0.2);
  }
  function clap(a, t, vol) {
    const len = 0.15, buf = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4);
    const s = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain();
    s.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.8; g.gain.value = vol;
    s.connect(bp).connect(g).connect(out(a)); s.start(t);
  }
  // Peppy arrangement: fast tempo, bouncy short melody notes with a sparkly octave on top,
  // walking octave bass, kick + handclaps, sleigh bells on every eighth, and a key change up for the second time through.
  function music(loops = 2, offline = null) {
    const a = offline || audio();
    if (!offline && (!a || a.state !== 'running')) { soundChip(); return; }
    if (playing && !offline) return;
    const beat = 60 / 200;
    let t = a.currentTime + 0.15;
    for (let l = 0; l < loops; l++) {
      const k = Math.pow(2, (l * 2) / 12); // up a whole step each time through
      let mt = t;
      for (const [n, b] of MELODY) {
        const f = N[n] * k, len = b <= 1 ? b * beat * 0.55 : b * beat * 0.85; // short and bouncy
        tone(a, f, mt, len, 'square', 0.065);
        tone(a, f * 2, mt, Math.min(len, beat * 0.4), 'triangle', 0.045);
        if (b >= 2) tone(a, f * 2, mt + b * beat / 2, beat * 0.3, 'triangle', 0.035); // little sparkle on long notes
        mt += b * beat;
      }
      const beats = MELODY.reduce((s, x) => s + x[1], 0);
      for (let i = 0; i < beats; i++) {
        const bt = t + i * beat, root = N[BASS[Math.floor(i / 2) % BASS.length]] * k;
        tone(a, i % 2 ? root * 2 : root, bt, beat * 0.45, 'triangle', 0.2);          // octave-jumping bass
        tone(a, root * 1.5, bt + beat / 2, beat * 0.3, 'triangle', 0.07);          // off-beat bounce
        kick(a, bt, i % 2 ? 0.35 : 0.6);
        if (i % 2) clap(a, bt, 0.45);
        bell(a, bt, 0.24); bell(a, bt + beat / 2, 0.16);
      }
      t += beats * beat;
    }
    if (!offline) playing = setTimeout(() => { playing = null; }, (t - a.currentTime) * 1000);
    return t;
  }

  // ---------- fireworks ----------
  const COLS = ['#ff3b3b', '#ffd23f', '#7dff5a', '#3bd4ff', '#ff7ad9', '#ffffff', '#ff9a2e'];
  function launch() {
    const w = canvas.width, h = canvas.height;
    rockets.push({ x: w * (0.15 + Math.random() * 0.7), y: h, vx: (Math.random() - 0.5) * 2, vy: -Math.sqrt(2 * (h / 9000) * h * (0.45 + Math.random() * 0.35)), c: COLS[Math.floor(Math.random() * COLS.length)] });
  }
  function burst(r) {
    const n = 70 + Math.floor(Math.random() * 40), c2 = COLS[Math.floor(Math.random() * COLS.length)], sp = canvas.height / 190;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2, v = sp * (0.5 + Math.random() * 0.7);
      sparks.push({ x: r.x, y: r.y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, life: 1, c: i % 3 ? r.c : c2 });
    }
  }
  function frame() {
    const g = canvas.getContext('2d');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 0, canvas.width, canvas.height);
    g.globalCompositeOperation = 'lighter';
    rockets = rockets.filter(r => {
      r.x += r.vx; r.y += r.vy; r.vy += canvas.height / 9000;
      g.fillStyle = r.c; g.beginPath(); g.arc(r.x, r.y, 3, 0, 7); g.fill();
      if (r.vy >= -1) { burst(r); return false; } return true;
    });
    sparks = sparks.filter(s => {
      s.x += s.vx; s.y += s.vy; s.vy += canvas.height / 14000; s.vx *= 0.985; s.vy *= 0.985; s.life -= 0.012;
      g.globalAlpha = Math.max(0, s.life); g.fillStyle = s.c; g.beginPath(); g.arc(s.x, s.y, 3.2, 0, 7); g.fill(); g.globalAlpha = 1;
      return s.life > 0;
    });
    if (Date.now() < until || rockets.length || sparks.length) raf = requestAnimationFrame(frame);
    else { canvas.remove(); canvas = null; raf = 0; }
  }
  function fireworks(seconds = 25) {
    until = Date.now() + seconds * 1000;
    if (!canvas) {
      canvas = document.createElement('canvas'); canvas.className = 'fireworks';
      canvas.width = innerWidth; canvas.height = innerHeight; document.body.appendChild(canvas);
    }
    clearInterval(launchTimer);
    const tick = () => { if (Date.now() > until) return clearInterval(launchTimer); launch(); if (Math.random() < 0.5) launch(); };
    tick(); launchTimer = setInterval(tick, 650);
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function stop() { until = 0; clearInterval(launchTimer); }

  return { music, fireworks, stop, soundChip, audio };
})();
