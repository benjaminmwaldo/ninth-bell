// Host-authoritative campaign and battle. No DOM: takes emit(msg) and later(fn, ms), so tests drive it headless.
import * as D from './data.js';
import { CARDS, STARTERS, ODDS, card, isCard, baseId, poolFor } from './cards.js';
const { HEROES, HERO_IDS, ENEMIES, NODES, CHARMS, STORY, EVENTS, DIFF } = D;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const xpNeed = lv => 2 + lv;

export class Game {
  constructor({ emit, later, rng = Math.random, save }) {
    this.emit = emit; this.later = later || ((f, ms) => setTimeout(f, ms)); this.rng = rng; this.onSave = save;
    this.seq = 0; this.pend = null;
    this.s = {
      phase: 'lobby', diff: 'standard', players: [], owners: {}, level: 1, xp: 0, flasks: 3, maxFlasks: 3,
      heroes: Object.fromEntries(HERO_IDS.map(id => [id, { hp: 0, deck: [...STARTERS[id]], keep: null, pts: 0, vigor: 0, edge: 0, charms: [] }])),
      bag: [], node: 'start', done: [], votes: {}, story: null, event: null, battle: null, reward: null, ending: null,
    };
    for (const id of HERO_IDS) this.s.heroes[id].hp = this.maxHp(id);
  }
  // ---- stats
  has(id, c) { return this.s.heroes[id]?.charms.includes(c); }
  maxHp(id) { const h = this.s.heroes[id]; return Math.round(HEROES[id].hp * (1 + .11 * (this.s.level - 1) + .1 * h.vigor) * (this.has(id, 'loop') ? 1.25 : 1)); }
  atk(id) { const h = this.s.heroes[id]; return HEROES[id].atk * (1 + .11 * (this.s.level - 1) + .08 * h.edge); }
  grow() { return 1 + .11 * (this.s.level - 1); }
  push(events = []) { this.emit({ t: 'step', events, state: this.s }); }
  note(text) { this.push([{ k: 'toast', text }]); }

  // ---- players
  join(pid, name) {
    if (this.s.players.length >= 4) return false;
    this.s.players.push({ id: pid, name }); this.deal(); this.push([{ k: 'toast', text: `${name} joined the road` }]); return true;
  }
  leave(pid) {
    const p = this.s.players.find(p => p.id === pid); if (!p) return;
    this.s.players = this.s.players.filter(q => q !== p); delete this.s.votes[pid];
    this.deal(); this.push([{ k: 'toast', text: `${p.name} left the road` }]);
    if (this.pend) { this.pend.need.delete(pid); this.checkPend(); }
    this.tally();
  }
  deal() { // keep existing claims; hand unclaimed heroes to whoever holds fewest
    const P = this.s.players, O = this.s.owners; if (!P.length) return;
    for (const h of HERO_IDS) if (!P.some(p => p.id === O[h])) delete O[h];
    const count = id => HERO_IDS.filter(h => O[h] === id).length;
    for (const h of HERO_IDS) if (!O[h]) O[h] = [...P].sort((a, b) => count(a.id) - count(b.id))[0].id;
    for (;;) { // level out, so nobody holds two more heroes than anyone else
      const by = [...P].sort((a, b) => count(b.id) - count(a.id)), rich = by[0].id, poor = by[by.length - 1].id;
      if (count(rich) - count(poor) < 2) break; O[HERO_IDS.filter(h => O[h] === rich).pop()] = poor;
    }
  }

