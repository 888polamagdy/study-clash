// KYOTO. Paper, ink and one red. Silence, a drum, a gate; silence, a drum, a gate. Then the paper opens.
import { M, c01, mix, soft, out, inn, io, back, seg, hash, TAU, rgb, globe, spot, spin, slerp, hit } from "./engine.js";
export const HOURS = 348, T = { g0: 4.0, gap: 1.55, k: .862, run: 10.62, roll: 12.28, R: 15.01, bar: 1.6, climb: 24.61, F: 27.02, L: 29.22, end: 32.6 };
export const LIVE = [[T.R + T.bar, T.R + 3 * T.bar], [T.F, T.end]];
const RED = rgb("#dc3a1e"), INK = rgb("#15120f"), PAPER = rgb("#f3ecdd"), FONT = "100px Dela", SM = "500 100px Hanken", css = c => `rgb(${c.map(v => Math.round(v * 255)).join()})`;
const B = n => T.R + n * T.bar, NUM = "一二三四五六七八九十", GATES = []; for (let g = T.g0, d = T.gap; g < T.run - .1; g += d, d *= T.k) GATES.push(g); let O, ball, HITS = [];
const mixc = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
export async function setup(G, o, clip) {
  O = o; ball = globe(8000); HITS = [...GATES, T.run, T.F, T.L]; for (let b = 0; b < 6; b++) for (const k of [0, 2, 3]) HITS.push(B(b) + k * T.bar / 4);
  for (const [n, u] of Object.entries({ earth: "earth-day", pag: "k37943558", dusk: "k37600865", t1: "k27109425", t2: "k36717831", t3: "k39605811", t4: "k35132859", path: "k29537651", maple: "k33229939", bam: "k36352221", up: "k27064651", night: "k37521584", yas: "k29782661", fox: "k34714240", stone: "k37722151", roof: "k35245811" })) await G.pic(n, `pics/${u}.jpg`);
  await clip("kin", 38556529); await clip("stage", 32111761); await clip("street", 31386421);
  const name = (g, w, h, bg, fg, sun) => { g.fillStyle = css(bg); g.fillRect(0, 0, w, h); if (sun) { g.fillStyle = css(sun); g.beginPath(); g.arc(w * .5, h * .47, h * .34, 0, TAU); g.fill(); } g.fillStyle = css(fg); g.textAlign = "center"; let px = 520; g.font = px + "px Dela"; const m = g.measureText(o.name); px = Math.min(px, px * w * .72 / m.width); g.font = px + "px Dela"; const q = g.measureText(o.name); g.fillText(o.name, w / 2, h * .47 + (q.actualBoundingBoxAscent - q.actualBoundingBoxDescent) / 2); g.font = "500 58px Hanken"; g.fillText("through a thousand gates", w / 2, h * .885); };
  G.canvas("n1", 2048, 1152, (g, w, h) => name(g, w, h, RED, PAPER)); G.canvas("n2", 2048, 1152, (g, w, h) => name(g, w, h, PAPER, INK, RED));
  const fact = (id, bg, fg, big, small) => G.canvas(id, 2048, 1152, (g, w, h) => { g.fillStyle = css(bg); g.fillRect(0, 0, w, h); g.fillStyle = css(fg); g.textAlign = "center"; let px = 620; g.font = px + "px Dela"; px = Math.min(px, px * w * .70 / g.measureText(big).width); g.font = px + "px Dela"; const q = g.measureText(big); g.fillText(big, w / 2, h * .46 + q.actualBoundingBoxAscent / 2); g.font = "500 84px Hanken"; g.fillText(small, w / 2, h * .90); });
  fact("f0", RED, PAPER, "1397", "the Golden Pavilion"); fact("f1", INK, PAPER, "10,000", "gates at Fushimi Inari"); fact("f2", PAPER, RED, "778", "Kiyomizu Temple");
}
const label = (G, s, x, y, size, c, o = {}) => { const w = G.text(s, o.font || SM, o), ax = o.al === "l" ? w.w * size / 2 : o.al === "r" ? -w.w * size / 2 : 0; G.quad(w, M.x(M.t(x + ax, y, o.z || 0), M.rz(o.r || 0), M.s(w.w * size, w.h * size)), { mode: 1, tint: c, alpha: o.alpha ?? 1 }); return w; };
const fit = (G, s, w, h, font = FONT) => { const t = G.text(s, font); return Math.min(w / t.w, h / t.h); };

