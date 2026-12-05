// Tennis vu de côté. Le téléphone est la raquette : on le balance quand la balle arrive.
// 1 joueur : contre un robot. 2 : face à face. 3-4 : en double, les coéquipiers frappent chacun leur tour.
const LAG = 0.05;                  // s : retard moyen du réseau, retiré de l'instant d'un coup venu d'un téléphone
const WIN = 5;                     // points pour gagner
const BOUNCE = 0.68;               // la balle rebondit aux 68 % du trajet
const SWEET = 0.97, REACH = 0.15;  // instant idéal du coup (fraction du trajet) et tolérance autour
const T_SLOW = 1.7, T_FAST = 0.7;  // durée d'un trajet (s), du plus lent au plus rapide
const ROBOT = { name: 'Robot', color: '#a8a3c0' };

let ctx, g, sides, ball, state, timer = 0, server, rally;
const anim = new Map();            // joueur → temps restant de l'animation de coup
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const hitter = i => sides[i].team[sides[i].turn % sides[i].team.length];
const sideOf = p => sides.findIndex(s => s.team.includes(p));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function notify() {
  const want = state === 'serve' ? server : state === 'fly' ? 1 - ball.from : -1;
  const h = want >= 0 ? hitter(want) : null;
  ctx.active(h && h !== ROBOT ? [h] : []);
  ctx.players.forEach(p => ctx.send(p, { t: 'turn', on: p === h,
    text: p !== h ? 'Attends ton tour…' : state === 'serve' ? 'À toi de servir : balance le téléphone !' : 'La balle arrive : frappe !' }));
}

function launch(from, T) {
  ball = { from, s: 0, T, bounced: false, whiff: false, robot: null };
  const to = 1 - from;
  if (hitter(to) === ROBOT) {   // le robot rate plus souvent les balles rapides
    const p = clamp(0.55 + (T - T_FAST) * 0.9, 0.55, 0.95);
    if (Math.random() < p) ball.robot = SWEET + (Math.random() - 0.5) * REACH * 1.4;
  }
  state = 'fly';
  notify();
}

function serve(power) {
  rally = 0;
  anim.set(hitter(server), 0.3);
  sides[server].turn++;   // en double, le coéquipier renvoie la balle suivante
  launch(server, T_SLOW - 0.35 * power);
}

function swing(p, power, fromPhone) {
  anim.set(p, 0.3);
  const i = sideOf(p);
  if (i < 0 || hitter(i) !== p) return;
  if (state === 'serve' && i === server) return serve(power);
  if (state !== 'fly' || i !== 1 - ball.from || ball.whiff) return;
  const s = ball.s - (fromPhone ? LAG / ball.T : 0);
  if (s < 0.4) return;                                     // trop loin : on ne compte pas ce geste
  if (s < SWEET - REACH) { ball.whiff = true; return ctx.send(p, { t: 'msg', text: 'Trop tôt !' }); }
  if (s > SWEET + REACH) return;                           // trop tard : la balle est passée
  const q = 1 - Math.abs(s - SWEET) / REACH;               // 1 = pile au bon moment
  if (q < 0.3 && Math.random() < 0.4) return point(ball.from, 'Filet !');
  ctx.send(p, { t: 'msg', text: q > 0.8 ? 'Parfait !' : s < SWEET ? 'Un peu tôt' : 'Un peu tard' });
  ctx.send(p, { t: 'buzz', p: 40 });
  rally++;
  sides[i].turn++;
  launch(i, clamp(T_SLOW - 0.45 * power - 0.45 * q - 0.03 * rally, T_FAST, T_SLOW));
}

function point(win, text) {
  state = 'point';
  sides[win].score++;
  ctx.banner(text);
  sides[1 - win].team.forEach(p => ctx.send(p, { t: 'buzz', p: 200 }));
  notify(); drawScore();
  timer = setTimeout(() => {
    if (sides[win].score >= WIN) return finish(win);
    server = 1 - server; ball = null; state = 'serve';
    notify();
    if (hitter(server) === ROBOT) timer = setTimeout(() => state === 'serve' && serve(0.5), 1200);
  }, 1600);
}

function finish(win) {
  state = 'done';
  const names = sides[win].team.map(p => p.name).join(' et ');
  ctx.over(`${names} gagne${sides[win].team.length > 1 ? 'nt' : ''} ${sides[win].score} à ${sides[1 - win].score} !`);
}

