// Bowling 3D, tour par tour. Téléphone : pencher = viser, balancer le bras = puissance, tourner le poignet = effet.
import * as THREE from 'three';

// ---------- Réglages (à ajuster en jouant) ----------
const SPEED_MIN = 5, SPEED_MAX = 10;   // m/s de la boule, puissance 0 → 1
const HOOK = 0.9;                       // déviation due à l'effet (m/s²)
const HOOK_START = 7;                   // l'effet mord après 7 m (huile avant)
const AIM_RANGE = 0.42;                 // décalage max de la boule au lancer (m)

// ---------- Dimensions réelles d'une piste ----------
const L = 18.29, HALF = 0.53, RB = 0.109, RP = 0.06, GAP = 0.3048;
const WALL = HALF + 0.25, PIT = L + 1.15;
const RACK = [];
for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) RACK.push([(i - r / 2) * GAP, L + r * GAP * 0.866]);

let renderer, scene, camera, ballMesh, ballMat, aimLine, camPos, camLook;
const pins = [];
const ball = { r: RB, m: 7 };

function build() {
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  document.body.prepend(renderer.domElement);
  scene = new THREE.Scene();
  scene.background = new THREE.Color('#141127');
  scene.fog = new THREE.Fog('#141127', 18, 34);
  camera = new THREE.PerspectiveCamera(55, 1, 0.05, 100);
  const resize = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();

  scene.add(new THREE.HemisphereLight('#fff3e0', '#2a2440', 1.1));
  const sun = new THREE.DirectionalLight('#ffffff', 2.2);
  sun.position.set(1.5, 6, L - 3); sun.target.position.set(0, 0, L + 0.4);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 12 });
  scene.add(sun, sun.target);

  // Piste en bois dessinée sur un canvas : lattes, flèches de visée, mouches
  const c = document.createElement('canvas'); c.width = 256; c.height = 2048;
  const g = c.getContext('2d');
  for (let b = 0; b < 39; b++) {
    g.fillStyle = `hsl(32 ${55 + (b % 3) * 6}% ${62 + ((b * 7) % 5) * 2}%)`;
    g.fillRect(b * 256 / 39, 0, 256 / 39 + 1, 2048);
  }
  const zToY = z => (z + 1) / (L + 2) * 2048;
  g.fillStyle = '#7a2e1c';
  for (let k = 1; k <= 7; k++) {
    const x = (k * 5 - 0.5) * 256 / 39, y = zToY(4.6 + Math.abs(k - 4) * 0.3);
    g.beginPath(); g.moveTo(x, y - 30); g.lineTo(x - 5, y); g.lineTo(x + 5, y); g.fill();
  }
  for (let k = 1; k <= 9; k++) { g.beginPath(); g.arc(k * 4 * 256 / 39 - 2, zToY(2), 3, 0, 7); g.fill(); }
  g.fillStyle = '#b8432e'; g.fillRect(0, zToY(0) - 3, 256, 5);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, L + 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 }));
  lane.rotation.x = -Math.PI / 2; lane.position.z = L / 2; lane.receiveShadow = true;
  scene.add(lane);
  const dark = new THREE.MeshStandardMaterial({ color: '#2b2440', roughness: 0.8 });
  for (const s of [-1, 1]) {
    const gutter = new THREE.Mesh(new THREE.PlaneGeometry(0.24, L + 2), dark);
    gutter.rotation.x = -Math.PI / 2; gutter.position.set(s * (HALF + 0.12), -0.06, L / 2);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 3), dark);
    wall.position.set(s * (WALL + 0.03), 0.2, L);
    scene.add(gutter, wall);
  }
  const pit = new THREE.Mesh(new THREE.BoxGeometry(WALL * 2, 1, 2), new THREE.MeshStandardMaterial({ color: '#0b0a16' }));
  pit.position.set(0, -0.55, PIT + 1); scene.add(pit);
  // Fronton lumineux
  const sc = document.createElement('canvas'); sc.width = 512; sc.height = 128;
  const sg = sc.getContext('2d');
  const paint = () => {
    sg.fillStyle = '#1d1838'; sg.fillRect(0, 0, 512, 128);
    sg.font = '700 64px Fredoka, sans-serif'; sg.textAlign = 'center'; sg.fillStyle = '#ffc93c';
    sg.shadowColor = '#ff5a4e'; sg.shadowBlur = 20; sg.fillText('STRIKE CLUB', 256, 86);
  };
  paint();
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc) }));
  sign.position.set(0, 1.25, L + 1.6); sign.rotation.y = Math.PI; scene.add(sign);
  document.fonts.ready.then(() => { paint(); sign.material.map.needsUpdate = true; });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), dark);
  back.position.set(0, 1, L + 1.7); back.rotation.y = Math.PI; scene.add(back);

  // Quille : profil tourné + deux bandes rouges. Origine à la base pour qu'elle bascule dessus.
  const pinGeo = new THREE.LatheGeometry([[0, 0], [.026, 0], [.045, .04], [.06, .11], [.056, .16], [.04, .22], [.024, .26], [.022, .28], [.03, .32], [.031, .35], [.022, .375], [0, .38]].map(([x, y]) => new THREE.Vector2(x, y)), 20);
  const pinMat = new THREE.MeshStandardMaterial({ color: '#fbf7ef', roughness: 0.3 });
  const stripeGeo = new THREE.CylinderGeometry(0.0235, 0.0235, 0.008, 20);
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#d1342a' });
  for (let i = 0; i < 10; i++) {
    const mesh = new THREE.Group();
    const body = new THREE.Mesh(pinGeo, pinMat); body.castShadow = true;
    const s1 = new THREE.Mesh(stripeGeo, stripeMat); s1.position.y = 0.262;
    const s2 = s1.clone(); s2.position.y = 0.282;
    mesh.add(body, s1, s2); scene.add(mesh);
    pins.push({ mesh });
  }

  ballMat = new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.1 });
  ballMesh = new THREE.Mesh(new THREE.SphereGeometry(RB, 32, 16), ballMat);
  ballMesh.castShadow = true;
  for (const [x, y] of [[-0.025, 0.03], [0.025, 0.03], [0, -0.03]]) {   // trous pour voir la boule rouler
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.012, 12), new THREE.MeshBasicMaterial({ color: '#111' }));
    hole.position.set(x, RB - 0.002, y); hole.rotation.x = -Math.PI / 2; ballMesh.add(hole);
  }
  scene.add(ballMesh);
  aimLine = new THREE.Mesh(new THREE.PlaneGeometry(0.02, 5), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 }));
  aimLine.rotation.x = -Math.PI / 2; scene.add(aimLine);
  camPos = new THREE.Vector3(0, 1.3, -2.6); camLook = new THREE.Vector3(0, 0.2, 8);
}

