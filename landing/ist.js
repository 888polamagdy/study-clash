// ISTANBUL. Everything is made of one thing: the eight-pointed star of an Iznik tile. Seven beats to the bar; the strokes fall on 1, 3 and 5.
import { M, c01, mix, soft, out, inn, io, back, seg, hash, TAU, rgb, globe, spot, spin, slerp, hit } from "./engine.js";
export const HOURS = 148, T = { engine: 4, doors: [4, 5.33, 6.613, 7.852, 9.047, 10.201, 11.313, 12.388, 13.42], bridge: 13.42, R: 15.17, bar: 1.12, climb: 24.13, F: 25.9, L: 28.08, end: 31.1 };
export const LIVE = [[T.R + T.bar, T.R + 3 * T.bar], [T.F, T.end]];   // only these moments know who you are
const SEA = rgb("#0c2f4f"), RED = rgb("#d5202b"), CREAM = rgb("#f5ecdc"), TURQ = rgb("#17989a"), INK = rgb("#0b1722"), FONT = "900 100px Unbounded", SM = "500 100px Hanken";
const B = n => T.R + n * T.bar, plucks = [.75, .88, 1.01, 2.06, 2.17, 2.28, 2.39, 3.29]; let O, ball, HITS = [];
export async function setup(G, o, clip) {
  O = o; ball = globe(9000); for (let b = 0; b < 8; b++) for (const k of [0, 4, 8]) HITS.push(B(b) + k * .08), HITS.push(T.doors[b] + (T.doors[b + 1] - T.doors[b]) * k / 14); HITS.push(T.F, T.L, T.climb, T.climb + .588, T.climb + 1.176);
  await G.pic("earth", "pics/earth-day.jpg"); await G.pic("domeS", "clips/7304302/0040.jpg"); await G.pic("rosS", "clips/10714345/0060.jpg");
  for (const [n, id] of Object.entries({ dome: 7304302, wake: 36892796, gulls: 36609993, bw: 29401379, sky: 36330770, sunset: 35345603, galbr: 31822001, bazaar: 36326062, night: 34433049, tram: 18761711, lamps: 36353672, galata: 10714345, inside: 38530728, flock: 15330769 })) await clip(n, id);
}
const arch = (n, f) => { const L1 = 1.7, th = Math.acos(.45 / 1.73), L2 = 1.73 * th, L = L1 + L2; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const d = (i + .5) / n * L; d < L1 ? f(s * 1.28, -1.35 + d, i * 2 + (s > 0), n) : f(s * (1.73 * Math.cos((d - L1) / 1.73) - .45), .35 + 1.73 * Math.sin((d - L1) / 1.73), i * 2 + (s > 0), n); } };
const RIM = [[CREAM, RED, SEA], [SEA, TURQ, CREAM], [RED, CREAM, RED], [CREAM, SEA, TURQ]], INNER = [CREAM, RED, SEA, CREAM];
function doors(G, t, pos, list, Z = 5) {
  list.forEach((d, i) => {
    const S = Math.pow(Z, pos - i); if (S < .012 || S > 16) return; const [a, b, c] = RIM[i % 4], y = -.06 * Math.min(1, S), r = 1.0 + .62 * S > 0 ? .62 : 0;
    G.quad(d.tex(t), M.s(G.A * 2, 2), { mode: 6, tint: a, tint2: b, tint3: c, pr: [S, y, r, G.A] });
    const p = []; arch(15, (x, yy, k) => p.push([x, yy, k])); const h = hit(t, HITS, .12);
    S > .05 && S < 6 && G.pieces(p.length, (k, o) => { const [x, yy] = p[k], g = seg(S, .05 + .01 * (k >> 1), .12 + .02 * (k >> 1), back); o.x = x * S; o.y = yy * S + y; o.z = 0; o.w = o.h = .27 * S * g * (1 + .35 * h * (k % 4 < 2 ? 1 : .2)); o.rz = (k % 2 ? 1 : -1) * (pos * 2.4) + k; o.c = INNER[i % 4]; }, { shape: 2, depth: false });
  });
}
const label = (G, s, x, y, size, c, o = {}) => { const w = G.text(s, o.font || SM, o); const ax = o.al === "l" ? w.w * size / 2 : o.al === "r" ? -w.w * size / 2 : 0; G.quad(w, M.x(M.t(x + ax, y, o.z || 0), M.rz(o.r || 0), M.s(w.w * size, w.h * size)), { mode: 1, tint: c, alpha: o.alpha ?? 1, clip: o.clip }); return w; };
const fit = (G, s, w, h, font = FONT) => { const t = G.text(s, font); return Math.min(w / t.w, h / t.h); };
// a number or word that drops in letter by letter on a stroke
const drop = (G, s, x, y, size, c, t, t0, font = FONT, o = {}) => { const all = G.text(s, font); let cx = x - all.w * size / 2; [...s].forEach((ch, i) => { const w = G.text(ch, font), k = seg(t, t0 + i * .035, t0 + i * .035 + .28, back), adv = w.w * size; if (ch !== " " && t > t0 + i * .035) G.quad(w, M.x(M.t(cx + adv / 2, y + (1 - k) * (i % 2 ? -1 : 1) * size * 1.4, 0), M.rz((1 - k) * (i % 2 ? .6 : -.6)), M.s(adv, w.h * size)), { mode: 1, tint: c, ...o }); cx += ch === " " ? size * .4 : adv + size * .03; }); };

