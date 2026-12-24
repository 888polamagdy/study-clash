// Every sound in Study Clash, for the phone and the laptop. Made here, no files. Each moment has its own instrument: a felt piano for your
// goal, coins for a duel, a harp for a bet, voices for the team, a cabin bell and a stamp for a flight, drums and brass for a champion,
// a gong and everything together for the Master. One key, D, and low, so nothing clashes. Anything while you study stays quiet.
let ac = null, out = null, room = null, hall = null, noise = null, strings = {};
const KEY = "sc_mute", D = 293.66, st = n => D * 2 ** (n / 12);
export const muted = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
export function setMuted(on) { try { localStorage.setItem(KEY, on ? "1" : "0"); } catch {} if (out) out.gain.setTargetAtTime(on ? 0 : .8, ac.currentTime, .03); if (on) alarm.hush(); else play.pick(); }

function ready() {
  if (muted() || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return false; // browsers only allow sound after a click or a tap
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; lim.attack.value = .003; lim.release.value = .2; lim.connect(ac.destination);
    out = ac.createGain(); out.gain.value = .8; out.connect(lim);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // two rooms, the high notes die first: a small wooden one, and a hall for the big moments
    const space = (sec, dark, level) => {
      const len = ac.sampleRate * sec, ir = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); let l = 0; for (let i = 0; i < len; i++) { const k = i / len; l += (Math.random() * 2 - 1 - l) * (dark - (dark - .08) * k); x[i] = l * (1 - k) ** 3.2; } }
      const conv = ac.createConvolver(), wet = ac.createGain(); conv.buffer = ir; wet.gain.value = level; conv.connect(wet).connect(out); return conv;
    };
    room = space(1.6, .7, .22); hall = space(3.6, .45, .42);
  }
  if (ac.state === "suspended") ac.resume();
  return true;
}
const env = (t, v, a, d) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); return g; };
// wet: 1 the small room, 2 the hall
function send(node, g, pan, wet) { let n = node.connect(g); if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; n = n.connect(p); } n.connect(out); if (wet) n.connect(wet > 1 ? hall : room); }
// a very short click loses most of its strength in the filter, so it gets that back
function hit(t, v, f, q, d, o = {}) { if (d <= .03) v *= 4; const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noise; s.loop = true; b.type = o.type || "bandpass"; b.frequency.setValueAtTime(f, t); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + d + (o.a || 0)); b.Q.value = q; s.connect(b); send(b, env(t, v, o.a || .001, d), o.pan, o.wet); s.start(t, Math.random() * .4); s.stop(t + d + (o.a || 0) + .05); }
function note(t, v, f, d, o = {}) { const s = ac.createOscillator(); s.type = o.type || "sine"; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + (o.slide || d)); send(s, env(t, v, o.a || .004, d), o.pan, o.wet); s.start(t); s.stop(t + d + (o.a || 0) + .05); }