  // ---- input from any player
  handle(pid, m) {
    if (!m || typeof m !== 'object' || !this.s.players.some(p => p.id === pid)) return;
    const s = this.s, own = h => HERO_IDS.includes(h) && s.owners[h] === pid, host = s.players[0].id === pid;
    switch (m.t) {
      case 'claim': // swap heroes in the lobby or on the road
        if ((s.phase === 'lobby' || s.phase === 'map' || s.phase === 'camp') && HERO_IDS.includes(m.hero) && s.owners[m.hero] !== pid) {
          const prev = s.owners[m.hero], mine = HERO_IDS.filter(own); s.owners[m.hero] = pid;
          if (!HERO_IDS.some(h => s.owners[h] === prev) && mine.length) s.owners[mine[mine.length - 1]] = prev;
          this.push();
        } break;
      case 'diff': if (host && Object.hasOwn(DIFF, m.v)) { s.diff = m.v; this.push(); } break;
      case 'keep': // one card from a player's own collection may start the journey with each hero
        if (s.phase === 'lobby' && own(m.hero)) { const c = isCard(m.id) && CARDS[baseId(m.id)]; s.heroes[m.hero].keep = c && c.rar !== 'starter' && [m.hero, 'any'].includes(c.hero) ? c.id : null; this.push(); } break;
      case 'pick': { const o = s.phase === 'reward' && s.reward.offers?.[m.hero]; if (!o || !own(m.hero) || o.done) break;
        if (o.cards.includes(m.id)) { s.heroes[m.hero].deck.push(m.id); o.done = m.id; this.push([{ k: 'got', id: m.id, pid }]); } else if (m.id === null) { o.done = 'none'; this.push(); } break; }
      case 'begin': if (host && s.phase === 'lobby') { for (const h of HERO_IDS) if (s.heroes[h].keep) s.heroes[h].deck.push(s.heroes[h].keep); this.enter(s.node, true); } break;
      case 'next': if (s.phase === 'story' && m.i === s.story.i) { if (++s.story.i >= STORY[s.story.id].lines.length) this.storyDone(); else this.push(); } break;
      case 'skip': if (s.phase === 'story' && host) this.storyDone(); break;
      case 'vote': if (['map', 'event', 'ending'].includes(s.phase)) { s.votes[pid] = m.v; this.push(); this.tally(); } break;
      case 'learn': if (own(m.hero)) this.learn(m.hero, m.what, m.id); break;
      case 'charm': if (own(m.hero)) this.charm(m.hero, m.id); break;
      case 'ready': if (s.phase === 'camp' || (s.phase === 'reward' && !HERO_IDS.some(h => own(h) && s.reward.offers && !s.reward.offers[h].done))) { s.votes[pid] = 1; this.push(); this.tally(); } break;
      case 'act': if (s.phase === 'battle') this.act(pid, m); break;
      case 'res': if (this.pend && m.seq === this.pend.seq && this.pend.need.has(pid)) {
        this.pend.res[pid] = Array.isArray(m.r) ? m.r.slice(0, 12).map(v => clamp(v | 0, 0, 2)) : []; this.pend.need.delete(pid); this.checkPend(); } break;
      case 'retry': if (s.phase === 'defeat') { this.restAll(1); s.flasks = s.maxFlasks; this.fight(s.foes); } break;
    }
  }
  tally() {
    const s = this.s, ids = s.players.map(p => p.id); if (!ids.length || !ids.every(i => s.votes[i] !== undefined)) return;
    if (s.phase === 'reward') { s.votes = {}; this.afterReward(); return; }
    if (s.phase === 'camp') { s.votes = {}; this.toMap(); return; }
    if (!['map', 'event', 'ending'].includes(s.phase)) return;
    const c = {}; for (const i of ids) c[s.votes[i]] = (c[s.votes[i]] || 0) + 1;
    const top = Math.max(...Object.values(c)); let pick = s.votes[ids[0]]; if (c[pick] !== top) pick = Object.keys(c).find(k => c[k] === top);
    s.votes = {};
    if (s.phase === 'map') { if (NODES[s.node].links.includes(pick)) this.enter(pick); else this.push(); }
    else if (s.phase === 'event') this.eventPick(+pick);
    else if (pick === 'crack' || pick === 'ring') { s.ending = pick; this.story(pick); } else this.push();
  }

