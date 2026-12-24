// Plays whole campaigns headless with bots of a given skill, checking invariants. node scripts/sim.js [runs]
import { Game } from '../shared/engine.js';
import * as D from '../shared/data.js';
const runs = +process.argv[2] || 24, only = process.argv[3]; let bad = 0;
export function play(skill, nP, diff, seed) {
  let r = seed * 7919 + 13; const rng = () => (r = (r * 1103515245 + 12345) % 2147483648) / 2147483648;
  const q = []; let now = 0, id = 0; const later = (f, ms) => q.push({ at: now + ms, i: id++, f });
  let msgs = 0, defeats = {}, turns = 0, chords = 0; const at = {}; let g;
  const bot = (pid, m) => { const s = g.s; for (const e of m.events) if ((e.k === 'perform' || e.k === 'attack') && e.seq) {
      const n = (e.beats || e.hits).length, end = e.beats ? e.beats[n - 1] : e.hits[n - 1][0];
      later(() => g.handle(pid, { t: 'res', seq: e.seq, r: Array.from({ length: n }, (_, i) => { const a = rng(); if (e.beats) return a < skill * .6 ? 2 : a < skill ? 1 : 0; const x = e.hits[i][1] === 'x'; return a < skill * .45 && !x ? 2 : a < skill ? 1 : 0; }) }), end + 300); } };
  const think = pid => { const s = g.s, vote = v => s.votes[pid] === undefined && g.handle(pid, { t: 'vote', v });
    const host = s.players[0].id === pid;
    if (s.phase === 'lobby' && host) g.handle(pid, { t: 'begin' });
    else if (s.phase === 'story') g.handle(pid, { t: 'next', i: s.story.i });
    else if (s.phase === 'map') { for (const h of D.HERO_IDS) if (s.owners[h] === pid) { for (const k of [...D.HEROES[h].skills, 'edge', 'vigor']) if (s.heroes[h].pts) g.handle(pid, { t: 'learn', hero: h, what: k }); if (s.bag.length) g.handle(pid, { t: 'charm', hero: h, id: s.bag[0] }); }
      const L = D.NODES[s.node].links; vote(L[Math.floor(rng() * L.length)]); }
    else if (s.phase === 'event') vote(Math.floor(rng() * 3)); else if (s.phase === 'ending') vote(rng() < .5 ? 'crack' : 'ring');
    else if (s.phase === 'camp' || s.phase === 'reward') s.votes[pid] === undefined && g.handle(pid, { t: 'ready' });
    else if (s.phase === 'defeat') { if (host) { const f = s.node; defeats[f] = (defeats[f] || 0) + 1; g.handle(pid, { t: 'retry' }); } }
    else if (s.phase === 'battle' && s.battle.turn && !g.pend) { const t = s.battle.turn, u = g.U(t.uid); if (u.side !== 'h' || s.owners[u.uid] !== pid || at.n === t.n) return; at.n = t.n; turns++;
      const foes = g.live('e').sort((a, b) => a.hp - b.hp), hs = g.live('h').sort((a, b) => a.hp / a.max - b.hp / b.max), H = s.heroes[u.uid], can = k => H.skills.includes(k) && u.ap >= D.SKILLS[k].ap, dead = s.battle.units.find(x => x.side === 'h' && x.hp <= 0);
      let a = ['strike', foes[0].uid]; const dmg = H.skills.filter(k => can(k) && D.SKILLS[k].mult).sort((a, b) => D.SKILLS[b].ap - D.SKILLS[a].ap);
      if (s.battle.harmony >= 100) { a = ['chord']; chords++; } else if (dead && can('relight')) a = ['relight', dead.uid];
      else if (hs[0].hp < hs[0].max * .45 && can('kindly')) a = ['kindly', hs[0].uid]; else if (hs[0].hp < hs[0].max * .35 && s.flasks) a = ['draught', hs[0].uid]; else if (dmg.length && rng() < .8) a = [dmg[0], foes[0].uid];
      const before = t.n; g.handle(pid, { t: 'act', n: t.n, skill: a[0], target: a[1] }); if (g.s.battle?.turn?.n === before) throw Error('act refused ' + a); } };
  g = new Game({ later, rng, emit: m => { msgs++; const c = JSON.parse(JSON.stringify(m)); for (const p of c.state.players) bot(p.id, c);
    if (c.state.battle) for (const u of c.state.battle.units) if (!(u.hp >= 0 && u.hp <= u.max) || !Number.isFinite(u.av)) throw Error('bad unit ' + JSON.stringify(u)); } });
  for (let i = 1; i <= nP; i++) g.join(i, 'P' + i);
  g.handle(1, { t: 'diff', v: diff });
  let guard = 0;
  while (g.s.phase !== 'end') { if (++guard > 15000) throw Error('stuck in ' + g.s.phase + ' ' + g.s.node + JSON.stringify(defeats)); for (const p of [...g.s.players]) think(p.id); if (g.s.phase === 'end') break;
    if (q.length) { q.sort((a, b) => a.at - b.at || a.i - b.i); const e = q.shift(); now = e.at; e.f(); }
    if (nP > 2 && guard === 900) { const p = g.s.players.pop(); g.s.players.push(p); g.leave(p.id); if (!D.HERO_IDS.every(h => g.s.players.some(p => p.id === g.s.owners[h]))) throw Error('orphan hero'); } }
  return { defeats, turns, chords, min: now / 60000, lv: g.s.level };
}
if (process.argv[1].endsWith('sim.js')) {
  for (const [skill, diff] of [[.45, 'standard'], [.65, 'standard'], [.85, 'standard'], [.4, 'gentle'], [.8, 'sharp']]) {
    if (only && only !== skill + diff) continue;
    const R = [], D2 = {}; for (let i = 0; i < runs; i++) try { const x = play(skill, 1 + i % 4, diff, i + 1); R.push(x); for (const k in x.defeats) D2[k] = (D2[k] || 0) + x.defeats[k]; } catch (e) { bad++; console.log('FAIL', skill, i, e.message.slice(0, 200)); }
    const av = f => (R.reduce((a, x) => a + f(x), 0) / R.length).toFixed(1);
    console.log(`skill ${skill} ${diff}: ${R.length}/${runs} finished, battle min ${av(x => x.min)}, turns ${av(x => x.turns)}, chords ${av(x => x.chords)}, lvl ${av(x => x.lv)}, defeats/run ${av(x => Object.values(x.defeats).reduce((a, b) => a + b, 0))}`, JSON.stringify(D2));
  }
  process.exit(bad ? 1 : 0);
}