/* ---------- instruments ---------- */
// felt piano: a soft hammer, and overtones that fade the faster the higher they are
const piano = (t, v, f, d = 2.6, pan = 0, wet = 1) => { hit(t, v * .5, 260, .7, .05, { type: "lowpass", pan }); [1, .52, .3, .16, .08, .04].forEach((a, i) => { const n = i + 1; note(t, v * a, f * n * Math.sqrt(1 + .0005 * n * n), d / n ** .75, { a: .006, pan, wet: i < 3 ? wet : 0 }); }); };
// a plucked string, worked out sample by sample the way a real one loses its brightness; kept once made
function pluck(t, v, f, d = 2, pan = 0, wet = 1, soft = .5) {
  const key = Math.round(f * 10) + ":" + soft; let b = strings[key];
  if (!b) {
    const sr = ac.sampleRate, N = Math.round(sr / f), len = sr * 2.6 | 0, x = (b = strings[key] = ac.createBuffer(1, len, sr)).getChannelData(0); let l = 0;
    for (let i = 0; i < N; i++) { l += (Math.random() * 2 - 1 - l) * (1 - soft); x[i] = l; } let m = 0; for (let i = 0; i < N; i++) m = Math.max(m, Math.abs(x[i])); for (let i = 0; i < N; i++) x[i] /= m;
    for (let i = N; i < len; i++) x[i] = .4985 * (x[i - N] + x[i - N + 1 < 0 ? 0 : Math.max(0, i - N - 1)]);
  }
  const s = ac.createBufferSource(); s.buffer = b; send(s, env(t, v, .002, d), pan, wet); s.start(t); s.stop(t + d + .05);
}
// bowed or blown: three slightly different saws behind a filter that opens. brass opens fast and bright, strings slow and dark
function saws(t, v, f, d, o) {
  const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = .8; lp.frequency.setValueAtTime(f * o.dark, t); lp.frequency.linearRampToValueAtTime(Math.min(9000, f * o.bright), t + o.a * 1.4); lp.frequency.exponentialRampToValueAtTime(f * o.dark * 1.2, t + o.a + d);
  for (const c of [-7, 0, 6]) { const s = ac.createOscillator(); s.type = "sawtooth"; s.frequency.value = f; s.detune.value = c; s.connect(lp); s.start(t); s.stop(t + o.a + d + .05); }
  send(lp, env(t, v / 2.2, o.a, d), o.pan, o.wet ?? 2);
}
const brass = (t, v, f, d = .9, pan = 0) => saws(t, v, f, d, { a: .045, dark: 1.6, bright: 9, pan });
const bow = (t, v, f, d = 2, a = .35, pan = 0) => saws(t, v, f, d, { a, dark: 1.4, bright: 4.2, pan });
// voices: the same saws through the two notes a mouth makes for "ah"
function voice(t, v, f, d = 2.2, pan = 0) { const g = ac.createGain(); for (const [q, a] of [[640, 1], [1080, .5], [2600, .12]]) { const b = ac.createBiquadFilter(); b.type = "bandpass"; b.frequency.value = q; b.Q.value = 7; const k = ac.createGain(); k.gain.value = a; b.connect(k).connect(g); for (const c of [-9, 2, 8]) { const s = ac.createOscillator(); s.type = "sawtooth"; s.frequency.value = f; s.detune.value = c; s.connect(b); s.start(t); s.stop(t + d + .5); } } note(t, v * .35, f, d, { a: .25, wet: 2, pan }); send(g, env(t, v, .28, d), pan, 2); }
// skins: a big drum, and a kettle drum with a note
const drum = (t, v, f = 62, d = .5) => { note(t, v, f * 2.1, d, { to: f * .72, slide: .11, wet: 2 }); hit(t, v * .5, 320, .7, .09, { type: "lowpass", wet: 2 }); };
const kettle = (t, v, f, d = 1.1) => { [1, 1.5, 1.99, 2.44].forEach((r, i) => note(t, v * [1, .5, .3, .16][i], f * r, d / (1 + i * .5), { wet: 2 })); hit(t, v * .3, 500, .7, .05, { type: "lowpass" }); };
// metal: a gong whose bright part swells up after the strike, a cymbal, a small coin
const gong = (t, v, f, d = 4.5) => { [1, 1.49, 2.03, 2.58, 3.19, 4.12, 5.43].forEach((r, i) => note(t, v * [1, .6, .5, .34, .26, .16, .1][i], f * r, d / (1 + i * .22), { a: .01 + i * .07, wet: 2, pan: (i % 2 ? .3 : -.3) })); hit(t, v * .16, 2600, .5, 1.6, { a: .5, wet: 2 }); };
const cymbal = (t, v, d = 1.6, a = .002) => { hit(t, v, 7200, .5, d, { a, type: "highpass", wet: 2 }); };
const coinAt = (t, v, k = 1, pan = 0) => { hit(t, v * .16, 5200, 2, .01, { pan }); [[2310, 1, .34], [3560, .62, .26], [5230, .38, .16], [1180, .3, .07]].forEach(([f, a, d]) => note(t, v * a, f * k, d, { pan, wet: 1, a: .001 })); };
const chipAt = (t, v, pan = 0) => { const k = .94 + Math.random() * .12; hit(t, v, 2700 * k, 3, .02, { pan }); note(t, v * .4, 1750 * k, .05, { pan }); note(t, v * .3, 420 * k, .05, { pan }); hit(t + .018 + Math.random() * .012, v * .45, 3100 * k, 4, .018, { pan }); };

