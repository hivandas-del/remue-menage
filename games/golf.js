// Golf vu du dessus, 3 trous, chacun son coup à tour de rôle. Même geste qu'au bowling :
// pencher = viser, maintenir + balancer le bras = force, tourner le poignet = effet (la balle tourne en vol).
const FLY = 520;                 // portée en vol à pleine force (le terrain fait 1000 × 600)
const ROLL = 0.12;               // la balle roule encore 12 % de la portée après l'atterrissage
const PUTT = 230;                // vitesse max au putter (sur le green)
const DECEL = { green: 70, fairway: 140, rough: 300, sand: 900 };   // freinage au sol
const LIE = { green: 1, fairway: 1, rough: 0.75, sand: 0.5 };       // portée selon l'endroit d'où l'on frappe
const CUP_R = 10, CUP_V = 150;   // rayon du trou, vitesse au-delà de laquelle la balle saute par-dessus
const MAX_STROKES = 8, AIM = 1.2, OSC_PERIOD = 1.4, TOO_HARD = 0.93;

// Un trou : départ, trou, allées (segments + largeur), greens, bunkers et eau (cercles x, y, r)
const HOLES = [
  { par: 3, tee: [110, 300], cup: [830, 300], fair: [[110, 300, 830, 300, 150]], green: [[830, 300, 105]], sand: [[690, 195, 45], [700, 410, 42]], water: [] },
  { par: 4, tee: [90, 500], cup: [880, 130], fair: [[90, 500, 520, 470, 150], [520, 470, 860, 150, 150]], green: [[875, 135, 100]], sand: [[760, 240, 36]], water: [[430, 300, 100]] },
  { par: 3, tee: [110, 310], cup: [780, 280], fair: [[80, 310, 190, 310, 110], [580, 300, 780, 280, 160]], green: [[780, 280, 100]], sand: [[890, 190, 40]], water: [[400, 250, 105], [430, 390, 95]] },
];

let ctx, g, hole, cur, phase = 'off', aimX = 0, shot, timer = 0;
const st = new Map();   // joueur → { cards: [coups par trou], x, y, n: coups sur ce trou, done }
const charge = { on: false, motion: false, at: 0, p: 0, shown: 0, last: null, note: '' };
const osc = () => (1 - Math.cos(2 * Math.PI * (performance.now() - charge.at) / 1000 / OSC_PERIOD)) / 2;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const H_ = () => HOLES[hole];
const me = () => st.get(ctx.players[cur]);
const inC = (x, y, [cx, cy, r]) => Math.hypot(x - cx, y - cy) < r;
function segDist(x, y, [ax, ay, bx, by]) {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}
function surface(x, y) {
  const h = H_();
  if (x < 0 || x > 1000 || y < 0 || y > 600) return 'out';
  if (h.water.some(c => inC(x, y, c))) return 'water';
  if (h.sand.some(c => inC(x, y, c))) return 'sand';
  if (h.green.some(c => inC(x, y, c))) return 'green';
  if (h.fair.some(f => segDist(x, y, f) < f[4] / 2)) return 'fairway';
  return 'rough';
}
const toCup = b => Math.atan2(H_().cup[1] - b.y, H_().cup[0] - b.x);
const total = p => st.get(p).cards.reduce((s, n) => s + n, 0);
// Force qu'il faudrait pour arriver au trou (repère sur la jauge)
function need(b) {
  const d = Math.hypot(H_().cup[0] - b.x, H_().cup[1] - b.y), lie = surface(b.x, b.y);
  return Math.min(1, lie === 'green' ? Math.sqrt(2 * DECEL.green * d) / PUTT : d / (FLY * (1 + ROLL) * LIE[lie]));
}

function fresh(p, n = 0) { st.set(p, { cards: Array(n).fill(MAX_STROKES), x: H_().tee[0], y: H_().tee[1], n: 0, done: false }); }

