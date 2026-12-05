// node test_score.js
const assert = require('assert');
const { scoreCard, nextRoll } = require('./score.js');
const total = r => scoreCard(r).at(-1).total;

assert.equal(total(Array(12).fill(10)), 300);                 // partie parfaite
assert.equal(total(Array(10).fill([9, 0]).flat()), 90);       // que des 9
assert.equal(total(Array(21).fill(5)), 150);                  // que des spares
assert.equal(total([10, 3, 4, ...Array(16).fill(0)]), 24);     // strike puis 7
assert.equal(scoreCard([0, 10]).at(0).marks.join(''), '-/');  // 0 puis 10 = spare, pas strike
assert.equal(scoreCard([10, 10]).at(0).total, null);          // bonus pas encore connu

assert.deepEqual(nextRoll([]), { frame: 0, fullRack: true });
assert.deepEqual(nextRoll([7]), { frame: 0, fullRack: false });
assert.deepEqual(nextRoll([10]), { frame: 1, fullRack: true });
const nine = Array(18).fill(0);
assert.deepEqual(nextRoll([...nine, 10]), { frame: 9, fullRack: true });       // 10e : strike, on recharge
assert.deepEqual(nextRoll([...nine, 10, 3]), { frame: 9, fullRack: false });
assert.deepEqual(nextRoll([...nine, 4, 6]), { frame: 9, fullRack: true });     // 10e : spare, 3e boule
assert.equal(nextRoll([...nine, 4, 5]), null);                                  // 10e ouvert : fini
assert.equal(nextRoll([...nine, 10, 10, 10]), null);
assert.equal(scoreCard([...nine, 10, 3, 7]).at(-1).marks.join(''), 'X3/');
console.log('score ok');