/* ---------- the city you are in ----------
   Each city has its own scale and players, all on the same D: lead plays the tune, tap keeps the time. Same order as ROUTE in rules.js. */
let place = 0; export const setCity = i => { place = i || 0; }; export const inCairo = () => !place;
const ney = (t, v, f, d, pan) => { [[1, 1], [2, .3], [3, .12]].forEach(([n, a]) => note(t, v * a, f * n, d * .7, { a: .07, pan, wet: 2 })); hit(t, v * .22, f * 2, 5, d * .5, { a: .05, pan, wet: 2 }); };
const CITY = [
  { sc: [0, 1, 4, 5, 7, 8, 10], lead: (t, v, f, d, p) => { pluck(t, v, f, d, p, 1, .55); pluck(t + .014, v * .6, f * 1.004, d, p, 1, .55); }, tap: (t, v) => { note(t, v, 128, .22, { to: 74, slide: .08, wet: 1 }); hit(t, v * .3, 900, 1, .04); } }, // Cairo: oud and darbuka
  { sc: [0, 2, 3, 5, 7, 8, 10], lead: (t, v, f, d, p) => { pluck(t, v, f, d, p, 2, .12); pluck(t + .085, v * .5, f, d, p, 2, .12); }, tap: (t, v) => { [[3150, .3], [4720, .18]].forEach(([f, a]) => note(t, v * a, f, .5, { a: .001, wet: 2 })); hit(t, v * .2, 7000, 2, .02); } }, // Alexandria: qanun and finger cymbals
  { sc: [0, 1, 3, 5, 7, 8, 10], lead: (t, v, f, d, p) => ney(t, v * .55, f, d, p), tap: (t, v) => { note(t, v * .9, 98, .34, { to: 80, wet: 2 }); hit(t, v * .16, 2600, .8, .12, { wet: 1 }); } }, // Istanbul: ney and a frame drum
  { sc: [0, 2, 3, 5, 7, 8, 11], lead: (t, v, f, d, p) => { pluck(t, v * .9, f, d, p, 1, .06); pluck(t + .006, v * .45, f * 2, d * .7, p, 1, .06); }, tap: (t, v) => { hit(t, v * .5, 700, 3, .03); note(t, v * .5, 170, .07, { to: 120, wet: 1 }); } }, // Lisbon: the Portuguese guitar and a heel on wood
  { sc: [0, 1, 5, 7, 8], lead: (t, v, f, d, p) => { pluck(t, v, f, d, p, 2, .28); note(t, v * .16, f * 2, .3, { type: "triangle", a: .002, pan: p }); }, tap: (t, v) => { [[1174, .3], [2790, .1], [4960, .04]].forEach(([f, a]) => note(t, v * a, f, 2.2, { a: .002, wet: 2 })); } }, // Kyoto: koto and a small bowl bell
  { sc: [0, 3, 5, 7, 10], lead: (t, v, f, d, p) => { note(t, v * .75, f, d, { a: .003, pan: p, wet: 2 }); note(t, v * .16, f * 4, d * .3, { a: .002, pan: p, wet: 1 }); }, tap: (t, v) => hit(t, v * .22, 5200, .6, .16, { a: .02, type: "highpass" }) } // New York: vibraphone and brushes
];
const here = () => CITY[place] || CITY[0], tone = n => { const { sc } = here(), l = sc.length; return st(sc[((n % l) + l) % l] + 12 * Math.floor(n / l)); };
const lead = (t, v, n, d = 1.8, pan = 0) => here().lead(t, v, tone(n), d, pan), tap = (t, v = .3) => here().tap(t, v), top_ = () => here().sc.length;

