// Sprint 100 m, tout le monde en même temps. Téléphone : secouer = courir.
const GOAL = 100;
const GAIN = 1.6, DRAG = 1.5, VMAX = 11;   // m/s gagnés par secousse, freinage, vitesse max
const MAX_TIME = 40;

let ctx, g, state, t, runs, lastKey = '';

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const fresh = () => ({ d: 0, v: 0, time: null, legs: 0 });

function step(p) {
  const r = runs.get(p);
  if (state !== 'go' || !r || r.time !== null) return;
  r.v = Math.min(VMAX, r.v + GAIN);
}

function finish() {
  state = 'done';
  const list = [...runs].sort(([, a], [, b]) => (a.time ?? 1e9) - (b.time ?? 1e9) || b.d - a.d);
  const [winner, w] = list[0];
  ctx.hud.innerHTML = `<div class="panel"><ol class="rank">${list.map(([p, r]) =>
    `<li><span class="dot" style="background:${p.color}"></span>${esc(p.name)}<b>${r.time !== null ? r.time.toFixed(2) + ' s' : Math.round(r.d) + ' m'}</b></li>`).join('')}</ol></div>`;
  ctx.over(w.time !== null ? `${winner.name} : ${w.time.toFixed(2)} s` : `${winner.name} gagne`);
}

function draw() {
  const W = innerWidth, H = innerHeight, list = [...runs];
  g.fillStyle = '#1d6b46'; g.fillRect(0, 0, W, H);
  const top = H * 0.22, laneH = Math.min(110, (H * 0.66) / Math.max(1, list.length));
  const x0 = 80, x1 = W - 80, xAt = d => x0 + (d / GOAL) * (x1 - x0);
  // Piste rouge, lignes, repères tous les 10 m
  g.fillStyle = '#c0503a'; g.fillRect(0, top, W, laneH * list.length);
  g.strokeStyle = 'rgb(255 255 255 / .8)'; g.lineWidth = 2;
  for (let i = 0; i <= list.length; i++) { g.beginPath(); g.moveTo(0, top + i * laneH); g.lineTo(W, top + i * laneH); g.stroke(); }
  g.fillStyle = 'rgb(255 255 255 / .5)'; g.font = '600 14px Fredoka, sans-serif'; g.textAlign = 'center';
  for (let m = 10; m < GOAL; m += 10) { g.fillRect(xAt(m) - 1, top, 2, laneH * list.length); g.fillText(m + ' m', xAt(m), top - 8); }
  for (let y = 0; y < laneH * list.length; y += 10) for (let k = 0; k < 2; k++) {   // ligne d'arrivée en damier
    g.fillStyle = (y / 10 + k) % 2 ? '#111' : '#fff'; g.fillRect(xAt(GOAL) + k * 10, top + y, 10, 10);
  }
  // Coureurs : corps rond, jambes qui moulinent selon la vitesse
  list.forEach(([p, r], i) => {
    const x = xAt(r.d), y = top + i * laneH + laneH * 0.62, s = laneH / 90;
    const swing = Math.sin(r.legs) * 14 * s, bob = Math.abs(Math.sin(r.legs)) * 4 * s;
    g.strokeStyle = '#2a1a12'; g.lineWidth = 6 * s; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + swing, y + 22 * s); g.moveTo(x, y); g.lineTo(x - swing, y + 22 * s); g.stroke();
    g.fillStyle = p.color; g.beginPath(); g.arc(x, y - 14 * s - bob, 18 * s, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 7 * s, y - 18 * s - bob, 4 * s, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.font = `700 ${Math.round(16 * s + 4)}px Fredoka, sans-serif`; g.textAlign = 'left';
    g.fillText(p.name, 12, top + i * laneH + 22);
  });
  // Compte à rebours / chrono
  g.textAlign = 'center'; g.fillStyle = '#fff6e6';
  if (state === 'count') {
    g.font = '700 140px Fredoka, sans-serif';
    g.fillText(t > 1 ? Math.ceil(t - 1) : 'SECOUE !', W / 2, H * 0.17 + 40);
  } else {
    g.font = '700 48px Fredoka, sans-serif';
    g.fillText(t.toFixed(2) + ' s', W / 2, H * 0.14);
  }
}

export default {
  id: 'sprint', title: 'Sprint', tag: 'Tous ensemble', desc: 'Secoue ton téléphone le plus vite possible : 100 m.',
  art: `<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg">
    <rect width="200" height="120" fill="#1d6b46"/>
    <rect y="34" width="200" height="66" fill="#c0503a"/>
    <path d="M0 34H200M0 56H200M0 78H200M0 100H200" stroke="#fff" stroke-width="1.5" opacity=".8"/>
    ${Array.from({ length: 12 }, (_, i) => `<rect x="${170 + (i % 2) * 6}" y="${34 + Math.floor(i / 2) * 11}" width="6" height="11" fill="${(i + Math.floor(i / 2)) % 2 ? '#111' : '#fff'}"/>`).join('')}
    ${[[120, 46, '#ff5a4e'], [92, 68, '#3fa7ff'], [60, 90, '#ffc93c']].map(([x, y, c]) => `
      <path d="M${x - 26} ${y - 6}h14M${x - 30} ${y}h16M${x - 26} ${y + 6}h14" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6"/>
      <path d="M${x} ${y}l-6 10M${x} ${y}l7 9" stroke="#2a1a12" stroke-width="3" stroke-linecap="round"/>
      <circle cx="${x}" cy="${y - 4}" r="8" fill="${c}"/><circle cx="${x + 3}" cy="${y - 6}" r="2" fill="#fff"/>`).join('')}
  </svg>`,
  start(c) {
    ctx = c; g = c.canvas();
    runs = new Map(ctx.players.map(p => [p, fresh()]));
    state = 'count'; t = 4;
    ctx.all({ t: 'msg', text: 'Prêt… secoue au top départ !' });
  },
  stop() { state = 'off'; },
  join(p) { if (!runs.has(p)) runs.set(p, fresh()); },
  msg(p, d) { if (d.t === 'step') step(p); },
  key(e, down) {   // clavier : alterner ← et →
    if (!down || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.key === lastKey) return;
    lastKey = e.key; step(ctx.kp());
  },
  frame(dt) {
    if (state === 'off') return;
    if (state === 'count') {
      t -= dt;
      if (t <= 1) { state = 'go'; t = 0; ctx.all({ t: 'msg', text: 'SECOUE !' }); ctx.all({ t: 'buzz', p: 250 }); }
    } else if (state === 'go') {
      t += dt;
      for (const [p, r] of runs) {
        if (r.time !== null) continue;
        r.d += r.v * dt; r.v *= Math.exp(-DRAG * dt); r.legs += r.v * dt * 2.2;
        if (r.d >= GOAL) { r.d = GOAL; r.time = t; ctx.send(p, { t: 'msg', text: `Arrivé en ${t.toFixed(2)} s !` }); ctx.send(p, { t: 'buzz', p: [60, 40, 60] }); }
      }
      if ([...runs.values()].every(r => r.time !== null) || t > MAX_TIME) finish();
    }
    draw();
  },
};