export function draw(t, G) {
  const A = G.A, h = hit(t, HITS, .09), F = (n, s = 0) => G.foot(n, Math.max(0, t - s));
  G.cam({ shake: t > T.engine ? .012 * h : 0, seed: Math.floor(t * 60) });
  if (t < T.engine) {   // ---- the real Earth in nine thousand tiles; every pluck of the lute runs through them
    G.bg(SEA); const ry = mix(1.5, -.48, seg(t, -.6, 3.1, out)), rx = mix(.1, .62, seg(t, 0, 3, soft)), dive = seg(t, 2.95, 4.05, x => x ** 3), R = .82 * (1 + 5.5 * dive), ist = spot(41, 29), cai = spot(31.2, 29.9), fly = seg(t, 3.0, 4, inn);
    const born = seg(t, 0, .9, out);
    G.pieces(ball.length, (i, p) => {
      const b = ball[i], q = spin([b.x, b.y, b.z], ry, rx); if (q[2] < -.12) return false; const ang = Math.acos(c01(b.x * ist[0] + b.y * ist[1] + b.z * ist[2]) * .9999); let w = 0; for (const s of plucks) { const d = (t - s) * 1.9 - ang; if (t > s) w += Math.exp(-d * d * 60) * Math.exp(-(t - s) * 1.4); }
      const g = seg(born, hash(i) * .6, hash(i) * .6 + .4, back), r = R * (1 + .11 * w) + (1 - g) * 1.2 + fly * hash(i, 2) * 1.4; p.x = q[0] * r; p.y = q[1] * r - dive * .15; p.z = q[2] * r - R; const e = .042 * R * (.55 + .5 * g) * (1 + w * .5) * (1 - fly * .5); p.w = p.h = e; p.ry = Math.atan2(q[0], q[2]) + (1 - g) * 3; p.rx = -Math.asin(q[1]); p.rz = w * 1.6 + fly * hash(i, 3) * 4; p.k = 1 - .85 * c01(w); p.uA = [b.u - .004, b.v - .008, .008, .016]; p.c = CREAM;
    }, { A: G.pics.get("earth"), shape: 2 });
    const go = seg(t, 1.0, 3.1, io), n = 90; G.pieces(n, (i, p) => { const k = i / n; if (k > go) return false; const a = slerp(cai, ist, k), q = spin(a, ry, rx), r = R * (1.03 + .10 * Math.sin(Math.PI * k)); p.x = q[0] * r; p.y = q[1] * r - dive * .15; p.z = q[2] * r - R; p.w = p.h = R * (i > go * n - 1.5 ? .055 : .016); p.rz = t * 3; p.c = RED; }, { shape: 2, depth: false });
    const al = 1 - seg(t, 3.1, 3.4); label(G, "Alexandria", -A + .14, -.80, .075, CREAM, { al: "l", alpha: seg(t, .5, .8) * al }); label(G, "Istanbul", A - .14, -.80, .075, CREAM, { al: "r", alpha: seg(t, 1.9, 2.2) * al }); const kx = -A + .56, kw = (2 * A - 1.0) * go; G.rect(kx + kw / 2, -.80, kw, .006, RED, { alpha: al }); t > .8 && label(G, Math.round(1094 * seg(G.now, 1.0, 3.1, io)).toLocaleString("en") + " km", kx + kw / 2, -.70, .06, CREAM, { alpha: seg(t, .8, 1) * al });
  }
  if (t > 3.05 && t < T.bridge + .02) {   // ---- eight doors, one for every bar, each inside the last
    let pos; if (t < 4) pos = mix(-2.5, 0, seg(t, 3.05, 4, x => x * x)); else { let b = T.doors.findIndex((d, i) => t < T.doors[i + 1]); b < 0 && (b = 7); const x = c01((t - T.doors[b]) / (T.doors[b + 1] - T.doors[b])) * 7, st = (a, z) => out(c01((x - a) / (z - a))); pos = b + (st(0, 2) * 2 + st(2, 4) * 2 + st(4, 7) * 3) / 7 * .86 + x / 7 * .14; }
    const L = ["wake", "gulls", "sunset", "bw", "galbr", "sky", "bazaar", "flock", "night"], at = [3.2, 4, 5.2, 6.4, 7.7, 8.9, 10, 11.2, 12]; doors(G, t, pos, L.map((n, i) => ({ tex: x => G.foot(n, Math.max(0, x - at[i])) })));
    for (const [b, w, c] of [[.45, "ASIA", CREAM], [3.45, "WATER", CREAM], [6.45, "EUROPE", CREAM]]) { const S = Math.pow(5, pos - b); if (S > .04 && S < 9) { const all = G.text(w, FONT), z = .34 * S, gap = Math.max(0, S - .9) ** 1.5 * .9; let cx = -all.w / 2; [...w].forEach((ch, i) => { const g = G.text(ch, FONT), m = (i - (w.length - 1) / 2) / w.length; G.quad(g, M.x(M.t((cx + g.w / 2) * z + m * gap * 4, -.02 * S + (i % 2 ? 1 : -1) * gap * .25, 0), M.rz(m * gap * .5), M.s(g.w * z, g.h * z)), { mode: 1, tint: c }); cx += g.w + .02; }); } }
  }
  if (t >= T.bridge && t < T.R) {   // ---- the strings of the lute. Seven, then fourteen, then a hundred: and they turn out to be a city
    const k = (t - T.bridge) / (T.R - T.bridge), n = [7, 7, 14, 14, 28, 28, 56, 112][Math.min(7, Math.floor(k * 8))], shakeA = mix(.012, .03, k) * 7 / n; G.bg(INK); const z = mix(1.02, 1.5, inn(k));
    G.cam({ from: [0, 0, 3.2], roll: .5 * Math.sin(k * 2.4) * (1 - k) - .02 }); const thin = n < 15 ? .035 : mix(.06, .12, k);
    G.quad(F("dome", T.bridge), M.s(A * 2 * z * 1.12, 2 * z * 1.12), { mode: 5, tint: CREAM, tint2: mixc(INK, RED, seg(k, .55, 1)), pr: [n, 0, n < 15 ? .03 : n < 60 ? .05 : .02, n < 15 ? .05 : n < 60 ? .55 : .95], tint3: [shakeA, mix(2, 9, k), t * 95] });
  }
  if (t >= T.R && t < B(1)) {   // ---- the release
    const u = t - T.R, k = 1.0 + .16 * (1 - out(c01(u / .5))) + u * .03, f = F("dome", T.bridge), w = fit(G, "ISTANBUL", 3.36, 1.2); G.shot(f, { k, pr: [1.12, 1.06, 0, 0] });
    const up = mix(-.7, .33, seg(u, 0, .34, back)); G.word("ISTANBUL", M.x(M.t(0, up, 0), M.s(w)), CREAM, { font: FONT }); G.shot(f, { k, mode: 2, pr: KEY });
    burst(G, u, 420, 7);
  }
  if (t >= B(1) && t < B(3)) nameShot(G, t);
  const bars = [["tram", "2", "continents", RED], ["lamps", "7", "hills", TURQ], ["galata", "1348", "Galata Tower", SEA], ["inside", "537", "Hagia Sophia", RED]];
  bars.forEach(([n, big, small, c], i) => {   // ---- three strokes to a bar: the place, its tile, its number
    const s = B(3 + i), e = B(4 + i); if (t < s || t >= e) return; const u = t - s, f = F(n, s - .2), z = 1 + .14 * (1 - out(c01(u / .3)));
    if (u < .32) { G.shot(f, { k: z }); burst(G, u, 160, i + 20, .6); }
    else { const v = u - .32, w = u < .64 ? 0 : 1, vv = w ? u - .64 : v; G.quad(f, M.s(A * 2, 2), { mode: 7, tint: [...CREAM, 1], tint3: [.1 * i + v * .12, .06 + v * .10, .0045], pr: [(i % 2 ? -1 : 1) * (v * .5 + .5 * out(c01(vv / .3))), w ? 8 : 4, (w ? 1.25 : .85) * (1 + .25 * (1 - out(c01(vv / .3)))), A] });
      if (w) { const q = .92 * seg(vv, 0, .2, back); G.pieces(1, (_, p) => { p.x = p.y = 0; p.z = 0; p.w = p.h = q * 1.62; p.rz = vv * .5; p.c = c; }, { shape: 2, depth: false }); const w2 = fit(G, big, .98, .42); drop(G, big, 0, .07, w2, CREAM, t, s + .64); label(G, small, 0, -.27, .105, CREAM, { alpha: seg(vv, .1, .2) }); } }
  });
  if (t >= B(7) && t < T.climb) {   // ---- one tile, and then the whole wall it belongs to
    const u = (t - B(7)) / T.bar, z = Math.pow(26, 1 - io(c01(u * 1.02))), cols = 25, rows = 15, C = .235; G.bg(SEA); G.cam({ roll: (1 - u) * .8 - .1, shake: .01 * h }); const names = ["galata", "lamps", "tram", "inside", "gulls"];
    names.forEach((n, m) => G.pieces(cols * rows, (i, p) => { const x = i % cols - (cols >> 1), y = (i / cols | 0) - (rows >> 1), id = (((x + 2 * y) % 5) + 5) % 5; if (id !== m) return false; p.x = x * C * z; p.y = y * C * z; if (Math.abs(p.x) > 3 || Math.abs(p.y) > 2.2) return false; p.z = 0; p.w = p.h = C * z * .97 * (1 + .12 * h * hash(i)); p.rz = 0; p.k = 1; p.uA = [.22, 0, .5625, 1]; }, { A: F(n, B(7) - 1), shape: 2 }));
    G.pieces((cols + 1) * (rows + 1), (i, p) => { p.x = (i % (cols + 1) - (cols >> 1) - .5) * C * z; p.y = ((i / (cols + 1) | 0) - (rows >> 1) - .5) * C * z; if (Math.abs(p.x) > 3 || Math.abs(p.y) > 2.2) return false; p.z = 0; p.w = p.h = C * z * .36; p.rz = TAU / 8; p.c = i % 3 ? RED : CREAM; }, { shape: 0, depth: false });
  }
  if (t >= T.climb && t < T.F) { const st = .588, j = Math.min(2, Math.floor((t - T.climb) / st)), x = (t - T.climb - j * st) / st, pos = -.1 + (j + out(c01(x * 1.1)) * .8 + x * .2) * 1.0; G.cam({ from: [0, 0, 3.2 - .85 * (1 - x) ** 1.2], roll: [.18, -.22, .1][j] * (1 - x), shake: .012 * h }); G.bg(SEA); doors(G, t, pos, ["sunset", "gulls", "sky", "galata"].map((n, i) => ({ tex: x => G.foot(n, Math.max(0, x - T.climb + i * .4)) })), 7); }
  if (t >= T.F) finalShot(G, t);
}
const KEY = [.36, .10, .46, 1], mixc = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
function burst(G, u, n, seed, far = 1) { if (u > .9) return; G.pieces(n, (i, p) => { const a = hash(i, seed) * TAU, s = .25 + hash(i, seed + 1) * 1.9, d = out(c01(u / .9)); p.x = Math.cos(a) * s * (.2 + d * 1.5) * far; p.y = Math.sin(a) * s * (.2 + d * 1.1) * far; p.z = d * hash(i, seed + 2) * 2.8 * far; p.w = p.h = (.03 + .07 * hash(i, seed + 3)) * (1 - inn(c01(u / .85))); p.rz = a + u * 8 * (hash(i, 9) - .5); p.ry = u * 9 * hash(i, 5); p.c = [CREAM, RED, TURQ, CREAM][i % 4]; }, { shape: 2, depth: false }); }
// ---- live: the city comes apart into tiles, and the tiles are your name
function nameShot(G, t) {
  const u = t - B(1), name = O.name, w = fit(G, name, 3.1, 1.15), tw = G.text(name, FONT), cells = G.cells(name, FONT, Math.max(.034, Math.sqrt(tw.w * tw.h) / 46)), n = cells.length, step = Math.max(.034, Math.sqrt(tw.w * tw.h) / 46) * w, two = u >= T.bar, v = u - T.bar, cols = Math.ceil(Math.sqrt(n * G.A)), rows = Math.ceil(n / cols), pop = hit(t, HITS, .1);
  G.bg(two ? SEA : RED); if (u < .14) G.shot(G.pics.get("domeS"), { k: 1.15, alpha: 1 - seg(u, .02, .14) }); G.cam({ from: [mix(-.5, .5, u / 2.24), .1 * Math.sin(u * 2), 3.2 - .25 * u / 2.24], at: [0, 0, 0], shake: .012 * pop, seed: Math.floor(t * 60) });
  // a carpet of small stars behind, breathing with the drum
  G.pieces(33 * 17, (i, p) => { const x = i % 33 - 16, y = (i / 33 | 0) - 8, d = Math.hypot(x, y * 1.2), r = hit(t - d * .012, HITS, .1); p.x = x * .3; p.y = y * .3; p.z = -1.2; p.w = p.h = .12 + .13 * r; p.rz = (two ? -1 : 1) * t * .5 + d * .1; p.c = two ? rgb("#123c62") : rgb("#c01a25"); }, { shape: 2, depth: false });
  G.pieces(n, (i, p) => {
    const j = (i * 7919) % n, c = cells[i], gx = ((j % cols) + .5) / cols, gy = ((j / cols | 0) + .5) / rows, d = hash(i) * .22 + Math.abs(c[0] / tw.w) * .16, k = seg(u, d * .9, d * .9 + .42, io), x0 = (gx - .5) * 2.3 * G.A, y0 = (gy - .5) * 2.3, x1 = c[0] * w, y1 = c[1] * w, sw = Math.sin(k * Math.PI), wave = two ? Math.exp(-(((v * 3.4 - 1.9) - c[0] * w) ** 2) * 9) : 0, r = hit(t - Math.abs(x1) * .05, HITS, .09);
    p.x = mix(x0, x1, k) + sw * (hash(i, 4) - .5) * 1.4; p.y = mix(y0, y1, k) + sw * (hash(i, 5) - .5) * 1.4 ; p.z = sw * (.4 + hash(i, 6) * 1.5) + wave * .5 + r * .08; const e = mix(2.3 * G.A / cols * 1.02, step * 1.13, k); p.w = p.h = e * (1 + .28 * r * hash(i, 7)); p.rz = sw * 5 * (hash(i, 8) - .5) + (two ? out(c01(v / .35)) * TAU / 8 : 0) + wave * 2; p.ry = sw * 4 * (hash(i, 3) - .5) + wave * 3.1; p.k = 1 - seg(k, .55, .95); p.uA = [gx - .5 / cols, gy - .5 / rows, 1 / cols, 1 / rows]; p.c = two && (i * 13) % 11 === 0 ? RED : CREAM;
  }, { A: G.pics.get("domeS"), shape: 2, back: TURQ });
  const y = -tw.h * w / 2 - .2; label(G, "crossed the sea", 0, y, .1, CREAM, { alpha: seg(u, .62, .8) });
}
// ---- live: one tile for every hour you studied, and the number they add up to
function finalShot(G, t) {
  const u = t - T.F, v = t - T.L, N = Math.max(1, Math.round(O.hours)), beat = Math.max(hit(t, [T.F, T.L], .14), .5 * hit(t, [T.F + .55, T.F + 1.1, T.F + 1.65], .1)); G.bg(v >= 0 ? RED : CREAM); G.cam({ roll: .12 * (1 - out(c01(u / 1.2))) - .0, shake: .02 * beat, seed: Math.floor(t * 60), from: [0, 0, mix(2.3, 3.2, out(c01(u / 1.4))) + (v > 0 ? .25 * out(c01(v / 2)) : 0)] });
  const outer = s => { let n = 0, g = 0; while (n < N) { n += Math.max(8, Math.round(TAU * (.70 + g * s * .98) / (s * 1.02) / 8) * 8); g++; } return .70 + (g - .5) * s * .98; }; let s0 = .17; while (outer(s0) > .92 && s0 > .02) s0 *= .97; let i = 0, ring = 0; const P = []; while (i < N && ring < 90) { const r = .70 + ring * s0 * .98, m = Math.max(8, Math.round(TAU * r / (s0 * 1.02) / 8) * 8); for (let k = 0; k < m && i < N; k++, i++) P.push([r, (k + (ring % 2) * .5) / m * TAU, ring, k, m]); ring++; }
  const last = P[P.length - 1][2];
  G.pieces(P.length, (q, p) => { const [r, a, g, k, m] = P[q], b = seg(u, .02 + g * .07 + k / m * .5, .02 + g * .07 + k / m * .5 + .34, back), j = v > 0 ? out(c01((v - g * .02) / .5)) : 0, turn = a + (g % 2 ? 1 : -1) * (u * .10 + j * .4) + (1 - b) * 1.5, R = r * (.25 + .75 * b) + j * .03; p.x = Math.cos(turn) * R; p.y = Math.sin(turn) * R; p.z = (1 - b) * 1.6; p.w = p.h = s0 * .98 * b * (1 + .16 * beat); p.rz = turn + j * TAU / 8 * 2; p.ry = (1 - b) * 4 + (v > 0 ? seg(v, g * .02 + k / m * .3, g * .02 + k / m * .3 + .4, io) * Math.PI * 2 : 0); p.k = (q * 5) % 7 < 3 ? 1 : 0; const U = .5 + Math.cos(a) * r * .26, V = .5 + Math.sin(a) * r * .42; p.uA = [U - .05, V - .09, .1, .18]; p.c = v > 0 ? [CREAM, SEA, CREAM][q % 3] : [RED, SEA, TURQ][(g + (k % 2)) % 3]; }, { A: G.pics.get("rosS"), shape: 2, back: SEA });
  const s = String(N), w = fit(G, s, 1.06, .5) * (1 + .1 * beat), c = v >= 0 ? CREAM : INK, up = Math.round(N * out(c01((G.now - T.F) / .9))); if (u < .9) { const s2 = String(up); G.word(s2, M.x(M.t(0, .09, 0), M.s(w)), c, { font: FONT }); } else G.word(s, M.x(M.t(0, .09, 0), M.s(w)), c, { font: FONT }); label(G, N === 1 ? "hour" : "hours", 0, -.36, .15, c, { alpha: seg(u, .25, .4) });
}