const SOUND = {
  // a lamp of the streak lights: the wick, then one step up the city's scale. The newest day rings longer, with its low note
  streak: (t, i = 0, last) => { hit(t, .05, 2600, 3, .018); lead(t + .02, last ? .3 : .17, i, last ? 2.4 : 1, (i - 3) * .12); if (last) { tap(t, .34); lead(t + .02, .2, i - top_(), 2.4); lead(t + .17, .16, i + 2, 2, .2); } },
  // a medal turns over: metal on its ribbon, then the tune climbs an octave and stays there
  medal: t => { hit(t, .06, 4200, 3, .02); note(t, .05, 2350, .4, { a: .001, wet: 1 }); const L = top_(); [0, 2, 4, L].forEach((n, i) => lead(t + .28 + i * .13, .24 + i * .02, n, 1.6, (i - 1.5) * .2)); tap(t + .28, .3); tap(t + .67, .42); [-24, -12, -5].forEach((n, i) => bow(t + .67, .1, st(n), 1.7, .18, (i - 1) * .3)); lead(t + .69, .14, L + 2, 2.2, .3); },
  // the week is yours: two beats, the answer, and the crown lands
  week: t => { const L = top_(); tap(t, .4); tap(t + .2, .28); [L, L - 1, L, L + 2].forEach((n, i) => lead(t + [0, .2, .4, .74][i], .27, n, i === 3 ? 2.6 : .8, (i - 1.5) * .15)); drum(t + .74, .4, 52, .7); [-24, -12, -5, 0].forEach((n, i) => brass(t + .74, .085, st(n), 1.5, (i - 1.5) * .25)); },
  // studying together: one from the left, one from the right, and then both on the same note
  link: t => { lead(t, .2, 0, 1, -.6); lead(t + .2, .2, 4, 1, .6); tap(t + .52, .3); lead(t + .52, .22, 2, 2, -.12); lead(t + .54, .22, 2 + top_(), 2, .12); },
  // coins going into the shop's drawer
  buy: t => { [0, 1, 2].forEach(i => coinAt(t + i * .09, .05, 1 - i * .05, .2 - i * .2)); hit(t + .34, .12, 420, 1, .09); note(t + .34, .2, 120, .1, { to: 70 }); },
  pick: t => { hit(t, .1, 1900, 2, .012); note(t, .06, 620, .05); },
  // the small ones that go with a movement on the page: another tab, the clock turning to a new time, going on after a break
  tab: (t, dir = 1) => { hit(t, .034, dir > 0 ? 420 : 900, .7, .26, { a: .14, to: dir > 0 ? 1200 : 380, pan: dir * .15 }); },
  dial: t => { hit(t, .05, 700, .8, .2, { a: .1, to: 1100 }); note(t + .2, .12, 230, .07, { to: 150 }); hit(t + .2, .05, 1300, 4, .012); },
  resume: t => { pluck(t, .26, st(-12), 1.2, .1); pluck(t + .18, .28, st(-5), 1.7, -.1); },
  // turning the welcome ring: one notch
  notch: t => { hit(t, .1, 2200 + Math.random() * 300, 6, .008); note(t, .02, 310, .03); },
  // three, two, one: a heartbeat that comes closer, then a breath out into the open chord
  count: (t, n) => { const v = [.72, .6, .5][n - 1]; note(t, v, 70, .2, { to: 38, slide: .12 }); note(t + .21, v * .62, 62, .18, { to: 36, slide: .12 }); hit(t, .035 * (4 - n), 600 + 400 * (3 - n), 1, .75, { a: .22, to: 1100 + 800 * (3 - n), wet: 1 }); bow(t, .05 + .02 * (3 - n), st([-5, -7, -12][n - 1]), .7, .25); },
  start: t => { drum(t, .5, 48, .7); [-24, -12, -5, 2].forEach((n, i) => bow(t + i * .03, .1, st(n), 1.9, .12, (i - 1.5) * .25)); hit(t, .07, 1800, .6, 1.1, { to: 200, wet: 2 }); },
  // the last minute before your goal: a watch on the desk, first almost nothing; the last ten seconds have a pulse under it
  watch: (t, left) => { const v = .05 + .04 * (1 - left / 60); hit(t, v * 1.6, left % 2 ? 3000 : 2300, 9, .012, { pan: left % 2 ? .15 : -.15 }); if (left <= 10) note(t, .1 + .012 * (10 - left), 58, .16, { to: 40, slide: .1 }); },
  // your goal: two low piano chords coming home
  goal: t => { [-19, -7, 0, 5].forEach((n, i) => piano(t + i * .014, .13, st(n), 1.5, (i - 1.5) * .2)); [-24, -12, -5, 4, 7].forEach((n, i) => piano(t + .42 + i * .018, .14, st(n), 3, (i - 2) * .18)); },
  done: t => { piano(t, .16, st(-12), 1.8, -.1); piano(t + .16, .13, st(-5), 2, .1); },
  pause: t => { pluck(t, .3, st(-5), 1.2, -.1); pluck(t + .2, .3, st(-12), 1.8, .1); },
  // the counter rolls: clicks that slow down and stop on the number
  roll: (t, ms = 1100) => { let x = 0, gap = .032; while (x < ms / 1000) { hit(t + x, .045 + .02 * x, 1700, 8, .007); x += gap; gap *= 1.085; } hit(t + ms / 1000, .06, 1100, 4, .02); note(t + ms / 1000, .12, 210, .07, { to: 150 }); },
  flap: t => { hit(t, .12, 1200, 1.2, .05, { to: 2100 }); hit(t + .2, .12, 900, 2, .03); note(t + .2, .2, 190, .08, { to: 120 }); [7, 12, 16].forEach((n, i) => pluck(t + .26 + i * .07, .22, st(n - 12), 1.4, .2 - i * .2)); },
  // passing a friend: a rush of air and a low stop in front of them
  pass: t => { hit(t, .15, 300, 1.2, .5, { a: .24, to: 2000, wet: 1 }); drum(t + .5, .42, 58, .35); brass(t + .52, .09, st(-12), .5); brass(t + .52, .07, st(-5), .5); brass(t + .68, .1, st(0), .8); },
  chip: (t, pan = 0) => chipAt(t, .3, pan),
  slide: t => { hit(t, .13, 600, .7, .62, { a: .2, to: 1100 }); for (let i = 0; i < 6; i++) chipAt(t + .1 + i * .085 + Math.random() * .03, .05, .5 - i * .18); },
  // coins crossing the table: each lands a little higher on the winner's side, lower when it leaves you
  coin: (t, i = 0, mine = true) => { coinAt(t, mine ? .075 : .05, mine ? 1 + i * .045 : .84 - i * .03, mine ? -.35 : .4); note(t, mine ? .16 : .1, 150, .06, { to: 95 }); },
  toss: t => { hit(t, .05, 900, 1, .16, { a: .05, to: 2400 }); },
  stamp: t => { hit(t, .05, 500, .8, .3, { a: .24 }); note(t + .32, .85, 104, .28, { to: 38, slide: .14 }); hit(t + .32, .5, 380, .8, .08, { type: "lowpass" }); hit(t + .52, .07, 1300, .7, .16, { a: .06, to: 2600 }); },
  // one voice more for each teammate, one drum more for each round
  step: (t, n) => voice(t, .16, st([-12, -5, 0, 7, 12, -5, 0, 7][n % 8]), 1.6, n % 2 ? .3 : -.3),
  round: (t, n) => { kettle(t, .3 + n * .06, st([-24, -17, -12, -5][Math.min(3, n)]) / 1.0, .8); hit(t, .03 + n * .01, 1400, .6, .3, { a: .01, wet: 2 }); },

  /* wins, each with its own instruments */
  duel: t => { if (place) { const L = top_(); [0, .17, .34].forEach((d, i) => tap(t + d, .36 + i * .06)); drum(t + .34, .5, 52, .8); [0, 2, 4, L].forEach((n, i) => lead(t + .34 + i * .12, .28, n, 1.9, (i - 1.5) * .2)); [-24, -12, -5, 0].forEach((n, i) => brass(t + .7, .09, st(n), 1.4, (i - 1.5) * .25)); return; } drum(t, .6, 60, .45); drum(t + .17, .5, 60, .4); drum(t + .34, .72, 50, .8); [-24, -12, -5].forEach(n => brass(t + .34, .13, st(n), .5)); [-17, -10, -5, 2].forEach((n, i) => brass(t + .64, .12, st(n + 5), 1.4, (i - 1.5) * .25)); },
  // losing: a cello steps down and stops. No buzzer, it was a fair duel
  lost: t => { if (place) { tap(t, .26); [4, 2, 1, 0].forEach((n, i) => lead(t + .06 + i * .36, .24 - i * .02, n, i === 3 ? 2.6 : 1, .15 - i * .1)); bow(t + 1.14, .16, st(-24), 1.9, .2); return; } drum(t, .4, 44, .7); bow(t + .05, .24, st(-7), .7, .12, -.1); bow(t + .62, .22, st(-9), .7, .12); bow(t + 1.2, .24, st(-14), 1.9, .16, .1); note(t + 1.2, .2, st(-26), 1.6, { a: .1, wet: 2 }); },
  bet: t => { [0, 1, 2, 3, 4, 5, 6, 7].forEach(i => lead(t + i * .066, .24, i - 2, 2, (i / 7 - .5) * 1.1)); tap(t, .3); pluck(t, .4, st(-24), 2.4, 0, 2, .75); [0, 1].forEach(i => coinAt(t + .56 + i * .09, .05, 1 + i * .12, .2)); },
  team: t => { [-24, -12, -5, 0, 7, 12].forEach((n, i) => voice(t + i * .03, .15, st(n), 2.6, (i / 5 - .5) * .9)); drum(t, .4, 46, .9); [0, 2, 4].forEach((n, i) => lead(t + .5 + i * .16, .2, n, 2.2, (i - 1) * .3)); tap(t + .5, .24); },
  land: t => { [7, 3].forEach((n, i) => { note(t + i * .42, .16, st(n), 1.9, { wet: 2 }); note(t + i * .42, .05, st(n + 12), 1.1, { wet: 2 }); }); [-24, -17, -8, -5, 2].forEach((n, i) => bow(t + .9 + i * .05, .11, st(n + (n === -8 ? 0 : 0)), 2.4, .5, (i - 2) * .22)); hit(t + .7, .04, 400, .6, 2, { a: .9, to: 1600, wet: 2 }); },
  // champion: the kettle drums roll up, then the brass stands up
  champion: t => { for (let i = 0; i < 16; i++) kettle(t + i * .055, .05 + i * .012, st(-24), .35); cymbal(t + .1, .03, .5, .75); drum(t + .92, .85, 44, 1.2); cymbal(t + .92, .1, 2.2);
    [[.92, [-24, -12, -5, 0]], [1.32, [-22, -10, -3, 2]], [1.62, [-20, -8, -1, 4]], [2.02, [-24, -12, 0, 4, 7, 12]]].forEach(([d, c], j) => c.forEach((n, i) => brass(t + d, j === 3 ? .13 : .12, st(n), j === 3 ? 2.2 : .32, (i / c.length - .4) * .7))); kettle(t + 2.02, .5, st(-24), 1.8); [-12, 0, 7].forEach(n => voice(t + 2.02, .1, st(n), 2.4)); },
  // Master of the month: the gong, the choir, everything
  master: t => { gong(t, .42, st(-24), 5); drum(t, .8, 40, 1.4); [-24, -12, -5].forEach((n, i) => bow(t + .5, .13, st(n), 2, 1.1, (i - 1) * .4)); for (let i = 0; i < 20; i++) kettle(t + 1.3 + i * .05, .03 + i * .011, st(-24), .3); cymbal(t + 1.4, .04, .6, .85);
    drum(t + 2.35, .9, 42, 1.4); cymbal(t + 2.35, .11, 3); [[2.35, [-24, -12, -5, 4]], [2.8, [-19, -7, 0, 5]], [3.25, [-17, -5, 2, 7]], [3.75, [-24, -12, -5, 0, 4, 7, 12]]].forEach(([d, c], j) => c.forEach((n, i) => { brass(t + d, .11, st(n), j === 3 ? 2.6 : .42, (i / c.length - .4) * .8); if (j === 3) voice(t + d, .08, st(n), 2.8, (.5 - i / c.length) * .8); })); gong(t + 3.75, .2, st(-12), 3.4); [12, 16, 19, 24].forEach((n, i) => pluck(t + 3.85 + i * .08, .2, st(n), 2.4, i * .2 - .3, 2)); },

  /* the first time on a laptop (core/entrance.js) */
  city: (t, i) => { pluck(t, .5, st([-24, -17, -12, -8, -5, 0][i]), 2.4, (i - 2.5) * .22, 1, .45); pluck(t, .6, st([-12, -5, 0, 4, 7, 12][i]), 2.4, (i - 2.5) * .22, 2, .45); note(t, .04, st([0, 7, 12, 16, 19, 24][i]), 1.4, { wet: 2, a: .01 }); },
  dive: t => { hit(t, .2, 120, .8, .25, { a: 1.9, to: 2600, wet: 2 }); note(t, .16, 34, .4, { a: 1.9, to: 74, slide: 2.2 }); hit(t + 2.3, .1, 900, .5, 1.8, { to: 160, wet: 2 }); },
  lamp: t => { hit(t, .3, 1500, 2, .015); note(t, .14, 240, .04); hit(t + .07, .16, 2100, 3, .012); [-24, -12, -5, 0, 4].forEach((n, i) => piano(t + .16 + i * .05, .15, st(n), 3.4, (i - 2) * .2, 2)); },
  // a duel changes hands while you study: two soft low notes, up when it's yours, down when it isn't
  ahead: t => { pluck(t, .16, st(-17), .9, -.1); pluck(t + .16, .18, st(-12), 1.3, .1); },
  behind: t => { pluck(t, .17, st(-12), .9, .1); pluck(t + .16, .17, st(-19), 1.4, -.1); }
};
/* ---------- Cairo: the music of the opening ----------
   An original piece for this site, played by tools/music/cairo.py into sound/cairo.mp3. 85 beats a minute: six bars in the dark, one more player in each,
   then Cairo opens, sixteen bars that go round for as long as the guide lasts. Everything on the page keeps time with BAR. */