// one torii: two leaning pillars on black feet, the tie beam, the lintel and its black roof, all solid
function gate(out_, x, y, z, s, col, foot, near) {
  const box = (dx, dy, w, h, d, c) => { out_.push([x + dx * s, y + dy * s, z + d * s / 2, w * s, h * s, 0, 0, c]); if (near) { for (const q of [-1, 1]) out_.push([x + (dx + q * w / 2) * s, y + dy * s, z, d * s, h * s, q * Math.PI / 2, 0, c]); out_.push([x + dx * s, y + (dy - h / 2) * s, z, w * s, d * s, 0, Math.PI / 2, c]); } };
  for (const q of [-1, 1]) { box(q * 1.25, 1.35, .26, 2.3, .26, col); box(q * 1.25, .1, .32, .34, .32, foot); }
  box(0, 2.02, 2.95, .17, .16, col); box(0, 2.52, 3.3, .22, .26, col); box(0, 2.70, 3.62, .15, .34, foot);
}
const put = (G, P, o) => G.pieces(P.length, (i, p) => { const q = P[i]; p.x = q[0]; p.y = q[1]; p.z = q[2]; p.w = q[3]; p.h = q[4]; p.ry = q[5]; p.rx = q[6]; p.c = q[7]; }, { shape: 0, ...o });
const bend = i => 1.15 * Math.sin(i * .62) + .5 * Math.sin(i * .27 + 1), D = 4.2;
function path(G, t, pos, o) {   // the walk: a gate every 4.2 metres, a picture hanging between them, the sun at the end
  const cz = 2.2 - pos * D, lo = Math.max(0, Math.floor(pos) - 1), cx = z => bend((2.2 - z) / D - .52 + .0), x0 = cx(cz), look = cx(cz - 3.4), bg = o.bg, sunC = o.sun, col = o.col; G.bg(bg);
  G.cam({ from: [x0, 1.12, cz], at: [mix(x0, look, .8), 1.22, cz - 3.4], roll: (look - x0) * .10 + (o.roll || 0), fov: o.fov || 1.02, shake: .03 * hit(t, HITS, .1), seed: Math.floor(t * 60) }); const fz = cz - 34, fx = mix(x0, look, .8 * 10), R = o.R;
  G.pieces(1, (_, p) => { p.x = fx + (o.num ? 21 : 0); p.y = o.num ? 9.8 : 2.4; p.z = fz; p.w = p.h = 2 * R; p.c = sunC; }, { shape: 1, depth: false });
  if (o.num) { const w = G.text(o.num, FONT), s = 8.6 * (1 + .16 * hit(t, HITS, .16)); G.quad(w, M.x(M.t(fx + 21, 9.8, fz + .1), M.s(w.w * s, w.h * s)), { mode: 1, tint: o.numC }); }
  const P = []; for (let i = lo; i < pos + 8; i++) { const z = -i * D, d = c01((cz - z) / (8 * D)); gate(P, cx(z), -.35, z, 1, mixc(col, bg, d * d * .8), mixc(o.foot, bg, d * d * .8), cz - z < 9); }
  P.sort((a, b) => b[2] - a[2]); put(G, P);
  const S = ["yas", "bam", "fox", "night", "up", "t1", "roof", "stone", "t3", "t4"]; S.forEach((n, k) => { const T_ = G.pics.get(n); G.pieces(Math.ceil(pos + 7) - lo, (j, p) => { const i = lo + j; if (i % S.length !== k || o.bare) return false; const z = -(i + .5) * D, sd = i % 2 ? 1 : -1, sw = .10 * hit(t, HITS, .5) * Math.sin(t * 9 + i); p.x = cx(z) + sd * 2.15; p.y = 1.45; p.z = z; p.w = 1.36; p.h = 2.2; p.ry = -sd * .42 + sw; p.rz = sw * .2; p.k = 1; const r = T_.w / T_.h, a = 1.36 / 2.2; p.uA = r > a ? [.5 - a / r / 2, 0, a / r, 1] : [0, .5 - r / a / 2, 1, r / a]; }, { A: T_, shape: 0, back: INK }); });
}
export function draw(t, G) {
  const A = G.A; G.cam();
  if (t < T.g0) {   // ---- a bell. The real Earth in ink drops, and then only the sun is left
    G.bg(PAPER); const go = seg(t, .7, 2.7, io), ry = mix(.6, -2.3, seg(t, -.2, 2.9, io)), rx = mix(.35, .5, seg(t, 0, 3, soft)), R = mix(.80, .74, seg(t, 2.6, 3.9, io)), a0 = spot(38.7, -9.1), a1 = spot(35, 135.8), red = seg(t, 2.5, 3.5, soft), born = seg(t, -.2, 1.1, out);
    const y0 = .06;
    G.pieces(ball.length, (i, p) => { const b = ball[i], q = spin([b.x, b.y, b.z], ry, rx); if (q[2] < -.08) return false; let w = 0; for (const [s, v, a] of [[.05, .9, 1], [1.0, .9, .5], [2.0, .9, .35]]) if (t > s) { const d = (t - s) * v - Math.acos(c01(q[2]) * .9999) * .7; w += a * Math.exp(-d * d * 70); } const g = seg(born, hash(i) * .6, hash(i) * .6 + .4, soft), r = R * (1 + .035 * w); p.x = q[0] * r; p.y = q[1] * r + y0; p.z = (q[2] * r - R) * (1 - red); const e = R * mix(.036, .062, red) * g * (1 + .3 * w); p.w = p.h = e; p.ry = Math.atan2(q[0], q[2]) * (1 - red); p.rx = -Math.asin(q[1]) * (1 - red); p.k = 1 - seg(red, hash(i, 2) * .6, hash(i, 2) * .6 + .4); p.uA = [b.u - .004, b.v - .008, .008, .016]; p.c = RED; }, { A: G.pics.get("earth"), shape: 1 });
    if (red > .6) G.pieces(1, (_, p) => { p.x = 0; p.y = y0; p.z = 0; p.w = p.h = 2 * R * seg(red, .6, 1, soft); p.c = RED; }, { shape: 1, depth: false });
    const al = 1 - seg(t, 2.6, 2.9), n = 150; red < .5 && G.pieces(n, (i, p) => { const k = i / n; if (k > go) return false; const q = spin(slerp(a0, a1, k), ry, rx); if (q[2] < 0) return false; const r = R * (1.02 + .06 * Math.sin(Math.PI * k)), e = i > go * n - 1.5; p.x = q[0] * r; p.y = q[1] * r + y0; p.z = q[2] * r - R; p.w = p.h = R * (e ? .07 : .018); p.c = RED; }, { shape: 1, depth: false });
    const kx = -A + .50, kw = (2 * A - .90) * go; label(G, "Lisbon", -A + .14, -.86, .075, INK, { al: "l", alpha: seg(t, .4, .7) * al }); label(G, "Kyoto", A - .14, -.86, .075, INK, { al: "r", alpha: seg(t, 1.7, 2) * al }); G.rect(kx + kw / 2, -.86, kw, .006, INK, { alpha: al }); t > .8 && label(G, Math.round(11057 * seg(G.now, .7, 2.7, io)).toLocaleString("en") + " km", kx + kw / 2, -.77, .06, INK, { alpha: seg(t, .8, 1) * al });
  }
  if (t >= T.g0 && t < T.run) {   // ---- one drum, one gate
    let k = GATES.findIndex((g, i) => t < (GATES[i + 1] ?? T.run)); if (k < 0) k = GATES.length - 1; const e = GATES[k + 1] ?? T.run, x = c01((t - GATES[k]) / (e - GATES[k])), pos = k + .82 * out(c01((t - GATES[k]) / Math.min(.62, e - GATES[k]))) + .18 * x;
    const L = [[PAPER, RED, RED, INK, PAPER], [PAPER, RED, RED, INK, PAPER], [INK, RED, RED, rgb("#3a342d"), PAPER], [INK, RED, RED, rgb("#3a342d"), PAPER], [RED, PAPER, PAPER, INK, RED], [RED, PAPER, PAPER, INK, RED], [PAPER, RED, RED, INK, PAPER], [PAPER, RED, RED, INK, PAPER]], c = L[k % 8]; path(G, t, pos, { bg: c[0], sun: c[1], col: c[2], foot: c[3], num: NUM[k], numC: c[4], R: 7.6 });
  }
  if (t >= T.run && t < T.roll) {   // ---- the gates run: straight down the real path at Fushimi Inari
    const u = (t - T.run) / (T.roll - T.run), pos = 5.2 * u ** 1.5, Z = 5, names = ["t1", "t2", "t4", "t3", "t1", "t2", "t4"], vp = { t1: [.515, .595], t2: [.505, .30], t3: [.70, .62], t4: [.50, .53] }; G.bg(INK); G.cam({ roll: .35 * Math.sin(u * 5) * u, shake: .02 });
    names.forEach((n, i) => { const S = Z ** (pos - i); if (S < .02 || S > 40) return; const T_ = G.pics.get(n), w = 3.9 * S, h = w * T_.h / T_.w, [vx, vy] = vp[n]; G.quad(T_, M.x(M.t((.5 - vx) * w, (.5 - vy) * h, 0), M.s(w, h)), { alpha: seg(S, .02, .3) }); });
    const P = [], pz = pos * 2.2; for (let i = 0; i < 14; i++) { const z = -i * 1.1, d = 1.6 - z - pz * 1.1; if (d < .15 || d > 9) continue; gate(P, 0, -1.34, 3.2 - d, 1, i % 2 ? RED : INK, i % 2 ? INK : RED, true); } P.sort((a, b) => b[2] - a[2]); put(G, P);
  }
  if (t >= T.roll && t < T.R) {   // ---- a roll on the drum. Behind the slats there is something
    const u = (t - T.roll) / (T.R - T.roll), n = 44, w = 2 * A / n * 1.03, f = G.pics.get("pag"), v = f.h / f.w * A; G.bg(INK); G.cam({ from: [0, 0, mix(2.7, 3.2, soft(u))], shake: .012 * u, seed: Math.floor(t * 60) });
    G.pieces(n, (i, p) => { const c = (i + .5) / n, d = Math.abs(c - .5) * 2, tr = Math.sin(t * 34 + i * 2.1) * .10 * (1 - u * .4), open = seg(u, .06 + d * .5, 1.05 + d * .1, x => x * x) * .72 + .05 * (1 - d) * seg(u, 0, .1), th = Math.PI / 2 * (1 - open) + tr * (open > .01 ? 1 : 0); p.x = (c - .5) * 2 * A * 1.03; p.y = 0; p.z = 0; p.w = w * 1.01; p.h = 2.1; p.ry = th * (i % 2 ? 1 : -1); p.k = 1; p.uA = [i / n, .5 - .5 * 1.05 / v * 1.0, 1 / n, 1.05 / v]; }, { A: f, shape: 0, back: RED });
  }
  if (t >= T.R && t < B(1)) {
    const u = t - T.R, k = 1.03 + .12 * (1 - out(c01(u / .5))) + u * .03, f = G.pics.get("pag"), w = fit(G, "KYOTO", 2.62, 1.0); G.shot(f, { k }); G.word("KYOTO", M.x(M.t(-.33, mix(-.5, .46, seg(u, 0, .30, back)), 0), M.s(w)), RED, { font: FONT }); G.shot(f, { k, mode: 2, pr: [.46, .10, .40, 0] });
    leaves(G, u, 260, 4); if (u > .8) { const s = mix(2.2, 1, seg(u, .8, .92, inn)), al = seg(u, .8, .88); G.rect(1.42, -.66, .36 * s, .36 * s, RED, { alpha: al, r: -.04 }); [..."京都"].forEach((c, i) => { const g = G.text(c, FONT), q = .155 * s; G.quad(g, M.x(M.t(1.42, -.66 + (i ? -.078 : .078) * s, 0), M.rz(-.04), M.s(g.w * q, g.h * q)), { mode: 1, tint: PAPER, alpha: al }); }); }
  }
  if (t >= B(1) && t < B(3)) nameShot(G, t);
  [["kin", "f0", INK, 0], ["path", "f1", PAPER, 0], ["maple", "f2", RED, 0]].forEach(([n, fa, bg, st], i) => {   // ---- a folding screen for each place: it opens on the drum, and turns round to its number
    const s = B(3 + i), e = B(4 + i); if (t < s || t >= e) return; const u = t - s, q = T.bar / 4, N = 6, f = G.foot(n, st + u), r = f.w / f.h; G.bg(bg); const th = mix(1.42, .27, seg(u, -.04, .42, back)) + .10 * hit(t, [s + 2 * q, s + 3 * q], .12) - .05 * u, pw = .66, W = N * pw * Math.cos(th);
    G.cam({ from: [mix(-.5, .5, u / T.bar) * (i % 2 ? -1 : 1), mix(.25, -.1, u / T.bar), mix(2.9, 3.05, u)], shake: .012 * hit(t, HITS, .09), seed: Math.floor(t * 60) });
    const vv = 2.1 * r > N * pw ? [(1 - N * pw / (2.1 * r)) / 2, 0, N * pw / (2.1 * r), 1] : [0, (1 - 2.1 * r / (N * pw)) / 2, 1, 2.1 * r / (N * pw)];
    G.pieces(N, (j, p) => { const k = seg(u, 2 * q - .06 + (i % 2 ? N - 1 - j : j) * .035, 2 * q + .30 + (i % 2 ? N - 1 - j : j) * .035, back); p.x = -W / 2 + (j + .5) * pw * Math.cos(th); p.y = 0; p.z = 0; p.w = pw * 1.004; p.h = 2.1; p.ry = (j % 2 ? 1 : -1) * th + Math.PI * k; p.k = 1; p.uA = [vv[0] + j / N * vv[2], vv[1], vv[2] / N, vv[3]]; p.uB = [(j + 1) / N, 0, -1 / N, 1]; }, { A: f, B: G.pics.get(fa), shape: 0, back: "B" });
  });
  if (t >= T.climb && t < T.F) { const u = (t - T.climb) / (T.F - T.climb), pos = 2 + 13 * u ** 1.6; path(G, t, pos, { bg: INK, sun: PAPER, col: RED, foot: rgb("#3a342d"), R: mix(3, 26, inn(u)), roll: .5 * Math.sin(u * 7) * (1 - u), fov: mix(1.0, 1.5, u) }); const w = seg(u, .93, 1, inn); w > 0 && (G.cam(), G.pieces(1, (_, p) => { p.x = p.y = p.z = 0; p.w = p.h = 4.4 * w; p.c = PAPER; }, { shape: 1, depth: false })); }
  if (t >= T.F) finalShot(G, t);
}
function leaves(G, u, n, seed) { G.pieces(n, (i, p) => { const a = hash(i, seed) * TAU, s = .3 + hash(i, seed + 1) * 1.9, d = out(c01(u / 1.1)); p.x = Math.cos(a) * s * (.3 + d) + .1 * Math.sin(u * 5 + i); p.y = Math.sin(a) * s * (.2 + d * .9) - u * u * .25; p.z = d * hash(i, seed + 2) * 2.4; p.w = .05 + .06 * hash(i, 8); p.h = p.w * .42; p.rz = a + u * 3 * (hash(i, 9) - .5); p.ry = u * 8 * hash(i, 5); p.rx = u * 6 * hash(i, 6); p.c = [RED, PAPER, RED, INK][i % 4]; }, { shape: 4, depth: false }); }
// ---- live: your name on hanging strips of paper that swing round to their other side
function nameShot(G, t) {
  const u = t - B(1), v = u - T.bar, n = 38, A = G.A, W = 2 * A * 1.16, w = W / n, pop = hit(t, HITS, .1); G.bg(v > 0 ? RED : INK); G.cam(); if (u < .8) G.shot(G.pics.get("pag"), { k: 1.08 }); G.cam({ from: [mix(-.55, .55, soft(u / (2 * T.bar))), 0, 3.2], roll: mix(.03, -.03, u / (2 * T.bar)), shake: .012 * pop, seed: Math.floor(t * 60) });
  G.pieces(n, (i, p) => { const c = (i + .5) / n - .5, d = Math.abs(c) * .55 + hash(i) * .08, k = seg(u, d, d + .36, back), f = seg(v, (c + .5) * .42, (c + .5) * .42 + .42, back), s = i % 2 ? 1 : -1; if (u < d) return false; p.x = c * W; p.y = (1 - k) * 2.6 + s * .045 * pop * (u > .7 ? 1 : 0); p.z = s * .05 * pop + Math.sin(c01(f) * Math.PI) * .1; p.w = w * .985; p.h = 2.32; p.ry = Math.PI * f + .05 * Math.sin(t * 2.6 + i * .5) + (1 - k) * .5; p.k = 1; p.uA = [i / n, 0, 1 / n, 1]; p.uB = [(i + 1) / n, 0, -1 / n, 1]; }, { A: G.pics.get("n1"), B: G.pics.get("n2"), shape: 0, back: "B" });
}
// ---- live: one gate for every hour, all the way to the horizon
function finalShot(G, t) {
  const u = t - T.F, v = t - T.L, N = Math.max(1, Math.round(O.hours)), beat = hit(t, [T.F, T.L], .16), small = .5 * hit(t, [T.F + .55, T.F + 1.1, T.F + 1.65], .1), red = v >= 0, bg = red ? RED : PAPER, col = red ? PAPER : RED, W = 3.72;
  let s0 = .165, rows = []; for (; s0 > .01; s0 *= .97) { rows = []; let y = 0, left = N, s = s0; while (left > 0 && rows.length < 60) { const m = Math.min(left, Math.floor(W / (s * 3.95))); rows.push([y, s, m]); left -= m; y += s * 1.95; s *= .915; } const l = rows[rows.length - 1]; if (left <= 0 && l[0] + l[1] * 2.8 < 1.0) break; }
  G.bg(bg); G.cam({ from: [mix(-.5, 0, out(c01(u / 2))), 0, mix(2.5, 3.2, out(c01(u / 1.6)))], roll: .08 * (1 - out(c01(u / 1.4))), shake: .02 * beat, seed: Math.floor(t * 60) });
  const P = [], n = rows.length; let k = 0; const start = []; for (const r of rows) { start.push(k); k += r[2]; }
  for (let r = n - 1; r >= 0; r--) { const [y, s, m] = rows[r], d = r / Math.max(6, n) * .62; for (let i = 0; i < m; i++) { const q = (start[r] + i) / N, b = seg(u, q * 1.25, q * 1.25 + .30, back); if (b <= 0) continue; const x = (i - (m - 1) / 2) * s * 3.95, w = v > 0 ? Math.exp(-(((v * 2.6 - .5) - Math.hypot(x, y + .6)) ** 2) * 22) : 0; gate(P, x, -.94 + y - (1 - b) * s * 2.6 + w * s * .9 + small * s * .25 * ((i + r) % 2), 0, s, mixc(col, bg, d), mixc(INK, bg, d), false); } }
  put(G, P.map(p => (p[2] = 0, p)), { depth: false });
  const s2 = String(N), n2 = u < 1.3 ? String(Math.round(N * seg(G.now - T.F, 0, 1.3, x => 1 - (1 - x) ** 2))) : s2, w = fit(G, s2, 1.9, .56) * (1 + .07 * beat), c = red ? PAPER : INK; G.word(n2, M.x(M.t(0, .60, 0), M.s(w)), c, { font: FONT }); label(G, N === 1 ? "hour" : "hours", 0, .20, .14, c, { alpha: seg(u, .25, .4) });
}
