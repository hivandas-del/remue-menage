// Dégaine : réflexes. L'écran passe au vert à un moment au hasard, le plus rapide gagne la manche.
// Le temps de réaction est mesuré par le téléphone lui-même : le réseau ne fausse pas le résultat.
const ROUNDS = 5, MAX_WAIT = 2500;

let ctx, state, round, wait, goAt, res, wins, timer = 0, verdict = '';

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

function next() {
  round++;
  if (round > ROUNDS) return finish();
  res = new Map(); state = 'wait'; wait = 2 + Math.random() * 3;
  ctx.all({ t: 'ready' });
  render();
}

function tap(p, rt) {
  if (res.has(p) || (state !== 'wait' && state !== 'go')) return;
  res.set(p, state === 'wait' || rt == null ? { early: true } : { rt: Math.round(rt) });
  if (state === 'wait') ctx.send(p, { t: 'msg', text: 'Trop tôt !' });
  render();
}

function resolve() {
  state = 'show';
  const valid = [...res].filter(([, r]) => r.rt != null).sort(([, a], [, b]) => a.rt - b.rt);
  if (valid.length) {
    const [p, r] = valid[0];
    wins.set(p, (wins.get(p) || 0) + 1);
    verdict = `${p.name} : ${r.rt} ms`;
    ctx.send(p, { t: 'buzz', p: [60, 40, 60] });
  } else verdict = 'Personne !';
  render();
  timer = setTimeout(next, 2600);
}

function finish() {
  state = 'done';
  const ranked = [...ctx.players].sort((a, b) => (wins.get(b) || 0) - (wins.get(a) || 0));
  render();
  ctx.over(`${ranked[0].name} a la gâchette la plus rapide`);
}

function render() {
  const bg = { wait: '#d9822b', go: '#2fae5f', show: '#20183f', done: '#20183f' }[state];
  const big = { wait: 'Attends…', go: 'MAINTENANT !', show: verdict, done: 'Résultats' }[state];
  const rows = ctx.players.map(p => {
    const r = res?.get(p);
    const now = !r ? (state === 'show' ? 'trop lent' : '') : r.early ? 'trop tôt' : r.rt + ' ms';
    return `<li><span class="dot" style="background:${p.color}"></span>${esc(p.name)} <span style="opacity:.7;margin-left:12px">${now}</span><b>${wins.get(p) || 0} ★</b></li>`;
  }).join('');
  ctx.hud.innerHTML = `<div style="position:fixed;inset:0;background:${bg};display:grid;place-content:center;text-align:center;transition:background .08s">
    <div style="font-size:120px;font-weight:700;color:#fff6e6;text-shadow:0 6px 0 rgb(0 0 0 / .25)">${esc(big)}</div>
    <p style="font-size:22px;opacity:.8;margin:0">${state === 'wait' ? 'Touche ton téléphone (ou Espace) dès que ça passe au vert' : `Manche ${Math.min(round, ROUNDS)}/${ROUNDS}`}</p>
    <ol class="rank">${rows}</ol></div>`;
}

export default {
  id: 'degaine', title: 'Dégaine', tag: 'Réflexes', desc: 'Attends le vert, touche ton téléphone. Le plus rapide gagne.',
  art: `<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg">
    <rect width="100" height="120" fill="#d9822b"/><rect x="100" width="100" height="120" fill="#2fae5f"/>
    <text x="50" y="68" font-family="Fredoka,sans-serif" font-weight="700" font-size="18" fill="#fff6e6" text-anchor="middle">Attends…</text>
    <circle cx="150" cy="62" r="30" fill="#fff6e6"/><circle cx="150" cy="62" r="30" fill="none" stroke="#141127" stroke-width="4"/>
    <rect x="144" y="24" width="12" height="8" rx="2" fill="#141127"/>
    <path d="M150 62V42M150 62l12 8" stroke="#141127" stroke-width="4" stroke-linecap="round"/>
    <polygon points="106,24 96,58 108,58 98,96 124,50 111,50 120,24" fill="#ffc93c" stroke="#141127" stroke-width="2" stroke-linejoin="round"/>
  </svg>`,
  start(c) { ctx = c; round = 0; wins = new Map(); next(); },
  stop() { clearTimeout(timer); state = 'off'; },
  msg(p, d) { if (d.t === 'tap') tap(p, d.rt); },
  key(e, down) { if (down && e.code === 'Space' && !e.repeat) tap(ctx.kp(), state === 'go' ? performance.now() - goAt : null); },
  frame(dt) {
    if (state === 'wait' && (wait -= dt) <= 0) {
      state = 'go'; goAt = performance.now();
      ctx.all({ t: 'go' });
      render();
    }
    if (state === 'go' && (res.size >= ctx.players.length || performance.now() - goAt > MAX_WAIT)) resolve();
  },
};