// ---------- Coup ----------
function startCharge(motion) {
  if (phase !== 'aim' || charge.on) return;
  Object.assign(charge, { on: true, motion, at: performance.now(), p: 0, last: null, note: '' });
}
function hit(power, spin) {
  if (phase !== 'aim') return;
  if (power == null) power = charge.on && !charge.motion ? osc() : charge.p;
  power = Math.max(0, Math.min(1, power)); spin = Math.max(-1, Math.min(1, spin || 0));
  charge.on = false; charge.last = power;
  const b = me(), lie = surface(b.x, b.y), a = toCup(b) + aimX * AIM;
  b.n++;
  charge.note = power > TOO_HARD ? 'Trop fort, ça dévie !' : '';
  if (power > TOO_HARD) spin += (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.4);
  shot = { x0: b.x, y0: b.y, a };
  if (lie === 'green') {   // putter : la balle roule tout de suite
    Object.assign(shot, { vx: Math.cos(a) * power * PUTT, vy: Math.sin(a) * power * PUTT });
    phase = 'roll';
  } else {
    const dist = power * FLY * LIE[lie];
    Object.assign(shot, { dist, curve: spin * 0.25 * dist, t: 0, T: 0.7 + dist / 700 });
    phase = 'fly';
  }
  notify(); drawBoard();
}
function flyPos(s) {
  const { x0, y0, a, dist, curve } = shot;
  return [x0 + Math.cos(a) * dist * s - Math.sin(a) * curve * s * s, y0 + Math.sin(a) * dist * s + Math.cos(a) * curve * s * s];
}
function penalty(text) {
  const b = me();
  b.x = shot.x0; b.y = shot.y0; b.n++;
  end(text + ' +1');
}
function land() {
  const b = me(), [x, y] = flyPos(1), [px, py] = flyPos(0.98), lie = surface(x, y);
  b.x = x; b.y = y;
  if (lie === 'out') return penalty('Hors limites !');
  if (lie === 'water') return penalty('Plouf !');
  const v = Math.sqrt(2 * DECEL.fairway * ROLL * shot.dist), d = Math.hypot(x - px, y - py) || 1;
  shot.vx = (x - px) / d * v; shot.vy = (y - py) / d * v;
  phase = 'roll';
}
function roll(dt) {
  const b = me(), [cx, cy] = H_().cup;
  const v = Math.hypot(shot.vx, shot.vy), lie = surface(b.x, b.y);
  if (lie === 'water') return penalty('Plouf !');
  const nv = Math.max(0, v - DECEL[lie] * dt);
  shot.vx *= v ? nv / v : 0; shot.vy *= v ? nv / v : 0;
  b.x += shot.vx * dt; b.y += shot.vy * dt;
  if (b.x < 4 || b.x > 996) { shot.vx *= -0.5; b.x = Math.max(4, Math.min(996, b.x)); }
  if (b.y < 4 || b.y > 596) { shot.vy *= -0.5; b.y = Math.max(4, Math.min(596, b.y)); }
  if (Math.hypot(b.x - cx, b.y - cy) < CUP_R && nv < CUP_V) {
    b.x = cx; b.y = cy; b.done = true;
    const diff = b.n - H_().par;
    return end(b.n === 1 ? 'TROU EN UN !' : ({ '-2': 'Eagle !', '-1': 'Birdie !', 0: 'Par', 1: 'Bogey' })[diff] ?? `${b.n} coups`);
  }
  if (nv < 2) end('');
}
function end(text) {
  phase = 'wait';
  const p = ctx.players[cur], b = me();
  if (!b.done && b.n >= MAX_STROKES) { b.done = true; text ||= 'Balle ramassée'; }
  if (b.done) b.cards[hole] = b.n;
  if (text) { ctx.banner(text); ctx.send(p, { t: 'msg', text }); }
  ctx.send(p, { t: 'buzz', p: b.done && b.n <= H_().par ? [80, 60, 200] : 40 });
  drawBoard();
  timer = setTimeout(next, text ? 1500 : 700);
}
function next() {
  const ps = ctx.players;
  for (let k = 1; k <= ps.length; k++) {
    const c = (cur + k) % ps.length;
    if (!st.get(ps[c]).done) {
      if (c !== cur && ps.length > 1) ctx.banner(`À ${ps[c].name} !`, 1000);
      cur = c; aimX = 0; phase = 'aim'; Object.assign(charge, { last: null, note: '' });
      notify(); drawBoard(); return;
    }
  }
  hole++;
  if (hole >= HOLES.length) {
    phase = 'over';
    const best = [...ps].sort((a, b) => total(a) - total(b))[0];
    notify(); drawBoard();
    return ctx.over(`${best.name} gagne en ${total(best)} coups !`);
  }
  ps.forEach(p => { const b = st.get(p); Object.assign(b, { x: H_().tee[0], y: H_().tee[1], n: 0, done: false }); });
  cur = 0; aimX = 0; phase = 'aim';
  ctx.banner(`Trou ${hole + 1} · par ${H_().par}`);
  notify(); drawBoard();
}

