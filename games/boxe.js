// Boxe chacun pour soi. Téléphone : donner un coup de poing = frapper, maintenir le bouton = garde.
// Tes coups vont sur l'adversaire le plus en forme : le meneur prend pour tout le monde.
const HP = 100, COOLDOWN = 0.35, BLOCKED = 0.2, MAX_TIME = 60;

let ctx, g, state, t, fighters;

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const fighter = p => ({ p, hp: HP, block: false, cd: 0, punch: 0, flash: 0, target: null });

function punch(f, power) {
  if (state !== 'fight' || !f || f.hp <= 0 || f.block || f.cd > 0) return;
  const foes = fighters.filter(o => o !== f && o.hp > 0);
  if (!foes.length) return;
  const top = Math.max(...foes.map(o => o.hp));
  const target = foes.filter(o => o.hp === top)[Math.random() * foes.filter(o => o.hp === top).length | 0];
  let dmg = 6 + Math.max(0, Math.min(1, power)) * 10;
  if (target.block) dmg *= BLOCKED;
  target.hp = Math.max(0, target.hp - dmg);
  target.flash = 0.25;
  f.cd = COOLDOWN; f.punch = 0.18; f.target = target;
  if (target.p.conn) ctx.send(target.p, { t: 'buzz', p: target.block ? 30 : 120 });
  if (target.hp <= 0) ctx.send(target.p, { t: 'msg', text: 'K.O. !' });
  if (fighters.filter(o => o.hp > 0).length <= 1) finish();
}

function finish() {
  state = 'done';
  const ranked = [...fighters].sort((a, b) => b.hp - a.hp);
  ctx.hud.innerHTML = `<div class="panel" style="top:auto;bottom:40px;transform:translateX(-50%)"><ol class="rank">${ranked.map(f =>
    `<li><span class="dot" style="background:${f.p.color}"></span>${esc(f.p.name)}<b>${Math.round(f.hp)} PV</b></li>`).join('')}</ol></div>`;
  ctx.over(`${ranked[0].p.name} gagne le combat !`);
}

function draw() {
  const W = innerWidth, H = innerHeight;
  g.fillStyle = '#20183f'; g.fillRect(0, 0, W, H);
  // Ring : sol + cordes
  g.fillStyle = '#3a6fb0'; g.fillRect(W * 0.05, H * 0.62, W * 0.9, H * 0.3);
  g.strokeStyle = '#ff5a4e'; g.lineWidth = 5;
  for (const y of [0.36, 0.46, 0.56]) { g.beginPath(); g.moveTo(W * 0.05, H * y); g.lineTo(W * 0.95, H * y); g.stroke(); }
  const n = fighters.length, gap = W / (n + 1), s = Math.min(1.4, H / 700);
  fighters.forEach((f, i) => {
    const shake = f.flash > 0 ? (Math.random() - 0.5) * 10 : 0;
    const x = gap * (i + 1) + shake, y = H * 0.62, down = f.hp <= 0;
    g.save(); g.translate(x, y);
    if (down) g.rotate(Math.PI / 2 * 0.9);
    g.fillStyle = f.p.color;
    g.beginPath(); g.roundRect(-34 * s, -150 * s, 68 * s, 110 * s, 26 * s); g.fill();        // corps
    g.beginPath(); g.arc(0, -180 * s, 32 * s, 0, 7); g.fill();                                // tête
    g.fillStyle = '#fff'; g.beginPath(); g.arc(-10 * s, -186 * s, 6 * s, 0, 7); g.arc(10 * s, -186 * s, 6 * s, 0, 7); g.fill();
    g.fillStyle = '#d62f2f';                                                                  // gants
    if (f.block) {
      g.beginPath(); g.arc(-16 * s, -170 * s, 20 * s, 0, 7); g.arc(16 * s, -170 * s, 20 * s, 0, 7); g.fill();
    } else {
      const dir = f.target ? Math.sign(fighters.indexOf(f.target) - i) || 1 : 1;
      const reach = f.punch > 0 ? 70 * s : 0;
      g.beginPath(); g.arc(dir * (44 * s + reach), -120 * s, 20 * s, 0, 7); g.arc(-dir * 44 * s, -110 * s, 20 * s, 0, 7); g.fill();
    }
    if (f.flash > 0) { g.fillStyle = 'rgb(255 255 255 / .6)'; g.beginPath(); g.arc(0, -150 * s, 70 * s, 0, 7); g.fill(); }
    g.restore();
    // Barre de vie + nom
    const bw = Math.min(200, gap * 0.8);
    g.fillStyle = 'rgb(0 0 0 / .5)'; g.fillRect(x - bw / 2, H * 0.12, bw, 16);
    g.fillStyle = f.hp > 30 ? '#5fd38d' : '#ff5a4e'; g.fillRect(x - bw / 2, H * 0.12, bw * f.hp / HP, 16);
    g.fillStyle = '#fff6e6'; g.font = '700 22px Fredoka, sans-serif'; g.textAlign = 'center';
    g.fillText(f.p.name + (f.block ? ' · garde' : ''), x, H * 0.12 - 10);
  });
  g.font = '700 44px Fredoka, sans-serif'; g.fillStyle = '#fff6e6';
  if (state === 'count') { g.font = '700 120px Fredoka, sans-serif'; g.fillText(Math.ceil(t), W / 2, H * 0.32); }
  else g.fillText(Math.max(0, MAX_TIME - t).toFixed(0), W / 2, H * 0.06 + 30);
}

