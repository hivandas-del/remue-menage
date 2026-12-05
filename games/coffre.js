// Le Coffre : jeu en équipe. L'écran montre un code en symboles, chaque téléphone ne connaît
// qu'une partie de la traduction symbole → chiffre. Il faut se parler pour ouvrir les 3 serrures.
const SYMS = ['●', '▲', '■', '◆', '★', '✚', '◐', '▼'];
const LOCKS = [3, 4, 5];          // longueur du code de chaque serrure
const TIME = 180, PENALTY = 10;   // secondes au total, secondes perdues par erreur

let ctx, state, lock, left, legend, code, entry, note, onScreen;

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

function newLock() {
  const digits = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  legend = SYMS.map((s, i) => [s, digits[i]]);
  code = Array.from({ length: LOCKS[lock] }, () => SYMS[Math.random() * SYMS.length | 0]);
  entry = ''; note = '';
  deal();
}

// Chaque téléphone reçoit sa part de la légende. Sans téléphone, elle s'affiche à l'écran.
function deal() {
  const phones = ctx.players.filter(p => p.conn?.open);
  onScreen = !phones.length;
  const cards = shuffle([...legend]);
  phones.forEach((p, i) => ctx.send(p, { t: 'legend', lock: lock + 1, items: cards.filter((_, k) => k % phones.length === i) }));
  render();
}

function guess(text, who) {
  if (state !== 'play') return;
  const want = code.map(s => legend.find(([x]) => x === s)[1]).join('');
  if (String(text) === want) {
    ctx.all({ t: 'buzz', p: [60, 40, 120] });
    lock++;
    if (lock === LOCKS.length) {
      state = 'done'; render();
      return ctx.over(`Coffre ouvert ! ${Math.ceil(left)} s d'avance`);
    }
    ctx.banner(`Serrure ${lock} ouverte !`);
    ctx.all({ t: 'msg', text: `Serrure ${lock} ouverte ! Nouvelle légende.` });
    newLock();
  } else {
    left -= PENALTY;
    note = `${who} a essayé ${text} : faux, −${PENALTY} s`;
    ctx.all({ t: 'buzz', p: 300 });
    ctx.all({ t: 'msg', text: `Faux ! −${PENALTY} s` });
    render();
  }
}

function render() {
  const slots = code.map((s, i) => `<div style="display:grid;gap:10px;justify-items:center">
      <div style="font-size:84px;line-height:1;color:#ffc93c">${s}</div>
      <div style="width:64px;height:72px;border-radius:12px;background:rgb(0 0 0 / .35);display:grid;place-items:center;font-size:44px;font-weight:700">${entry[i] ?? ''}</div></div>`).join('');
  const leg = onScreen ? `<p style="opacity:.6;margin:28px 0 8px">Légende (sans téléphone, elle s'affiche ici)</p>
      <div style="display:flex;gap:18px;justify-content:center;font-size:28px">${legend.map(([s, d]) => `<span>${s} = ${d}</span>`).join('')}</div>`
    : `<p style="font-size:22px;margin-top:28px">Chaque téléphone a une partie de la légende. <b style="color:#ffc93c">Parlez-vous !</b></p>`;
  const head = state === 'done' ? 'Le coffre est ouvert !' : state === 'lost' ? 'Boum. Le coffre reste fermé.' : `Serrure ${lock + 1} / ${LOCKS.length}`;
  ctx.hud.innerHTML = `<div style="position:fixed;inset:0;display:grid;place-content:center;text-align:center;background:radial-gradient(circle at 50% 40%, #3b2f6b, #141127 70%)">
    <div id="safe-time" style="font-size:64px;font-weight:700"></div>
    <div style="font-size:30px;opacity:.85;margin-bottom:28px">${head}</div>
    <div style="display:flex;gap:18px;justify-content:center">${slots}</div>
    ${leg}
    <p style="min-height:1.4em;color:#ff8a80;font-size:20px">${esc(note)}</p>
    <p style="opacity:.5;font-size:15px">Entrez le code sur un téléphone (ou au clavier puis Entrée)</p></div>`;
  tick();
}
function tick() {
  const el = document.getElementById('safe-time');
  if (!el) return;
  const s = Math.max(0, Math.ceil(left));
  el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  el.style.color = s <= 20 ? '#ff5a4e' : '#fff6e6';
}

export default {
  id: 'coffre', title: 'Le Coffre', tag: 'En équipe', desc: 'Chacun a un bout de la légende : parlez-vous pour ouvrir 3 serrures.',
  art: `<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg">
    <rect width="200" height="120" fill="#2b2160"/>
    <rect x="50" y="12" width="100" height="96" rx="10" fill="#6b6f80"/><rect x="58" y="20" width="84" height="80" rx="6" fill="#8a8fa3"/>
    <circle cx="100" cy="62" r="22" fill="#4a4e5e"/><circle cx="100" cy="62" r="14" fill="#c9ccd8"/>
    ${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<path d="M${100 + 18 * Math.cos(a)} ${62 + 18 * Math.sin(a)}L${100 + 21 * Math.cos(a)} ${62 + 21 * Math.sin(a)}" stroke="#fff" stroke-width="1.5"/>`; }).join('')}
    <path d="M100 62L100 50" stroke="#141127" stroke-width="3" stroke-linecap="round"/>
    <rect x="132" y="54" width="6" height="16" rx="3" fill="#4a4e5e"/>
    <text x="100" y="36" font-size="13" fill="#ffc93c" text-anchor="middle">● ▲ ■ ◆</text>
    <rect x="10" y="40" width="30" height="40" rx="5" fill="#141127"/><text x="25" y="58" font-size="9" fill="#fff6e6" text-anchor="middle">▲=3</text><text x="25" y="71" font-size="9" fill="#fff6e6" text-anchor="middle">●=7</text>
    <rect x="160" y="40" width="30" height="40" rx="5" fill="#141127"/><text x="175" y="58" font-size="9" fill="#fff6e6" text-anchor="middle">■=1</text><text x="175" y="71" font-size="9" fill="#fff6e6" text-anchor="middle">◆=9</text>
  </svg>`,
  start(c) { ctx = c; lock = 0; left = TIME; state = 'play'; newLock(); },
  stop() { state = 'off'; },
  join() { if (state === 'play') deal(); },
  msg(p, d) { if (d.t === 'guess') guess(d.code, p.name); },
  key(e, down) {
    if (!down || state !== 'play') return;
    if (/^[0-9]$/.test(e.key) && entry.length < code.length) entry += e.key;
    else if (e.key === 'Backspace') entry = entry.slice(0, -1);
    else if (e.key === 'Enter' && entry.length === code.length) { const t = entry; entry = ''; return guess(t, ctx.kp().name); }
    else return;
    render();
  },
  frame(dt) {
    if (state !== 'play') return;
    left -= dt;
    if (left <= 0) { state = 'lost'; render(); ctx.over('Temps écoulé… le coffre reste fermé'); }
    else tick();
  },
};
