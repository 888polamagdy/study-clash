// LISBON. Everything is made of real azulejos: square tiles that flip. You are thrown down the hills on the line of tram 28.
import { M, c01, mix, soft, out, inn, io, back, seg, hash, TAU, rgb, globe, spot, spin, slerp, hit } from "./engine.js";
export const HOURS = 248, T = { turns: [3.75, 4.59, 5.39, 6.151, 6.876, 7.566, 8.223, 8.848, 9.443, 10.01, 10.549, 11.063, 11.552, 12.018, 12.461, 12.883, 13.284, 13.667, 14.03], last: 14.03, R: 15.63, bar: 1.64, climb: 25.47, F: 27.72, L: 29.9, end: 32.9 };
export const LIVE = [[T.R + T.bar, T.R + 3 * T.bar], [T.F, T.end]];
const BLUE = rgb("#1c3f9e"), YEL = rgb("#ffc21a"), WHITE = rgb("#f4f0e6"), INK = rgb("#10183a"), FONT = "100px Mono1", SM = "500 100px Hanken";
const B = n => T.R + n * T.bar, STOPS = ["Graça", "Alfama", "Sé", "Baixa", "Chiado", "São Bento", "Estrela", "Prazeres"]; let O, ball, HITS = [];
export async function setup(G, o, clip) {
  O = o; ball = globe(7000); for (let b = 0; b < 6; b++) for (const k of [0, 1, 2, 3]) HITS.push(B(b) + k * T.bar / 4); HITS.push(...T.turns, T.F, T.L, T.climb, T.climb + .75, T.climb + 1.5);
  for (const [n, u] of [["earth", "pics/earth-day.jpg"], ["tiles", "pics/tiles.jpg"], ["alfS", "clips/28222957/0060.jpg"]]) await G.pic(n, u);
  for (const [n, id] of Object.entries({ alfama: 28222957, tram: 32018396, square: 31366988, vault: 31366912, belem: 35594524, plaza: 41368160, t28: 4333050, bridge: 16546304, street: 32018391, tower: 20321757, prow: 30593055, fog: 35498190, roofs: 19909754 })) await clip(n, id);
}
const tileUV = i => [(i % 4) * .25 + .004, .75 - (i >> 2) * .25 + .004, .242, .242];
const label = (G, s, x, y, size, c, o = {}) => { const w = G.text(s, o.font || SM, o), ax = o.al === "l" ? w.w * size / 2 : o.al === "r" ? -w.w * size / 2 : 0; G.quad(w, M.x(M.t(x + ax, y, o.z || 0), M.rz(o.r || 0), M.s(w.w * size, w.h * size)), { mode: 1, tint: c, alpha: o.alpha ?? 1 }); return w; };
const fit = (G, s, w, h, font = FONT) => { const t = G.text(s, font); return Math.min(w / t.w, h / t.h); };

