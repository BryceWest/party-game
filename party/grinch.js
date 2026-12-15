// Grinch theme decorations: string lights, heavy snow + drifts, a sneaky fuzzy hand (TV) and a pup in antlers.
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

  // ---- pup with a reindeer-antler headband, peeking over the drift ----
  const pup = document.createElement('div');
  pup.className = 'g-pup'; pup.setAttribute('aria-hidden', 'true');
  pup.innerHTML = `<svg viewBox="0 0 220 200">
    <g stroke="#5a3a12" stroke-width="7" stroke-linecap="round" fill="none">
      <path d="M78 52 L62 10 M68 30 L48 22 M64 18 L72 4"/>
      <path d="M142 52 L158 10 M152 30 L172 22 M156 18 L148 4"/>
    </g>
    <path d="M60 60 Q110 38 160 60" stroke="#d62839" stroke-width="9" fill="none" stroke-linecap="round"/>
    <ellipse cx="50" cy="105" rx="24" ry="44" fill="#4a2d10" transform="rotate(18 50 105)"/>
    <ellipse cx="170" cy="105" rx="24" ry="44" fill="#4a2d10" transform="rotate(-18 170 105)"/>
    <ellipse cx="110" cy="110" rx="62" ry="58" fill="#8a5a2b"/>
    <path d="M70 70 l8 -12 l6 12 l8 -14 l6 14 l8 -12 l6 12" fill="#8a5a2b"/>
    <ellipse cx="110" cy="140" rx="36" ry="28" fill="#c9965e"/>
    <circle cx="86" cy="104" r="9" fill="#1a1a1a"/><circle cx="134" cy="104" r="9" fill="#1a1a1a"/>
    <circle cx="89" cy="101" r="3" fill="#fff"/><circle cx="137" cy="101" r="3" fill="#fff"/>
    <ellipse cx="110" cy="126" rx="13" ry="9" fill="#1a1a1a"/>
    <path d="M110 135 L110 146 M96 146 Q110 156 124 146" stroke="#1a1a1a" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M104 150 Q110 168 116 150 Z" fill="#ff7a8a"/>
    <ellipse cx="62" cy="192" rx="22" ry="14" fill="#8a5a2b"/><ellipse cx="158" cy="192" rx="22" ry="14" fill="#8a5a2b"/>
  </svg>`;
  document.body.appendChild(pup);

  // ---- fuzzy green hand sneaking in with a present (TV only) ----
  if (tv) {
    const hand = document.createElement('div');
    hand.className = 'g-hand'; hand.setAttribute('aria-hidden', 'true');
    hand.innerHTML = `<svg viewBox="0 0 460 260">
      <defs><filter id="fur" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4"/>
        <feDisplacementMap in="SourceGraphic" scale="9"/>
      </filter></defs>
      <rect x="44" y="96" width="96" height="84" rx="6" fill="#e0262f"/>
      <rect x="84" y="96" width="16" height="84" fill="#ffd23f"/><rect x="44" y="130" width="96" height="16" fill="#ffd23f"/>
      <path d="M92 96 C70 70 56 84 74 96 Z M92 96 C114 70 128 84 110 96 Z" fill="#ffd23f" stroke="#c99a00" stroke-width="2"/>
      <g filter="url(#fur)" fill="#7cb518" stroke="#4f7f0f" stroke-width="4">
        <path d="M460 112 L262 118 Q222 120 206 140 L206 170 Q226 192 262 186 L460 196 Z"/>
        <ellipse cx="212" cy="152" rx="46" ry="42"/>
      </g>
      <g fill="#7cb518" stroke="#4f7f0f" stroke-width="4" stroke-linecap="round" filter="url(#fur)">
        <path d="M178 124 Q150 92 118 100 Q104 106 112 116 Q140 112 162 140 Z"/>
        <path d="M176 148 Q140 136 104 150 Q94 158 104 164 Q138 158 170 168 Z"/>
        <path d="M180 172 Q146 178 116 196 Q108 206 120 208 Q150 196 184 190 Z"/>
        <path d="M200 112 Q196 84 172 74 Q160 72 164 84 Q182 94 186 120 Z"/>
      </g>
      <g fill="#2f4d0a"><ellipse cx="110" cy="108" rx="6" ry="4"/><ellipse cx="100" cy="157" rx="6" ry="4"/><ellipse cx="114" cy="203" rx="6" ry="4"/><ellipse cx="166" cy="78" rx="4" ry="6"/></g>
    </svg>`;
    document.body.appendChild(hand);
  }
})();
