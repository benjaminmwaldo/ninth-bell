import * as D from '../shared/data.js';
import { xpNeed } from '../shared/engine.js';
import * as N from './net.js';
import { Stage } from './gl.js';
import { S as SND, start as audioOn, setMood, volume } from './audio.js';
import { SIZES } from './art/sizes.js';
const { HERO_IDS, HEROES, SKILLS, ENEMIES, NODES, CHARMS, STORY, EVENTS, DIFF, AIL } = D;
const $ = q => document.querySelector(q), ui = $('#ui'), fx = $('#fx'), X = fx.getContext('2d');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), wait = ms => new Promise(r => setTimeout(r, ms));
let st = null, me = 0, net = null, code = null, queue = [], busy = false, foe = null, picking = null, pass = null, overlay = null, joinErr = '', left = false, floats = [], cue = null, shown = { bn: -1 };
const cfg = { m: .7, s: .9, shake: 1, ...JSON.parse(localStorage.getItem('ninthbell.cfg') || '{}') };
let stage; try { stage = new Stage($('#gl')); } catch (e) { ui.innerHTML = `<div class="sheet"><div class="mid"><h2>This browser cannot draw the game</h2><p>${esc(e.message)} Try a current Chrome, Edge or Firefox with hardware acceleration on.</p></div></div>`; throw e; }
const art = n => `url(client/art/${n}.webp)`, mine = h => st.owners[h] === me, owner = h => st.players.find(p => p.id === st.owners[h])?.name || '', host = () => st.players[0]?.id === me;
const face = (id, s = 260) => { const z = SIZES[id], x = { corrow: 45, wick: 56, sedge: 44, vesper: 38, moth: 40, mirejack: 20, maunder: 25, slaghound: 25, scale: 50 }[id] ?? 50; return `background-image:${art(id)};background-size:${s}% auto;background-position:${x}% 2%`; };
const send = m => net?.send(m);
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600); }

// ---- messages arrive in order; each step's events play out before its state is shown
function onMsg(m) {
  if (m.t === 'you') { me = m.id; code = m.code; return; } if (m.t === 'full') { joinErr = 'That party already has four players.'; net = null; left = true; return; }
  if (m.t === 'step') { queue.push(m); pump(); }
}
async function pump() {
  if (busy) return; busy = true;
  while (queue.length) { const m = queue.shift(); try { if (m.state.battle) await field(m.state); for (const e of m.events) await play(e, m.state); } catch (e) { console.error(e); }
    const was = st?.phase; st = m.state; if (was !== st.phase) { overlay = null; picking = null; } scene(); render(); }
  busy = false;
}
const HP = { corrow: [-1.6, .8], wick: [-2.85, -.7], sedge: [-3.7, 1.1], vesper: [-4.55, -.6] }, EP = [[[3, .2]], [[2.2, .8], [4, -.6]], [[1.7, .7], [3.1, -.9], [4.2, .7]]];
async function field(s) { // build the stage when a new battle begins
  if (shown.bn === s.battle.n) return; shown = { bn: s.battle.n }; stage.units.clear(); floats = []; foe = null;
  const es = s.battle.units.filter(u => u.side === 'e'); setMood(es.some(u => ENEMIES[u.id].boss) ? 'boss' : 'battle'); ui.innerHTML = ''; ui.className = '';
  await Promise.all([...HERO_IDS, ...es.map(e => e.id)].flatMap(a => [stage.load(a), stage.load(a + '_atk')]).concat(stage.load(s.battle.bg)));
  for (const u of s.battle.units) { const h = u.side === 'h', p = h ? HP[u.uid] : EP[es.length - 1][es.indexOf(u)]; stage.unit(u.uid, { art: h ? u.uid : u.id, side: u.side, hx: p[0], hz: p[1], h: h ? { corrow: 2.65, wick: 2.55, sedge: 2.45, vesper: 2.6 }[u.uid] : 2.5 * ENEMIES[u.id].scale, float: u.id === 'eel' || u.id === 'bell', dis: u.hp > 0 ? 0 : h ? 0 : 1, down: h && u.hp <= 0 }); hpOf[u.uid] = u.hp; if (h && u.hp <= 0) stage.units.get(u.uid).al = .35; }
  stage.setBg(s.battle.bg); shot();
}
const hpOf = {};
function scene() {
  if (st.phase === 'battle') return; if (shown.bn !== -1) { shown = { bn: -1 }; stage.units.clear(); } stage.look(0, 1.9, 9.6);
  const bg = st.phase === 'story' ? STORY[st.story.id].bg : st.phase === 'event' ? EVENTS[st.event.id].bg : st.phase === 'map' ? 'bg_map' : ['camp', 'lobby'].includes(st.phase) ? 'bg_camp' : st.phase === 'end' ? 'bg_title' : D.REGIONS[NODES[st.node].r].bg;
  stage.setBg(bg); setMood(['camp', 'end'].includes(st.phase) || st.story?.id?.startsWith('camp') ? 'camp' : 'road');
}
const U = id => stage.units.get(id), shot = (x = 0, y = 1.9, z = 10.2, tx, ty) => stage.look(x, y, z, tx, ty), shake = v => stage.shake = Math.max(stage.shake, v * cfg.shake);
const HC = { corrow: [2.2, 1.2, .5], wick: [2.6, 1.6, .4], sedge: [1, 2, 1.6], vesper: [1.2, 1.9, 2.6] };
function tween(ms, f) { return new Promise(r => { const t0 = performance.now(); const s = () => { const k = Math.min(1, (performance.now() - t0) / ms); f(k); k < 1 ? setTimeout(s, 12) : r(); }; s(); }); }
const ease = k => k * k * (3 - 2 * k);
function go(u, x, z, ms, hop = 0) { const a = u.x, b = u.z; const id = u.mv = {}; return tween(ms, k => { if (u.mv !== id) return; const e = ease(k); u.x = a + (x - a) * e; u.z = b + (z - b) * e; u.y = Math.sin(k * Math.PI) * hop; }); }
function float(uid, text, c = '#fff1d6', size = 26, dy = 0) { const u = U(uid); if (u) floats.push({ x: u.x, y: u.h * .8 + dy, z: u.z, text, c, size, t: performance.now(), dx: (Math.random() - .5) * 26 }); }

