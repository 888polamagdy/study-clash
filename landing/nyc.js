// NEW YORK. Straight up. The whole city is windows: lit, dark, or open on the street below. Charcoal, bone, and one amber.
import { M, c01, mix, soft, out, inn, io, back, seg, hash, TAU, rgb, globe, spot, spin, slerp, hit } from "./engine.js";
import { ROOFS } from "./ny-roofs.js";
export const HOURS = 448, T = { doors: 3.95, floors: [3.95, 6.278, 8.45, 10.477, 12.368, 14.133, 15.78], last: 15.78, R: 17.28, bar: 1.0, climb: 25.28, F: 27.3, L: 29.48, end: 32.4 };
export const LIVE = [[T.R + 2, T.R + 4], [T.F, T.end]];
const CHAR = rgb("#1b1c1f"), STEEL = rgb("#2c2e32"), DARK = rgb("#34363b"), BONE = rgb("#ece6d9"), AMB = rgb("#eba536"), FONT = "100px League", SM = "500 100px Hanken";
const B = n => T.R + n * T.bar, NUM = [1, 14, 33, 57, 86, 102]; let O, ball, HITS = [];
const mixc = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
export async function setup(G, o, clip) {
  O = o; ball = globe(8200); HITS = [...T.floors.slice(0, 6), T.F, T.L]; for (let b = 0; b < 8; b++) HITS.push(B(b), B(b) + .5); for (let i = 0; i < 4; i++) HITS.push(T.climb + i * .505);
  await G.pic("earth", "pics/earth-day.jpg"); await G.pic("night", "pics/earth-lights.jpg"); await G.pic("day2", "pics/nyDay.png"); await G.pic("dusk2", "pics/nyNight.png"); await G.pic("skyS", "clips/8491139/0060.jpg");
  for (const [n, id] of Object.entries({ taxi: 29457262, train: 31744808, central: 5834555, down: 36244257, crown: 36244263, chrysler: 36244275, sky: 8491139, bridge: 9392667, dark: 5868771, look: 5601789, over: 41508837, ribs: 5547436 })) await clip(n, id);
}
const label = (G, s, x, y, size, c, o = {}) => { const w = G.text(s, o.font || SM, o), ax = o.al === "l" ? w.w * size / 2 : o.al === "r" ? -w.w * size / 2 : 0; G.quad(w, M.x(M.t(x + ax, y, o.z || 0), M.s(w.w * size, w.h * size)), { mode: 1, tint: c, alpha: o.alpha ?? 1 }); return w; };
const fit = (G, s, w, h, font = FONT) => { const t = G.text(s, font); return Math.min(w / t.w, h / t.h); };

