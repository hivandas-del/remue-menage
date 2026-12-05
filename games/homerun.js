// Home Run : concours de frappe au baseball, chacun son tour. Le téléphone est la batte.
const LAG = 0.05;                   // s : retard moyen du réseau, retiré de l'instant d'un coup venu d'un téléphone
const PITCHES = 5;                  // lancers par joueur
const FENCE = 100, MAXD = 150;      // m : clôture du home run, frappe parfaite
const SWEET = 0.98, REACH = 0.12;   // instant idéal (fraction du trajet du lanceur à la plaque) et tolérance
const SPEEDS = [[0.7, 'Balle rapide !'], [0.95, ''], [1.3, 'Balle lente…']];   // durée du lancer (s)

let ctx, g, state, cur, round, pitch, fly, res, timer = 0, wait = 0, swingT = 0;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const batter = () => ctx.players[cur];
const hr = p => res.get(p).filter(d => d >= FENCE).length;
const sum = p => res.get(p).reduce((s, d) => s + Math.max(0, d), 0);

function notify() {
  ctx.active(state === 'done' ? [] : [batter()]);
  ctx.players.forEach(p => ctx.send(p, { t: 'turn', on: p === batter(),
    text: p === batter() ? `À toi ! Lancer ${round + 1}/${PITCHES} : frappe quand la balle arrive` : `Au tour de ${batter().name}` }));
}

function windUp() {
  state = 'wind'; wait = 1 + Math.random() * 1.2; pitch = null; fly = null;
  notify(); drawBoard();
}

function swing(p, power, fromPhone) {
  if (p !== batter() || (state !== 'wind' && state !== 'pitch') || pitch?.swung) return;
  swingT = 0.25;
  if (state === 'wind') return;                          // geste à vide pendant l'élan du lanceur
  pitch.swung = true;
  const s = pitch.s - (fromPhone ? LAG / pitch.T : 0), err = s - SWEET;
  if (Math.abs(err) > REACH) return ctx.send(p, { t: 'msg', text: err < 0 ? 'Trop tôt !' : 'Trop tard !' });
  const q = 1 - Math.abs(err) / REACH;
  if (q < 0.25) return result(-1, 'Fausse balle');
  const d = Math.round(MAXD * (0.2 + 0.8 * q ** 1.5) * (0.8 + 0.2 * power));
  ctx.send(p, { t: 'buzz', p: d >= FENCE ? [80, 60, 200] : 50 });
  fly = { d, t: 0, T: 1.2 + d / 90 };
  state = 'flight';
}

function result(d, text) {
  res.get(batter()).push(d);
  state = 'result';
  ctx.banner(text);
  ctx.send(batter(), { t: 'msg', text });
  drawBoard();
  timer = setTimeout(nextTurn, 1500);
}

function nextTurn() {
  cur++;
  if (cur >= ctx.players.length) { cur = 0; round++; }
  if (round >= PITCHES) return finish();
  if (ctx.players.length > 1) ctx.banner(`À ${batter().name} !`, 1000);
  windUp();
}

function finish() {
  state = 'done';
  const best = [...ctx.players].sort((a, b) => hr(b) - hr(a) || sum(b) - sum(a))[0];
  drawBoard(); notify();
  ctx.over(`${best.name} gagne : ${hr(best)} home run${hr(best) > 1 ? 's' : ''} !`);
}

function drawBoard() {
  const rows = ctx.players.map(p => {
    const dots = Array.from({ length: PITCHES }, (_, i) => {
      const d = res.get(p)[i];
      const bg = d == null ? 'transparent' : d >= FENCE ? 'var(--gold)' : d > 0 ? '#fff6e6' : '#6b6680';
      return `<span title="${d > 0 ? d + ' m' : ''}" style="width:14px;height:14px;border-radius:50%;border:2px solid rgb(255 255 255 / .4);background:${bg}"></span>`;
    }).join('');
    return `<li style="${p === batter() && state !== 'done' ? 'outline:2px solid var(--gold)' : ''}"><span class="dot" style="background:${p.color}"></span>${esc(p.name)}
      <span style="display:flex;gap:4px;margin-left:12px">${dots}</span><b>${hr(p)} HR · ${sum(p)} m</b></li>`;
  }).join('');
  ctx.hud.innerHTML = `<ol class="rank" style="position:fixed;top:14px;left:18px;margin:0;font-size:18px">${rows}</ol>
    <div class="foot-info">Balance ton téléphone comme une batte quand la balle arrive · Clavier : Espace · Home run à ${FENCE} m</div>`;
}