// ---------- État ----------
let ctx, cur = 0, phase = 'off', aimX = 0, rollTime = 0, timer = 0, spaceAt = 0;
const players = () => ctx.players;

function resetBall() {
  Object.assign(ball, { x: aimX * AIM_RANGE, y: RB, z: 0, vx: 0, vz: 0, spin: 0, gutter: false });
  ballMesh.visible = true; ballMesh.rotation.set(0, 0, 0);
  ballMat.color.set(players()[cur]?.color || '#ff5a4e');
}
function resetPins() {
  pins.forEach((p, i) => Object.assign(p, { x: RACK[i][0], z: RACK[i][1], y: 0, vx: 0, vz: 0, vy: 0, r: RP, m: 1.5, up: true, removed: false, tilt: 0, ax: 1, az: 0 }));
}
function clearFallen() { for (const p of pins) if (!p.up) p.removed = true; }

// ---------- Physique (cercles 2D vus du dessus) ----------
function collide(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = a.r + b.r;
  if (d >= min || d === 0) return 0;
  const nx = dx / d, nz = dz / d, tot = a.m + b.m, push = min - d;
  a.x -= nx * push * b.m / tot; a.z -= nz * push * b.m / tot;
  b.x += nx * push * a.m / tot; b.z += nz * push * a.m / tot;
  const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (rel <= 0) return 0;
  const j = 1.6 * rel / (1 / a.m + 1 / b.m);   // restitution 0.6
  a.vx -= j / a.m * nx; a.vz -= j / a.m * nz;
  b.vx += j / b.m * nx; b.vz += j / b.m * nz;
  return rel;
}
function knock(p, force) {
  p.up = false; p.r = 0.09;
  p.vx += (Math.random() - 0.5) * 0.8; p.vz += (Math.random() - 0.3) * 0.5;
  p.vy = Math.min(2.5, force * 0.35);
  const s = Math.hypot(p.vx, p.vz) || 1;
  p.ax = p.vz / s; p.az = -p.vx / s;           // axe horizontal ⟂ au mouvement : elle tombe vers l'avant
}
// Une quille debout touchée assez fort tombe ; sinon elle vacille et reste.
function hit(p, rel) { if (p.up) { if (rel > 0.35) knock(p, rel); else p.vx = p.vz = 0; } }