// a wall of windows sliding down past us. open: the windows widen until the picture behind them is whole
const CW = .1485, CH = .25;
function wall(G, t, Y, open, f, o = {}) {
  const cols = 27, rows = 11, y0 = Math.floor(Y / CH), oy = Y - y0 * CH, a = f.w / f.h, vis = 2 * G.A * 1.06, vh = vis / a, bg = o.bg || CHAR, u = c01(open);
  G.pieces(cols * rows, (i, p) => {
    const c = i % cols, r = (i / cols | 0) - 5, id = y0 + r, h = hash(c, id), x = (c - 13) * CW, y = r * CH - oy, d = Math.hypot(x, y) * .10, q = c01(mix(-d, 1 + .25, u) - d * (1 - u)), w = mix(.56, 1.012, q), hh = mix(.62, 1.012, q); if (o.fade && hash(c, id + 900) < o.fade) return false;
    p.x = x; p.y = y; p.w = CW * w; p.h = CH * hh; const lit = h < .10; p.c = lit ? AMB : h < .42 ? BONE.map(v => v * .30) : DARK; p.k = q > 0 ? c01(q * 4) : 0; if (o.k !== undefined) p.k *= o.k; p.uA = [.5 + (x - p.w / 2) / vis, .5 + (y - p.h / 2) / vh, p.w / vis, p.h / vh];
  }, { A: f, shape: 0, depth: false });
}
// the counter of the lift: tall figures that roll like the old brass dials
function dial(G, n, x, y, size, c, w = .44) {
  const s = String(Math.floor(n + 1e-6)).split("").length, D = [...Array(s)].map((_, i) => { const P = 10 ** (s - 1 - i), v = n / P, base = Math.floor(v + 1e-6), low = (n / (P / 10)) % 10; return [base, P === 1 ? n - Math.floor(n) : Math.max(0, ((n % P) / P - (1 - 1 / P)) * P)]; });
  D.forEach(([b, f], i) => { for (const [k, dy] of [[b, 0], [b + 1, 1]]) { if (dy && f < .001) continue; const ch = String(((k % 10) + 10) % 10), g = G.text(ch, FONT), yy = y + (dy - soft(c01(f))) * size * .98; if (i === 0 && s > 1 && k === 0) continue; G.quad(g, M.x(M.t(x + (i - (s - 1) / 2) * size * w, yy, 0), M.s(g.w * size, g.h * size)), { mode: 1, tint: c }); } });
}
const doorsQ = (G, k, c = STEEL) => { const A = G.A, w = A * 1.03; for (const s of [-1, 1]) { const x = s * (w / 2 + k * w); G.rect(x, 0, w, 2.1, c); for (let i = 0; i < 5; i++) G.rect(s * (.10 + i * .035 + k * w), 0, .006, 2.1, i ? DARK : BONE); G.pieces(9, (j, p) => { p.x = s * (.62 + k * w); p.y = (j - 4) * .235; p.w = .52 - Math.abs(j - 4) * .10; p.h = .012; p.c = BONE.map(v => v * .55); p.z = 0; }, { shape: 0, depth: false }); G.pieces(9, (j, p) => { p.x = s * (1.33 + k * w); p.y = (j - 4) * .235; p.w = .10 + Math.abs(j - 4) * .10; p.h = .012; p.c = BONE.map(v => v * .55); p.z = 0; }, { shape: 0, depth: false }); } };