export const BAR = 60 / 85 * 4;
const OPENS = 6, ROUND = 16;
let song = null, tape = null;
export const music = {
  load() { return tape ||= fetch(new URL("../sound/cairo.mp3", import.meta.url)).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => new OfflineAudioContext(2, 1, 44100).decodeAudioData(b)).then(b => music.tape = b).catch(() => { tape = null; }); },
  // from: 0 the dark, 6 Cairo. True when it really plays.
  start(from = 0, level = 1) {
    try {
      if (song) return true; if (!music.tape || !ready()) return false;
      const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + .03; s.buffer = music.tape; s.loop = true; s.loopStart = (OPENS + 2.5) * BAR; s.loopEnd = s.loopStart + ROUND * BAR;
      g.gain.setValueAtTime(from ? 0 : level, t); g.gain.linearRampToValueAtTime(level, t + .05); s.connect(g).connect(out); s.start(t, from * BAR); song = { s, g, level }; return true;
    } catch { return false; }
  },
  get on() { return !!song; },
  soft(v = .5, sec = 2) { song?.g.gain.setTargetAtTime(v, ac.currentTime, sec / 3); },
  after(bars) { const me = song; setTimeout(() => { if (song === me) music.stop(3); }, bars * BAR * 1000); }, // finish the phrase, then go
  stop(sec = 2.5) { const m = song; if (!m) return; song = null; m.g.gain.setTargetAtTime(0, ac.currentTime, sec / 4); m.s.stop(ac.currentTime + sec * 1.6); }
};
/* ---------- the short pieces for the knockout and the duels, played by the same orchestra (tools/music/knockout.py) ----------
   in, round, cup, out, final, duel, lost. Another city can get its own set later: only the first word of the file changes. */