  // ---- road
  enter(id, first) {
    const n = NODES[id], s = this.s; s.node = id; s.votes = {}; s.battle = null; s.reward = null;
    if (n.kind === 'story' || n.kind === 'camp') { if (n.kind === 'camp') { this.restAll(1); s.flasks = s.maxFlasks; if (!s.done.includes(id)) for (const h of HERO_IDS) s.heroes[h].pts++; } return this.story(n.story); }
    if (n.kind === 'event') { s.phase = 'event'; s.event = { id: n.event }; return this.push(); }
    if (n.pre && !s.done.includes('pre_' + id)) { s.done.push('pre_' + id); return this.story(n.pre); }
    this.fight(n.foes);
  }
  story(id) { this.s.phase = 'story'; this.s.story = { id, i: 0 }; this.push(); }
  storyDone() {
    const s = this.s, id = s.story.id, n = NODES[s.node];
    if (id === 'crack' || id === 'ring') { s.phase = 'end'; return this.push(); }
    if (id === 'bell') return this.fight(['bell']);
    if (n.kind === 'camp') { s.phase = 'camp'; s.votes = {}; return this.push(); }
    if (n.kind === 'story') return this.toMap();
    this.fight(n.foes);
  }
  toMap() { const s = this.s; if (!s.done.includes(s.node)) s.done.push(s.node); s.phase = 'map'; s.battle = null; s.votes = {}; this.push(); this.onSave?.(s); }
  restAll(f) { for (const h of HERO_IDS) { const H = this.s.heroes[h], M = this.maxHp(h); H.hp = clamp(Math.round(H.hp + M * f), 1, M); } }
  giveCharms(n) {
    const s = this.s, held = new Set([...s.bag, ...HERO_IDS.flatMap(h => s.heroes[h].charms)]), got = [];
    const pool = Object.keys(CHARMS).filter(c => !held.has(c));
    while (n-- > 0 && pool.length) got.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0]);
    s.bag.push(...got); return got;
  }
  eventPick(i) {
    const s = this.s, o = EVENTS[s.event.id].opts[i]; if (!o) return this.push(); const e = o[2]; let got = [];
    if (e.heal) this.restAll(e.heal);
    if (e.hurt) for (const h of HERO_IDS) s.heroes[h].hp = Math.max(1, Math.round(s.heroes[h].hp - this.maxHp(h) * e.hurt));
    if (e.flask) { s.maxFlasks++; s.flasks++; } if (e.point) for (const h of HERO_IDS) s.heroes[h].pts++;
    if (e.charm) got = this.giveCharms(e.charm);
    s.phase = 'reward'; s.reward = { title: o[0], text: o[1], charms: got, point: e.point || 0, flask: e.flask || 0, offers: e.card ? this.offers('event') : null }; this.push();
  }
  offers(kind) { // three different cards for each hero, rarity rolled per card
    return Object.fromEntries(HERO_IDS.map(h => { const got = []; while (got.length < 3) { let x = this.rng() * 100, rar; for (const k in ODDS[kind]) { rar = k; if ((x -= ODDS[kind][k]) < 0) break; } const L = poolFor(h, rar).filter(c => !got.includes(c)); if (L.length) got.push(L[Math.floor(this.rng() * L.length)]); } return [h, { cards: got, done: null }]; }));
  }
  learn(h, what, id) {
    const H = this.s.heroes[h], i = H.deck.indexOf(id); if (H.pts < 1 || this.s.phase === 'battle') return;
    if (what === 'vigor' || what === 'edge') { if (H[what] >= 5) return; H[what]++; if (what === 'vigor') H.hp = Math.min(this.maxHp(h), H.hp + Math.round(HEROES[h].hp * .1)); }
    else if (what === 'tune' && i >= 0 && !id.endsWith('+')) H.deck[i] = id + '+'; else if (what === 'drop' && i >= 0 && H.deck.length > 6) H.deck.splice(i, 1); else return;
    H.pts--; this.push();
  }
  charm(h, id) {
    const s = this.s, H = s.heroes[h]; if (s.phase === 'battle') return;
    if (H.charms.includes(id)) { H.charms = H.charms.filter(c => c !== id); s.bag.push(id); }
    else if (s.bag.includes(id) && H.charms.length < 3) { s.bag = s.bag.filter(c => c !== id); H.charms.push(id); } else return;
    H.hp = Math.min(H.hp, this.maxHp(h)); this.push();
  }

  // ---- battle
  fight(foes) {
    const s = this.s; s.phase = 'battle'; s.votes = {}; s.foes = foes;
    const mk = (uid, side, spd, o) => ({ uid, side, spd, av: 0, st: {}, shield: 0, ...o });
    const units = HERO_IDS.map(h => { const H = s.heroes[h]; if (H.hp < 1) H.hp = 1;
      return mk(h, 'h', HEROES[h].spd * (this.has(h, 'spindle') ? 1.12 : 1), { hp: H.hp, max: this.maxHp(h), en: 0, bonus: this.has(h, 'halfpenny') ? 2 : 0, res: h === 'vesper' ? 1 : 0, played: 0, draw: this.shuffle(H.deck), hand: [], disc: [], wish: this.has(h, 'wishbone') }); });
    foes.forEach((f, i) => { const E = ENEMIES[f]; units.push(mk('e' + i, 'e', E.spd, { id: f, hp: Math.round(E.hp * D.FOE_HP), max: Math.round(E.hp * D.FOE_HP), crack: 0, cmax: Math.round(E.crack * D.FOE_CRACK), broken: 0, turns: 0 })); });
    for (const u of units) u.av = 10000 / u.spd * (.85 + this.rng() * .3) * (u.side === 'h' ? .85 : 1);
    for (const u of units) if (u.side === 'e') this.plan(u);
    s.battle = { units, harmony: 0, turn: null, order: [], tutorial: !!NODES[s.node].tutorial, bg: NODES[s.node].bg || D.REGIONS[NODES[s.node].r].bg, n: (this.bn = (this.bn || 0) + 1) };
    this.order(); this.push([{ k: 'begin' }]); this.wait(1600, () => this.nextTurn());
  }
  shuffle(L) { L = [...L]; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; }
  deal5(u, n) { while (n-- > 0 && u.hand.length < 9) { if (!u.draw.length) { if (!u.disc.length) return; u.draw = this.shuffle(u.disc); u.disc = []; } u.hand.push(u.draw.pop()); } }
  // Enemies commit to a move in advance, and everyone can see it.
  plan(u) {
    const E = ENEMIES[u.id]; let L = E.atks.filter(a => !(a.heal && u.hp > u.max * .7)); if (E.late && u.hp < u.max * .5) L = [...L, ...E.late, ...E.late];
    L = L.filter(a => a.name !== u.last || L.length === 1); if (!u.turns) L = [E.atks[0]]; const a = L[Math.floor(this.rng() * L.length)];
    u.next = { name: a.name, tgt: a.tgt, n: a.hits.length, dmg: Math.round(E.atk * D.FOE_DMG * a.mult * Math.sqrt(a.hits.length) * DIFF[this.s.diff].dmg * .75) };
  }
  wait(ms, f) { const b = this.s.battle; this.later(() => { if (this.s.battle === b && b) f(); }, ms); }
  U(id) { return this.s.battle.units.find(u => u.uid === id); }
  live(side) { return this.s.battle.units.filter(u => u.side === side && u.hp > 0); }
  order() {
    const sim = this.s.battle.units.filter(u => u.hp > 0).map(u => ({ uid: u.uid, av: u.av, step: 10000 / u.spd })), o = [];
    while (o.length < 8 && sim.length) { const n = sim.reduce((a, b) => a.av <= b.av ? a : b); o.push(n.uid); n.av += n.step; }
    this.s.battle.order = o;
  }
  checkEnd() {
    const s = this.s; if (!s.battle || s.battle.over) return true;
    if (!this.live('e').length) { s.battle.over = 1; this.push([{ k: 'win' }]); this.wait(2200, () => this.victory()); return true; }
    if (!this.live('h').length) { s.battle.over = 1; this.push([{ k: 'lose' }]); this.wait(2200, () => { s.phase = 'defeat'; s.battle = null; this.push(); }); return true; }
    return false;
  }
  nextTurn() {
    if (this.checkEnd()) return;
    const b = this.s.battle, u = b.units.filter(u => u.hp > 0).reduce((a, c) => a.av <= c.av ? a : c), dt = u.av;
    for (const v of b.units) v.av -= dt; u.av = 10000 / u.spd;
    const ev = [];
    if (u.st.burn) {
      const n = u.st.burn, d = Math.round(u.side === 'h' ? u.max * .05 : this.atk('wick') * .28 * n);
      u.st.burn = u.side === 'h' ? n - 1 : Math.max(0, n - 1); u.hp = Math.max(u.side === 'h' ? 1 : 0, u.hp - d); ev.push({ k: 'dmg', uid: u.uid, n: d, hp: u.hp, burn: 1 });
    }
    if (u.hp <= 0) { ev.push({ k: 'die', uid: u.uid }); this.order(); this.push(ev); return this.wait(900, () => this.nextTurn()); }
    if (u.side === 'h') {
      if (this.has(u.uid, 'pips')) this.heal(u, u.max * .05, ev);
      u.shield = Math.floor(u.shield / 2); u.en = 3 + Math.min(3, u.bonus); u.bonus = 0; u.played = 0; if (u.uid === 'vesper') u.res = Math.min(5, u.res + 1);
      this.deal5(u, 5 + (this.has(u.uid, 'spindle') ? 1 : 0)); b.turn = { uid: u.uid, n: ++this.seq }; b.actor = u.uid; this.order(); this.push([...ev, { k: 'turn', uid: u.uid }]);
    } else {
      b.turn = { uid: u.uid, n: ++this.seq }; b.actor = u.uid; this.order();
      if (u.broken) { u.broken = 0; u.crack = 0; this.push([...ev, { k: 'toastAt', uid: u.uid, text: 'Recovering' }]); return this.wait(1100, () => { this.tick(u); this.nextTurn(); }); }
      this.push([...ev, { k: 'turn', uid: u.uid }]); this.wait(ev.length ? 1100 : 650, () => this.foeAct(u));
    }
  }
  tick(u) { for (const k of ['weak', 'slow', 'up', 'stand']) if (u.st[k]) u.st[k]--; }
  heal(u, n, ev) { if (u.hp <= 0) return; const v = Math.min(u.max - u.hp, Math.round(n)); u.hp += v; ev.push({ k: 'heal', uid: u.uid, n: v, hp: u.hp }); }
  // Ask every player to play a timed passage, then resolve with whatever came back.
  passage(ev, ms, done) {
    const seq = ++this.seq; ev.seq = seq;
    this.pend = { seq, need: new Set(this.s.players.map(p => p.id)), res: {}, done };
    this.push([ev]); this.later(() => { if (this.pend?.seq === seq) { this.pend.need.clear(); this.checkPend(); } }, ms + 3500);
  }
  checkPend() { const p = this.pend; if (p && !p.need.size) { this.pend = null; if (this.s.battle) p.done(p.res); } }

  act(pid, m) { // m.card is a hand index; or m.do is 'end' | 'draught' | 'chord'
    const s = this.s, b = s.battle, t = b.turn; if (!t || this.pend || b.over || m.n !== t.n) return;
    const u = this.U(t.uid); if (u.side !== 'h' || s.owners[u.uid] !== pid || u.hp <= 0) return;
    if (m.do === 'end') { b.turn = null; u.disc.push(...u.hand); u.hand = []; u.en = 0; if (u.uid === 'sedge') u.res = 0; this.tick(u); this.order(); this.push(); return this.wait(250, () => this.nextTurn()); }
    let K, id = null; if (m.do === 'draught') K = D.DRAUGHT; else if (m.do === 'chord') K = D.CHORD; else { id = Number.isInteger(m.card) ? u.hand[m.card] : null; if (!id) return; K = card(id); }
    const chord = K === D.CHORD, tg = this.U(m.target);
    if (u.en < K.cost || (chord && b.harmony < 100) || (K.item && s.flasks < 1)) return;
    if (K.target === 'enemy' && !(tg?.side === 'e' && tg.hp > 0)) return; if (K.target === 'ally' && !(tg?.side === 'h' && tg.hp > 0)) return;
    if (K.target === 'fallen' && !(tg?.side === 'h' && tg.hp <= 0)) return; if (K.target === 'anyone' && tg?.side !== 'h') return;
    const tgs = K.target === 'enemies' ? this.live('e') : K.target === 'allies' ? this.live('h') : K.target === 'self' ? [u] : [tg];
    u.en -= K.cost; if (id) { u.hand.splice(m.card, 1); if (!K.once) u.disc.push(id); } if (K.item) s.flasks--; if (chord) b.harmony = 0; b.turn = null;
    const ev = { k: 'perform', uid: u.uid, card: id, kind: chord ? 'chord' : K.item ? 'draught' : 'card', targets: tgs.map(x => x.uid), beats: K.beats, owner: pid };
    const done = res => this.resolveAct(u, K, tgs, res, pid);
    if (!K.beats.length) { this.push([ev]); return this.wait(450, () => done({})); }
    this.passage(ev, K.beats[K.beats.length - 1] + 400, done);
  }
  resolveAct(u, K, tgs, res, pid) {
    const b = this.s.battle, ev = [], N = K.beats.length, ids = Object.keys(res), chord = K === D.CHORD, G = this.grow();
    const score = r => N ? K.beats.reduce((a, _, i) => a + (r?.[i] || 0), 0) / (2 * N) : 0; // 0..1
    const mine = chord ? (ids.length ? ids.reduce((a, i) => a + score(res[i]), 0) / ids.length : 0) : score(res[pid]), perfects = (res[pid] || []).filter(v => v === 2).length;
    if (!chord && N) { // Harmony: averaged over everyone who played the beats, so party size does not matter
      const others = ids.filter(i => i !== String(pid)).map(i => score(res[i])), avg = (mine + others.reduce((a, c) => a + c, 0)) / (1 + others.length);
      b.harmony = clamp(b.harmony + (avg * (2 + N * .6) + others.filter(v => v >= .5).length * .5) * (this.has(u.uid, 'choirpage') ? 1.5 : 1) + (K.harm || 0), 0, 100);
    }
    if (K.self) { const c = Math.round(u.max * K.self); u.hp = Math.max(1, u.hp - c); ev.push({ k: 'dmg', uid: u.uid, n: c, hp: u.hp, burn: 1 }); if (u.uid === 'wick') u.res = Math.min(5, u.res + 1); }
    let spent = 0; if (K.spend) { spent = u.res; u.res = 0; } else if (u.uid === 'corrow' && perfects === N && N) u.res = Math.min(5, u.res + 1);
    const healUp = this.has(u.uid, 'letter') ? 1.3 : 1, q = .8 + mine * .4, shield = (t, n) => { t.shield = Math.min(Math.round(t.max * .8), t.shield + Math.round(n * G * q)); ev.push({ k: 'shield', uid: t.uid }); };
    if (K.mult) for (const t of tgs) if (t.hp > 0) { // a clean play is worth exactly the number printed on the card
      let p = this.atk(u.uid) * K.mult * (chord ? .6 + mine * .6 : .7 + mine * .3), burn = t.st.burn || 0;
      if (K.spend) p *= 1 + spent * K.spend; if (K.miss) p *= 1 + (1 - u.hp / u.max) * K.miss; if (K.perCard) p *= 1 + u.played * K.perCard; if (K.perBurn) p *= 1 + burn * K.perBurn;
      if (K.detonate) { p += this.atk(u.uid) * K.detonate * burn; t.st.burn = 0; }
      if (K.yank) { const n = t.st.thread || 0; p *= 1 + n * K.yank; t.av += n * 4; t.st.thread = 0; }
      if (u.uid === 'wick' || u.uid === 'sedge') p *= 1 + u.res * .04;
      if (u.st.up) p *= 1.35; if (u.st.weak) p *= .75;
      if (this.has(u.uid, 'ember')) p *= 1.15; if (this.has(u.uid, 'clinker') && burn) p *= 1.2;
      if (this.has(u.uid, 'tuningfork') && N) p *= 1 + .15 * perfects / N; if (this.has(u.uid, 'lastcoin') && u.hp < u.max / 2) p *= 1.35;
      this.hurtFoe(t, p, (K.crack || 0) * (.7 + mine * .3) * (this.has(u.uid, 'hourglass') ? 1.35 : 1), ev, N || 1);
      if (t.hp > 0) { if (K.burn) t.st.burn = Math.min(15, (t.st.burn || 0) + K.burn); if (K.thread) t.st.thread = Math.min(9, (t.st.thread || 0) + K.thread); if (K.weak) t.st.weak = Math.max(t.st.weak || 0, K.weak); if (K.delay) t.av += K.delay; }
    }
    for (const t of tgs) if (t.side === 'h') {
      if (K.raise || (K.item && t.hp <= 0)) { if (t.hp <= 0) { t.hp = Math.round(t.max * (K.raise || .3)); t.av = 5000 / t.spd; t.st = {}; ev.push({ k: 'rise', uid: t.uid, hp: t.hp }); } continue; }
      if (K.heal) this.heal(t, t.max * (K.heal + (K.light ? u.res * K.light : 0)) * (N ? q : 1) * healUp, ev);
      if (K.cleanse) for (const a of ['burn', 'weak', 'slow']) delete t.st[a];
      if (K.shield) shield(t, K.shield); if (K.up) { t.st.up = Math.max(t.st.up || 0, K.up + (t === u ? 1 : 0)); ev.push({ k: 'toastAt', uid: t.uid, text: 'Attack up' }); } if (K.give) t.bonus += K.give;
    }
    if (K.light) u.res = 0; if (K.guard) shield(u, K.guard); if (K.party) for (const h of this.live('h')) this.heal(h, h.max * K.party * q * healUp, ev); if (K.stand) u.st.stand = K.stand + 1;
    if (K.res) u.res = Math.min(5, u.res + K.res); if (K.en) u.en = Math.min(9, u.en + K.en); if (K.draw) this.deal5(u, K.draw);
    if (!chord && !K.item) u.played++; if (u.uid === 'sedge') u.res = Math.min(5, u.played);
    this.order(); this.push([{ k: 'resolve', uid: u.uid, score: mine, n: N }, ...ev]);
    this.wait(420, () => { if (this.checkEnd()) return; b.turn = { uid: u.uid, n: ++this.seq }; this.push(); });
  }
  hurtFoe(t, p, crack, ev, hits = 1) {
    const E = ENEMIES[t.id]; p *= 100 / (100 + E.def * 3) * (t.broken ? 1.4 : 1) * (t.st.weak ? 1.25 : 1) * (.94 + this.rng() * .12);
    const n = Math.max(1, Math.round(p)); t.hp = Math.max(0, t.hp - n); ev.push({ k: 'dmg', uid: t.uid, n, hp: t.hp, hits });
    if (t.hp <= 0) return ev.push({ k: 'die', uid: t.uid });
    if (!t.broken) { t.crack = Math.min(t.cmax, t.crack + crack); if (t.crack >= t.cmax) { t.broken = 1; t.av += 10000 / t.spd * .35; ev.push({ k: 'break', uid: t.uid }); } }
  }
  foeAct(u) {
    const E = ENEMIES[u.id], a = [...E.atks, ...(E.late || [])].find(x => x.name === u.next.name); u.last = a.name; u.turns++;
    if (a.tgt === 'self') {
      const ev = [{ k: 'cast', uid: u.uid, name: a.name }]; if (a.up) u.st.up = a.up + 1;
      const t = a.name === 'Restitution' ? this.live('e').reduce((x, y) => x.hp / x.max < y.hp / y.max ? x : y) : u; this.heal(t, t.max * a.heal, ev);
      this.tick(u); this.plan(u); this.push(ev); return this.wait(1500, () => this.nextTurn());
    }
    let H = this.live('h'); const guard = H.find(h => h.st.stand); let tg;
    if (a.tgt === 'all') tg = H; else { const bag = [...H]; const pick = () => bag.splice(Math.floor(this.rng() * bag.length), 1)[0]; tg = guard ? [guard] : [pick()]; if (guard) bag.splice(bag.indexOf(guard), 1); if (a.tgt === 'two' && bag.length) tg.push(pick()); }
    const own = { ...this.s.owners }; // judged by whoever held the hero when the blow began
    this.passage({ k: 'attack', uid: u.uid, name: a.name, targets: tg.map(t => t.uid), hits: a.hits }, a.hits[a.hits.length - 1][0] + 500, res => this.resolveFoe(u, a, tg, res, own));
  }
  resolveFoe(u, a, tg, res, own) { // per hit: 0 taken, 1 dodged, 2 parried
    const s = this.s, ev = [], base = ENEMIES[u.id].atk * D.FOE_DMG * a.mult / Math.sqrt(a.hits.length) * DIFF[s.diff].dmg * (u.st.up ? 1.3 : 1) * (u.st.weak ? .85 : 1); let counters = [];
    for (const t of tg) {
      const r = res[own[t.uid]] || []; let par = 0, dmg = 0, normal = 0;
      a.hits.forEach(([, k], i) => {
        const v = k === 'x' && r[i] === 2 ? 0 : (r[i] || 0); if (k !== 'x') normal++;
        if (v === 2) { par++; t.bonus = Math.min(2, t.bonus + (par === 1 ? 1 : 0)); if (t.uid === 'corrow') t.res = Math.min(5, t.res + 1); if (this.has(t.uid, 'thimble')) this.heal(t, t.max * .06, ev); this.s.battle.harmony = Math.min(100, this.s.battle.harmony + 2); }
        else if (v === 1) { if (this.has(t.uid, 'mothwing') && this.rng() < .5) t.bonus = Math.min(2, t.bonus + 1); }
        else dmg += base * 100 / (100 + HEROES[t.uid].def * 3) * (t.st.weak ? 1.2 : 1) * (t.st.stand ? .75 : 1) * (this.has(t.uid, 'ferrule') ? .82 : 1) * (.92 + this.rng() * .16);
      });
      if (dmg > 0) {
        dmg = Math.round(dmg); const abs = Math.min(t.shield, dmg); t.shield -= abs; dmg -= abs;
        if (dmg >= t.hp && t.wish) { t.wish = false; dmg = t.hp - 1; ev.push({ k: 'toastAt', uid: t.uid, text: 'Wishbone!' }); }
        t.hp = Math.max(0, t.hp - dmg); ev.push({ k: 'dmg', uid: t.uid, n: dmg, hp: t.hp, abs });
        if (t.hp <= 0) { t.st = {}; t.shield = 0; ev.push({ k: 'die', uid: t.uid }); } else if (a.ail) t.st[a.ail] = a.ail === 'burn' ? 3 : 2;
        if (a.ail === 'slow' && t.hp > 0) t.av += 18;
      } else ev.push({ k: 'safe', uid: t.uid, parry: par > 0 });
      if (normal && par === normal && dmg === 0 && t.hp > 0) counters.push(t);
    }
    if (counters.length) { ev.push({ k: 'counter', uids: counters.map(c => c.uid), foe: u.uid }); for (const c of counters) if (u.hp > 0) this.hurtFoe(u, this.atk(c.uid) * 1.5 * (this.has(c.uid, 'grudge') ? 2 : 1), 16, ev); }
    this.tick(u); if (u.hp > 0) this.plan(u); this.order(); this.push(ev); this.wait(counters.length ? 1700 : 1000, () => this.nextTurn());
  }
  victory() {
    const s = this.s, n = NODES[s.node], b = s.battle;
    for (const h of HERO_IDS) s.heroes[h].hp = clamp(Math.round(Math.max(this.U(h).hp, 1) + this.maxHp(h) * .18), 1, this.maxHp(h));
    const xp = b.units.filter(u => u.side === 'e').reduce((a, u) => a + ENEMIES[u.id].xp, 0) + (n.kind === 'elite' ? 1 : 0);
    if (n.next && b.units.some(u => u.side === 'e' && u.id === n.foes[0])) { this.restAll(.5); s.flasks = Math.max(s.flasks, 2); s.battle = null; return this.story(n.next); }
    if (b.units.some(u => u.id === 'bell')) { s.phase = 'ending'; s.battle = null; s.votes = {}; return this.push(); }
    s.xp += xp; let ups = 0; while (s.xp >= xpNeed(s.level)) { s.xp -= xpNeed(s.level); s.level++; ups++; for (const h of HERO_IDS) { s.heroes[h].pts++; s.heroes[h].hp = Math.min(this.maxHp(h), s.heroes[h].hp + 12); } }
    const got = this.giveCharms(n.kind === 'boss' ? 2 : 1);
    s.phase = 'reward'; s.battle = null; s.reward = { title: n.kind === 'boss' ? 'The way is open' : 'The road is quiet again', text: '', charms: got, ups, xp, offers: this.offers(n.kind) }; this.push();
  }
  afterReward() { this.toMap(); }
  // ---- save and resume (on the road only)
  static resume(saved, opts) { const g = new Game(opts); g.s = { ...g.s, ...JSON.parse(JSON.stringify(saved)), players: [], owners: {}, votes: {}, phase: 'map', battle: null }; return g; }
}
