// Grinch theme decorations: string lights, heavy snow + drifts.
(function () {
  if (!document.body.classList.contains('theme-grinch')) return;
  const tv = document.body.classList.contains('tv');

  // more snow (the base snow() call adds a light layer; this adds a heavy one)
  snow(tv ? 140 : 70);

  // ---- string of lights across the top ----
  const lights = document.createElement('div');
  lights.className = 'g-lights'; lights.setAttribute('aria-hidden', 'true');
  const seg = tv ? 150 : 110, n = Math.ceil(window.innerWidth / seg) + 1;
  const cols = ['#ff3b3b', '#ffd23f', '#3bd4ff', '#ff7ad9', '#7dff5a', '#ff9a2e'];
  let html = `<svg class="wire" width="${n * seg}" height="40"><path d="${Array.from({ length: n }, (_, i) => `M${i * seg} 4 Q${i * seg + seg / 2} 34 ${(i + 1) * seg} 4`).join(' ')}" fill="none" stroke="#1b3a0a" stroke-width="2.5"/></svg>`;
  for (let i = 0; i < n * 2; i++) {
    const x = Math.floor(i / 2) * seg + (i % 2 ? 0.75 : 0.25) * seg;
    html += `<i style="left:${x}px;--c:${cols[i % cols.length]};animation-delay:${(i * 0.37) % 2.4}s"></i>`;
  }
  lights.innerHTML = html;
  document.body.appendChild(lights);

  // ---- snow drift along the bottom ----
  const drift = document.createElement('div');
  drift.className = 'g-drift'; drift.setAttribute('aria-hidden', 'true');
  drift.innerHTML = `<svg viewBox="0 0 1200 120" preserveAspectRatio="none"><path d="M0 70 C120 20 220 90 360 55 C500 20 600 85 760 50 C900 20 1020 80 1200 45 L1200 120 L0 120 Z" fill="#fff"/><path d="M0 95 C150 70 260 110 420 88 C580 66 700 108 880 86 C1020 70 1100 100 1200 84 L1200 120 L0 120 Z" fill="#e8f4ff"/></svg>`;
  document.body.appendChild(drift);

})();
