// Everything heard is synthesised here: struck bells from inharmonic partials, and a small original generative score.
let A, out, mus, sfx, rev, timer, step = 0, nextT = 0, mood = null, vol = { m: .7, s: .9 };
const hz = n => 440 * 2 ** ((n - 69) / 12);
export function start(ctx) {
  if (A) { A.resume?.(); return; } A = ctx || new AudioContext(); out = A.createDynamicsCompressor(); out.connect(A.destination); mus = A.createGain(); sfx = A.createGain(); mus.gain.value = vol.m * .5; sfx.gain.value = vol.s; mus.connect(out); sfx.connect(out);
  rev = A.createConvolver(); const b = A.createBuffer(2, A.sampleRate * 3, A.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2; } rev.buffer = b; const w = A.createGain(); w.gain.value = .5; rev.connect(w); w.connect(mus);
  if (!ctx) timer = setInterval(tick, 120);
}
export function volume(k, v) { vol[k] = v; if (A) (k === 'm' ? mus : sfx).gain.value = k === 'm' ? v * .5 : v; }
const env = (t, a, p, d, to) => { const g = A.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); g.connect(to); return g; };
const osc = (f, t, d, type, g) => { const o = A.createOscillator(); o.type = type; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + d); return o; };
export function bell(n, v = .2, t = 0, d = 2.6, to = sfx) { if (!A) return; t ||= A.currentTime; const f = hz(n); for (const [r, a, l] of [[.5, .5, 1.2], [1, 1, 1], [1.19, .55, .7], [1.5, .35, .6], [2, .6, .5], [2.74, .3, .3], [4.1, .18, .15]]) osc(f * r, t, d * l + .1, 'sine', env(t, .003, v * a, d * l, to)); }
function noise(t, d, f, q, v, to = sfx, type = 'bandpass') { const b = A.createBuffer(1, A.sampleRate * d, A.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; const s = A.createBufferSource(); s.buffer = b; const k = A.createBiquadFilter(); k.type = type; k.frequency.value = f; k.Q.value = q; s.connect(k); k.connect(env(t, .004, v, d, to)); s.start(t); }
const drum = (t, f, v, to = sfx) => { const o = osc(f, t, .5, 'sine', env(t, .003, v, .35, to)); o.frequency.setValueAtTime(f * 2.4, t); o.frequency.exponentialRampToValueAtTime(f, t + .09); };
const SC = [62, 65, 67, 69, 72, 74, 77, 79, 81];
export const S = {
  beat: (i, perfect) => A && bell(SC[i % 9], perfect ? .2 : .09, 0, perfect ? 1.8 : .5), miss: () => A && noise(A.currentTime, .12, 240, 1, .25),
  parry: () => { if (!A) return; bell(86, .22, 0, 1.1); noise(A.currentTime, .09, 5200, 2, .35); }, dodge: () => A && noise(A.currentTime, .22, 1500, .8, .22),
  hit: (big) => { if (!A) return; const t = A.currentTime; drum(t, big ? 48 : 70, .6); noise(t, .16, 900, .7, .4); }, tell: (x) => A && bell(x ? 45 : 57, .07, 0, .5),
  crack: () => { if (!A) return; const t = A.currentTime; bell(38, .3, 0, 3); noise(t, .5, 2500, .4, .4); drum(t, 40, .8); }, heal: () => A && [74, 77, 81].forEach((n, i) => bell(n, .07, A.currentTime + i * .08, 1.4)),
  ui: () => A && bell(81, .035, 0, .2), chord: () => A && [38, 50, 57, 62, 65, 69, 74].forEach((n, i) => bell(n, .13, A.currentTime + i * .05, 5)), win: () => A && [62, 69, 74, 77, 81].forEach((n, i) => bell(n, .13, A.currentTime + i * .16, 3)), lose: () => A && [50, 49, 45, 38].forEach((n, i) => bell(n, .18, A.currentTime + i * .45, 4)),
};
// Chord roots and shapes per mood; the bell melody walks the chord with a flat second that belongs to Corrow.
const M = {
  road: { bpm: 66, ch: [[50, 57, 65], [46, 53, 62], [48, 55, 64], [45, 52, 60]], mel: [0, , , 2, , 4, , , 3, , , 1, , , , ,], dr: 0 },
  camp: { bpm: 56, ch: [[53, 60, 69], [50, 57, 65], [46, 58, 65], [48, 55, 64]], mel: [4, , , , 3, , , , 2, , , , , , 1, ,], dr: 0 },
  battle: { bpm: 126, ch: [[50, 57, 65], [50, 57, 65], [46, 53, 62], [51, 58, 67]], mel: [0, , 2, , , 3, , 2, 4, , , 3, , 1, , ,], dr: 1 },
  boss: { bpm: 138, ch: [[38, 50, 57], [39, 51, 58], [38, 50, 57], [36, 48, 55]], mel: [4, , 3, 4, , , 1, , 5, , 4, , 1, , 0, ,], dr: 2 },
};
export function setMood(m) { if (mood !== m) { mood = m; step = 0; if (A) nextT = A.currentTime + .3; } }
export function tick(until) {
  if (!A || !mood) return; const m = M[mood], d = 60 / m.bpm / 4, lim = until || A.currentTime + .5; if (nextT < A.currentTime) nextT = A.currentTime + .05;
  while (nextT < lim) {
    const t = nextT, i = step % 16, bar = (step >> 4) % 4, c = m.ch[bar], L = d * 16, long = (step >> 6) % 3;
    if (!i) for (const n of c) { const f = A.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = m.dr ? 900 : 620; const g = A.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.055, t + L * .3); g.gain.linearRampToValueAtTime(0, t + L * 1.15); f.connect(g); g.connect(mus); g.connect(rev); for (const x of [-5, 5]) osc(hz(n), t, L * 1.2, 'sawtooth', f).detune.value = x; }
    const n = m.mel[i]; if (n !== undefined && (long || !m.dr)) { const p = n === 1 && bar === 3 ? 63 : SC[(n + bar) % 7]; bell(p + (long === 2 ? 12 : 0), .06, t, 2.4, rev); bell(p, .035, t, 1.6, mus); }
    if (m.dr) { if (i % 2 === 0) { const f = env(t, .004, .1, .16, mus); osc(hz(c[(i / 2) % 3] - 12 + (i % 8 === 6 ? 12 : 0)), t, .2, 'triangle', f); } if (i === 0 || i === 6 || i === 10 || (m.dr > 1 && i === 13)) drum(t, 46, .45, mus); if (i === 4 || i === 12) noise(t, .12, 1800, .6, .11, mus); if (m.dr > 1 && i % 2) noise(t, .04, 7000, 1, .04, mus); }
    step++; nextT += d;
  }
}