async function play(e, s) {
  const u = e.uid && U(e.uid);
  switch (e.k) {
    case 'toast': toast(e.text); break;
    case 'begin': cue = { t: NODES[s.node].kind === 'boss' ? ENEMIES[s.battle.units.find(x => x.side === 'e').id].name : NODES[s.node].name, until: performance.now() + 1500 }; SND.chord(); await wait(900); break;
    case 'turn': if (u) { u.sel = 1; for (const v of stage.units.values()) if (v !== u) v.sel = 0; if (u.side === 'h') { shot(-1.1, 1.8, 9.3, -.7, 1.85); } else shot(.6, 1.85, 9.4); } break;
    case 'toastAt': float(e.uid, e.text, '#ffe0a3', 21); await wait(250); break;
    case 'cast': cue = { t: e.name, until: performance.now() + 1200 }; if (u) { u.pose = '_atk'; stage.motes(u.x, 0, u.z, [2, .8, .3]); setTimeout(() => u.pose = '', 700); } await wait(500); break;
    case 'dmg': if (!u) break; hpOf[e.uid] = e.hp; if (e.n > 0) { float(e.uid, e.n, e.burn ? '#ff9d57' : u.side === 'h' ? '#ff8a70' : '#fff1d6', u.side === 'e' ? 24 + Math.min(26, e.n / 12) : 27); u.flash = .7; u.fc = e.burn ? [2, .7, .2] : [1.6, 1.4, 1.2]; u.shake = .16; if (u.side === 'e' && !e.burn) { stage.burst(u.x - .2, u.h * .55, u.z, [2.4, 1.5, .6], 26, 5); shake(Math.min(.35, e.n / 500)); SND.hit(e.n > 120); } if (e.burn) stage.motes(u.x, .2, u.z, [2.2, .8, .2], 14); } else if (e.abs) float(e.uid, 'Shielded', '#bfe3f7', 21); await wait(110); break;
    case 'heal': if (!u) break; hpOf[e.uid] = e.hp; if (e.n > 0) { float(e.uid, '+' + e.n, '#a9e8bd', 26); stage.motes(u.x, 0, u.z, [.8, 1.9, 1]); SND.heal(); } await wait(90); break;
    case 'shield': if (u) { stage.ring(u.x, u.z, [.8, 1.6, 2.2]); stage.motes(u.x, 0, u.z, [.8, 1.6, 2.2]); float(e.uid, 'Shield', '#bfe3f7', 21); } break;
    case 'break': if (u) { SND.crack(); float(e.uid, 'Cracked', '#ffd08a', 34, .3); stage.burst(u.x, u.h * .6, u.z, [2.8, 2, .8], 60, 8); stage.flash = .25 * cfg.shake; shake(.4); tween(300, k => u.lean = -.12 * k); } await wait(550); break;
    case 'die': if (u) { hpOf[e.uid] = 0; if (u.side === 'e') { SND.crack(); stage.motes(u.x, 0, u.z, [2.6, 1.1, .3], 60); await tween(800, k => u.dis = k); } else { float(e.uid, 'Fallen', '#ff8a70', 28); SND.lose(); u.pose = ''; await tween(500, k => { u.al = 1 - .65 * k; u.squash = -.25 * k; }); u.squash = 0; } } break;
    case 'rise': if (u) { hpOf[e.uid] = e.hp; u.al = 1; stage.motes(u.x, 0, u.z, [2.4, 1.6, .5], 50); SND.heal(); float(e.uid, 'Risen', '#ffe0a3', 28); } break;
    case 'counter': { const f = U(e.foe); cue = { t: 'Answered', until: performance.now() + 900 }; SND.parry(); shot(1, 1.7, 7.6, 1.2, 1.7); await Promise.all(e.uids.map(async id => { const h = U(id); h.pose = '_atk'; await go(h, f.x - 1.4, f.z + .15, 170); stage.slash(f.x, f.h * .55, f.z, HC[id], 1); shake(.3); await wait(260); h.pose = ''; go(h, h.hx, h.hz, 260); })); break; }
    case 'resolve': { const good = e.score > .92 ? 'Flawless' : null; if (good) float(e.uid, good, '#ffe9b8', 24, .4); if (u && u.side === 'h') setTimeout(() => { u.pose = ''; go(u, u.hx, u.hz, 280); }, 260); shot(.2, 1.85, 9.6); break; }
    case 'win': SND.win(); cue = { t: 'It is quiet', until: performance.now() + 1900 }; shot(-1, 1.7, 8.2, -1.5, 1.7); break;
    case 'lose': SND.lose(); cue = { t: 'The note goes out', until: performance.now() + 1900 }; break;
    case 'perform': await perform(e, s); break;
    case 'attack': await attack(e, s); break;
  }
}
// A timed passage. Judged entirely on this machine, so network lag never costs a beat.
function passage(times, kind, targets, opts) { return new Promise(done => {
  const t0 = performance.now() + 350, P = pass = { t0, times, kind, targets, r: times.map(() => 0), judged: times.map(() => 0), lock: 0, ...opts }; if (st) render();
  const end = () => { if (pass === P) pass = null; done(P.r); render(); };
  times.forEach((t, i) => setTimeout(() => { if (!P.judged[i]) { P.judged[i] = 1; P.onMiss?.(i); } }, t0 + t + P.late - performance.now())); setTimeout(end, t0 + times[times.length - 1] + 330 - performance.now());
}); }
function press(kind) {
  const P = pass, now = performance.now(); if (!P || !P.live || now < P.lock) return; const t = now - P.t0; let b = -1, bd = 1e9;
  P.times.forEach((x, i) => { const d = Math.abs(t - x); if (!P.judged[i] && d < bd) { bd = d; b = i; } }); if (b < 0) return;
  if (P.kind === 'beat') { if (bd > 330) return; P.lock = now + 90; P.judged[b] = 1; P.r[b] = bd <= D.BEAT_MS * Math.max(1, P.win) ? 2 : bd <= D.BEAT_OK * P.win ? 1 : 0; P.onHit(b, P.r[b]); return; }
  P.lock = now + 260; const hush = P.hush[b];
  if (kind === 'p') { if (bd <= D.PARRY_MS * P.win && !hush) { P.judged[b] = 1; P.r[b] = 2; P.lock = now + 60; } else { P.early = bd < 420 ? (hush ? 'Hushed: dodge it' : t < P.times[b] ? 'Too early' : 'Too late') : ''; if (P.early) float(P.targets[0], P.early, '#d9b49a', 20, .5); P.onGuard?.(); return; } }
  else if (bd <= D.DODGE_MS * P.win) { P.judged[b] = 1; P.r[b] = 1; P.lock = now + 120; } else { P.onDodge?.(); return; }
  P.onHit(b, P.r[b]);
}
async function perform(e, s) {
  const u = U(e.uid), K = SKILLS[e.skill], hostile = !!K.mult, tg = e.targets.map(U).filter(Boolean), f = tg[0], c = HC[e.uid], me2 = e.owner === me; for (const v of stage.units.values()) v.sel = 0; picking = null;
  cue = { t: K.name, sub: !e.beats.length ? '' : e.skill === 'chord' ? 'Everyone plays' : me2 ? 'Press on the closing ring' : 'Answer the beats to build Harmony', until: performance.now() + 1500 };
  if (!e.beats.length) { stage.motes(f.x, 0, f.z, [1.8, 1.4, .6]); SND.heal(); await wait(450); return; }
  if (e.skill === 'chord') { SND.chord(); shot(0, 1.6, 8.4, 0, 1.7); for (const h of HERO_IDS) { const v = U(h); if (v.al > .9) { v.pose = '_atk'; stage.ring(v.x, v.z, HC[h]); } } }
  else if (hostile) { const all = tg.length > 1; shot(all ? .8 : 1.4, 1.65, all ? 8.8 : 7.3, 1.4, 1.6); go(u, all ? .2 : f.x - 1.9, all ? .7 : f.z + .1, 330, .25); } else { shot(-2.2, 1.6, 7.2, -2.4, 1.5); stage.ring(u.x, u.z, c); }
  const act = (i, r) => { const chord = e.skill === 'chord'; if (r) SND.beat(i + (r === 2 ? 0 : 0), r === 2); else SND.miss(); float(f.id, ['Missed', 'Good', 'Perfect'][r], ['#b9a995', '#e8d3a8', '#fff2c4'][r], 22, .45); if (r === 2) stage.flash = .05 * cfg.shake; };
  e.beats.forEach((b, i) => setTimeout(() => { // the body moves on the beat whatever anyone pressed
    if (!hostile) { stage.motes(f.x, 0, f.z, c, 16); u.pose = '_grd'; return; } u.pose = '_atk'; u.squash = .07; tween(180, k => u.squash = .07 * (1 - k));
    const T = tg.filter(t => t.dis < .5); if (e.skill === 'chord') { const h = U(HERO_IDS[i % 4]); for (const t of T) stage.slash(t.x, t.h * .55, t.z, HC[h.id], i % 2 ? 1 : -1); shake(.2); } else for (const t of T) { stage.slash(t.x, t.h * (.4 + Math.random() * .3), t.z, c, i % 2 ? 1 : -1); t.flash = .35; t.fc = c; t.shake = .1; } shake(.1); if (i < e.beats.length - 1) setTimeout(() => { if (e.skill !== 'chord') u.pose = ''; }, 190);
  }, b + 350));
  const r = await passage(e.beats, 'beat', [f.id], { live: true, late: D.BEAT_OK * win(s) + 10, win: win(s), onHit: act, onMiss: i => act(i, 0) });
  send({ t: 'res', seq: e.seq, r }); if (e.skill === 'chord') for (const h of HERO_IDS) setTimeout(() => U(h) && (U(h).pose = ''), 300);
}
const win = s => DIFF[s.diff].win * (s.battle.tutorial ? 1.25 : 1);
async function attack(e, s) {
  const u = U(e.uid), tg = e.targets.map(U), my = e.targets.filter(t => s.owners[t] === me), one = tg.length === 1, f = tg[0], first = s.battle.tutorial; for (const v of stage.units.values()) v.sel = 0;
  cue = { t: e.name, sub: my.length ? (first ? 'Space to parry when the ring closes. Shift to dodge, which is easier.' : e.hits.some(h => h[1]) ? 'Red blows can only be dodged' : '') : `${s.players.find(p => p.id === s.owners[f.id])?.name || 'An ally'} is defending`, until: performance.now() + (first ? 2600 : 1500) };
  shot(one ? -1.6 : -1.1, 1.6, one ? 7.4 : 9, one ? -1.3 : -1, 1.55); const px = one ? f.x + 2 : -.3, pz = one ? f.z - .1 : .4; setTimeout(() => go(u, px, pz, 420, .1), 150);
  const live = my.map(U).filter(Boolean);
  e.hits.forEach(([t, k], i) => { const prev = i ? e.hits[i - 1][0] : 0, wind = Math.min(430, (t - prev) * .7); setTimeout(() => { SND.tell(k); u.pose = ''; tween(wind * .8, q => u.lean = .13 * ease(q)); if (k) { u.flash = .6; u.fc = [1.8, .2, .1]; } }, 350 + t - wind);
    setTimeout(() => { u.pose = '_atk'; tween(110, q => { u.lean = .13 - .3 * q; }); tween(260, q => u.x = px - Math.sin(q * Math.PI) * .75); setTimeout(() => { u.lean = 0; if (i === e.hits.length - 1) u.pose = ''; }, 270); }, 350 + t - 95); });
  const hitFx = i => { for (const h of live) { h.flash = .75; h.fc = [1.7, .4, .3]; h.shake = .2; stage.burst(h.x, h.h * .55, h.z, [2, .6, .3], 16, 4); } if (live.length) { SND.hit(); shake(.22); } };
  const ok = (i, r) => { for (const h of live) if (r === 2) { h.pose = '_grd'; stage.burst(h.x + .55, h.h * .6, h.z, [2.8, 2.2, 1], 34, 6); go(h, h.hx - .15, h.hz, 90); setTimeout(() => { h.pose = ''; go(h, h.hx, h.hz, 140); }, 230); float(h.id, 'Parried', '#ffe9b0', 25, .3); } else { go(h, h.hx - 1.1, h.hz - .3, 130, .3).then(() => setTimeout(() => go(h, h.hx, h.hz, 200), 90)); float(h.id, 'Dodged', '#bfe0d6', 22, .3); } if (r === 2) { SND.parry(); stage.flash = .1 * cfg.shake; shake(.12); } else SND.dodge(); };
  const r = await passage(e.hits.map(h => h[0]), 'def', e.targets, { live: !!my.length, hush: e.hits.map(h => h[1] === 'x'), win: win(s), late: D.DODGE_MS * win(s) + 8, onHit: ok, onMiss: hitFx, onGuard: () => { for (const h of live) { h.pose = '_grd'; setTimeout(() => h.pose = '', 200); } }, onDodge: () => { SND.dodge(); for (const h of live) go(h, h.hx - .7, h.hz, 110, .2).then(() => go(h, h.hx, h.hz, 160)); } });
  send({ t: 'res', seq: e.seq, r }); go(u, u.hx, u.hz, 380, .1); setTimeout(() => shot(), 300);
}

