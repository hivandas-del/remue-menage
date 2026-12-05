// Score de bowling. rolls = quilles tombées à chaque lancer, dans l'ordre.

// Marques d'un carreau (X, /, -, chiffre) et état du jeu de quilles après ces lancers.
function rack(own) {
  let standing = 10, fresh = true;
  const marks = own.map(r => {
    const m = r === 10 && fresh ? 'X' : r === standing && !fresh ? '/' : r === 0 ? '-' : String(r);
    standing -= r;
    if (standing === 0) { standing = 10; fresh = true; } else fresh = false;
    return m;
  });
  return { marks, standing, fresh };
}

function scoreCard(rolls) {
  const frames = [];
  let i = 0;
  for (let f = 0; f < 10 && i < rolls.length; f++) {
    const a = rolls[i], b = rolls[i + 1];
    const n = f < 9 ? (a === 10 ? 1 : 2) : (a === 10 || a + b === 10 ? 3 : 2);
    const own = rolls.slice(i, i + n);
    const bonus = f < 9 ? (a === 10 ? 2 : a + b === 10 ? 1 : 0) : 0;
    const counted = rolls.slice(i, i + n + bonus);
    const done = own.length === n && counted.length === n + bonus;
    frames.push({ n, rolls: own, marks: rack(own).marks, score: done ? counted.reduce((s, x) => s + x, 0) : null });
    i += n;
  }
  let run = 0;
  for (const fr of frames) { run = run === null || fr.score === null ? null : run + fr.score; fr.total = run; }
  return frames;
}

// Prochain lancer : { frame (0-9), fullRack } ou null si la partie du joueur est finie.
function nextRoll(rolls) {
  const frames = scoreCard(rolls);
  if (!frames.length) return { frame: 0, fullRack: true };
  const f = frames.length - 1, last = frames[f];
  if (last.rolls.length < last.n) return { frame: f, fullRack: rack(last.rolls).fresh };
  return f === 9 ? null : { frame: f + 1, fullRack: true };
}

if (typeof module !== 'undefined') module.exports = { scoreCard, nextRoll };