const pieces = {}; let piece = null;
export const tune = {
  load(n, city = "cairo") { return pieces[n] ||= fetch(new URL(`../sound/${city}-${n}.mp3`, import.meta.url)).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => new OfflineAudioContext(2, 1, 44100).decodeAudioData(b)).then(b => pieces[n].tape = b).catch(() => { delete pieces[n]; }); },
  // from: seconds into the piece. True when it really plays.
  start(n, from = 0) {
    try {
      const tape = pieces[n]?.tape; tune.stop(.15); if (!tape || from >= tape.duration || !ready()) return false; music.stop(.6);
      const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + .02; s.buffer = tape; g.gain.setValueAtTime(from ? 0 : 1, t); g.gain.linearRampToValueAtTime(1, t + .06); s.connect(g).connect(out); s.start(t, from); piece = { s, g }; return true;
    } catch { return false; }
  },
  stop(sec = .8) { const p = piece; if (!p) return; piece = null; p.g.gain.cancelScheduledValues(ac.currentTime); p.g.gain.setTargetAtTime(0, ac.currentTime, sec / 4); try { p.s.stop(ac.currentTime + sec * 1.5); } catch {} }
};
SOUND.cairo = () => { music.load().then(() => { if (!music.on && music.start(OPENS, .7)) music.after(4); }); };
/* ---------- the alarm: someone has to press a button to go on ----------
   The one loud sound here, for people who left the tab. It goes past the quiet mix, grows for six seconds so it doesn't hurt in headphones, and
   everything is planned ahead: a browser slows down the clocks of a tab nobody looks at, but not its sound. Sound off in Settings keeps it silent. */