function step(dt) {
  if (phase !== 'rolling') return;
  rollTime += dt;
  if (!ball.gutter && ball.z > HOOK_START && ball.z < L) ball.vx += ball.spin * HOOK * dt;
  ball.x += ball.vx * dt; ball.z += ball.vz * dt;
  if (!ball.gutter && ball.z < L - 0.3 && Math.abs(ball.x) > HALF) { ball.gutter = true; ball.x = Math.sign(ball.x) * (HALF + 0.12); ball.vx = 0; ball.y = RB - 0.07; }
  if (ball.z > PIT) ball.y -= 3 * dt;
  const live = pins.filter(p => !p.removed);
  for (const p of live) {
    if (p.up) continue;
    p.x += p.vx * dt; p.z += p.vz * dt;
    p.y = Math.max(0, p.y + p.vy * dt); p.vy -= 9.8 * dt;
    const f = Math.exp(-2.5 * dt); p.vx *= f; p.vz *= f;
    p.tilt = Math.min(Math.PI / 2, p.tilt + dt * 7);
    if (Math.abs(p.x) > WALL && p.z > L - 1.5) { p.x = Math.sign(p.x) * WALL; p.vx *= -0.5; }
    if (p.z > PIT) { p.y -= 0.02; p.vz = Math.max(p.vz, 0.5); }
  }
  if (!ball.gutter && ball.y > 0) for (const p of live) hit(p, collide(ball, p));
  for (const a of live) for (const b of live) {
    if (a === b || a.up || a.z > PIT || b.z > PIT) continue;
    const rel = collide(a, b);
    if (rel) hit(b, rel);
  }
  const calm = live.every(p => p.up || Math.hypot(p.vx, p.vz) < 0.08 || p.z > PIT);
  const gone = ball.z > PIT + 0.5 || Math.hypot(ball.vx, ball.vz) < 0.15;
  if ((gone && calm && rollTime > 1.5) || rollTime > 9) endRoll();
}

// ---------- Déroulé ----------
function throwBall(power, spin) {
  if (phase !== 'aim') return;
  ball.vz = SPEED_MIN + Math.max(0, Math.min(1, power)) * (SPEED_MAX - SPEED_MIN);
  ball.spin = Math.max(-1, Math.min(1, spin || 0));
  phase = 'rolling'; rollTime = 0;
  notify();
}

function endRoll() {
  phase = 'result';
  const pl = players()[cur];
  const before = nextRoll(pl.bowl);
  const knocked = pins.filter(p => !p.removed && !p.up).length;
  const standingBefore = pins.filter(p => !p.removed).length;
  pl.bowl.push(knocked);
  const text = knocked === 10 && before.fullRack ? 'STRIKE !' : knocked === standingBefore ? 'SPARE !' : ball.gutter && !knocked ? 'Gouttière…' : knocked ? `${knocked} quille${knocked > 1 ? 's' : ''}` : 'Raté !';
  ctx.banner(text);
  ctx.send(pl, { t: 'msg', text });
  ctx.send(pl, { t: 'buzz', p: knocked === 10 ? [80, 60, 80, 60, 200] : knocked ? 60 : 200 });
  drawBoard();
  timer = setTimeout(() => advance(before.frame), 1700);
}

function advance(prevFrame) {
  const next = nextRoll(players()[cur].bowl);
  if (next && next.frame === prevFrame) {
    next.fullRack ? resetPins() : clearFallen();
  } else {
    let found = false;
    for (let k = 1; k <= players().length; k++) {
      const c = (cur + k) % players().length;
      if (nextRoll(players()[c].bowl)) { cur = c; found = true; break; }
    }
    if (!found) {
      phase = 'over';
      const total = p => scoreCard(p.bowl).at(-1)?.total ?? 0;
      const best = [...players()].sort((a, b) => total(b) - total(a))[0];
      drawBoard(); notify();
      return ctx.over(`${best.name} gagne avec ${total(best)} !`);
    }
    resetPins();
  }
  resetBall(); phase = 'aim';
  drawBoard(); notify();
}