function drawScore() {
  const side = i => `<div style="display:grid;justify-items:center;gap:4px">
    <div style="display:flex;gap:6px">${sides[i].team.map(p => `<span class="dot" style="background:${p.color};width:16px;height:16px"></span>`).join('')}</div>
    <span style="font-size:18px">${sides[i].team.map(p => esc(p.name)).join(' & ')}</span></div>`;
  ctx.hud.innerHTML = `<div style="position:fixed;top:14px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:28px;padding:10px 26px;border-radius:18px;background:rgb(20 17 39 / .8)">
    ${side(0)}<b style="font-size:46px;color:var(--gold)">${sides[0].score} – ${sides[1].score}</b>${side(1)}</div>
    <div class="foot-info">Balance ton téléphone quand la balle arrive · Clavier : Espace · ${WIN} points pour gagner</div>`;
}

// ---------- Dessin ----------
function height(s, T, H) {   // hauteur de la balle au-dessus du sol (px) selon l'avancée du trajet
  const hitH = H * 0.12, apex = H * (0.16 + 0.2 * (T - T_FAST) / (T_SLOW - T_FAST));
  if (s < BOUNCE) { const u = s / BOUNCE; return hitH * (1 - u) + apex * 4 * u * (1 - u); }
  const v = (s - BOUNCE) / 0.5;
  return Math.max(0, hitH * 1.03 * 4 * v * (1 - v));
}

function drawPlayer(p, x, ground, dir, scale, dim) {
  const s = scale, t = anim.get(p) || 0, a = t > 0 ? -1.6 + (0.3 - t) / 0.3 * 3.2 : -0.5;   // la raquette passe d'arrière en avant
  g.globalAlpha = dim ? 0.55 : 1;
  g.strokeStyle = '#2a1a12'; g.lineWidth = 7 * s; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, ground - 34 * s); g.lineTo(x - 9 * s, ground); g.moveTo(x, ground - 34 * s); g.lineTo(x + 9 * s, ground); g.stroke();
  g.fillStyle = p.color; g.beginPath(); g.arc(x, ground - 62 * s, 28 * s, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(x + dir * 11 * s, ground - 68 * s, 6 * s, 0, 7); g.fill();
  g.fillStyle = '#141127'; g.beginPath(); g.arc(x + dir * 13 * s, ground - 68 * s, 3 * s, 0, 7); g.fill();
  // Raquette : manche + tamis
  const hx = x + dir * 24 * s, hy = ground - 56 * s, ang = dir > 0 ? a : Math.PI - a;
  const ex = hx + Math.cos(ang) * 26 * s, ey = hy + Math.sin(ang) * 26 * s;
  g.strokeStyle = '#141127'; g.lineWidth = 5 * s;
  g.beginPath(); g.moveTo(hx, hy); g.lineTo(ex, ey); g.stroke();
  g.fillStyle = 'rgb(255 255 255 / .3)'; g.strokeStyle = '#ffc93c'; g.lineWidth = 4 * s;
  g.beginPath(); g.ellipse(ex + Math.cos(ang) * 16 * s, ey + Math.sin(ang) * 16 * s, 17 * s, 12 * s, ang, 0, 7); g.fill(); g.stroke();
  g.globalAlpha = 1;
}

function draw() {
  const W = innerWidth, H = innerHeight, ground = H * 0.76;
  g.fillStyle = '#20305e'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#2b3f78'; g.fillRect(0, H * 0.45, W, ground - H * 0.45);   // tribunes
  for (let i = 0; i < 90; i++) { g.fillStyle = `hsl(${i * 47 % 360} 60% 65% / .5)`; g.beginPath(); g.arc((i * 97) % W, H * 0.48 + (i * 31 % 5) * H * 0.045, 8, 0, 7); g.fill(); }
  g.fillStyle = '#2f8a5f'; g.fillRect(0, ground, W, H - ground);
  g.fillStyle = '#3a6fd1'; g.fillRect(W * 0.06, ground, W * 0.88, 26);
  g.fillStyle = '#fff'; g.fillRect(W * 0.06, ground, W * 0.88, 3);
  // Filet
  const nx = W / 2, netH = H * 0.09;
  g.fillStyle = '#ddd'; g.fillRect(nx - 3, ground - netH - 6, 6, netH + 6);
  g.fillStyle = 'rgb(255 255 255 / .35)'; g.fillRect(nx - 2, ground - netH, 4, netH);
  g.fillStyle = '#fff'; g.fillRect(nx - 5, ground - netH - 4, 10, 5);
  // Joueurs : celui qui frappe devant, son coéquipier derrière
  const xs = [W * 0.13, W * 0.87], scale = H / 760;
  sides.forEach((sd, i) => {
    const dir = i ? -1 : 1, h = hitter(i);
    sd.team.forEach(p => { if (p !== h) drawPlayer(p, xs[i] - dir * 80 * scale, ground, dir, scale * 0.85, true); });
    drawPlayer(h, xs[i], ground, dir, scale, false);
  });
  // Balle et son ombre
  if (ball && state !== 'serve') {
    const x0 = xs[ball.from] + (ball.from ? -1 : 1) * 60 * scale, x1 = xs[1 - ball.from] + (ball.from ? 1 : -1) * 60 * scale;
    const x = x0 + (x1 - x0) * ball.s, y = ground - height(ball.s, ball.T, H);
    g.fillStyle = 'rgb(0 0 0 / .25)'; g.beginPath(); g.ellipse(x, ground + 4, 12 * scale, 4 * scale, 0, 0, 7); g.fill();
    g.fillStyle = '#d7f55a'; g.beginPath(); g.arc(x, y, 11 * scale, 0, 7); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 11 * scale, 0.6, 2.4); g.stroke();
  } else if (state === 'serve') {
    const x = xs[server] + (server ? -1 : 1) * 30 * scale, y = ground - H * 0.2 - Math.abs(Math.sin(performance.now() / 300)) * H * 0.05;
    g.fillStyle = '#d7f55a'; g.beginPath(); g.arc(x, y, 11 * scale, 0, 7); g.fill();
  }
}