// ---- overlay canvas: timing rings, names, health, numbers
function drawFx(now) {
  const r = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight; if (fx.width !== W * r || fx.height !== H * r) { fx.width = W * r; fx.height = H * r; } X.setTransform(r, 0, 0, r, 0, 0); X.clearRect(0, 0, W, H); X.textAlign = 'center'; X.lineJoin = 'round';
  const font = z => X.font = `${z}px "Palatino Linotype",Palatino,Georgia,serif`, txt = (t, x, y, c, a = 1) => { X.globalAlpha = a; X.strokeStyle = 'rgba(12,8,6,.85)'; X.lineWidth = 5; X.strokeText(t, x, y); X.fillStyle = c; X.fillText(t, x, y); X.globalAlpha = 1; };
  const s = st, placed = []; if (s?.battle && shown.bn === s.battle.n) for (const b of s.battle.units) if (b.side === 'e' && (hpOf[b.uid] ?? b.hp) > 0) { const u = U(b.uid); if (!u || u.dis > .1) continue; const p = stage.proj(u.x, u.y + (u.float ? .3 : 0) + u.h + .22, u.z), boss = ENEMIES[b.id].boss, w = boss ? 200 : 116, x = Math.min(W - w / 2 - 8, p[0]); let y = Math.max(W < 900 ? 96 : 62, p[1]); for (let i = 0; i < 4; i++) for (const q of placed) if (Math.abs(q[0] - x) < w + 6 && Math.abs(q[1] - y) < 46) y = q[1] + 46; placed.push([x, y]); font(15); txt(ENEMIES[b.id].name, x, y - 13, foe === b.uid ? '#ffe0a3' : '#eadfc9'); u.bar = (u.bar ?? 1) + ((hpOf[b.uid] ?? b.hp) / b.max - (u.bar ?? 1)) * .15; X.fillStyle = 'rgba(12,8,6,.8)'; X.fillRect(x - w / 2 - 1, y - 7, w + 2, 12); X.fillStyle = '#b5442f'; X.fillRect(x - w / 2, y - 6, w * u.bar, 6); X.fillStyle = b.broken ? '#fff' : '#e3b062'; X.fillRect(x - w / 2, y + 1, w * b.crack / b.cmax, 3); const a = Object.entries(b.st).filter(q => q[1] > 0).map(q => `${AIL[q[0]]} ${q[1]}`).concat(b.broken ? ['Cracked'] : []).join('  '); if (a) { font(13); txt(a, x, y + 20, '#ffce94'); } if (foe === b.uid && picking !== 'off') { X.fillStyle = '#ffe0a3'; X.beginPath(); X.moveTo(x - 7, y - 40); X.lineTo(x + 7, y - 40); X.lineTo(x, y - 31); X.fill(); } }
  if (pass) { const P = pass, t = now - P.t0; const seen = P.targets.map(U).filter(Boolean); P.times.forEach((x, i) => { const d = x - t; if (d > 750 || d < -160 || (P.judged[i] && P.r[i])) return; const h = P.hush?.[i], col = h ? '#ff5a42' : P.kind === 'beat' ? '#ffd08a' : '#f6ead0'; for (const u of seen) { const p = stage.proj(u.x, u.h * .55, u.z), k = Math.max(0, d / 750), R0 = 30; X.globalAlpha = P.live ? Math.min(1, (750 - d) / 200) : .3; X.lineWidth = 8; X.strokeStyle = 'rgba(12,8,6,.6)'; X.beginPath(); X.arc(p[0], p[1], R0, 0, 7); X.stroke(); X.lineWidth = 4; X.strokeStyle = col; X.beginPath(); X.arc(p[0], p[1], R0, 0, 7); X.stroke(); X.setLineDash(h ? [12, 9] : []); X.lineWidth = 3 + (1 - k) * 2; X.beginPath(); X.arc(p[0], p[1], R0 + k * 95, 0, 7); X.stroke(); X.setLineDash([]); if (h) { font(17); X.globalAlpha = P.live ? 1 : .3; txt('Dodge', p[0], p[1] + 6, '#ffb09f'); } } X.globalAlpha = 1; }); }
  floats = floats.filter(f => { const a = (now - f.t) / 1100; if (a >= 1) return false; const p = stage.proj(f.x, f.y, f.z), z = f.size * (a < .1 ? 1.5 - a * 5 : 1); font(z); txt(f.text, p[0] + f.dx, p[1] - 60 * (1 - (1 - a) ** 3), f.c, Math.min(1, (1 - a) * 2.5)); return true; });
  if (cue) { if (now > cue.until) cue = null; else { const a = Math.min(1, (cue.until - now) / 300); font(34); txt(cue.t, W / 2, H * .17, '#fff1d6', a); if (cue.sub) { font(18); txt(cue.sub, W / 2, H * .17 + 28, '#e6d2ab', a); } } }
}
function frame() { const now = performance.now(); stage.dim = overlay ? .5 : 0; stage.frame(now); drawFx(now); }
(function loop() { frame(); requestAnimationFrame(loop); })();