function notify() {
  players().forEach((p, i) => ctx.send(p, { t: 'turn', on: i === cur && phase === 'aim', text: i === cur ? (phase === 'aim' ? 'À toi ! Vise puis lance.' : 'Ça roule…') : `Au tour de ${players()[cur].name}` }));
}

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
function drawBoard() {
  const rows = players().map((p, i) => {
    const frames = scoreCard(p.bowl);
    const cells = Array.from({ length: 10 }, (_, f) => {
      const fr = frames[f];
      return `<div class="f${f === 9 ? ' ten' : ''}"><div class="m">${fr ? fr.marks.join('') : ''}</div><div class="t">${fr?.total ?? ''}</div></div>`;
    }).join('');
    const total = frames.filter(f => f.total !== null).at(-1)?.total ?? 0;
    return `<div class="row${i === cur && phase !== 'over' ? ' cur' : ''}"><div class="name"><span class="dot" style="background:${p.color}"></span>${esc(p.name)}</div>${cells}<div class="sum">${total}</div></div>`;
  }).join('');
  const turn = phase === 'over' ? '' : `À ${esc(players()[cur].name)} de jouer · ← → viser, maintenir Espace`;
  ctx.hud.innerHTML = `<div id="board">${rows}</div><div class="foot-info">${turn}</div>`;
}

export default {
  id: 'bowling', title: 'Bowling', tag: 'Tour par tour', desc: 'Balance le bras, lâche, regarde les quilles voler.',
  start(c) {
    ctx = c;
    if (!renderer) build();
    renderer.domElement.hidden = false;
    players().forEach(p => p.bowl = []);
    cur = 0; aimX = 0;
    resetPins(); resetBall(); phase = 'aim';
    drawBoard(); notify();
  },
  stop() { renderer.domElement.hidden = true; clearTimeout(timer); phase = 'off'; },
  join(p) { p.bowl ||= []; drawBoard(); notify(); },
  msg(p, d) {
    if (players()[cur] !== p) return;
    if (d.t === 'aim' && phase === 'aim') aimX = Math.max(-1, Math.min(1, d.x));
    if (d.t === 'throw') throwBall(d.power, d.spin);
  },
  key(e, down) {
    if (!down && e.code === 'Space' && spaceAt) { throwBall((performance.now() - spaceAt) / 900, 0); spaceAt = 0; }
    if (!down) return;
    if (e.key === 'ArrowLeft') aimX = Math.max(-1, aimX - 0.1);
    if (e.key === 'ArrowRight') aimX = Math.min(1, aimX + 0.1);
    if (e.code === 'Space' && !e.repeat && phase === 'aim') spaceAt = performance.now();
  },
  frame(dt) {
    for (let i = 0; i < 8; i++) step(dt / 8);   // sous-pas : la boule ne traverse pas les quilles
    if (phase === 'aim') ball.x += (aimX * AIM_RANGE - ball.x) * Math.min(1, dt * 10);
    ballMesh.position.set(ball.x, ball.y, ball.z);
    ballMesh.rotation.x += ball.vz * dt / RB;
    ballMesh.visible = ball.y > -0.5;
    aimLine.visible = phase === 'aim';
    aimLine.position.set(ball.x, 0.002, 2.8);
    for (const p of pins) {
      p.mesh.visible = !p.removed && p.y > -0.4;
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.quaternion.setFromAxisAngle(new THREE.Vector3(p.ax, 0, p.az), p.tilt);
    }
    // Caméra : suit la boule puis s'arrête devant les quilles
    const fz = phase === 'aim' ? 0 : Math.min(ball.z, L - 2.2);
    camPos.lerp(new THREE.Vector3(ball.x * 0.4, 1.1 - fz / L * 0.35, fz - 2.4), Math.min(1, dt * 4));
    camLook.lerp(new THREE.Vector3(0, 0.2, fz + 6), Math.min(1, dt * 4));
    camera.position.copy(camPos); camera.lookAt(camLook);
    renderer.render(scene, camera);
  },
};