export default {
  id: 'tennis', title: 'Tennis', tag: '1 contre 1 ou en double', desc: 'Ton téléphone est la raquette : frappe au bon moment.',
  art: `<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg">
    <rect width="200" height="120" fill="#20305e"/><rect y="88" width="200" height="32" fill="#2f8a5f"/><rect x="10" y="88" width="180" height="8" fill="#3a6fd1"/>
    <rect x="98" y="62" width="4" height="28" fill="#ddd"/><rect x="99" y="66" width="2" height="22" fill="#fff" opacity=".5"/>
    <path d="M40 60 Q80 0 120 48 Q140 74 160 64" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 4" opacity=".6"/>
    <circle cx="160" cy="62" r="6" fill="#d7f55a"/>
    <circle cx="30" cy="68" r="12" fill="#ff5a4e"/><circle cx="35" cy="65" r="3" fill="#fff"/>
    <path d="M30 80l-4 9M30 80l4 9" stroke="#2a1a12" stroke-width="3" stroke-linecap="round"/>
    <path d="M40 66l10-12" stroke="#141127" stroke-width="3" stroke-linecap="round"/><ellipse cx="55" cy="47" rx="8" ry="6" transform="rotate(-50 55 47)" fill="rgb(255 255 255 / .3)" stroke="#ffc93c" stroke-width="2.5"/>
    <circle cx="176" cy="68" r="12" fill="#3fa7ff"/><circle cx="171" cy="65" r="3" fill="#fff"/>
    <path d="M176 80l-4 9M176 80l4 9" stroke="#2a1a12" stroke-width="3" stroke-linecap="round"/>
  </svg>`,
  start(c) {
    ctx = c; g = c.canvas();
    const ps = ctx.players;
    sides = [{ team: ps.filter((_, i) => i % 2 === 0), turn: 0, score: 0 }, { team: ps.filter((_, i) => i % 2 === 1), turn: 0, score: 0 }];
    if (!sides[1].team.length) sides[1].team.push(ROBOT);
    server = 0; ball = null; state = 'serve'; anim.clear();
    drawScore(); notify();
  },
  stop() { clearTimeout(timer); state = 'off'; },
  join(p) {
    if (sideOf(p) >= 0) return notify();
    if (sides[1].team[0] === ROBOT) sides[1].team = [p];
    else sides[sides[0].team.length <= sides[1].team.length ? 0 : 1].team.push(p);
    drawScore(); notify();
  },
  msg(p, d) { if (d.t === 'swing') swing(p, clamp(d.power ?? 0.6, 0, 1), true); },
  key(e, down) { if (down && e.code === 'Space' && !e.repeat) swing(ctx.kp(), 0.6, false); },
  frame(dt) {
    if (state === 'off') return;
    for (const [p, t] of anim) anim.set(p, Math.max(0, t - dt));
    if (state === 'fly') {
      ball.s += dt / ball.T;
      const to = 1 - ball.from;
      if (!ball.bounced && ball.s >= BOUNCE) { ball.bounced = true; ctx.send(hitter(to), { t: 'buzz', p: 30 }); }   // petit signal : prépare-toi
      if (ball.robot !== null && ball.s >= ball.robot) {
        const r = hitter(to); anim.set(r, 0.3); rally++; sides[to].turn++;
        launch(to, clamp(T_SLOW - 0.3 - 0.03 * rally, T_FAST + 0.1, T_SLOW));
      } else if (ball.s > 1.3) point(ball.from, ball.whiff ? 'Raté !' : 'Point !');
    }
    draw();
  },
};