function street(G, t, x, o) {   // one street of the hill, seven tiles wide and seven high. o: dir, prev, look, left, right, end, word, bg, up
  const s = .4, N = 7, L = o.L || 7.2, SL = o.up ? .2 : -.2, xx = .7 * x + .3 * out(x), cz = 1 - xx * (L - 1.4), Y = z => -SL * z, cy = Y(cz), T2 = seg(x, .74, 1, inn), T1 = 1 - seg(x, 0, .3, out), psi = o.dir * .82 * T2 - o.prev * .75 * T1, pit = Math.atan(SL) * .75;
  G.bg(o.bg); G.cam({ from: [0, cy - .1, cz], at: [Math.sin(psi) * Math.cos(pit), cy - .1 + Math.sin(pit), cz - Math.cos(psi) * Math.cos(pit)], roll: psi * .34, fov: 1.22, shake: .02 * hit(t, HITS, .08), seed: Math.floor(t * 60) });
  const nz = Math.ceil((L + 2) / s), face = (d, i) => seg(d, 5.6 + hash(i, 3) * 1.6, 3.6 + hash(i, 3) * 1.6);
  // the ground, and the two rails
  G.pieces(N * nz, (i, p) => { const c = i % N, r = (i / N | 0), z = 1.6 - (r + .5) * s; p.x = (c - 3) * s; p.z = z; p.y = Y(z) - 1.4 + .0; p.w = s * .97; p.h = s * .99; p.rx = -Math.PI / 2 + Math.atan(SL) + Math.PI * (1 - face(cz - z, i)); p.c = (c + r) % 2 ? WHITE : [.86, .84, .79]; }, { shape: 0, back: o.bg === BLUE ? YEL : BLUE });
  G.pieces(2, (i, p) => { p.x = i ? .42 : -.42; const z = 1 - (L + 1) / 2; p.z = z; p.y = Y(z) - 1.385; p.w = .055; p.h = (L + 1) * 1.02; p.rx = -Math.PI / 2 + Math.atan(SL); p.c = INK; }, { shape: 0 });
  const wall = (sd, tex, foot) => G.pieces(N * nz, (i, p) => {
    const r = i % N, k = (i / N | 0), z = 1.6 - (k + .5) * s; if (z < -L + (o.dir === sd ? 2.6 : 0)) return false; const f = face(cz - z, i + sd * 999); p.x = sd * 1.4; p.z = z; p.y = Y(z) - 1.4 + (r + .5) * s; p.w = p.h = s * .97; p.ry = -sd * Math.PI / 2 + Math.PI * (1 - f) * -sd; p.k = 1;
    if (foot) { const u = sd < 0 ? k / nz : 1 - (k + 1) / nz; p.uA = [.1 + u * .8, r / N, .8 / nz, 1 / N]; } else p.uA = tileUV((o.pat + ((r >> 1) + (k >> 1)) * 5) % 16);
  }, { A: tex, shape: 0, back: o.bg === WHITE ? YEL : WHITE });
  const side = o.flip ? 1 : -1; wall(side, o.foot, true); wall(-side, G.pics.get("tiles"), false);
  const W = 15; G.pieces(W * 9, (i, p) => { const c = i % W, r = (i / W | 0); p.x = (c - 7 + o.dir * 3) * s; p.z = -L; p.y = Y(-L) - 1.4 + (r + .5) * s; p.w = p.h = s * .975; p.ry = Math.PI * (1 - face(cz + L - 1, i + 77)); p.k = 1; p.uA = [c / W, r / 9, 1 / W, 1 / 9]; }, { A: o.end, shape: 0, back: YEL });
  if (o.word) { const w = fit(G, o.word, 2.0, .8), tw = G.text(o.word, FONT), g = seg(x, .02, .16, back), y = Y(-L) + .05; for (const [k, c] of [[0, WHITE], [.05, BLUE]]) G.quad(null, M.x(M.t(0, y, -L + .03 + k * .2), M.s((tw.w * w + .36 - k * 2) * g, (tw.h * w + .34 - k * 2) * g)), { mode: 4, tint: c, depth: true }); G.quad(tw, M.x(M.t(0, y, -L + .06), M.s(tw.w * w * g, tw.h * w * g)), { mode: 1, tint: WHITE, depth: true }); }
}
const HILL = (G, t, k) => { const c = ["t28", "alfama", "tram", "square", "street", "belem", "bridge", "roofs", "tower", "plaza", "vault", "prow"], dir = i => hash(i, 41) < .5 ? -1 : 1, W = "LISBOA"; return { dir: dir(k), prev: k ? dir(k - 1) : 0, pat: (k * 3) % 16, flip: k % 2, foot: G.foot(c[k % 12], 1 + t - T.turns[k]), end: G.foot(c[(k + 5) % 12], 1 + t - T.turns[k]), word: STOPS[k] || (k >= 12 ? W[k - 12] : ""), bg: k > 8 ? BLUE : [BLUE, YEL, WHITE][k % 3], L: mix(8, 6, k / 18) }; };