export function draw(t, G) {
  const A = G.A; G.cam(); G.bg(CHAR);
  if (t < 3.5) {   // ---- the real Earth in windows. Night falls on it while you fly, and the lights come on
    const go = seg(t, .6, 2.6, io), ry = mix(-2.9, 1.29, seg(t, -.4, 2.8, io)), rx = mix(.3, .60, seg(t, 0, 3, soft)), dive = seg(t, 2.45, 3.45, x => x ** 3), R = .82 * (1 + 8 * dive), a0 = spot(35, 135.8), a1 = spot(40.7, -74), born = seg(t, 0, .9, out), yo = .07 * (1 - dive);
    G.pieces(ball.length, (i, p) => { const b = ball[i], q = spin([b.x, b.y, b.z], ry, rx); if (q[2] < -.1) return false; const g = seg(born, hash(i) * .6, hash(i) * .6 + .4, back), n = seg(t, .5 + (1 - q[0]) * .55 + hash(i, 4) * .25, .9 + (1 - q[0]) * .55 + hash(i, 4) * .25), r = R * (1 + dive * hash(i, 2) * .3); p.x = q[0] * r; p.y = q[1] * r + yo; p.z = q[2] * r - R; p.w = .029 * R * g; p.h = .046 * R * g; p.ry = Math.atan2(q[0], q[2]) + (1 - g) * 3 + Math.PI * n; p.rx = -Math.asin(q[1]); p.k = .92; p.m = 0; p.c = DARK; p.uA = [b.u - .004, b.v - .008, .008, .016]; p.uB = [b.u + .004, b.v - .008, -.008, .016]; }, { A: G.pics.get("earth"), B: G.pics.get("night"), shape: 0, back: "B" });
    const n = 170; G.pieces(n, (i, p) => { const k = i / n; if (k > go) return false; const q = spin(slerp(a0, a1, k), ry, rx); if (q[2] < 0) return false; const r = R * (1.02 + .08 * Math.sin(Math.PI * k)), e = i > go * n - 1.5; p.x = q[0] * r; p.y = q[1] * r + yo; p.z = q[2] * r - R; p.w = R * (e ? .05 : .014); p.h = R * (e ? .08 : .022); p.c = AMB; }, { shape: 0, depth: false });
    const al = 1 - seg(t, 2.5, 2.8), kx = -A + .46, kw = (2 * A - 1.06) * go; label(G, "Kyoto", -A + .14, -.86, .075, BONE, { al: "l", alpha: seg(t, .3, .6) * al }); label(G, "New York", A - .14, -.86, .075, BONE, { al: "r", alpha: seg(t, 1.5, 1.8) * al }); G.rect(kx + kw / 2, -.86, kw, .006, AMB, { alpha: al }); t > .7 && label(G, Math.round(11061 * seg(G.now, .6, 2.6, io)).toLocaleString("en") + " km", kx + kw / 2, -.77, .06, BONE, { alpha: seg(t, .7, .9) * al });
  }
  if (t >= 2.95 && t < T.doors) { const k = seg(t, 2.95, 3.45, soft); G.flat(); const f = G.foot("train", t - 2.95), z = mix(.02, 1, inn(k)); G.shot(f, { k: 1.03 * z }); const s = seg(t, 3.42, T.doors, x => x ** 2.2); s > 0 && doorsQ(G, 1 - s); }
  if (t >= T.doors && t < T.last) {   // ---- six floors. The doors shut, the lift pulls, the windows open on the street, and it is further down each time
    let k = T.floors.findIndex((f, i) => t < T.floors[i + 1]); const a = T.floors[k], e = T.floors[k + 1], x = (t - a) / (e - a), mv = (t0 => { const q = c01((t0 - .30) / .70); return q < .5 ? 2 * q * q : 1 - 2 * (1 - q) ** 2; })(x), rowsUp = 14 + k * 9, base = [0, 14, 37, 69, 110, 160][k], land = (t - a) < .5 ? .10 * Math.exp(-(t - a) * 9) * Math.cos((t - a) * 26) : 0, Y = (base + mv * rowsUp + land) * CH;
    const nm = ["taxi", "central", "ribs", "look", "over", "down"][k], open = k === 0 ? seg(t, a + .42, a + .72, out) * (1 - seg(x, .40, .56)) : seg(t, a - .02, a + .20, out) * (1 - seg(x, .34, .52)), f = G.foot(nm, .3 + t - a), up = c01(x * 1.6); wall(G, t, Y, open, f); 
    const n0 = NUM[k], n1 = NUM[k + 1] ?? 102, nn = Math.min(n1, k === 5 ? n0 : mix(n0, n1, mv)); const sx = -A + .56; if (k || t > a + .3) { G.rect(sx, 0, 1.14, 2.1, CHAR); G.rect(sx + .57, 0, .008, 2.1, AMB); dial(G, nn, sx, 0, nn >= 100 ? 1.0 : 1.5, BONE, nn >= 100 ? .335 : .345); }
    if (k === 0) { const s = seg(t, a + .34, a + .74, io); s < 1 && doorsQ(G, s); }
  }
  if (t >= T.last && t < T.R) {   // ---- the last floor. The lights go out one by one; then a line of light, and the doors begin to give
    const u = (t - T.last) / (T.R - T.last), Y = (199 + 20 * (1 - (1 - c01(u * 1.7)) ** 2)) * CH; wall(G, t, Y, 0, G.foot("down", 1), { fade: seg(u, .05, .55), k: 0 }); const kk = .004 + .022 * seg(u, .52, 1, inn), s = seg(u, .28, .50, inn); if (s > 0) { G.flat(); if (s >= 1) G.rect(0, 0, 4, 2.1, BONE); doorsQ(G, s < 1 ? 1 - s : kk + .0015 * Math.sin(t * 70) * seg(u, .55, 1), STEEL); }
  }
  if (t >= T.R && t < B(2)) {   // ---- the roof
    const u = t - T.R, k = 1.03 + .12 * (1 - out(c01(u / .6))) + u * .018, f = G.foot("sky", u), w = fit(G, "NEW YORK", 3.2, .86); G.shot(f, { k }); G.word("NEW YORK", M.x(M.t(0, mix(-1.0, .50, seg(u, .02, .42, back)), 0), M.s(w * 1.0)), CHAR, { font: FONT }); G.shot(f, { k, mode: 2, pr: [.60, .10, .50, 1] }); const d = out(c01(u / .42)); d < 1 && doorsQ(G, .026 + d); motes(G, u, 170);
  }
  if (t >= B(2) && t < B(4)) nameShot(G, t);
  if (t >= B(4) && t < T.climb) {   // ---- four landmarks, one above the other: the picture climbs a storey on every bar
    const F4 = [["dark", "102", "floors, Empire State", CHAR, AMB, 0], ["crown", "1930", "Chrysler Building", BONE, CHAR, .4], ["bridge", "1883", "Brooklyn Bridge", AMB, CHAR, 1.4], ["train", "472", "subway stations", CHAR, BONE, .2]], i = Math.min(3, Math.floor(t - B(4))), u = t - B(4) - i, pos = i - 1 + seg(u, 0, .34, back);
    for (const j of [i - 1, i, i + 1]) { if (j < 0 || j > 3) continue; const [n, big, small, bg, fg, st] = F4[j], y = (j - pos) * 2, uu = t - B(4) - j, right = j % 2, hw = A * .5 * (1 + .0), px = right ? hw : -hw, f = G.foot(n, Math.max(0, st + uu)); if (Math.abs(y) > 2.3) continue; const S = f.w / f.h, uw = A / (2 * S) * 1.0, cx = { dark: .53, crown: .72, bridge: .5, train: .5 }[n]; const zz = .94 - .06 * c01(uu), ww = Math.min(1, uw * zz * 1.0);
      G.quad(f, M.x(M.t(px, y, 0), M.s(A * 1.004, 2.004)), { uv: [Math.min(1 - ww, Math.max(0, cx - ww / 2)), (1 - zz) / 2, ww, zz] }); G.rect(-px, y, A * 1.004, 2.004, bg);
      const w = fit(G, big, A * .80, 1.34), tw = G.text(big, FONT), g = [...big]; let x = -px - tw.w * w / 2; g.forEach((ch, m) => { const c = G.text(ch, FONT), kk = seg(uu, .10 + m * .05, .40 + m * .05, back), adv = c.w * w; G.quad(c, M.x(M.t(x + adv / 2, y + .12 - (1 - kk) * 1.9, 0), M.s(adv, c.h * w)), { mode: 1, tint: fg, alpha: uu > .10 + m * .05 ? 1 : 0 }); x += adv + (tw.w * w - g.reduce((s, q) => s + G.text(q, FONT).w * w, 0)) / Math.max(1, g.length - 1); }); label(G, small, -px, y - .76, .105, fg, { alpha: seg(uu, .3, .45) }); }
    const slab = (i - pos) * 2 - 1; G.rect(0, slab, 2 * A * 1.02, .05, STEEL); G.pieces(28, (j, p) => { p.x = (j - 13.5) * .13; p.y = slab; p.z = 0; p.w = .05; p.h = .022; p.c = hash(j, i) < .4 ? AMB : DARK; }, { shape: 0, depth: false });
  }
  if (t >= T.climb && t < T.F) { const st = .505, j = Math.min(3, Math.floor((t - T.climb) / st)), x = (t - T.climb - j * st) / st, nm = ["taxi", "look", "chrysler", "sky"][j], Y = (j + out(c01(x)) * .7 + x * .3) * 13 * CH; G.cam({ roll: [.10, -.10, .06, 0][j] * (1 - x), from: [0, 0, 2.75], shake: .012 * hit(t, HITS, .08), seed: Math.floor(t * 60) }); wall(G, t, Y, seg(x, .10, .55, out) * (j < 3 ? 1 - seg(x, .86, 1) * .6 : 1), G.foot(nm, 1 + t - T.climb)); if (j === 3) { const d = seg(x, .72, 1, inn); d > 0 && (G.cam(), doorsQ(G, 1 - d, STEEL)); } }
  if (t >= T.F) finalShot(G, t);
}
function motes(G, u, n) { if (u > 1.9) return; G.pieces(n, (i, p) => { const s = i % 2 ? 1 : -1, d = out(c01(u / 1.5)); p.x = s * (.05 + d * (.4 + hash(i) * 1.9)); p.y = (hash(i, 1) - .5) * 2.2 + d * .3 - u * u * .1; p.z = d * hash(i, 2) * 2.2; p.w = .02 + .03 * hash(i, 3); p.h = p.w * 1.6; p.rz = u * 3 * (hash(i, 4) - .5); p.ry = u * 8 * hash(i, 5); p.a = 1 - seg(u, 1.2, 1.9); p.c = [AMB, BONE, CHAR][i % 3]; }, { shape: 0, depth: false }); }
// ---- live: a tower at night. The windows that are lit are your name
function nameShot(G, t) {
  const u = t - B(2), v = u - T.bar, two = v >= 0, name = O.name.toLocaleUpperCase("en"), w = fit(G, name, 3.0, 1.32), tw = G.text(name, FONT), st = Math.max(.024, Math.sqrt(tw.w * tw.h) / 40), s = st * w, cells = G.cells(name, FONT, st), on = cells.on ||= new Set(cells.map(c => Math.round((c[0] + tw.w / 2) / st - .5) * 1000 + Math.round((c[1] + tw.h / 2) / st - .5)));
  const nx = Math.ceil(2.6 * G.A / s), ny = Math.ceil(2.7 / s), ox = -tw.w * w / 2 + s / 2, n0 = Math.ceil((G.A * 1.3 + ox) / s), m0 = Math.ceil(1.35 / s), H = Math.round(tw.h / st / 2), pop = hit(t, HITS, .1); G.bg(two ? BONE : CHAR); G.cam({ from: [mix(-.35, .35, soft(u / 2)), mix(-.5, .25, soft(u / 2)), 3.1], at: [0, .02, 0], shake: .008 * pop, seed: Math.floor(t * 60) });
  G.pieces(nx * ny, (i, p) => {
    const gx = i % nx - n0, gy = (i / nx | 0) - m0, x = ox + gx * s, y = (gy + .5) * s, row = gy + H, isOn = on.has(gx * 1000 + row), h = hash(i, 1), rise = (y + 1.2) / 2.4, k = seg(u, rise * .30 + h * .10, rise * .30 + h * .10 + .20), L = seg(u, .22 + h * .34, .28 + h * .34), f2 = two ? seg(v, rise * .26 + h * .08, rise * .26 + h * .08 + .24, soft) : 0;
    p.x = x; p.y = y; p.z = isOn ? .03 + .05 * pop : 0; p.w = s * mix(1.01, .66, k); p.h = s * mix(1.01, .84, k); p.ry = Math.PI * (f2 > .5 ? f2 - 1 : f2); const a = 2.02 * G.A; p.uA = [.5 + (x - p.w / 2) / a, .5 + (y - p.h / 2) / 2.02 * 1.0, p.w / a, p.h / 2.02]; p.k = 1 - k; const wob = h < .05 && Math.sin(t * 9 + i) > .2;
    p.c = f2 > .5 ? (isOn ? CHAR : wob ? AMB : [.855, .83, .775]) : isOn ? mixc(DARK, AMB, L) : wob ? mixc(CHAR, AMB, .35) : [.165, .172, .188];
  }, { A: G.pics.get("skyS"), shape: 0 });
  label(G, "all the way up", 0, -tw.h * w / 2 - .17, .105, two ? CHAR : BONE, { alpha: seg(u, .55, .75), z: .06 });
}
// ---- live: the real skyline, cut into flat tones from the photograph, with one lit window for every hour
const roof = x => ROOFS[Math.max(0, Math.min(ROOFS.length - 1, Math.round((x / (2 * 16 / 9) + .5) * (ROOFS.length - 1))))] * 2 - 1, DY = -.55;
const BLOCKS = (() => { const n = ROOFS.length, b = [0]; for (let i = 2; i < n - 2; i++) if (Math.abs(ROOFS[i + 1] - ROOFS[i - 1]) > .045 && i - b[b.length - 1] > 9) b.push(i); b.push(n); return b.slice(1).map((e, i) => [b[i] / n, e / n]); })();
function finalShot(G, t) {
  const u = t - T.F, v = t - T.L, N = Math.max(1, Math.round(O.hours)), beat = hit(t, [T.F, T.L], .16), small = .5 * hit(t, [T.F + .55, T.F + 1.1, T.F + 1.65], .1), nt = v >= 0, sky = nt ? AMB : BONE, pic = G.pics.get(nt ? "dusk2" : "day2"), S = 2 * 16 / 9;
  const block = x => { const k = x / S + .5; const j = BLOCKS.findIndex(b => k < b[1]); return j < 0 ? BLOCKS.length - 1 : j; };
  let s = .075, C = []; for (; s > .012; s *= .97) { C = []; const nx = Math.floor((S - .08) / s), ny = Math.ceil(1.6 / (s * 1.45)); for (let r = 0; r < ny; r++) for (let q = 0; q < nx; q++) { const x = (q - (nx - 1) / 2) * s, y = -.93 + r * s * 1.45, top = Math.min(roof(x - s * .6), roof(x), roof(x + s * .6)) + DY; if (y + s * .9 < top) C.push([x, y, block(x)]); } if (C.length >= N * 1.45) break; }
  const order = C.map((q, i) => [i, hash(i, 5) + (q[1] + 1) * .5]).sort((a, b) => hash(a[0], 5) - hash(b[0], 5)).slice(0, N).sort((a, b) => a[1] - b[1]).map(o => o[0]);
  const lift = BLOCKS.map((b, j) => { const m = (b[0] + b[1]) / 2, d = Math.abs(m - .5) * .5 + hash(j, 8) * .12; return -(1 - seg(u, d, d + .42, back)) * 1.5 + .035 * small * (j % 2 ? 1 : -1) + (v > 0 ? .11 * Math.exp(-(((v * 2.6) - m * 2.2) ** 2) * 9) : 0); });
  G.bg(sky); G.cam({ from: [mix(.3, 0, out(c01(u / 1.8))), mix(-.25, 0, out(c01(u / 1.8))), mix(2.75, 3.2, out(c01(u / 1.6)))], shake: .016 * beat, seed: Math.floor(t * 60) });
  G.pieces(BLOCKS.length, (j, p) => { const [a, b] = BLOCKS[j], hgt = Math.max(...ROOFS.slice(Math.floor(a * ROOFS.length), Math.ceil(b * ROOFS.length))) + .004; p.x = ((a + b) / 2 - .5) * S; p.w = (b - a) * S + .002; p.h = hgt * 2; p.y = -1 + hgt + DY + lift[j]; p.uA = [a, 0, b - a, hgt]; p.k = 1; p.c = CHAR; }, { A: pic, shape: 0, depth: false });
  G.pieces(BLOCKS.length, (j, p) => { const [a, b] = BLOCKS[j]; p.x = ((a + b) / 2 - .5) * S; p.w = (b - a) * S + .002; p.h = .5; p.y = -1.24 + Math.max(0, lift[j] - .02) * .5; p.c = CHAR; }, { shape: 0, depth: false });
  G.pieces(N, (i, p) => { const [x, y, j] = C[order[i]] || C[0], at = .10 + i / N * 1.2, on = u > at; if (!on || i >= order.length) return false; const e = 1 + .7 * (1 - seg(u, at, at + .22)); p.x = x; p.y = y + lift[j]; p.w = s * .56 * e; p.h = s * .92 * e; p.c = nt ? BONE : AMB; }, { shape: 0, depth: false });
  G.cam({ shake: .016 * beat, seed: Math.floor(t * 60) }); const s2 = String(N), n2 = u < 1.3 ? String(Math.round(N * seg(G.now - T.F, 0, 1.3, x => 1 - (1 - x) ** 2))) : s2, w = fit(G, s2, 1.9, .62) * (1 + .06 * beat), g = G.text(n2, FONT); G.word(n2, M.x(M.t(-.12, .58, 0), M.s(w)), CHAR, { font: FONT }); label(G, N === 1 ? "hour" : "hours", -.12 + g.w * w / 2 + .07, .58 - g.h * w / 2 + .10, .15, CHAR, { al: "l", alpha: seg(u, .25, .4) });
}
