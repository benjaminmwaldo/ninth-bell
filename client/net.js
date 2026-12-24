// Host's browser owns the Game; friends connect over WebRTC. PeerJS's public broker only makes the introduction.
import { Game } from '../shared/engine.js';
const CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', pid = c => 'ninthbell-' + String(c).trim().toLowerCase();
export const makeCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), v => CH[v % 32]).join('');
export const cleanName = n => String(n || '').replace(/[^\p{L}\p{N} '\-]/gu, '').trim().slice(0, 14) || 'Traveller';
const opened = p => new Promise((ok, no) => { if (p.open) return ok(); p.on('open', ok); p.on('error', no); });
export const SAVE = 'ninthbell.save2';

export async function host(name, { online, saved, onMsg, onErr }) {
  const guests = new Map(); let next = 2, peer = null, code = null;
  const opts = { emit: m => { const j = JSON.stringify(m); onMsg(JSON.parse(j)); for (const g of guests.values()) if (g.c.open) g.c.send(j); },
    save: s => { try { localStorage.setItem(SAVE, JSON.stringify(s)); } catch { /* storage off */ } } };
  const game = saved ? Game.resume(saved, opts) : new Game(opts);
  const drop = id => { if (guests.has(id)) { try { guests.get(id).c.close(); } catch { /* gone */ } guests.delete(id); game.leave(id); } };
  if (online) {
    if (!window.Peer) throw Error('The connection library did not load.');
    code = makeCode(); peer = new window.Peer(pid(code), { debug: 0 }); await opened(peer);
    peer.on('disconnected', () => setTimeout(() => { if (!peer.destroyed) peer.reconnect(); }, 1500));
    peer.on('error', e => { if (e.type !== 'peer-unavailable') onErr?.(friendly(e)); });
    peer.on('connection', c => c.on('open', () => {
      if (game.s.players.length >= 4) { c.send(JSON.stringify({ t: 'full' })); setTimeout(() => c.close(), 400); return; }
      const id = next++; guests.set(id, { c, at: Date.now() }); c.send(JSON.stringify({ t: 'you', id, code })); game.join(id, cleanName(c.metadata?.name));
      c.on('data', d => { const g = guests.get(id); if (!g || typeof d !== 'string' || d.length > 4000) return; g.at = Date.now(); let m; try { m = JSON.parse(d); } catch { return; } if (m?.t === 'bye') drop(id); else if (m?.t !== 'hb') game.handle(id, m); });
      c.on('close', () => drop(id)); c.on('error', () => drop(id));
    }));
    setInterval(() => { for (const [id, g] of guests) if (Date.now() - g.at > 25000) drop(id); }, 5000);
  }
  onMsg({ t: 'you', id: 1, code }); game.join(1, cleanName(name));
  return { game, code, send: m => game.handle(1, JSON.parse(JSON.stringify(m))) };
}
export async function join(code, name, { onMsg, onClose }) {
  if (!window.Peer) throw Error('The connection library did not load.');
  const peer = new window.Peer({ debug: 0 }); await opened(peer);
  const c = peer.connect(pid(code), { reliable: true, metadata: { name: cleanName(name) } });
  c.on('data', d => { try { onMsg(JSON.parse(d)); } catch (e) { console.error(e); } });
  await new Promise((ok, no) => { const t = setTimeout(() => no(Error('timeout')), 15000); c.on('open', () => { clearTimeout(t); ok(); }); c.on('error', no); peer.on('error', no); });
  c.on('close', onClose); setInterval(() => c.open && c.send('{"t":"hb"}'), 3000);
  addEventListener('pagehide', () => { if (c.open) c.send('{"t":"bye"}'); }); // so the host need not wait for the timeout
  return { code, send: m => c.open && c.send(JSON.stringify(m)) };
}
export function friendly(e) {
  return { 'peer-unavailable': 'No party has that code. Check it with whoever is hosting.', network: 'Could not reach the matchmaking server. Check your connection and try again.', 'unavailable-id': 'That code was taken. Try again.', 'browser-incompatible': 'This browser cannot make peer-to-peer connections. Try Chrome, Edge or Firefox.' }[e?.type]
    || (e?.message === 'timeout' ? 'Found the party but could not connect. A strict network or VPN may be blocking it.' : 'Could not connect. ' + (e?.message || ''));
}