export default {
  id: 'boxe', title: 'Boxe', tag: 'Chacun pour soi', desc: 'Frappe dans le vide avec ton téléphone, garde en maintenant.',
  art: `<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg">
    <rect width="200" height="120" fill="#20183f"/>
    <rect x="8" y="84" width="184" height="36" fill="#3a6fb0"/>
    <path d="M8 46H192M8 60H192M8 74H192" stroke="#ff5a4e" stroke-width="3"/>
    <rect x="46" y="44" width="30" height="42" rx="12" fill="#ff5a4e"/><circle cx="61" cy="34" r="13" fill="#ff5a4e"/>
    <circle cx="57" cy="32" r="2.5" fill="#fff"/><circle cx="66" cy="32" r="2.5" fill="#fff"/>
    <circle cx="104" cy="52" r="9" fill="#d62f2f"/><path d="M76 54H96" stroke="#ff5a4e" stroke-width="7" stroke-linecap="round"/>
    <rect x="128" y="44" width="30" height="42" rx="12" fill="#3fa7ff"/><circle cx="143" cy="34" r="13" fill="#3fa7ff"/>
    <circle cx="138" cy="32" r="2.5" fill="#fff"/><circle cx="147" cy="32" r="2.5" fill="#fff"/>
    <circle cx="130" cy="40" r="8" fill="#d62f2f"/><circle cx="156" cy="40" r="8" fill="#d62f2f"/>
    <polygon points="116,30 120,40 130,38 122,46 128,56 117,50 110,58 110,47 100,44 110,40" fill="#ffc93c"/>
  </svg>`,
  start(c) {
    ctx = c; g = c.canvas();
    fighters = ctx.players.map(fighter);
    if (fighters.length === 1) fighters.push({ ...fighter({ name: 'Robot', color: '#9aa3b5' }), bot: true, next: 2 });   // sparring solo
    state = 'count'; t = 3;
    ctx.all({ t: 'msg', text: 'Garde en haut… le combat va commencer' });
  },
  stop() { state = 'off'; },
  join(p) { if (!fighters.some(f => f.p === p)) fighters.push(fighter(p)); },
  msg(p, d) {
    const f = fighters.find(f => f.p === p);
    if (d.t === 'punch') punch(f, d.power);
    if (d.t === 'block' && f) f.block = !!d.on;
  },
  key(e, down) {   // clavier : Espace = frapper, B maintenu = garde
    const f = fighters.find(f => f.p === ctx.kp());
    if (e.code === 'Space' && down && !e.repeat) punch(f, 0.6);
    if (e.key === 'b' && f) f.block = down;
  },
  frame(dt) {
    if (state === 'off') return;
    if (state === 'count') { t -= dt; if (t <= 0) { state = 'fight'; t = 0; ctx.all({ t: 'msg', text: 'BOXE !' }); ctx.all({ t: 'buzz', p: 200 }); } }
    else if (state === 'fight') {
      t += dt;
      for (const f of fighters) {
        f.cd -= dt; f.punch -= dt; f.flash -= dt;
        if (f.bot && f.hp > 0 && (f.next -= dt) <= 0) {   // le robot frappe et se protège au hasard
          f.block = Math.random() < 0.25;
          if (!f.block) punch(f, 0.2 + Math.random() * 0.4);
          f.next = 0.6 + Math.random() * 1.2;
        }
      }
      if (state === 'fight' && t >= MAX_TIME) finish();
    }
    draw();
  },
};
