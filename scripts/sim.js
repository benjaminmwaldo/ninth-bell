// Plays whole campaigns headless with bots of a given skill, checking invariants. node scripts/sim.js [runs]
import { Game } from '../shared/engine.js';
import * as D from '../shared/data.js';
import { card, CARDS } from '../shared/cards.js';
const runs = +process.argv[2] || 24, only = process.argv[3]; let bad = 0;
export function play(skill, nP, diff, seed) {
  let r = seed * 7919 + 13; const rng = () => (r = (r * 1103515245 + 12345) % 2147483648) / 2147483648;
  const q = []; let now = 0, id = 0; const later = (f, ms) => q.push({ at: now + ms, i: id++, f });
  const picks = {}; let cards = 0, ends = 0, msgs = 0, defeats = {}, turns = 0, chords = 0; const at = {}; let g;
  const bot = (pid, m) => { const s = g.s; for (const e of m.events) if ((e.k === 'perform' || e.k === 'attack') && e.seq) {
      const n = (e.beats || e.hits).length, end = e.beats ? e.beats[n - 1] : e.hits[n - 1][0];
      later(() => g.handle(pid, { t: 'res', seq: e.seq, r: Array.from({ length: n }, (_, i) => { const a = rng(); if (e.beats) return a < skill * .6 ? 2 : a < skill ? 1 : 0; const x = e.hits[i][1] === 'x'; return a < skill * .45 && !x ? 2 : a < skill ? 1 : 0; }) }), end + 300); } };
  const think = pid => { const s = g.s, vote = v => s.votes[pid] === undefined && g.handle(pid, { t: 'vote', v });
    const host = s.players[0].id === pid;
    if (s.phase === 'lobby' && host) g.handle(pid, { t: 'begin' });
    else if (s.phase === 'story') g.handle(pid, { t: 'next', i: s.story.i });
    else if (s.phase === 'map') { for (const h of D.HERO_IDS) if (s.owners[h] === pid) { while (s.heroes[h].pts) { const d = s.heroes[h].deck, x = d.find(c => CARDS[c]?.rar !== 'starter' && CARDS[c]), y = d.find(c => CARDS[c]); const was = s.heroes[h].pts; g.handle(pid, rng() < .3 && d.length > 11 ? { t: 'learn', hero: h, what: 'drop', id: d.find(c => CARDS[c.replace('+', '')].rar === 'starter') || d[0] } : { t: 'learn', hero: h, what: x || y ? 'tune' : 'edge', id: x || y }); if (s.heroes[h].pts === was) { g.handle(pid, { t: 'learn', hero: h, what: 'edge' }); break; } } if (s.bag.length) g.handle(pid, { t: 'charm', hero: h, id: s.bag[0] }); }
      const L = D.NODES[s.node].links; vote(L[Math.floor(rng() * L.length)]); }
    else if (s.phase === 'event') vote(Math.floor(rng() * 3)); else if (s.phase === 'ending') vote(rng() < .5 ? 'crack' : 'ring');
    else if (s.phase === 'reward' && s.reward.offers && D.HERO_IDS.some(h => s.owners[h] === pid && !s.reward.offers[h].done)) { for (const h of D.HERO_IDS) if (s.owners[h] === pid) { const o = s.reward.offers[h].cards, v = { common: 0, uncommon: 1, rare: 2, legendary: 3 }; const best = [...o].sort((a, b) => v[CARDS[b].rar] - v[CARDS[a].rar])[0]; picks[CARDS[best].rar] = (picks[CARDS[best].rar] || 0) + 1; g.handle(pid, { t: 'pick', hero: h, id: best }); } }
    else if (s.phase === 'camp' || s.phase === 'reward') s.votes[pid] === undefined && g.handle(pid, { t: 'ready' });
    else if (s.phase === 'defeat') { if (host) { const f = s.node; defeats[f] = (defeats[f] || 0) + 1; g.handle(pid, { t: 'retry' }); } }
    else if (s.phase === 'battle' && s.battle.turn && !g.pend) { const t = s.battle.turn, u = g.U(t.uid); if (u.side !== 'h' || s.owners[u.uid] !== pid || at.n === t.n) return; at.n = t.n; turns++;
      const foes = g.live('e').sort((a, b) => a.hp - b.hp), low = g.live('h').sort((a, b) => a.hp / a.max - b.hp / b.max)[0], dead = s.battle.units.find(x => x.side === 'h' && x.hp <= 0); let a = { do: 'end' };
      const val = c => { const K = card(c); if (K.cost > u.en) return -1; if (K.raise) return dead ? 9 : -1; if (K.en || K.draw > 1) return 6; if (K.self && u.hp < u.max * .3) return -1; const def = (K.shield || 0) / 20 * (u.shield > u.max * .25 ? .3 : 1) + (K.heal || 0) * (low.hp < low.max * .6 ? 6 : .5); return ((K.mult || 0) * (K.target === 'enemies' ? foes.length * .8 : 1) + (K.burn || 0) * .25 + def + (K.up ? .8 : 0)) / Math.max(.6, K.cost) + rng() * .4; };
      const best = u.hand.map((c, i) => [val(c), i]).sort((x, y) => y[0] - x[0])[0];
      if (s.battle.harmony >= 100) { a = { do: 'chord' }; chords++; } else if (s.flasks && u.en && (dead || low.hp < low.max * .3)) a = { do: 'draught', target: (dead || low).uid }; else if (best && best[0] >= 0) { const K = card(u.hand[best[1]]); a = { card: best[1], target: K.target === 'enemy' ? foes[0].uid : K.target === 'fallen' ? dead.uid : low.uid }; cards++; } else ends++;
      const before = t.n; g.handle(pid, { t: 'act', n: t.n, ...a }); if (g.s.battle?.turn?.n === before) throw Error('act refused ' + JSON.stringify(a)); } };
  g = new Game({ later, rng, emit: m => { msgs++; const c = JSON.parse(JSON.stringify(m)); for (const p of c.state.players) bot(p.id, c);
    if (c.state.battle) for (const u of c.state.battle.units) if (!(u.hp >= 0 && u.hp <= u.max) || !Number.isFinite(u.av)) throw Error('bad unit ' + JSON.stringify(u)); if (c.state.battle) for (const u of c.state.battle.units) if (u.side === 'h' && u.draw.length + u.hand.length + u.disc.length > c.state.heroes[u.uid].deck.length) throw Error('cards duplicated'); } });
  for (let i = 1; i <= nP; i++) g.join(i, 'P' + i);
  g.handle(1, { t: 'diff', v: diff });
  let guard = 0;
  while (g.s.phase !== 'end') { if (++guard > 25000) throw Error('stuck in ' + g.s.phase + ' ' + g.s.node + JSON.stringify(defeats)); for (const p of [...g.s.players]) think(p.id); if (g.s.phase === 'end') break;
    if (q.length) { q.sort((a, b) => a.at - b.at || a.i - b.i); const e = q.shift(); now = e.at; e.f(); }
    if (nP > 2 && guard === 900) { const p = g.s.players.pop(); g.s.players.push(p); g.leave(p.id); if (!D.HERO_IDS.every(h => g.s.players.some(p => p.id === g.s.owners[h]))) throw Error('orphan hero'); } }
  return { picks, cards, ends, defeats, turns, chords, min: now / 60000, lv: g.s.level };
}
if (process.argv[1].endsWith('sim.js')) {
  for (const [skill, diff] of [[.45, 'standard'], [.65, 'standard'], [.85, 'standard'], [.4, 'gentle'], [.8, 'sharp']]) {
    if (only && only !== skill + diff) continue;
    const R = [], D2 = {}; for (let i = 0; i < runs; i++) try { const x = play(skill, 1 + i % 4, diff, i + 1); R.push(x); for (const k in x.defeats) D2[k] = (D2[k] || 0) + x.defeats[k]; } catch (e) { bad++; console.log('FAIL', skill, i, e.message.slice(0, 200)); }
    const av = f => (R.reduce((a, x) => a + f(x), 0) / R.length).toFixed(1);
    console.log(`skill ${skill} ${diff}: ${R.length}/${runs} finished, battle min ${av(x => x.min)}, turns ${av(x => x.ends)}, cards/turn ${(R.reduce((a, x) => a + x.cards, 0) / R.reduce((a, x) => a + x.ends, 0)).toFixed(1)}, legendaries ${av(x => x.picks.legendary || 0)}, chords ${av(x => x.chords)}, lvl ${av(x => x.lv)}, defeats/run ${av(x => Object.values(x.defeats).reduce((a, b) => a + b, 0))}`, JSON.stringify(D2));
  }
  process.exit(bad ? 1 : 0);
}