function notify() {
  const p = ctx.players[cur];
  ctx.active(phase === 'over' ? [] : [p]);
  ctx.players.forEach(q => ctx.send(q, { t: 'turn', on: q === p && phase === 'aim',
    text: q !== p ? `Au tour de ${p.name}` : phase === 'aim' ? 'À toi ! Vise puis frappe.' : 'La balle file…' }));
}

function drawBoard() {
  const par = HOLES.map(h => `<div class="f"><div class="m">${h.par}</div></div>`).join('');
  const rows = ctx.players.map((p, i) => {
    const b = st.get(p);
    const cells = HOLES.map((_, h) => `<div class="f"><div class="t">${b.cards[h] ?? (h === hole && b.n ? b.n : '')}</div></div>`).join('');
    return `<div class="row${i === cur && phase !== 'over' ? ' cur' : ''}"><div class="name"><span class="dot" style="background:${p.color}"></span>${esc(p.name)}</div>${cells}<div class="sum">${total(p)}</div></div>`;
  }).join('');
  ctx.hud.innerHTML = `<div id="board"><div class="row" style="opacity:1"><div class="name">Trou ${Math.min(hole + 1, HOLES.length)} · par</div>${par}<div class="sum"></div></div>${rows}</div>
    <div id="gauge">FORCE<div class="tube"><div class="sweet" id="gauge-need" style="height:0;border-bottom:0"></div><div class="fill" id="gauge-fill"></div></div>
    <span id="gauge-note"></span><small>Le trait blanc : la force pour atteindre le trou<br>Clavier : ← → puis Espace</small></div>`;
}

// ---------- Dessin ----------
function draw() {
  const W = innerWidth, H = innerHeight, top = 60 + ctx.players.length * 30;
  const k = Math.min((W - 220) / 1000, (H - top - 50) / 600), ox = (W - 1000 * k) / 2 - 40, oy = top + (H - top - 600 * k) / 2;
  const X = x => ox + x * k, Y = y => oy + y * k, h = H_();
  g.fillStyle = '#183d22'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#2f7d3a'; g.beginPath(); g.roundRect(X(0), Y(0), 1000 * k, 600 * k, 24 * k); g.fill();
  g.lineCap = 'round'; g.strokeStyle = '#4caf50';
  for (const [ax, ay, bx, by, w] of h.fair) { g.lineWidth = w * k; g.beginPath(); g.moveTo(X(ax), Y(ay)); g.lineTo(X(bx), Y(by)); g.stroke(); }
  const circles = (list, fill, edge) => list.forEach(([x, y, r]) => {
    g.fillStyle = fill; g.beginPath(); g.arc(X(x), Y(y), r * k, 0, 7); g.fill();
    if (edge) { g.strokeStyle = edge; g.lineWidth = 4 * k; g.stroke(); }
  });
  circles(h.green, '#7ed67e'); circles(h.sand, '#e8d39a', '#cdb478'); circles(h.water, '#3f8fe0', '#7cc0ff');
  g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.arc(X(h.tee[0]), Y(h.tee[1] + s * 22), 4 * k, 0, 7); g.fill(); }
  // Trou et drapeau
  const [cx, cy] = h.cup;
  g.fillStyle = '#141127'; g.beginPath(); g.arc(X(cx), Y(cy), CUP_R * k, 0, 7); g.fill();
  g.strokeStyle = '#fff6e6'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(cx), Y(cy)); g.lineTo(X(cx), Y(cy) - 70 * k); g.stroke();
  g.fillStyle = '#ff5a4e'; g.beginPath(); g.moveTo(X(cx), Y(cy) - 70 * k); g.lineTo(X(cx) + 34 * k, Y(cy) - 58 * k); g.lineTo(X(cx), Y(cy) - 46 * k); g.fill();
  // Visée
  const p = ctx.players[cur], b = me();
  if (phase === 'aim') {
    const a = toCup(b) + aimX * AIM;
    g.strokeStyle = 'rgb(255 255 255 / .7)'; g.lineWidth = 3; g.setLineDash([8, 8]);
    g.beginPath(); g.moveTo(X(b.x), Y(b.y)); g.lineTo(X(b.x + Math.cos(a) * 160), Y(b.y + Math.sin(a) * 160)); g.stroke(); g.setLineDash([]);
  }
  // Balles : celle du joueur en cours en dernier (au-dessus), en vol elle grossit
  for (const q of [...ctx.players.filter(q => q !== p), p]) {
    const s = st.get(q);
    if (s.done && q !== p) continue;
    let [x, y] = [s.x, s.y], lift = 0;
    if (q === p && phase === 'fly') { const u = shot.t / shot.T; [x, y] = flyPos(u); lift = Math.sin(Math.PI * u) * Math.min(1, shot.dist / 300); }
    g.fillStyle = 'rgb(0 0 0 / .3)'; g.beginPath(); g.arc(X(x) + lift * 30 * k, Y(y) + lift * 30 * k, 7 * k, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.strokeStyle = q.color; g.lineWidth = 3;
    g.beginPath(); g.arc(X(x), Y(y) - lift * 40 * k, 7 * k * (1 + lift), 0, 7); g.fill(); g.stroke();
  }
}