// ---------- Dessin ----------
function drawPitch(W, H) {
  const ground = H * 0.78, k = H / 760;
  g.fillStyle = '#1b2a4a'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#26385f'; g.fillRect(0, H * 0.4, W, ground - H * 0.4);
  for (let i = 0; i < 80; i++) { g.fillStyle = `hsl(${i * 53 % 360} 55% 65% / .45)`; g.beginPath(); g.arc((i * 89) % W, H * 0.44 + (i * 17 % 5) * H * 0.05, 8, 0, 7); g.fill(); }
  g.fillStyle = '#2f8a3f'; g.fillRect(0, ground, W, H - ground);
  g.fillStyle = '#c98a4b'; g.fillRect(W * 0.08, ground, W * 0.84, 18);
  g.beginPath(); g.ellipse(W * 0.78, ground, W * 0.07, 14 * k, 0, Math.PI, 0); g.fill();   // butte du lanceur
  g.fillStyle = '#fff'; g.fillRect(W * 0.22 - 18 * k, ground - 2, 36 * k, 5);              // marbre
  // Lanceur (gris) : il lève le bras pendant l'élan
  const px = W * 0.78, py = ground - 14 * k, arm = state === 'wind' ? Math.sin(Math.max(0, Math.min(1, 1.6 - wait)) * Math.PI) : 0;
  g.strokeStyle = '#2a1a12'; g.lineWidth = 7 * k; g.lineCap = 'round';
  g.beginPath(); g.moveTo(px, py - 34 * k); g.lineTo(px - 9 * k, py); g.moveTo(px, py - 34 * k); g.lineTo(px + 9 * k, py); g.stroke();
  g.beginPath(); g.moveTo(px, py - 60 * k); g.lineTo(px + 26 * k, py - (60 + 40 * arm) * k); g.stroke();
  g.fillStyle = '#a8a3c0'; g.beginPath(); g.arc(px, py - 62 * k, 26 * k, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(px - 10 * k, py - 68 * k, 6 * k, 0, 7); g.fill();
  // Batteur, batte qui tourne pendant le coup
  const p = batter(), bx = W * 0.2, by = ground;
  g.beginPath(); g.moveTo(bx, by - 34 * k); g.lineTo(bx - 9 * k, by); g.moveTo(bx, by - 34 * k); g.lineTo(bx + 9 * k, by); g.stroke();
  g.fillStyle = p.color; g.beginPath(); g.arc(bx, by - 62 * k, 28 * k, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(bx + 11 * k, by - 68 * k, 6 * k, 0, 7); g.fill();
  g.fillStyle = '#141127'; g.beginPath(); g.arc(bx + 13 * k, by - 68 * k, 3 * k, 0, 7); g.fill();
  const a = swingT > 0 ? -2.2 + (0.25 - swingT) / 0.25 * 3.4 : -2.2;
  g.strokeStyle = '#c47a3a'; g.lineWidth = 9 * k;
  g.beginPath(); g.moveTo(bx + 18 * k, by - 52 * k); g.lineTo(bx + 18 * k + Math.cos(a) * 70 * k, by - 52 * k + Math.sin(a) * 70 * k); g.stroke();
  // Balle du lanceur vers le marbre
  if (state === 'pitch') {
    const x = px + 20 * k + (bx + 40 * k - px - 20 * k) * pitch.s, y = py - 80 * k + 30 * k * pitch.s + 10 * k * pitch.s * pitch.s;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 9 * k, 0, 7); g.fill();
    g.strokeStyle = '#d1342a'; g.lineWidth = 1.5; g.beginPath(); g.arc(x - 4 * k, y, 6 * k, -1, 1); g.stroke();
  }
}

function drawFlight(W, H) {
  const ground = H * 0.8, x0 = 80, xd = d => x0 + d / MAXD * (W - 160);
  g.fillStyle = '#1b2a4a'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#2f8a3f'; g.fillRect(0, ground, W, H - ground);
  g.fillStyle = '#26385f'; g.fillRect(xd(FENCE), ground - H * 0.25, W, H * 0.25);   // tribunes derrière la clôture
  for (let i = 0; i < 60; i++) { g.fillStyle = `hsl(${i * 53 % 360} 55% 65% / .5)`; g.beginPath(); g.arc(xd(FENCE) + 20 + (i * 37) % (W - xd(FENCE)), ground - 20 - (i * 13 % 6) * H * 0.035, 7, 0, 7); g.fill(); }
  g.fillStyle = '#ffc93c'; g.fillRect(xd(FENCE) - 4, ground - H * 0.08, 8, H * 0.08);
  g.fillStyle = '#fff6e6'; g.font = '600 16px Fredoka, sans-serif'; g.textAlign = 'center';
  for (let m = 25; m <= MAXD; m += 25) g.fillText(m + ' m', xd(m), ground + 26);
  const u = Math.min(1, fly.t / fly.T), x = xd(fly.d * u), apex = Math.min(H * 0.65, fly.d * H / 220);
  const y = ground - 4 * apex * u * (1 - u);
  g.strokeStyle = 'rgb(255 255 255 / .35)'; g.setLineDash([6, 8]); g.lineWidth = 2; g.beginPath();
  for (let v = 0; v <= u; v += 0.02) g.lineTo(xd(fly.d * v), ground - 4 * apex * v * (1 - v));
  g.stroke(); g.setLineDash([]);
  g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill();
  g.font = '700 64px Fredoka, sans-serif'; g.fillStyle = '#fff6e6';
  g.fillText(Math.round(fly.d * u) + ' m', W / 2, H * 0.22);
}

export default {
  id: 'homerun', title: 'Home Run', tag: 'Tour par tour', desc: 'Ton téléphone est la batte : envoie la balle dans les tribunes.',
  art: `<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg">
    <rect width="200" height="120" fill="#1b2a4a"/><rect y="50" width="200" height="40" fill="#26385f"/>
    ${Array.from({ length: 18 }, (_, i) => `<circle cx="${8 + i * 11}" cy="${58 + (i % 3) * 9}" r="4" fill="hsl(${i * 53 % 360} 55% 65%)" opacity=".5"/>`).join('')}
    <rect y="92" width="200" height="28" fill="#2f8a3f"/><rect x="16" y="92" width="168" height="6" fill="#c98a4b"/>
    <path d="M58 70 Q120 -10 176 30" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 4" opacity=".6"/><circle cx="176" cy="30" r="5" fill="#fff"/>
    <circle cx="40" cy="70" r="12" fill="#ffc93c"/><circle cx="45" cy="67" r="3" fill="#fff"/>
    <path d="M40 82l-4 10M40 82l4 10" stroke="#2a1a12" stroke-width="3" stroke-linecap="round"/>
    <path d="M48 74l24-20" stroke="#c47a3a" stroke-width="5" stroke-linecap="round"/>
    <text x="150" y="20" font-family="Fredoka,sans-serif" font-weight="700" font-size="13" fill="#ffc93c" text-anchor="middle">HOME RUN</text>
  </svg>`,
  start(c) {
    ctx = c; g = c.canvas();
    res = new Map(ctx.players.map(p => [p, []]));
    cur = 0; round = 0; swingT = 0;
    windUp();
  },
  stop() { clearTimeout(timer); state = 'off'; },
  join(p) { if (!res.has(p)) res.set(p, []); drawBoard(); },
  msg(p, d) { if (d.t === 'swing') swing(p, Math.max(0, Math.min(1, d.power ?? 0.6)), true); },
  key(e, down) { if (down && e.code === 'Space' && !e.repeat) swing(batter(), 0.6, false); },
  frame(dt) {
    if (state === 'off') return;
    const W = innerWidth, H = innerHeight;
    swingT = Math.max(0, swingT - dt);
    if (state === 'wind' && (wait -= dt) <= 0) {
      const [T, text] = SPEEDS[Math.random() * SPEEDS.length | 0];
      pitch = { s: 0, T, swung: false };
      state = 'pitch';
      if (text) ctx.banner(text, 700);
    }
    if (state === 'pitch') {
      pitch.s += dt / pitch.T;
      if (pitch.s > 1.25) result(0, pitch.swung ? 'Raté !' : 'Prise !');
    }
    if (state === 'flight') {
      fly.t += dt;
      if (fly.t >= fly.T) result(fly.d, fly.d >= FENCE ? `HOME RUN ! ${fly.d} m` : `${fly.d} m`);
    }
    if (state === 'flight' || (state === 'result' && fly)) drawFlight(W, H);
    else if (state !== 'done') drawPitch(W, H);
  },
};
