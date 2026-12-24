// Joining, leaving, claiming and hostile input.
import { Game } from '../shared/engine.js'; import assert from 'node:assert';
const n = g => { const c = {}; for (const h in g.s.owners) c[g.s.owners[h]] = (c[g.s.owners[h]] || 0) + 1; return Object.values(c).sort().join(''); };
const g = new Game({ emit() {}, later() {} }); g.join(1, 'a'); assert.equal(n(g), '4'); g.join(2, 'b'); assert.equal(n(g), '22'); g.join(3, 'c'); assert.equal(n(g), '112'); g.join(4, 'd'); assert.equal(n(g), '1111'); assert.equal(g.join(5, 'e'), false);
g.handle(4, { t: 'claim', hero: 'corrow' }); assert.equal(g.s.owners.corrow, 4); assert.equal(n(g), '1111');
g.leave(1); assert.equal(n(g), '112'); g.leave(2); assert.equal(n(g), '22');
g.handle(3, { t: 'begin' }); assert.equal(g.s.phase, 'story'); g.handle(3, { t: 'skip' }); g.s.node = 'o1'; g.fight(['husk']);
g.nextTurn(); for (const m of [null, 5, 'x', {}, { t: 'act' }, { t: 'act', n: g.s.battle.turn?.n, card: -1 }, { t: 'act', n: g.s.battle.turn?.n, card: 'length' }, { t: 'keep', hero: 'wick', id: '__proto__' }, { t: 'pick', hero: 'wick', id: 'inch' }, { t: 'act', n: g.s.battle.turn?.n, card: 0, target: 'zz' }, { t: 'res', seq: 1, r: 'no' }, { t: 'learn', hero: '__proto__', what: 'x' }, { t: 'claim', hero: 'constructor' }, { t: 'diff', v: 'toString' }]) for (const p of [3, 4, 99]) g.handle(p, m);
assert.equal(g.s.phase, 'battle'); assert.equal(g.s.diff, 'standard'); console.log('party tests pass');
