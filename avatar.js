// Avatar d'un joueur : une bouille ronde à sa couleur, une coiffure par place (1 à 4).
const HAIR = [
  // 1 : épis
  '<path d="M28 30 L34 10 L42 26 L50 6 L58 26 L66 10 L72 30 Z" fill="#2a1a12"/>',
  // 2 : casquette
  '<path d="M22 36 Q50 2 78 36 Z" fill="#141127"/><rect x="50" y="30" width="38" height="8" rx="4" fill="#141127"/>',
  // 3 : chignon
  '<circle cx="50" cy="12" r="12" fill="#5a2d1a"/><path d="M24 36 Q50 10 76 36 Q50 24 24 36 Z" fill="#5a2d1a"/>',
  // 4 : bandeau
  '<rect x="18" y="26" width="64" height="10" rx="5" fill="#fff6e6"/><path d="M80 30 L94 22 L92 38 Z" fill="#fff6e6"/>',
];

export function avatar(color, slot = 0) {
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="50" cy="54" r="40" fill="${color}"/>
    <circle cx="50" cy="54" r="40" fill="none" stroke="rgb(0 0 0 / .15)" stroke-width="4"/>
    ${HAIR[slot % HAIR.length]}
    <circle cx="37" cy="52" r="8" fill="#fff"/><circle cx="63" cy="52" r="8" fill="#fff"/>
    <circle cx="39" cy="53" r="4" fill="#141127"/><circle cx="65" cy="53" r="4" fill="#141127"/>
    <circle cx="28" cy="66" r="5" fill="rgb(255 255 255 / .3)"/><circle cx="72" cy="66" r="5" fill="rgb(255 255 255 / .3)"/>
    <path d="M38 70 Q50 82 62 70" fill="none" stroke="#141127" stroke-width="4" stroke-linecap="round"/>
  </svg>`;
}