export function draw(t, G) {
  const A = G.A, h = hit(t, HITS, .09); G.cam();
  if (t < T.turns[0]) {   // ---- the real Earth, tiled; from Istanbul to the edge of Europe
    G.bg(YEL); const go = seg(t, .9, 3.0, io), ry = mix(-1.9, -.12, seg(t, -.4, 3.2, out)), rx = mix(.05, .55, seg(t, 0, 3, soft)), dive = seg(t, 2.8, 3.78, x => x ** 3), R = .84 * (1 + 7 * dive), a0 = spot(41, 29), a1 = spot(38.7, -9.1), tip = slerp(a0, a1, go), born = seg(t, 0, .9, out), waves = [.05, 1.0, 2.0, 2.95];
    G.pieces(ball.length, (i, p) => {
      const b = ball[i], q = spin([b.x, b.y, b.z], ry, rx); if (q[2] < -.15) return false; const g = seg(born, hash(i) * .6, hash(i) * .6 + .4, back); let w = 0; const ang = Math.acos(c01(b.x * a0[0] + b.y * a0[1] + b.z * a0[2]) * .9999); for (const s of waves) if (t > s) { const d = (t - s) * 1.7 - ang; w += Math.exp(-d * d * 50) * Math.exp(-(t - s) * .9); }
      const fly = seg(t, 3.1, 3.75, inn), r = R * (1 + .05 * w) + (1 - g) + fly * hash(i, 2); p.x = q[0] * r; p.y = q[1] * r; p.z = q[2] * r - R; p.w = p.h = .0405 * R * (.4 + .6 * g) * (1 - .4 * fly); p.ry = Math.atan2(q[0], q[2]) + w * Math.PI + (1 - g) * 3 + fly * 5 * hash(i, 4); p.rx = -Math.asin(q[1]); p.k = 1; p.uA = [b.u - .004, b.v - .008, .008, .016];
    }, { A: G.pics.get("earth"), shape: 0, back: BLUE });
    const n = 130; G.pieces(n, (i, p) => { const k = i / n; if (k > go) return false; const q = spin(slerp(a0, a1, k), ry, rx), r = R * (1.03 + .14 * Math.sin(Math.PI * k)), tipd = i > go * n - 1.5; p.x = q[0] * r; p.y = q[1] * r; p.z = q[2] * r - R; p.w = p.h = R * (tipd ? .06 : .017); p.c = tipd ? WHITE : INK; }, { shape: 0, depth: false });
    const al = 1 - seg(t, 2.95, 3.2), kx = -A + .56, kw = (2 * A - 1.0) * go; label(G, "Istanbul", -A + .14, -.80, .075, INK, { al: "l", alpha: seg(t, .4, .7) * al }); label(G, "Lisbon", A - .14, -.80, .075, INK, { al: "r", alpha: seg(t, 1.7, 2) * al }); G.rect(kx + kw / 2, -.80, kw, .006, INK, { alpha: al }); t > .8 && label(G, Math.round(3238 * seg(G.now, .9, 3, io)).toLocaleString("en") + " km", kx + kw / 2, -.70, .06, INK, { alpha: seg(t, .8, 1) * al });
  }
  if (t >= T.turns[0] && t < T.last) { let k = T.turns.findIndex((d, i) => t < T.turns[i + 1]); if (k < 0) k = 17; street(G, t, c01((t - T.turns[k]) / (T.turns[k + 1] - T.turns[k])), HILL(G, t, k)); }
  if (t >= T.last && t < T.R) {   // ---- off the edge: tiles rush past, find their places, and in the last beat the whole wall turns over
    const u = (t - T.last) / (T.R - T.last), cols = 24, rows = 14, s = .16; G.bg(BLUE); G.cam({ from: [0, 0, mix(1.5, 3.2, io(c01(u * 1.15)))], roll: 1.1 * (1 - io(c01(u * 1.15))) });
    G.pieces(cols * rows, (i, p) => { const c = i % cols, r = (i / cols | 0), x = (c - cols / 2 + .5) * s, y = (r - rows / 2 + .5) * s, e = seg(u, .12 + hash(i) * .28, .36 + hash(i) * .36, soft), q = 1 - e, rad = Math.hypot(x, y * 1.4) / 2.1, f = seg(u, .80 + (1 - rad) * .08, .92 + (1 - rad) * .08, soft); p.x = x + q * (hash(i, 1) - .5) * 5; p.y = y + q * ((hash(i, 2) - .5) * 5) + q * ((u * 9 + hash(i, 3) * 4) % 4 - 2); p.z = q * (hash(i, 4) * 3.4 - 1.4) + Math.sin(f * Math.PI) * .12; p.w = p.h = s * mix(1.3, 1.004, e); p.rz = q * 6 * (hash(i, 5) - .5); p.rx = q * 9 * (hash(i, 6) - .5); p.ry = q * 9 * (hash(i, 7) - .5) + f * Math.PI; p.k = 1; p.uA = tileUV(((c >> 1) * 3 + (r >> 1) * 5) % 16); if (cols) { const a = 2 * A * 1.02, bw = cols * s / a, u0 = .5 + x / a, v0 = .5 + y / (2 * 1.02), du = s / a, dv = s / 2.04; p.uB = [u0 + du / 2, v0 - dv / 2, -du, dv]; } }, { A: G.pics.get("tiles"), B: G.foot("alfama", 0), shape: 0, back: "B" });
  }
  if (t >= T.R && t < B(1)) {
    const u = t - T.R, k = 1.02 + .10 * (1 - out(c01(u / .5))) + u * .025, f = G.foot("alfama", u), w = fit(G, "LISBON", 3.3, 1.1); G.shot(f, { k }); const up = mix(-.5, .56, seg(u, 0, .32, back)); G.word("LISBON", M.x(M.t(0, up, 0), M.s(w)), WHITE, { font: FONT }); G.shot(f, { k, mode: 2, pr: [.40, .10, .62, 0] }); shards(G, u, 240, 3);
  }
  if (t >= B(1) && t < B(3)) nameShot(G, t);
  [["t28", "28", "the tram", 1], ["tower", "1519", "Belém Tower", 0], ["bridge", "1966", "the bridge", 0]].forEach(([n, big, small, st], i) => {   // ---- one place to a bar: it drops in as a wall of tiles, then its number comes down the hill
    const s = B(3 + i), e = B(4 + i); if (t < s || t >= e) return; const u = t - s, f = G.foot(n, st + u), prev = i ? G.foot(["", "t28", "tower"][i], [0, 1, 0][i] + T.bar + u) : null, q = T.bar / 4, cols = 16, rows = 9, a = 2 * A / cols, c0 = [YEL, BLUE, WHITE][i], c1 = [BLUE, YEL, BLUE][i], sg = i % 2 ? 1 : -1;
    G.bg(c0); const z = 1.16 - .16 * out(c01(u / .5));
    G.pieces(cols * rows, (j, p) => { const c = j % cols, r = (j / cols | 0), d = Math.abs(c - (i % 2 ? 15 : 0)) * .013 + r * .018, k = seg(u, d, d + .26, soft), k2 = seg(u, 2 * q + c * .012, 2 * q + c * .012 + .3, back); p.x = (c - 7.5) * a * z; p.y = (r - 4) * a * z + (c % 2 ? 1 : -1) * k2 * .0; p.z = Math.sin(k * Math.PI) * .2; p.w = p.h = a * z * 1.004; p.ry = Math.PI * (1 - k); p.k = 1; p.uA = [c / cols, r / rows, 1 / cols, 1 / rows]; p.uB = [(c + 1) / cols, r / rows, -1 / cols, 1 / rows]; }, { A: f, B: prev, shape: 0, back: i ? "B" : c1 });
    if (u > 2 * q - .12) { const v = u - 2 * q, g = seg(v, -.12, .2, back), ang = sg * .20, W = 4.8, dx = Math.cos(ang), dy = Math.sin(ang), slide = mix(-3.6, 0, g) * sg, H = .92; G.quad(null, M.x(M.t(0, 0, 0), M.rz(ang), M.t(slide, 0, 0), M.s(W, H)), { mode: 4, tint: c0 });
      G.pieces(2 * 26, (j, p) => { const r = j % 2 ? 1 : -1, k = (j >> 1), x = ((k * .2 + (t * 1.1 * r * sg)) % 5.2 + 5.2) % 5.2 - 2.6 + slide, y = r * (H / 2 + .1); p.x = x * dx - y * dy; p.y = x * dy + y * dx; p.z = 0; p.w = p.h = .2; p.rz = ang; p.k = 1; p.uA = tileUV((k * 5 + i * 3) % 16); }, { A: G.pics.get("tiles"), shape: 0, depth: false });
      const w = fit(G, big, 2.0, .58), tw = G.text(big, FONT), c = c0 === BLUE ? WHITE : BLUE, xx = slide * 1.25 - .62, ps = 1 + .06 * h; G.quad(tw, M.x(M.rz(ang), M.t(xx, 0, 0), M.s(tw.w * w * ps, tw.h * w * ps)), { mode: 1, tint: c }); const lw = G.text(small, SM), ls = .17; G.quad(lw, M.x(M.rz(ang), M.t(xx + tw.w * w / 2 + .14 + lw.w * ls / 2 + slide * .3, -tw.h * w / 2 + lw.h * ls / 2, 0), M.s(lw.w * ls, lw.h * ls)), { mode: 1, tint: c }); }
  });
  if (t >= T.climb && t < T.F) { const j = Math.min(2, Math.floor((t - T.climb) / .75)), x = (t - T.climb - j * .75) / .75, d = [1, -1, 1]; street(G, t, j === 2 ? x * .86 : x, { dir: j === 2 ? 0 : d[j], prev: j ? d[j - 1] : 0, pat: j * 4 + 1, flip: j % 2, foot: G.foot(["tram", "alfama", "t28"][j], 2 + t - T.climb), end: G.foot(["square", "prow", "alfama"][j], 1 + t - T.climb), bg: [YEL, WHITE, BLUE][j], up: true, L: 7 }); }
  if (t >= T.F) finalShot(G, t);
}
function shards(G, u, n, seed) { if (u > .95) return; const d = out(c01(u / .95)); G.pieces(n, (i, p) => { const a = hash(i, seed) * TAU, s = .5 + hash(i, seed + 1) * 1.8; p.x = Math.cos(a) * s * (.6 + d * 1.4); p.y = Math.sin(a) * s * (.4 + d) - u * u * 1.2; p.z = d * hash(i, seed + 2) * 2.7; p.w = p.h = .05 + .08 * hash(i, seed + 3); p.rz = a + u * 5; p.ry = u * 11 * (hash(i, 5) - .5); p.rx = u * 11 * (hash(i, 6) - .5); p.k = 1; p.uA = tileUV(i % 16); p.a = 1 - seg(u, .75, .95); }, { A: G.pics.get("tiles"), shape: 0, back: YEL, depth: false }); }
// ---- live: a wall of tiles turns over, and the ones that turn the other way are your name
function nameShot(G, t) {
  const u = t - B(1), v = u - T.bar, two = v >= 0, name = O.name, w = fit(G, name, 2.85, 1.0), tw = G.text(name, FONT), st = Math.max(.05, Math.sqrt(tw.w * tw.h) / 34), s = st * w, cells = G.cells(name, FONT, st), on = cells.on ||= new Set(cells.map(c => Math.round((c[0] + tw.w / 2) / st - .5) * 1000 + Math.round((c[1] + tw.h / 2) / st - .5)));
  const pop = hit(t, HITS, .1), ox = -tw.w * w / 2 + s / 2, oy = tw.h * w / 2 - s / 2 , n0 = Math.ceil((G.A * 1.6 + ox) / s), nx = Math.ceil(3.2 * G.A / s), ny = Math.ceil(3 / s), m0 = Math.ceil(1.5 / s), base = tw.h * w / 2 - (Math.floor(tw.h / st)) * s, ang = mix(-.10, .06, u / (2 * T.bar));
  G.bg(two ? YEL : BLUE); G.cam({ from: [mix(-.42, .42, soft(u / (2 * T.bar))), mix(.35, -.2, u / (2 * T.bar)), 3.05], roll: ang * .5, shake: .01 * pop, seed: Math.floor(t * 60) });
  G.pieces(nx * ny, (i, p) => {
    const gx = i % nx - n0, gy = (i / nx | 0) - m0, x = ox + gx * s, y = gy * s + (base + s / 2 - tw.h * w / 2 + Math.round(tw.h / st / 2) * s), row = Math.round((y + tw.h * w / 2) / s - .5), isOn = on.has(gx * 1000 + row), d = (x + G.A) / (2 * G.A), f1 = seg(u, d * .34 + hash(i) * .10, d * .34 + hash(i) * .10 + .30, soft), e = Math.abs(y) / 1.1, f2 = two ? seg(v, e * .16 + Math.abs(x) * .10 + hash(i) * .06, e * .16 + Math.abs(x) * .10 + hash(i) * .06 + .28, soft) : 0, beat = hit(t - (Math.abs(x) + Math.abs(y)) * .07, HITS, .08);
    p.x = x; p.y = y; p.w = p.h = s * .955; p.z = (isOn ? .10 * f1 + .03 : 0) + Math.sin(f1 * Math.PI) * .16 + Math.sin(f2 * Math.PI) * .16 + beat * (isOn ? .10 : .02); p.ry = Math.PI * f1 + Math.PI * f2; p.rx = 0;
    const face = f2 > .5 ? 2 : f1 > .5 ? 1 : 0; if (face === 0) { p.k = 1; const a = 2.04 * G.A; p.uA = [.5 + x / a - s / a / 2, .5 + y / 2.04 - s / 4.08, s / a, s / 2.04]; } else { p.k = 0; const alt = (gx + row) & 1; p.c = face === 1 ? (isOn ? WHITE : alt ? BLUE : [.095, .225, .575]) : (isOn ? BLUE : alt ? YEL : [1, .735, .06]); if (!isOn && hash(i, 12) < .06) p.c = face === 1 ? [.14, .30, .70] : [1, .82, .30]; }
  }, { A: G.pics.get("alfS"), shape: 0 });
  label(G, "down seven hills", 0, -tw.h * w / 2 - .22, .11, two ? BLUE : WHITE, { alpha: seg(u, .75, .95), z: .12 });
}
// ---- live: a wall of real tiles, one for every hour
function finalShot(G, t) {
  const u = t - T.F, v = t - T.L, N = Math.max(1, Math.round(O.hours)), beat = Math.max(hit(t, [T.F, T.L], .14), .5 * hit(t, [T.F + .55, T.F + 1.1, T.F + 1.65], .1)), W = 2 * G.A * .93, H = 1.84, PW = 1.36, PH = .84; G.bg(v >= 0 ? YEL : WHITE);
  G.cam({ from: [0, 0, mix(2.2, 3.2, out(c01(u / 1.5)))], roll: -.10 * (1 - out(c01(u / 1.3))), shake: .02 * beat, seed: Math.floor(t * 60) });
  // the biggest tile at which N of them fit around the sign
  let s = .30, C = []; for (; s > .02; s *= .975) { C = []; const nx = Math.floor(W / s), ny = Math.floor(H / s); for (let r = 0; r < ny; r++) for (let c = 0; c < nx; c++) { const x = (c - (nx - 1) / 2) * s, y = (r - (ny - 1) / 2) * s; if (Math.abs(x) < PW / 2 + s / 2 && Math.abs(y) < PH / 2 + s / 2) continue; C.push([x, y]); } if (C.length >= N) break; }
  const ring = p => Math.max(Math.ceil((Math.abs(p[0]) - PW / 2) / s), Math.ceil((Math.abs(p[1]) - PH / 2) / s)), top = Math.max(...C.map(ring)), extra = C.filter(p => ring(p) === top).map((p, i) => [p, hash(i, 77)]).sort((a, b) => a[1] - b[1]).slice(0, C.length - N).map(p => p[0]); C = C.filter(p => !extra.includes(p)); C.sort((a, b) => Math.max(Math.abs(a[0]) / 1.5, Math.abs(a[1])) - Math.max(Math.abs(b[0]) / 1.5, Math.abs(b[1])) || Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0])); const D = 1.25;
  G.pieces(N, (i, p) => { const [x, y] = C[i], b0 = .02 + i / N * D, b = seg(u, b0, b0 + .3, back), f = v > 0 ? seg(v, Math.hypot(x, y) * .13, Math.hypot(x, y) * .13 + .42, soft) : 0; p.x = x * mix(1.5, 1, b); p.y = y * mix(1.5, 1, b); p.z = (1 - b) * 2.4 + Math.sin(f * Math.PI) * .25 + beat * .03; if (u < b0) return false; p.w = p.h = s * .965; p.rz = (1 - b) * 2 * (hash(i) - .5); p.ry = (1 - b) * 4 + f * TAU; p.k = 1; p.uA = tileUV((i * 7 + (i / 9 | 0)) % 16); }, { A: G.pics.get("tiles"), shape: 0, back: BLUE });
  const s2 = String(N), w = fit(G, s2, 1.12, .44) * (1 + .08 * beat), c = BLUE, n2 = u < 1.3 ? String(Math.round(N * seg(G.now - T.F, 0, 1.3, x => 1 - (1 - x) ** 2))) : s2; G.word(n2, M.x(M.t(0, .09, .02), M.s(w)), c, { font: FONT }); label(G, N === 1 ? "hour" : "hours", 0, -.28, .15, c, { alpha: seg(u, .25, .4) });
}