let bell = null, title = "";
function ringing() { // two and two quick strikes, then a gap: 1.6 seconds that go round
  const sr = ac.sampleRate, b = ac.createBuffer(1, Math.round(sr * 1.6), sr), x = b.getChannelData(0);
  [[0, 880], [.17, 1174.7], [.4, 880], [.57, 1174.7]].forEach(([at, f]) => { for (let i = 0, n = sr * .15 | 0, o = at * sr | 0; i < n; i++) { const t = i / sr, w = 2 * Math.PI * f * t; x[o + i] = Math.tanh(2.2 * (Math.sin(w) + .5 * Math.sin(2 * w) + .35 * Math.sin(3 * w))) * Math.min(1, t / .004, (n - i) / sr / .012); } });
  return b;
}
export const alarm = {
  // words: what the tab says meanwhile. sec: how long it goes on. The first 20 seconds without a stop, then 8 seconds of every 30.
  start(words, sec = 600) {
    alarm.stop(); title = document.title; document.title = words;
    try {
      if (!ready()) return; const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + .05; s.buffer = ringing(); s.loop = true;
      g.gain.setValueAtTime(.2, t); g.gain.linearRampToValueAtTime(.95, t + 6); g.gain.setValueAtTime(.95, t + Math.min(20, sec) - .1); g.gain.linearRampToValueAtTime(0, t + Math.min(20, sec));
      for (let k = 30; k + 8 <= sec; k += 30) { g.gain.setValueAtTime(0, t + k); g.gain.linearRampToValueAtTime(.95, t + k + .01); g.gain.setValueAtTime(.95, t + k + 7.9); g.gain.linearRampToValueAtTime(0, t + k + 8); }
      s.connect(g).connect(ac.destination); s.start(t); s.stop(t + sec); bell = { s, g }; s.onended = () => { if (bell?.s === s) bell = null; };
    } catch {}
  },
  get on() { return !!title; }, get ringing() { return !!bell; },
  hush() { const b = bell; bell = null; try { b?.s.stop(); b?.g.disconnect(); } catch {} },
  stop() { alarm.hush(); if (title) { document.title = title; title = ""; } }
};
// play.stamp(), play.count(2)... A sound can never break a page.
export const play = Object.fromEntries(Object.entries(SOUND).map(([k, f]) => [k, (...a) => { try { if (ready()) f(ac.currentTime + .015, ...a); } catch {} }]));