export default {
  id: 'golf', title: 'Golf', tag: 'Tour par tour', desc: '3 trous : vise en penchant, frappe en balançant le bras.',
  art: `<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg">
    <rect width="200" height="120" fill="#183d22"/><rect x="8" y="8" width="184" height="104" rx="10" fill="#2f7d3a"/>
    <path d="M30 86 L150 50" stroke="#4caf50" stroke-width="30" stroke-linecap="round"/>
    <circle cx="152" cy="48" r="24" fill="#7ed67e"/><circle cx="110" cy="84" r="10" fill="#e8d39a"/><circle cx="80" cy="34" r="16" fill="#3f8fe0"/>
    <circle cx="152" cy="48" r="3" fill="#141127"/><path d="M152 48V20" stroke="#fff6e6" stroke-width="2"/><path d="M152 20l14 5-14 5z" fill="#ff5a4e"/>
    <path d="M34 84 Q90 40 140 52" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 4" opacity=".6"/>
    <circle cx="32" cy="86" r="5" fill="#fff" stroke="#ff5a4e" stroke-width="2"/>
  </svg>`,
  start(c) {
    ctx = c; g = c.canvas();
    hole = 0; cur = 0; aimX = 0; st.clear();
    ctx.players.forEach(p => fresh(p));
    Object.assign(charge, { on: false, last: null, note: '', shown: 0 });
    phase = 'aim';
    ctx.banner(`Trou 1 · par ${H_().par}`);
    drawBoard(); notify();
  },
  stop() { clearTimeout(timer); phase = 'off'; },
  join(p) { if (!st.has(p)) fresh(p, hole); drawBoard(); notify(); },
  msg(p, d) {
    if (ctx.players[cur] !== p) return;
    if (d.t === 'aim' && phase === 'aim') aimX = Math.max(-1, Math.min(1, d.x));
    if (d.t === 'charge') { if (!charge.on) startCharge(!!d.motion); if (d.p != null) charge.p = Math.max(charge.p, d.p); }
    if (d.t === 'cancel') charge.on = false;
    if (d.t === 'throw') hit(d.power, d.spin);
  },
  key(e, down) {
    if (!down && e.code === 'Space' && charge.on && !charge.motion) hit(null, 0);
    if (!down) return;
    if (e.key === 'ArrowLeft') aimX = Math.max(-1, aimX - 0.05);
    if (e.key === 'ArrowRight') aimX = Math.min(1, aimX + 0.05);
    if (e.code === 'Space' && !e.repeat) startCharge(false);
  },
  frame(dt) {
    if (phase === 'off') return;
    if (phase === 'fly') { shot.t += dt; if (shot.t >= shot.T) land(); }
    if (phase === 'roll') for (let i = 0; i < 4; i++) if (phase === 'roll') roll(dt / 4);
    const level = charge.on ? (charge.motion ? charge.p : osc()) : charge.last ?? 0;
    charge.shown += (level - charge.shown) * Math.min(1, dt * (charge.motion ? 12 : 40));
    const fill = document.getElementById('gauge-fill');
    if (fill) {
      fill.style.height = charge.shown * 100 + '%';
      document.getElementById('gauge-note').textContent = charge.on ? '' : charge.note;
      document.getElementById('gauge-need').style.bottom = (phase === 'aim' ? need(me()) * 100 : -10) + '%';
    }
    draw();
  },
};
