// In-page autoplayer for tests: plays through the real page. import('/tools/bot.js').then(m => m.run())
import { NODES, HERO_IDS } from '/shared/data.js'; import { card } from '/shared/cards.js';
export const log = { acts: 0, passes: 0, grades: [0, 0, 0], phases: [], err: null };
export async function run({ err = 25 } = {}) {
  const w = ms => new Promise(r => setTimeout(r, ms)); let P = null, last = '';
  while (!window.__stop) { await w(4); const s = NB.st; if (!s) continue; const me = window.__me || 1;
    try {
      if (NB.pass) { if (P !== NB.pass) { P = NB.pass; log.passes++; if (P.live) P.times.forEach((t, i) => setTimeout(() => { const h = P.hush?.[i]; NB.press(P.kind === 'beat' || !h ? 'p' : 'd'); }, P.t0 + t + (Math.random() - .5) * 2 * err - performance.now())); const q = P; setTimeout(() => q.r.forEach(v => log.grades[v]++), P.t0 + P.times.at(-1) + 320 - performance.now()); } continue; }
      const key = s.phase + s.node; if (key !== last) { last = key; log.phases.push(key); }
      if (NB.busy || NB.queue) continue;
      if (s.phase === 'story') { NB.send({ t: 'next', i: s.story.i }); await w(40); } else if (s.phase === 'map' && s.votes[me] === undefined) { NB.send({ t: 'vote', v: NODES[s.node].links[0] }); await w(100); }
      else if (s.phase === 'event' && s.votes[me] === undefined) NB.send({ t: 'vote', v: 0 }); else if (s.phase === 'reward' && s.reward.offers && HERO_IDS.some(h => s.owners[h] === me && !s.reward.offers[h].done)) { const h = HERO_IDS.find(h => s.owners[h] === me && !s.reward.offers[h].done); NB.send({ t: 'pick', hero: h, id: s.reward.offers[h].cards[0] }); await w(60); } else if (['reward', 'camp'].includes(s.phase) && s.votes[me] === undefined) NB.send({ t: 'ready' }); else if (s.phase === 'defeat') { log.phases.push('LOST'); NB.send({ t: 'retry' }); await w(300); }
      else if (s.phase === 'battle' && s.battle.turn && s.owners[s.battle.turn.uid] === me) { const t = s.battle.turn, u = s.battle.units.find(x => x.uid === t.uid), f = s.battle.units.find(x => x.side === 'e' && x.hp > 0); if (!f) continue; const i = u.hand.findIndex(c => { const K = card(c); return K.cost <= u.en && K.target !== 'fallen'; }), K = i >= 0 && card(u.hand[i]); NB.send({ t: 'act', n: t.n, ...(s.battle.harmony >= 100 ? { do: 'chord' } : i < 0 ? { do: 'end' } : { card: i }), target: K && K.target === 'enemy' ? f.uid : u.uid }); log.acts++; await w(250); }
    } catch (e) { log.err = String(e.stack); } }
}