// ---- interface
const heroCard = (h) => { const H = HEROES[h]; return `<button class="hero ${mine(h) ? 'mine' : ''}" data-m='{"t":"claim","hero":"${h}"}'><div class="pic" style="background-image:${art(h)}"></div><h3>${H.name}</h3><span class="who">${mine(h) ? 'Played by you' : 'Played by ' + esc(owner(h))}</span><p class="dim">${H.blurb}</p></button>`; };
const fxText = o => [o.xp && `${o.xp} experience`, o.ups && `Level up. Every hero has a point to spend.`, o.point && `Every hero gains a point.`, o.flask && `One more healing flask.`].filter(Boolean).map(t => `<p>${t}</p>`).join('') + (o.charms || []).map(c => `<p><span class="who">${CHARMS[c][0]}.</span> ${CHARMS[c][1]}</p>`).join('');
const waiting = () => { const n = st.players.filter(p => st.votes[p.id] === undefined); return st.votes[me] !== undefined && n.length ? `<p class="dim">Waiting for ${n.map(p => esc(p.name)).join(', ')}</p>` : ''; };
const link = () => `${location.origin}${location.pathname}?join=${code}`;
const VIEWS = {
  title() { const sv = saved(), q = new URLSearchParams(location.search).get('join') || ''; return `<div class="title"><h1>Before the Ninth Bell</h1><p>Four made people. One bell to break. One to four players.</p><p class="turnphone dim">Best with your phone turned sideways.</p><div class="row"><input id="name" maxlength="14" placeholder="Your name" aria-label="Your name" value="${esc(cfg.name || '')}"></div><div class="row"><input id="code" class="code" maxlength="5" placeholder="Code" aria-label="Party code" value="${esc(q.replace(/\W/g, '').slice(0, 5))}"><button data-a="join" class="${q ? 'main' : ''}">Join party</button></div><div class="row"><button data-a="host" class="${q ? '' : 'main'}">Host a party</button><button data-a="solo">Play alone</button><button data-a="how">How to play</button></div>${sv ? `<div class="row"><button data-a="resume">Continue your journey: ${NODES[sv.node].name}, level ${sv.level}</button></div>` : ''}<p class="err" role="alert">${esc(joinErr)}</p></div>`; },
  lobby() { return `<div class="sheet"><div><div class="row"><h2>Who walks the road?</h2><span class="gap"></span>${code ? `<span class="dim">Party code</span><span class="codebig">${code}</span><button data-a="copy">Copy invite link</button>` : ''}</div><p class="dim">${st.players.map(p => esc(p.name)).join(', ')}. All four heroes always travel; click one to play it. With fewer players, each of you plays more than one.</p><div class="heroes">${HERO_IDS.map(heroCard).join('')}</div><div class="row">${Object.entries(DIFF).map(([k, d]) => `<button class="${st.diff === k ? 'on' : ''}" ${host() ? '' : 'disabled'} data-m='{"t":"diff","v":"${k}"}'>${d.name}</button>`).join('')}<span class="dim">Changes timing windows and damage.</span><span class="gap"></span><button data-a="how">How to play</button>${host() ? `<button class="main" data-m='{"t":"begin"}'>Set out</button>` : `<span class="dim">Waiting for ${esc(st.players[0].name)} to set out</span>`}</div></div></div>`; },
  story() { const L = STORY[st.story.id].lines[st.story.i], n = L[0] && (HEROES[L[0]]?.name || ENEMIES[L[0]].name); return `<div class="talk" data-m='${JSON.stringify({ t: 'next', i: st.story.i })}'>${n ? `<div class="n who">${n}</div>` : ''}<p class="${n ? '' : 'nar'}">${L[1]}</p><div class="row"><button class="main" data-m='${JSON.stringify({ t: 'next', i: st.story.i })}'>Continue</button>${host() ? `<button data-m='{"t":"skip"}'>Skip scene</button>` : ''}</div></div>`; },
  map() { const n = NODES[st.node], P = Object.entries(NODES), kind = { fight: 'Fight', elite: 'Hard fight, better road', event: 'Something strange', camp: 'Rest and refill flasks', boss: 'Boss' }; return `<div class="map"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${P.flatMap(([, a]) => a.links.filter(l => NODES[l]).map(l => `<line x1="${a.x * 100}" y1="${a.y * 100}" x2="${NODES[l].x * 100}" y2="${NODES[l].y * 100}" stroke="#4a2c18" stroke-width="2.5" stroke-dasharray="7 6" vector-effect="non-scaling-stroke"/>`)).join('')}</svg>${P.map(([k, a]) => `<button class="node ${k === st.node ? 'here' : st.done.includes(k) ? 'done' : n.links.includes(k) ? 'go' : ''}" style="left:${a.x * 100}%;top:${a.y * 100}%" ${n.links.includes(k) ? `data-m='{"t":"vote","v":"${k}"}'` : 'disabled'} aria-label="${a.name}" title="${a.name}"></button>`).join('')}<div class="road"><div class="row"><h2>${D.REGIONS[n.r].name}</h2><span class="dim">Level ${st.level}, ${st.xp} of ${xpNeed(st.level)} experience, ${st.flasks} flasks</span><span class="gap"></span><button data-a="party" class="${HERO_IDS.some(h => mine(h) && st.heroes[h].pts) || st.bag.length ? 'main' : ''}">Heroes and charms${st.bag.length ? ` (${st.bag.length} new)` : ''}</button></div><div class="opts">${n.links.map(l => `<button class="${st.votes[me] === l ? 'on' : ''}" data-m='{"t":"vote","v":"${l}"}'><h3>${NODES[l].name}</h3><span class="dim">${kind[NODES[l].kind]}</span></button>`).join('')}</div>${waiting()}</div></div>`; },
  event() { const e = EVENTS[st.event.id]; return `<div class="sheet"><div class="mid"><h2>${NODES[st.node].name}</h2><p>${e.text}</p>${e.opts.map((o, i) => `<button class="choice ${st.votes[me] === i ? 'on' : ''}" data-m='{"t":"vote","v":${i}}'>${o[0]}</button>`).join('')}${waiting()}</div></div>`; },
  reward() { const r = st.reward; return `<div class="sheet"><div class="mid"><h2>${r.title}</h2>${r.text ? `<p>${r.text}</p>` : ''}${fxText(r)}<div class="row"><button class="main" ${st.votes[me] !== undefined ? 'disabled' : ''} data-m='{"t":"ready"}'>Back to the road</button><button data-a="party">Heroes and charms</button></div>${waiting()}</div></div>`; },
  camp() { return `<div class="title" style="width:min(34rem,90%)"><h2>${NODES[st.node].name}</h2><p>Everyone is rested and the flasks are full. A good moment to learn something.</p><div class="row"><button data-a="party" class="main">Heroes and charms</button><button ${st.votes[me] !== undefined ? 'disabled' : ''} data-m='{"t":"ready"}'>Break camp</button></div>${waiting()}</div>`; },
  defeat() { return `<div class="sheet"><div class="mid"><h2>The road goes quiet</h2><p>Not every ending has to be kept. Vesper remembers how the light stood before this, and you can stand in it again.</p><button class="main" data-m='{"t":"retry"}'>Try the fight again</button></div></div>`; },
  ending() { return `<div class="sheet"><div class="mid"><h2>The ninth bell, cooling</h2><p>It hangs open in front of you, very nearly finished, and it is listening. You have one chance to decide what it was for.</p><button class="choice ${st.votes[me] === 'crack' ? 'on' : ''}" data-m='{"t":"vote","v":"crack"}'>Crack it, so no one can ever ring it</button><button class="choice ${st.votes[me] === 'ring' ? 'on' : ''}" data-m='{"t":"vote","v":"ring"}'>Ring it once, very softly, and let everyone hear each other</button>${waiting()}</div></div>`; },
  end() { return `<div class="title"><h1>Before the Ninth Bell</h1><p>${st.ending === 'crack' ? 'The bell is broken. The note is their own.' : 'The bell rang once, and everyone was counted.'}</p><p class="dim">Walked by ${st.players.map(p => esc(p.name)).join(', ')}, to level ${st.level}. There is another way to end it.</p><div class="row"><button class="main" data-a="reload">Return to the title</button></div></div>`; },
  battle() {
    const b = st.battle, by = u => b.units.find(x => x.uid === u), t = b.turn && by(b.turn.uid), myT = t?.side === 'h' && mine(t.uid) && !pass, pips = (n, m, r = '') => `<div class="pips ${r}">${Array.from({ length: m }, (_, i) => `<i class="${i < n ? 'f' : ''}"></i>`).join('')}</div>`;
    const cards = HERO_IDS.map(h => { const u = by(h), pk = picking && picking !== 'off' && (SKILLS[picking].target === 'ally' ? u.hp > 0 : u.hp <= 0); return `<div class="card ${t?.uid === h ? 'act' : ''} ${pk ? 'pick' : ''} ${u.hp <= 0 ? 'dead' : ''}" style="--c:${HEROES[h].color}" ${pk ? `data-pick="${h}" role="button" tabindex="0"` : ''}><b>${HEROES[h].name.split(' ')[0]} <span class="dim num">${u.hp}/${u.max}</span></b><div class="bar"><i style="transform:scaleX(${u.hp / u.max})"></i>${u.shield ? `<i class="sh" style="transform:scaleX(${Math.min(1, u.shield / u.max)})"></i>` : ''}</div>${pips(u.ap, 9)}${pips(u.res, 5, 'r')}<small>${Object.entries(u.st).filter(q => q[1] > 0).map(q => AIL[q[0]]).join(', ') || esc(owner(h))}</small></div>`; }).join('');
    let menu = ''; if (myT) { const L = ['strike', ...st.heroes[t.uid].skills, 'draught', ...(b.harmony >= 100 ? ['chord'] : [])]; menu = `<div class="menu"><div class="tip">${picking && picking !== 'off' ? `${SKILLS[picking].name}: choose ${SKILLS[picking].target === 'fallen' ? 'a fallen hero' : 'a hero'} below. Esc to go back.` : `<span class="who">${HEROES[t.uid].name.split(' ')[0]}</span>, ${t.ap} AP, ${t.res} ${HEROES[t.uid].res}. <span id="tip">${b.tutorial ? 'Strike earns AP. Skills spend it. Click an enemy to aim.' : 'Click an enemy to aim, then choose.'}</span>`}</div><div class="sk">${L.map((k, i) => { const K = SKILLS[k], no = t.ap < K.ap || (K.item && !st.flasks) || (K.target === 'fallen' && !b.units.some(u => u.side === 'h' && u.hp <= 0)); return `<button data-skill="${k}" class="${k === 'chord' ? 'main' : picking === k ? 'on' : ''}" ${no ? 'disabled' : ''} data-tip="${esc(K.text)}"><kbd>${i + 1}</kbd><span>${K.name}</span><span>${K.item ? st.flasks + ' left' : K.ap ? K.ap + ' AP' : k === 'strike' ? '+AP' : ''}</span></button>`; }).join('')}</div></div>`; } else if (t?.side === 'h' && !pass) menu = `<div class="menu"><div class="tip">${esc(owner(t.uid))} is choosing for ${HEROES[t.uid].name.split(' ')[0]}. Get ready to answer.</div></div>`;
    return `<div class="order" aria-label="Turn order">${[...(b.actor ? [b.actor] : []), ...b.order].slice(0, 8).map(o => { const u = by(o); return `<i class="${u.side}" style="${face(u.side === 'h' ? o : u.id, ['bell', 'tollkeeper', 'scale', 'clapper'].includes(u.id) ? 125 : 260)}" title="${u.side === 'h' ? HEROES[o].name : ENEMIES[u.id].name}"></i>`; }).join('')}</div><div class="harm"><span>Harmony${b.harmony >= 100 ? ': the Chord is ready' : ''}</span><div class="bar"><i style="transform:scaleX(${b.harmony / 100})"></i></div></div><div class="cards" ${pass ? 'style="opacity:.8"' : ''}>${cards}</div>${menu}${pass?.live && touch ? (pass.kind === 'beat' ? `<div class="pads"><span></span><button data-press="p">Strike</button></div>` : `<div class="pads"><button data-press="d">Dodge</button><button data-press="p">Parry</button></div>`) : ''}`;
  },
};
const party = () => `<div class="sheet"><div><div class="row"><h2>Heroes and charms</h2><span class="gap"></span><button class="main" data-a="close">Done</button></div><p class="dim">Each hero can wear three charms. You can change only the heroes you play.</p><div class="party">${HERO_IDS.map(h => { const H = st.heroes[h], K = HEROES[h], can = mine(h); return `<section class="${can ? 'mine' : ''}"><h3>${K.name}</h3><span class="who">${can ? `${H.pts} point${H.pts === 1 ? '' : 's'} to spend` : esc(owner(h))}</span>${K.skills.map(k => H.skills.includes(k) ? `<div class="known">${SKILLS[k].name}<small>${SKILLS[k].text}</small></div>` : `<button ${can && H.pts ? '' : 'disabled'} data-m='{"t":"learn","hero":"${h}","what":"${k}"}'>Learn ${SKILLS[k].name}, ${SKILLS[k].ap} AP<small>${SKILLS[k].text}</small></button>`).join('')}<button ${can && H.pts && H.vigor < 5 ? '' : 'disabled'} data-m='{"t":"learn","hero":"${h}","what":"vigor"}'>Health +10% (${H.vigor}/5)</button><button ${can && H.pts && H.edge < 5 ? '' : 'disabled'} data-m='{"t":"learn","hero":"${h}","what":"edge"}'>Attack +8% (${H.edge}/5)</button>${H.charms.map(c => `<button class="on" ${can ? '' : 'disabled'} data-m='{"t":"charm","hero":"${h}","id":"${c}"}'>${CHARMS[c][0]}<small>${CHARMS[c][1]} Click to remove.</small></button>`).join('')}</section>`; }).join('')}</div>${st.bag.length ? `<h3>In the bag</h3>${st.bag.map(c => `<div class="row" style="margin:.5rem 0"><span style="flex:1 1 16rem"><span class="who">${CHARMS[c][0]}.</span> ${CHARMS[c][1]}</span>${HERO_IDS.filter(mine).map(h => `<button ${st.heroes[h].charms.length > 2 ? 'disabled' : ''} data-m='{"t":"charm","hero":"${h}","id":"${c}"}'>${HEROES[h].name.split(' ')[0]}</button>`).join('')}</div>`).join('')}` : ''}</div></div>`;
const how = () => `<div class="sheet"><div class="mid how"><h2>How to play</h2><ul><li>On your hero's turn, click an enemy to aim, then choose a skill or press its number. Strike earns AP. Skills spend it.</li><li>When a ring closes, press Space or click on the beat. Good timing means more damage, healing and Crack.</li><li>When a friend attacks, press the same beats. That is Answering, and it fills Harmony faster. At full Harmony, anyone can call the Chord.</li><li>When an enemy attacks your hero, press Space or left click to parry, or Shift or right click to dodge. Parries are tight, earn AP, and parrying every blow strikes back. Dodges are forgiving.</li><li>Dashed red rings are hushed blows. They cannot be parried.</li><li>The gold line under an enemy's health is Crack. Fill it and they lose a turn and take 40% more damage.</li></ul><label>Music <input type="range" data-cfg="m" min="0" max="1" step=".05" value="${cfg.m}"></label><label>Sounds <input type="range" data-cfg="s" min="0" max="1" step=".05" value="${cfg.s}"></label><label>Shake and flashes <input type="range" data-cfg="shake" min="0" max="1" step=".1" value="${cfg.shake}"></label><button class="main" data-a="close">Close</button></div></div>`;
const saved = () => { try { const s = JSON.parse(localStorage.getItem(N.SAVE)); return s && NODES[s.node] ? s : null; } catch { return null; } };
let touch = matchMedia('(pointer:coarse)').matches, html = '';
function render() {
  const v = !net || !st ? 'title' : st.phase; if (v === 'battle') { const L = st.battle.units.filter(u => u.side === 'e' && u.hp > 0); if (!L.some(u => u.uid === foe)) foe = L[0]?.uid; }
  const h = overlay === 'how' ? how() : overlay === 'party' && st && v !== 'battle' ? party() : VIEWS[v]() + (net && v !== 'lobby' && v !== 'end' ? `<div class="corner"><button data-a="how">Help</button></div>` : '');
  if (h === html && ui.innerHTML) return; const sc = ui.querySelector('.sheet')?.scrollTop, nm = $('#name')?.value, cd = $('#code')?.value, fo = document.activeElement?.dataset?.m; html = h; ui.className = v; ui.innerHTML = h; if (sc) { const s2 = ui.querySelector('.sheet'); if (s2) s2.scrollTop = sc; } if (nm && $('#name')) $('#name').value = nm; if (cd && $('#code')) $('#code').value = cd; if (fo) [...ui.querySelectorAll('[data-m]')].find(e => e.dataset.m === fo)?.focus();
}
async function begin(kind) {
  const name = $('#name').value.trim(); cfg.name = name; keep(); joinErr = kind === 'solo' ? '' : 'Connecting...'; const c = $('#code').value.trim(), sv = saved(); render(); const err = $('.err'); if (err) err.textContent = joinErr;
  try {
    if (kind === 'join') { if (c.length < 5) throw Error('Enter the five-character code.'); net = await N.join(c, name, { onMsg, onClose: () => { net = null; st = null; stage.units.clear(); shown = { bn: -1 }; joinErr ||= 'The connection to the host was lost. Join again with the same code to carry on.'; stage.setBg('bg_title'); html = ''; render(); } }); }
    else { const buf = []; let open = false; const o = await N.host(name, { online: kind !== 'solo', saved: kind === 'resume' ? sv : null, onErr: toast, onMsg: m => open ? onMsg(m) : buf.push(m) }); net = o; window.NB.game = o.game; open = true; buf.forEach(onMsg); }
    joinErr = '';
  } catch (e) { net = null; joinErr = e.message?.startsWith('Enter') || e.message?.startsWith('The conn') ? e.message : N.friendly(e); html = ''; render(); }
}
const keep = () => { try { localStorage.setItem('ninthbell.cfg', JSON.stringify(cfg)); } catch { /* storage off */ } };
function useSkill(k) { const b = st?.battle, t = b?.turn; if (!t || pass || busy || !mine(t.uid)) return; const K = SKILLS[k]; if (['ally', 'fallen'].includes(K.target)) { picking = picking === k ? null : k; return render(); } SND.ui(); picking = null; send({ t: 'act', n: t.n, skill: k, target: K.target === 'enemy' ? foe : t.uid }); }
function pick(h) { const k = picking, t = st.battle.turn; picking = null; if (t && k) send({ t: 'act', n: t.n, skill: k, target: h }); render(); }
document.addEventListener('pointerdown', e => {
  audioOn(); volume('m', cfg.m); volume('s', cfg.s); if (e.pointerType === 'touch') touch = true; if (overlay) return;
  if (pass?.live) { const b = e.target.closest?.('[data-press]'); if (b) press(b.dataset.press); else if (e.pointerType !== 'touch' || pass.kind === 'beat') press(e.button === 2 ? 'd' : 'p'); e.preventDefault(); return; }
  if (st?.battle && !e.target.closest('button,.card,.menu')) { let best = null, bd = 130; for (const b of st.battle.units) if (b.side === 'e' && b.hp > 0) { const u = U(b.uid), p = u && stage.proj(u.x, u.h * .5, u.z); if (!p) continue; const d = Math.hypot(e.clientX - p[0], (e.clientY - p[1]) * .6); if (d < bd) { bd = d; best = b.uid; } } if (best) { foe = best; SND.ui(); } }
});
document.addEventListener('contextmenu', e => { if (st?.battle) e.preventDefault(); });
ui.addEventListener('click', e => {
  const b = e.target.closest('[data-a],[data-m],[data-skill],[data-pick]'); if (!b || b.disabled) return; if (!b.dataset.press) SND.ui();
  if (b.dataset.skill) return useSkill(b.dataset.skill); if (b.dataset.pick) return pick(b.dataset.pick); if (b.dataset.m) return send(JSON.parse(b.dataset.m));
  switch (b.dataset.a) { case 'join': case 'host': case 'solo': case 'resume': begin(b.dataset.a); break; case 'how': case 'party': overlay = b.dataset.a; render(); break; case 'close': overlay = null; render(); break; case 'reload': try { localStorage.removeItem(N.SAVE); } catch { /* storage off */ } location.href = location.pathname; break;
    case 'copy': navigator.clipboard.writeText(link()).then(() => toast('Invite link copied'), () => toast(link())); }
});
ui.addEventListener('input', e => { const k = e.target.dataset.cfg; if (k) { cfg[k] = +e.target.value; if (k !== 'shake') volume(k, cfg[k]); keep(); } });
for (const ev of ['pointerover', 'focusin']) ui.addEventListener(ev, e => { const b = e.target.closest?.('[data-tip]'), t = $('#tip'); if (b && t) t.textContent = b.dataset.tip; });
document.addEventListener('keydown', e => {
  if (e.target.matches?.('input:not([type=range])')) { if (e.key === 'Enter') begin($('#code').value ? 'join' : 'host'); return; } if (e.repeat) { if (pass) e.preventDefault(); return; } const k = e.code;
  if (pass?.live && !overlay) { if (['Space', 'KeyJ', 'Enter'].includes(k)) { press('p'); e.preventDefault(); } else if (['ShiftLeft', 'ShiftRight', 'KeyK', 'KeyD'].includes(k)) { press('d'); e.preventDefault(); } return; }
  if (k === 'Escape') { if (overlay) overlay = null; else picking = null; return render(); } if (overlay) return;
  if (st?.phase === 'story' && ['Space', 'Enter'].includes(k)) { send({ t: 'next', i: st.story.i }); e.preventDefault(); }
  if (st?.battle) { const n = /^(Digit|Numpad)(\d)$/.exec(k)?.[2]; if (n) { if (picking) { const h = [...ui.querySelectorAll('[data-pick]')][n - 1]; if (h) pick(h.dataset.pick); } else { const b = [...ui.querySelectorAll('[data-skill]')][n - 1]; if (b && !b.disabled) useSkill(b.dataset.skill); } }
    if (['Tab', 'ArrowRight', 'ArrowLeft'].includes(k) && !picking) { const L = st.battle.units.filter(u => u.side === 'e' && u.hp > 0).map(u => u.uid); if (L.length) foe = L[(L.indexOf(foe) + (k === 'ArrowLeft' ? L.length - 1 : 1)) % L.length]; e.preventDefault(); }
    if (picking && e.key === 'Enter' && document.activeElement?.dataset?.pick) pick(document.activeElement.dataset.pick); }
});
addEventListener('beforeunload', e => { if (net && st && !['lobby', 'end', 'map'].includes(st.phase) && st.players.length > 1) e.preventDefault(); });
stage.setBg('bg_title'); stage.look(0, 1.9, 9.6); setMood('road'); render();
window.NB = { stage, frame, press, send, begin, get st() { return st; }, get pass() { return pass; }, get busy() { return busy; }, get queue() { return queue.length; },
  // composite of both canvases for tests; the DOM layer is checked separately
  async shot(n, settle = 0) { for (let i = 0; i < settle; i++) { stage.last = performance.now() - 40; frame(); } frame(); const c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight; const x = c.getContext('2d'); x.drawImage($('#gl'), 0, 0, c.width, c.height); x.drawImage(fx, 0, 0, c.width, c.height); return (await fetch('/__shot?n=' + n, { method: 'POST', body: c.toDataURL('image/png') })).text(); } };
