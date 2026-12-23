// "Your week as a story" on the laptop: one film without a cut, about 100 seconds. A line writes the words, thousands of dots are everything else:
// your name, your hours, your days, your subjects, the Earth, everybody. Each shape turns into the next one on a bar line of tools/music/story.py.
// The whole picture is worked out from the time t (in bars), so it can be stopped, stepped through and photographed anywhere.
import { ROUTE, km } from "./core/rules.js";
import { BAR, tune, muted } from "./core/sound.js";

const END = 36, STAGE = 10, CAM = 14, TAU = Math.PI * 2;
const LAND = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf8A//AAAAAAAAAAAAAAAAAAAAAAAA//////+AAAAACAADAAAAAAAAAAAACN/+////4AA/gAAAAB8AAAAAAAAAAB/G/4f///4AAIAAAEAAHwAAAAAAAAAAfmvwAf//wAAAAADgAP/4AGAAAAAAAD/3/8AP//gAAAAAEBB///eDgAAAAAAAf73/gD//gAAAAAAD////+//gAAP///P79jwB//AAAH+AAz////////+wH//////g+H/wAAAf/y///////////Ef/////9B4D8AeAA+eP///////////AP/////xAcB4AAAB5////////////+Af9////gHAA4AAAHx///////////DwABgH///gHkAAAAAE4P////////+AIAAAAA///wD+AAAAEAw/////////4AYAAAAAf///H/AAAACCB/////////wA4AAAAAP///n/wAAAbH//////////+AgAAAAAH/////AAAACP//////////8AAAAAAAB////wQAAAA///////////8AAAAAAAD////4AAAAB///f///////4AAAAAAAD////wAAAAA/f4fP//////wAAAAAAAD////AAAAAPwnwHP//////BAAAAAAAD///+AAAAAPgTTHn/////+AAAAAAAAD///8AAAAAPADf/H////+ECAAAAAAAB///8AAAAAGAAP/n/////EEAAAAAAAA///4AAAAAH+AA///////AIAAAAAAAAf//wAAAAAP/gA///////gAAAAAAAAAP//gAAAAAf/7////////gAAAAAAAAAD/AAAAAAAf////f/////gAAAAAAAAAF+AQAAAAB///+/v/////AAAAAAAAAAA+AAAAAAD////f0n///+AAAAAAAAAAAeAAAAAAD////f/D///4AAAAAAAAAAAOAAAAAAH////v/B/j+AAAAAAAAAAAAPEAgAAAD////v+AfB+AAAAAAAAAAAAD8AAAAAD////34AeB+AgAAAAAAAAAAAPAAAAAD////3wAcAfAAAAAAAAAAAAADAAAAAD////+AAMAXAAAAAAAAAAAAABBgAAAB////9wAMADAAAAAAAAAAAAAAD/AAAA/////gAAAAAAAAAAAAAAAAAAH/gAAAf////gACAAAIAAAAAAAAAAAAD/4AAAIH///AAAAICAAAAAAAAAAAAAH/+AAAAB//+AAAAUGAAAAAAAAAAAAAH//AAAAB//8AAAAMeAAAAAAAAAAAAAP//AAAAB//4AAAAMcAgAAAAAAAAAAAP//4AAAB//wAAAAGEAMAAAAAAAAAAAf//+AAAA//wAAAACAAHgAAAAAAAAAAP///AAAAf/wAAAAAAAHgAAAAAAAAAAH///AAAAf/wAAAAAAAAAAAAAAAAAAAH//+AAAAf/wAAAAAAAAAAAAAAAAAAAD//+AAAAf/wAAAAAABxAAAAAAAAAAAD//8AAAA//wgAAAAAHxAAAAAAAAAAAA//8AAAA//jgAAAAAP7gAAAAAAAAAAAf/8AAAA//DAAAAAAf/gAAAAAAAAAAAf/8AAAAf+DAAAAAD//wAAAAAAAAAAAf/wAAAAf/DAAAAAH//4AAAAAAAAAAAf/AAAAAf+CAAAAAH//8AAAAAAAAAAA/+AAAAAP8AAAAAAH//8AAAAAAAAAAA/+AAAAAP8AAAAAAH//+AAAAAAAAAAA/8AAAAAH4AAAAAAD//8AAAAAAAAAAA/8AAAAAHwAAAAAADwf8AAAAAAAAAAA/wAAAAAAAAAAAAAAAH4AAAAAAAAAAA/gAAAAAAAAAAAAAAAD4AAAAAAAAAAA+AAAAAAAAAAAAAAAAAAACAAAAAAAAB8AAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAAAAAAAAAAAAAAAAgAAAAAAAAB4AAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAABgAAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAAAAAAAAAAAAAwAAIAAAAAAAAAAAAPAAAAAAAAA/AB/////4AAAAAAAAAAAvAAAAAAQHv//v//////wAAAAAAAAAD/AAAB///////////////AAAAAEAP/f/AAAP///////////////gAAD///////AAB///////////////+AAB/////////Af///////////////9w////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////"; // 180 x 90 squares of the Earth, 1 is land
const LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], SHORT = LONG.map(d => d.slice(0, 3));
const c01 = x => x < 0 ? 0 : x > 1 ? 1 : x, mix = (a, b, k) => a + (b - a) * k, soft = x => x * x * (3 - 2 * x), out = x => 1 - (1 - x) ** 3, io = x => x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
const seg = (t, a, b, e = soft) => e(c01((t - a) / (b - a))), during = (t, a, b, f = .22) => Math.min(seg(t, a, a + f), 1 - seg(t, b - f, b));
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), mix3 = (a, b, k) => [0, 1, 2].map(i => mix(a[i], b[i], k)), css = (c, a = 1) => `rgba(${c.map(v => Math.round(v * 255)).join()},${a})`;
const pal = s => s.split(" ").map(rgb);
const hm = m => `${Math.floor(m / 60)}:${String(Math.round(m) % 60).padStart(2, "0")}`, hours = m => m >= 600 ? String(Math.round(m / 60)) : (m / 60).toFixed(1).replace(/\.0$/, "");
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
const oclock = h => h === 0 ? "midnight" : h === 12 ? "noon" : h < 12 ? `${h} in the morning` : h < 18 ? `${h - 12} in the afternoon` : `${h - 12} in the evening`;
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

/* ---------- the pen: any word in the site's own letters, written along the middle of its strokes ---------- */
const PX = 100, PAD = 24, pens = new Map(), LATIN = /^[ -~\u00a0-\u024f\u2019]*$/;
// 900 is the poster face (Boldonse, drawn so that its capitals are as high as Hanken's), everything else is the site's own
const FACE = (w, px) => w === 900 ? `${px * .64}px Boldonse, sans-serif` : `${w} ${px}px Hanken, sans-serif`, FONT = w => FACE(w, PX);

function pen(text, weight = 500) {
  if (weight === 900 && !LATIN.test(text)) weight = 700; const key = weight + text; if (pens.has(key)) return pens.get(key);
  const m = new OffscreenCanvas(1, 1).getContext("2d"); m.font = FONT(weight); const adv = m.measureText(text).width, W = Math.ceil(adv) + PAD * 2, H = 180, base = 124;
  const g = new OffscreenCanvas(W, H).getContext("2d", { willReadFrequently: true }); g.font = FONT(weight); g.fillText(text, PAD, base);
  const px = g.getImageData(0, 0, W, H).data, ink = new Uint8Array(W * H); for (let i = 0; i < ink.length; i++) ink[i] = px[i * 4 + 3] > 110 ? 1 : 0;
  // peel the letters until only a line is left (Zhang and Suen's thinning)
  const s = ink.slice(); let list = []; for (let i = 0; i < s.length; i++) if (s[i]) list.push(i);
  for (let more = true; more;) { more = false; for (const step of [0, 1]) { const kill = []; for (const i of list) { const a = s[i - W], b = s[i - W + 1], c = s[i + 1], d = s[i + W + 1], e = s[i + W], f = s[i + W - 1], h = s[i - 1], j = s[i - W - 1], n = a + b + c + d + e + f + h + j; if (n < 2 || n > 6) continue; const turns = (!a && b) + (!b && c) + (!c && d) + (!d && e) + (!e && f) + (!f && h) + (!h && j) + (!j && a); if (turns !== 1) continue; if (step ? (a && c && h) || (a && e && h) : (a && c && e) || (c && e && h)) continue; kill.push(i); } if (kill.length) { more = true; kill.forEach(i => s[i] = 0); list = list.filter(i => s[i]); } } }
  // follow the line letter by letter, always going on as straight as possible
  const near = [-W, -W + 1, 1, W + 1, W, W - 1, -1, -W - 1], left = new Set(list), group = new Map(), blobs = [];
  for (const i0 of list) { if (group.has(i0)) continue; const b = [i0]; group.set(i0, blobs.length); for (let q = 0; q < b.length; q++) for (const d of near) { const j = b[q] + d; if (s[j] && !group.has(j)) { group.set(j, blobs.length); b.push(j); } } blobs.push(b); }
  blobs.sort((a, b) => Math.min(...a.map(i => i % W)) - Math.min(...b.map(i => i % W)));
  const lines = [];
  for (const b of blobs) {
    let todo = b.length, at = null;
    while (todo > 0) {
      const free = b.filter(i => left.has(i)), ends = free.filter(i => near.filter(d => left.has(i + d)).length < 2), pool = ends.length ? ends : free, far = i => at === null ? (i % W) * 1.5 + (i / W | 0) * .4 : Math.hypot(i % W - at % W, (i / W | 0) - (at / W | 0));
      let i = pool.reduce((a, c) => far(c) < far(a) ? c : a), dir = null; const line = [];
      for (;;) { left.delete(i); todo--; line.push([i % W, i / W | 0]); const next = near.filter(d => left.has(i + d)); if (!next.length) break;
        const vec = d => { const y = Math.round(d / W), x = d - y * W; return [x, y]; }, score = d => { const [x, y] = vec(d); return dir ? (x * dir[0] + y * dir[1]) / Math.hypot(x, y) : -y + x * .1; };
        i += next.reduce((a, c) => score(c) > score(a) ? c : a); const p = line[Math.max(0, line.length - 6)]; dir = [i % W - p[0], (i / W | 0) - p[1]]; const l = Math.hypot(...dir) || 1; dir = dir.map(v => v / l); }
      at = i; if (line.length > 5 || line.length === b.length) lines.push(line);
    }
  }
  let len = 0; const pts = [];
  lines.forEach(l => { const q = l.map((_, i) => { let x = 0, y = 0, n = 0; for (let j = Math.max(0, i - 3); j <= Math.min(l.length - 1, i + 3); j++) { x += l[j][0]; y += l[j][1]; n++; } return [x / n, y / n]; }); if (q.length === 1) q.push([q[0][0] + 1, q[0][1]]); q[0] = l[0]; q.forEach((p, i) => { if (i) len += Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]); else if (pts.length) len += 8; pts.push([(p[0] - PAD) / PX, (p[1] - base) / PX, len, i === 0]); }); });
  // every bit of ink learns when the pen passes it
  const when = new Float32Array(W * H).fill(-1); let q = []; for (const p of pts) { const i = Math.round(p[1] * PX + base) * W + Math.round(p[0] * PX + PAD); if (when[i] < 0) { when[i] = p[2] / (len || 1); q.push(i); } }
  for (let k = 0; k < q.length; k++) for (const d of near) { const j = q[k] + d; if (j >= 0 && j < ink.length && when[j] < 0 && (ink[j] || k < 4e4)) { when[j] = when[q[k]]; q.push(j); } }
  const r = { text, weight, w: adv / PX, pts, len, when: (x, y) => Math.max(0, when[Math.max(0, Math.min(H - 1, Math.round(y * PX + base))) * W + Math.max(0, Math.min(W - 1, Math.round(x * PX + PAD)))]) };
  pens.set(key, r); return r;
}

const poster = () => { const f = new FontFace("Boldonse", `url(${new URL("./fonts/boldonse-regular.ttf", import.meta.url)})`); return poster.done ||= f.load().then(() => document.fonts.add(f)).catch(() => { poster.done = null; }); };

/* ---------- the numbers ---------- */
// d: { name, mine, last, days[7], upto, subjects [[name, min]], clock[24], streak, at, seen, points, rank, of, running, people [{ name, min, color, me, run[7] }], group { min, days } }
function script(d) {
  const you = d.mine > 0, min = you ? d.mine : d.group.min, days = you ? d.days : d.group.days, best = days.indexOf(Math.max(...days)), more = (d.mine - d.last) / 60, active = d.people.filter(p => p.min > 0), peak = d.clock.indexOf(Math.max(...d.clock));
  const parts = you ? d.subjects : active.map(p => [p.name, p.min]), top = parts[0], week = d.running ? "so far this week" : "last week", alone = active.length < 2 && you;
  let trip = 0; for (let i = 0; i < d.at; i++) trip += km(ROUTE[i], ROUTE[i + 1]);
  return { you, min, days, best, parts, active, peak, alone, big: hours(min), group: hours(d.group.min),
    hours: you ? `hours,|${week}.` : `hours together,|${week}.`, versus: !you ? d.running ? "Nothing from you yet. One session changes that." : "Nothing from you. This week can change that." : d.last ? Math.abs(more) < .1 ? "Exactly like the week before." : `${Math.abs(more).toFixed(1)} ${more > 0 ? "more" : "fewer"} than the week before.` : "Your first week here.",
    day: `${LONG[best]} was ${you ? "your" : "the"} biggest day.`, part: you ? [parts.length > 1 ? "Mostly" : "All of it", `${top[0]}.`] : ["Most of it from", `${top[0]}.`], clock: `Mostly|around ${oclock(peak).replace(" in ", "|in ")}.`,
    streak: !you ? String(active.length) : d.streak > 0 ? String(d.streak) : String(Math.round(d.points)), row: !you ? `of you studied|${week}.` : d.streak > 0 ? d.streak === 1 ? "day.|A streak|starts here." : "days|in a row." : `point${Math.round(d.points) === 1 ? "" : "s"}|${week}.`,
    where: `You are in|${ROUTE[d.at][0]}.`, trip: d.at ? `${trip.toLocaleString("en-US")} km from Cairo, all of it studied.` : `Next stop, ${ROUTE[Math.min(d.seen + 1, ROUTE.length - 1)][0]}.`,
    others: !you ? "The others|have begun." : alone ? `${d.running ? "This" : "Last"} week it|was only you.` : "And you|weren’t alone.", all: !you ? "Here they are." : alone ? "Somebody has to start." : active.length === 2 ? "Two of you studied." : `${active.length} of you studied.`,
    race: alone ? "Day by day." : "The race, day by day.", place: !you ? "You" : d.of > 1 ? nth(d.rank) : String(Math.round(d.points)), placed: !you ? "are|next." : d.of > 1 ? `of ${d.of},|with ${Math.round(d.points)} points.` : `points|${week}.`,
    end: !you ? d.running ? "One session, and this is about you." : "This week can be about you." : d.running ? "Your week, so far." : "That was your week." };
}
// what each chapter says, for people who listen to the page instead of seeing it
const spoken = (d, s) => [d.name, `${s.big} ${s.hours} ${s.versus}`, s.day + " " + s.days.map((m, i) => `${LONG[i]} ${hm(m)}`).join(", "), s.part.join(" ") + " " + s.parts.slice(0, 6).map(p => `${p[0]} ${hm(p[1])}`).join(", "), s.clock, `${s.streak} ${s.row}`, `${s.where} ${s.trip}`, `${s.all} ${s.active.map(p => `${p.name} ${hm(p.min)}`).join(", ")}`, `${s.group} hours, all together.`, `${s.place} ${s.placed}`, `${d.name}. ${s.end}`].map(t => t.replaceAll("|", " "));
// bar where a chapter starts, and the moment in it that says the most (shown when nothing moves)
const CHAPTERS = [[0, 2.75], [3, 5.6], [5.7, 7.5], [7.8, 9.6], [9.9, 11.6], [11.9, 13], [13.6, 18.6], [19.8, 23.3], [23.7, 25.2], [25.8, 29.35], [29.8, 31.4], [31.8, 34.6]];
const SAY = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 10];

/* ---------- the colours: one flat field for each part, like printed paper. The next one opens as a circle with a hard edge ---------- */
const PAPER = rgb("#f4efe3"), DARK = rgb("#171512"), YELLOW = rgb("#ffd60a"), RED = rgb("#e2401f");
// bar where it opens, the field, what is drawn on it, from where it opens
const FIELDS = [[0, "#1c37c9", PAPER, "mid"], [3.08, "#ffd60a", DARK, "hole"], [5.8, "#f4efe3", DARK, "mid"], [7.85, "#0c5a45", PAPER, "ring"], [9.9, "#f3a9b6", DARK, "clock"], [11.9, "#d93a1c", PAPER, "left"], [13.45, "#101b4d", PAPER, "mid"], [19.8, "#9ccdf0", DARK, "right"], [21.7, "#171512", PAPER, "mid"], [25.4, "#3b1242", PAPER, "left"], [29.6, "#ffd60a", DARK, "mid"], [31.8, "#1c37c9", PAPER, "mid"]].map(([t, c, on, from]) => ({ t, c: rgb(c), on, from }));
const fieldAt = b => { let i = FIELDS.length - 1; while (i > 0 && b < FIELDS[i].t) i--; return i; }, tone = b => FIELDS[fieldAt(b)].on;
const PARTS = pal("#ffd60a #f4efe3 #f3a9b6 #7fc4ee #f0803c #a9d98f #c9b3f2 #e2401f #b9b2a3");
// where the camera stands: bar, x, y, z. It never jumps.
const FILM = [[0, 0, 0, 12], [2.7, 0, 0, 14], [3.55, "hole", 0, 1.1], [4.15, 0, 0, 14], [13.4, 0, 0, 14], [14.2, 0, 0, 16], [16, 0, 0, 14], [17.6, "globe", 0, 11.6], [19.2, "globe", 0, 11.6], [20.4, 0, 0, 14], [22.4, 0, 0, 14.6], [23.6, 0, 0, 14], [36, 0, 0, 14]];

const VS = `#version 300 es
in vec3 c0,o0,k0,c1,o1,k1;in vec2 s0,s1,r;uniform mat4 P;uniform mat3 M0,M1;uniform vec3 h0,h1,cam;uniform vec4 w;uniform vec4 b;uniform float T,px;out vec4 v;
void main(){float k=clamp((w.x-s1.y*w.z)/max(.001,w.y-w.z),0.,1.);k=k<.5?4.*k*k*k:1.-pow(-2.*k+2.,3.)*.5;
 vec3 a=M0*o0,e=M1*o1;float fa=mix(1.,smoothstep(-.02,.1,normalize(a+1e-5).z),b.x),fe=mix(1.,smoothstep(-.02,.1,normalize(e+1e-5).z),b.y);
 a+=c0+h0;e+=c1+h1;a.y+=b.z*sin(a.x*.55+a.z*.5+T*1.1)*(.7+.3*sin(a.z*.9-T*.6));e.y+=b.w*sin(e.x*.55+e.z*.5+T*1.1)*(.7+.3*sin(e.z*.9-T*.6));
 vec3 p=mix(a,e,k);float m=sin(k*3.14159);
 p+=w.w*m*vec3(sin(p.y*.8+T*.5+r.x*1.6),cos(p.x*.7-T*.4+r.y*1.6),sin(p.x*.6+p.y*.5+r.x*3.))*(.35+r.y*.65);
 float d=cam.z-p.z;gl_Position=P*vec4(p-cam,1.);float z=mix(s0.x,s1.x,k)*(1.+.5*m*r.x);gl_PointSize=clamp(z*px/max(.2,d),1.,90.);
 v=vec4(mix(k0,k1,smoothstep(.05,.4,k)),mix(fa,fe,k)*smoothstep(.15,1.8,d)*min(1.,z*px/max(.2,d)));}`;
const FS = `#version 300 es
precision highp float;in vec4 v;uniform float cover;out vec4 o;void main(){float d=length(gl_PointCoord-.5)*2.,a=v.a*(1.-smoothstep(1.-min(.6,fwidth(d)*1.4),1.,d));if(a<.004)discard;o=vec4(v.rgb*a,a*cover);}`;
const BV = `#version 300 es
in vec2 q;out vec2 u;void main(){u=q;gl_Position=vec4(q,0.,1.);}`;
const BF = `#version 300 es
precision highp float;in vec2 u;uniform vec3 A,B;uniform vec2 at;uniform float R,asp;out vec4 o;
void main(){float d=length((u-at)*vec2(asp,1.));o=vec4(mix(A,B,smoothstep(-1.,1.,(d-R)/max(1e-5,fwidth(d)))),1.);}`;

export function createStory({ root, still, onClose }) {
  const el = s => root.querySelector(s), glc = el(".st-dots"), inkc = el(".st-ink"), g = inkc.getContext("2d"), bar = el(".st-parts"), say = el(".st-say"), pause = el("#pauseS"), again = el("#againS");
  let gl = null, prog, back, vao, W = 0, H = 0, asp = 1.78, dpr = 1, N = 16000, F = [], moves = [], d = null, s = null, items = [], hole = [0, 0], raf = 0, base = 0, t = 0, on = false, going = false, idle = 0, word = null, mask = null, lastSay = -1, chapterNow = -1, hudTone = "", sounding = false;
  try { gl = glc.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true }); } catch {}
  if (gl) try { setup(); } catch (e) { console.warn("The story draws without the graphics card:", e.message); gl = null; }
  if (!gl) N = 5000;
  glc.addEventListener("webglcontextlost", e => { e.preventDefault(); if (on) onClose(); gl = null; N = 5000; });

  function setup() {
    const make = (v, f, names) => { const p = gl.createProgram(); for (const [k, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const sh = gl.createShader(k); gl.shaderSource(sh, src); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); } names.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
    prog = make(VS, FS, ["c0", "o0", "k0", "s0", "c1", "o1", "k1", "s1", "r"]); back = make(BV, BF, ["q"]);
    back.vao = gl.createVertexArray(); gl.bindVertexArray(back.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    vao = gl.createVertexArray(); gl.bindVertexArray(vao); for (let i = 0; i < 9; i++) gl.enableVertexAttribArray(i);
  }

  /* ---------- the shapes. A dot: centre 3, place from the centre 3, colour 3, size, and when it arrives (0 to 1) ---------- */
  const Q = 11;
  let twins; // two chance numbers for every dot, the same in all shapes
  function shape(name, fn, more = {}) { const a = new Float32Array(N * Q); for (let i = 0; i < N; i++) { const p = fn(i, i / N); a.set(p[0], i * Q); a.set(p[1], i * Q + 3); a.set(p[2], i * Q + 6); a[i * Q + 9] = p[3]; a[i * Q + 10] = p[4] ?? twins[i * 2]; } const f = { name, a, ...more }; if (gl) { f.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, f.buf); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); } F[name] = f; }
  // fewer places than dots: they share, and part again on the way to the next shape
  const grid = (name, pts, more) => shape(name, i => { const p = pts[Math.min(pts.length - 1, Math.floor(i / N * pts.length))]; return [p[0], p[1], p[2], p[3], (p[4] ?? rnd()) * .88 + twins[i * 2] * .12]; }, more);
  const fit = (p, size, wide) => Math.min(size, wide / p.w);
  function letters(name, text, weight, size, cx, cy, color) { // an even grid of dots, as in print
    const p = pen(text, weight), k = 3, w = Math.ceil(p.w * PX * k) + 60, h = 180 * k, c = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true }); c.font = FACE(p.weight, PX * k); c.fillText(text, 30, 124 * k);
    const px = c.getImageData(0, 0, w, h).data, spots = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 128) spots.push(x, y);
    const gap = Math.max(.036, Math.min(.115, size * .0165)), step = gap / size * PX * k, e = step * .5 + 1, ring = Array.from({ length: 12 }, (_, i) => [Math.cos(i / 12 * TAU) * e, Math.sin(i / 12 * TAU) * e]), inside = (x, y) => px[(Math.round(y) * w + Math.round(x)) * 4 + 3] > 128, pts = []; for (let row = 0, y = 0; y < h; y = ++row * step * .866) for (let x = row % 2 * step / 2; x < w; x += step) if (inside(x, y) && ring.every(([i, j]) => inside(x + i, y + j))) { const X = (x - 30) / k / PX, Y = (y - 124 * k) / k / PX; pts.push([X, Y, p.when(X, Y)]); }
    pts.sort((a, b) => a[0] - b[0]); const cuts = []; pts.forEach((q, i) => { const c = color(q[0] / p.w, q[1], i / pts.length), l = cuts.at(-1); if (!l || l.c !== c) { if (l) l.x1 = q[0]; cuts.push({ c, x0: l ? q[0] : -1, x1: 99 }); } }); solid[name] = { p, size, x: cx - p.w * size / 2, y: cy, cuts };
    grid(name, pts.map(([x, y, w0], i) => [[0, 0, 0], [cx + (x - p.w / 2) * size, cy - y * size, 0], color(x / p.w, y, i / pts.length), gap * .88, name === "name" ? w0 : x / p.w]));
    return { p, spots, w, h, k };
  }
  const X = () => STAGE / 2 * asp; // half of the stage's width
  const dayX = k => -X() * .82 + k * X() * 1.64 / 6, dayY = m => -3.1 + 5 * m / Math.max(...s.days, 1);
  const ringAt = () => [X() * .38, -.1], clockAt = () => [-X() * .39, -.1];
  function curve(x) { const n = d.upto, pts = [[-X() * 1.02, 0], ...Array.from({ length: n }, (_, k) => [dayX(k), s.days[k]]), [dayX(n - 1) + X() * (n < 7 ? .27 : .2), 0]]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = [pts[i - 1], pts[i]], f = c01((x - a[0]) / (b[0] - a[0])); return dayY(mix(a[1], b[1], soft(f))); } return dayY(0); }
  function crowd() { // where everybody's planet is
    const list = s.active.slice(0, 25), n = list.length, cols = n <= 4 ? n : Math.min(n, Math.ceil(Math.sqrt(n * asp * .85))), rows = Math.ceil(n / cols), cw = X() * 1.8 / cols, ch = 7.6 / rows, top = list.reduce((a, p) => Math.max(a, p.min), 1);
    return list.map((p, i) => { const row = Math.floor(i / cols), here = Math.min(cols, n - row * cols); return { p, x: (i % cols - (here - 1) / 2) * cw, y: 3.25 - ch * (row + .5) + .1, r: Math.min(2.1, cw * .42, ch * (n > 18 ? .29 : .36)) * Math.max(.3, Math.sqrt(p.min / top)), full: Math.min(2.1, cw * .42, ch * (n > 18 ? .29 : .36)), cw }; });
  }
  function lanes() { // everybody's place at the end of each day
    const list = d.people.filter(p => p.min > 0 || p.me).slice(0, 25), n = list.length, gap = Math.min(1, 6.1 / Math.max(1, n - 1)), x0 = -X() * .84, x1 = X() * .66, last = d.upto - 1, at = k => x0 + (x1 - x0) * (last ? k / last : 1);
    const order = Array.from({ length: d.upto }, (_, k) => [...list].sort((a, b) => b.run[k] - a.run[k] || a.rank - b.rank)), y = r => ((n - 1) / 2 - r) * gap - .1;
    const all = list.map(p => { const ys = order.map(o => y(o.indexOf(p))); return { p, y: x => { const f = last ? c01((x - x0) / (x1 - x0)) * last : 0, i = Math.min(Math.max(0, last - 1), Math.floor(f)), k = c01((f - i - .15) / .7); return mix(ys[i], ys[Math.min(last, i + 1)], soft(k)); } }; });
    return { all, x0, x1, gap, me: all.find(l => l.p.me) || all[0] };
  }
  let people = [], race = null, solid = {};
  // a big number stands on the left margin, its words stand beside it on the same line
  const NUM = 8.6, FOOT = -3.05, numeral = (name, text, color) => { const p = pen(text, 900), z = fit(p, NUM, X() * 1.02); letters(name, text, 900, z, -X() * .88 + p.w * z / 2, FOOT, color); return -X() * .88 + p.w * z + .55; };
  const ball = (lat, lon, r = 1) => { const a = lat * Math.PI / 180, o = lon * Math.PI / 180; return [r * Math.cos(a) * Math.sin(o), r * Math.sin(a), r * Math.cos(a) * Math.cos(o)]; };
  const GOLD = Math.PI * (3 - Math.sqrt(5)), onBall = (i, n, r) => { const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * GOLD; return [q * Math.cos(a) * r, y * r, q * Math.sin(a) * r]; };

  function build() {
    if (gl) for (const n in F) gl.deleteBuffer(F[n].buf); F = {}; seed = 11; twins = Float32Array.from({ length: N * 2 }, rnd);
    const A = X(), one = c => () => c, tint = new Map(d.people.map(p => [p, p.me ? YELLOW : rgb(p.color)])), lit = p => tint.get(p);
    { const pts = [], q = .34; for (let x = -A * 1.5; x < A * 1.5; x += q) for (let y = -7.6; y < 7.6; y += q) pts.push([[0, 0, 0], [x + q / 2, y + q / 2, 0], PAPER, .07]); grid("dust", pts); }
    solid = {}; const nm = pen(d.name, 900), size = fit(nm, 8.6, A * 1.7), after = {}; word = { p: nm, size, x: -nm.w * size / 2, y: -size * .35 };
    const L = letters("name", d.name, 900, size, 0, word.y, one(PAPER));
    // a hole in a letter to fly through: what the outside can't reach
    hole = [0, word.y + size * .35]; { const q = 6, w = Math.floor(L.w / q), h = Math.floor(L.h / q), full = new Uint8Array(w * h), seen = new Uint8Array(w * h); for (let i = 0; i < L.spots.length; i += 2) full[Math.min(h - 1, L.spots[i + 1] / q | 0) * w + Math.min(w - 1, L.spots[i] / q | 0)] = 1;
      const flood = i0 => { const st = [i0]; let n = 0, x = 0, y = 0; seen[i0] = 1; while (st.length) { const i = st.pop(); n++; x += i % w; y += i / w | 0; for (const j of [i - 1, i + 1, i - w, i + w]) if (j >= 0 && j < w * h && !seen[j] && !full[j] && Math.abs(j % w - i % w) < 2) { seen[j] = 1; st.push(j); } } return [n, x / n, y / n]; };
      flood(0); let best = 0; for (let i = 0; i < w * h; i++) if (!full[i] && !seen[i]) { const [n, x, y] = flood(i); const score = n * (1 - Math.abs(x / w - .5) * .6); if (score > best && n > 12) { best = score; hole = [word.x + ((x + .5) * q - 30) / L.k / PX * size, word.y - ((y + .5) * q - 124 * L.k) / L.k / PX * size]; } } }
    { const pts = []; for (let z = 0; z < 44; z++) for (let j = 0; j < 44; j++) { const a = (j + z % 2 / 2) / 44 * TAU; pts.push([[0, 0, 0], [Math.cos(a) * 3.6, Math.sin(a) * 3.6, -2 - z * 1.1], DARK, .13]); } grid("tunnel", pts); }
    after.hours = numeral("hours", s.big, one(DARK));
    { const pts = [], q = .125, x1 = dayX(d.upto - 1) + A * (d.upto < 7 ? .27 : .2), wide = A * 1.64 / 6; for (let x = -A * 1.02; x < x1; x += q) for (let y = dayY(0), top = curve(x) - .06; y < top; y += q) pts.push([[0, 0, 0], [x, y, 0], Math.abs(x - dayX(s.best)) < wide / 2 ? RED : DARK, q * .72, (x + A) / (2 * A)]); grid("days", pts); }
    const total = s.parts.reduce((a, p) => a + p[1], 0) || 1, cuts = []; { let a = 0; s.parts.forEach((p, i) => { cuts.push({ name: p[0], min: p[1], a0: a / total, a1: (a += p[1]) / total, c: s.you ? PARTS[i % PARTS.length] : rgb(s.active[i]?.color || "#ffd60a") }); }); } s.cuts = cuts;
    { const [cx, cy] = ringAt(), pts = [], q = .118; for (let n = 0; n < 11; n++) { const r = 1.92 + n * q, m = Math.round(TAU * r / q); for (let j = 0; j < m; j++) { const u = j / m, c = cuts.find(v => u < v.a1) || cuts.at(-1), side = Math.min(u - c.a0, c.a1 - u) * TAU * r; if (cuts.length > 1 && side < Math.min(.07, (c.a1 - c.a0) * TAU * r * .2)) continue; const a = Math.PI / 2 - u * TAU; pts.push([[cx, cy, 0], [Math.cos(a) * r, Math.sin(a) * r, 0], c.c, q * .82, u]); } } pts.sort((a, b) => a[4] - b[4]); grid("parts", pts); }
    { const [cx, cy] = clockAt(), top = Math.max(...d.clock, 1), q = .108, pts = []; d.clock.forEach((m, h) => { const a = Math.PI / 2 - (h + .5) / 24 * TAU, rows = Math.max(1, Math.round(m / top * 2.1 / q)); for (let n = 0; n < rows; n++) for (const e of [-1, 0, 1]) { const r = 1.45 + n * q, o = e * q; pts.push([[cx, cy, 0], [Math.cos(a) * r - Math.sin(a) * o, Math.sin(a) * r + Math.cos(a) * o, 0], h === s.peak ? RED : DARK, q * .84, h / 24]); } }); grid("clock", pts); }
    after.streak = numeral("streak", s.streak, one(PAPER));
    { const bits = Uint8Array.from(atob(LAND), c => c.charCodeAt(0)), land = (lat, lon) => { const x = Math.floor((lon + 180) / 2 + 180) % 180, y = Math.min(89, Math.floor((90 - lat) / 2)), i = y * 180 + x; return bits[i >> 3] >> (7 - (i & 7)) & 1; }, spots = []; const m = gl ? 26000 : 9000; for (let i = 0; i < m; i++) { const [x, y, z] = onBall(i, m, 1), lat = Math.asin(y) * 180 / Math.PI, lon = Math.atan2(x, z) * 180 / Math.PI; if (land(lat, lon)) spots.push([x, y, z, lat]); }
      const pts = spots.map(q => [[0, 0, 0], q.slice(0, 3).map(v => v * 3.3), PAPER, gl ? .058 : .09]); for (let i = 0; i < 1800; i++) { const q = onBall(i, 1800, 3.28), lat = Math.asin(q[1] / 3.28) * 180 / Math.PI, lon = Math.atan2(q[0], q[2]) * 180 / Math.PI; if (!land(lat, lon)) pts.push([[0, 0, 0], q, rgb("#5470e8"), .04]); } grid("globe", pts, { ball: 1 }); }
    { const pts = [], m = 120, n = gl ? 44 : 26; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const u = j / (m - 1), z = 5 - i / n * 15; pts.push([[0, 0, 0], [(u * 2 - 1) * A * 1.7, -2.6 + z * .06, z], DARK, .085, u]); } grid("sea", pts, { wave: .8 }); }
    people = crowd(); race = lanes(); const share = q => { const all = q.reduce((a, b) => a + b, 0); let a = 0; return q.map(v => (a += v / all)); }, who = share(people.map(q => q.r ** 2)), start = who.map((v, i) => Math.round((i ? who[i - 1] : 0) * N)), ends = who.map(v => Math.round(v * N)), inWho = i => { const k = ends.findIndex(e => i < e); return k < 0 ? ends.length - 1 : k; };
    shape("people", i => { const k = inWho(i), q = people[k], [x, y, z] = onBall(i - start[k], ends[k] - start[k], q.r); return [[q.x, q.y, 0], [x, y, z], lit(q.p), Math.max(.022, 2.6 * q.r / Math.sqrt(ends[k] - start[k] + 1)), k / people.length]; }, { ball: 1 });
    { const mins = share(s.active.map(p => p.min)); after.group = numeral("group", s.group, (x, y, u) => { const k = mins.findIndex(v => u <= v), p = s.active[k < 0 ? 0 : k]; return lit(p); }); }
    { const n = race.all.length; shape("race", (i, u) => { const l = rnd() < .16 || n === 1 ? race.me : race.all[i % n], x = mix(race.x0 - .6, race.x1, rnd()), me = l === race.me, w = 0; return [[0, 0, 0], [x, l.y(x) + w, 0], lit(l.p), me ? .1 : .05, c01((x - race.x0) / (race.x1 - race.x0) * .95 + rnd() ** 2 * .05)]; }); }
    { const f = F.race.a, xs = race.x0 - .5; shape("gate", i => { const o = i * Q, l = race.all.reduce((q, v) => Math.abs(v.y(f[o + 3]) - f[o + 4]) < Math.abs(q.y(f[o + 3]) - f[o + 4]) ? v : q); return [[0, 0, 0], [xs, l.y(race.x0), 0], [f[o + 6], f[o + 7], f[o + 8]], Math.min(.1, race.gap * .3)]; }); }
    after.place = numeral("place", s.place, one(DARK));
    { const z = Math.min(size, 7.2); letters("again", d.name, 900, z, -A * .88 + nm.w * z / 2, -1.7, one(YELLOW)); }
    // from, to, start and length in bars, how far the arrivals are spread, how much it swirls
    moves = [["dust", "name", .5, 2.25, 1.75, .5], ["name", "tunnel", 3.02, .5, .12, .08], ["tunnel", "hours", 3.7, 1.05, .35, 1.1], ["hours", "days", 5.75, 1.15, .5, .9], ["days", "parts", 7.75, 1.2, .5, 1], ["parts", "clock", 9.8, 1.15, .45, .8], ["clock", "streak", 11.85, 1.0, .75, .5], ["streak", "globe", 13.35, 1.0, .25, 1.5], ["globe", "sea", 19.75, 1.2, .35, 1.6], ["sea", "people", 21.6, 1.15, .45, 1], ["people", "group", 23.7, 1.05, .3, 1], ["group", "gate", 25.3, .62, .2, .7], ["gate", "race", 25.93, 3.4, 2.98, .12], ["race", "place", 29.55, .62, .12, 1.2], ["place", "again", 31.7, 1.3, .5, 1.1]].map(([a, b, at, len, lag, sw]) => ({ a: F[a], b: F[b], at, len, lag, sw }));
    moves.forEach((m, i) => { const q = solid[m.b.name], n = moves[i + 1]; if (q && m.b.name !== "name") Object.assign(q, { in0: m.at + m.len - m.lag * .95, in1: m.at + m.len + .1, out0: n ? n.at : 99, out1: n ? n.at + n.lag : 100 }); });
    writing(after);
  }

  /* ---------- the words. at: the pen starts, end: it has gone over them again and they are gone ---------- */
  function writing(after) {
    const A = X(), l = -A * .88, [rx] = ringAt(), [kx] = clockAt(); items = [{ p: word.p, at: .5, len: 2.1, end: 3.6, x: word.x, y: word.y, z: word.size, c: PAPER, cam: 1, name: 1 }];
    // lines on one left edge. y is the foot of the last line (or of the first one with down)
    const say = (text, at, end, x, y, size, { w = 900, wide = A * .88 - x, down = 0 } = {}) => { const ps = text.split("|").map(t => pen(t, w)), z = Math.min(size, ...ps.map(p => wide / p.w)), lead = z * .98; ps.forEach((p, i) => items.push({ p, at: at + i * .14, end, x, y: down ? y - i * lead : y + (ps.length - 1 - i) * lead, z, c: tone(at + .4) })); return ps.length * lead; };
    const beside = (name, text, at, end, more) => { const x = after[name], up = more ? .95 : 0, h = say(text, at, end, x, FOOT + up, 1.75); if (more) say(more, at + .35, end, x, FOOT, .5, { w: 500 }); return h; };
    beside("hours", s.hours, 4.55, 5.72, s.versus);
    say(s.day, 6.35, 7.75, l, 3.5, 1.3, { wide: A * 1.76 });
    say(s.part.join("|"), 8.3, 9.85, l, -.7, 2.1, { wide: rx + A * .88 - 4.7 });
    say(s.clock, 10.3, 11.8, kx + 5.0, -1.15, 1.7);
    beside("streak", s.row, 12.6, 13.4);
    say(s.where, 15.2, 19.6, l, -.2, 1.75, { wide: A * .84 }); say(s.trip, 16.1, 19.6, l, -1.05, .48, { w: 500, wide: A * .8 });
    say(s.others, 20.35, 21.65, l, .35, 2.35, { wide: A * 1.7 });
    say(s.all, 22.35, 23.7, l, 3.8, 1.1, { wide: A * 1.7 });
    beside("group", s.alone ? s.hours : "hours,|all of you|together.", 24.4, 25.3);
    say(s.race, 26.15, 29.5, l, 3.9, 1.0, { wide: A * 1.7 });
    beside("place", s.placed, 30.15, 31.65);
    say(s.end, 32.7, 99, l, -3.3, 1.2, { wide: A * 1.7 });
  }

  /* ---------- one moment ---------- */
  function camera(b) {
    let i = 0; while (i < FILM.length - 2 && b > FILM[i + 1][0]) i++; const p = FILM[i], q = FILM[i + 1], k = seg(b, p[0], q[0], io), at = r => r[1] === "hole" ? hole : r[1] === "globe" ? globeSpot(b) : [r[1], r[2]], [x0, y0] = at(p), [x1, y1] = at(q);
    return [mix(x0, x1, k), mix(y0, y1, k), mix(p[3], q[3], k)];
  }
  const globeAt = b => [X() * mix(0, .47, seg(b, 14.4, 15.8, io)), mix(0, -.1, seg(b, 14.4, 15.8)), 0];
  function globeTurn(b) { const [, , lat, lon] = ROUTE[d.at], k = seg(b, 13.5, 17.2, out), slow = still.matches ? 0 : (b - 17.2) * 1.2; return [mix(-lon - 620, -lon, k) + (b > 17.2 ? slow : 0), mix(12, lat * .8, k)]; }
  const turn = (deg, tilt) => { const a = deg * Math.PI / 180, b = tilt * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); return [ca, sb * sa, -cb * sa, 0, cb, sb, sa, -sb * ca, cb * ca]; }; // by columns
  const by = (m, p) => [m[0] * p[0] + m[3] * p[1] + m[6] * p[2], m[1] * p[0] + m[4] * p[1] + m[7] * p[2], m[2] * p[0] + m[5] * p[1] + m[8] * p[2]];
  const globeSpot = b => { const [, , lat, lon] = ROUTE[d.at], q = by(turn(...globeTurn(b)), ball(lat, lon, 3.3)), c = globeAt(b); return [c[0] - X() * .41, (c[1] + q[1]) * .3]; };
  const ONE = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const pose = (f, b, cam) => f.name === "globe" ? [turn(...globeTurn(b)), globeAt(b)] : f.name === "people" ? [turn(still.matches ? 0 : b * 40, 14), [0, 0, 0]] : f.name === "tunnel" ? [ONE, [cam[0], cam[1], cam[2] + (b - 3) * 15]] : f.name === "dust" ? [ONE, [0, 0, still.matches ? 0 : b * .5]] : [ONE, [0, 0, 0]];

  function dots(b, cam) {
    let i = moves.length - 1; while (i > 0 && b < moves[i].at) i--; const m = moves[i], [M0, h0] = pose(m.a, b, cam), [M1, h1] = pose(m.b, b, cam), T = still.matches ? 0 : b * BAR, beat = still.matches || b < 4 ? 0 : Math.exp(-(b * 4 % 1) * 4) * (b >= 14 && b < 20 || b >= 26 && b < 30 ? .16 : .07), w = [b - m.at, m.len, m.lag, m.sw];
    const n = fieldAt(b), A = FIELDS[n].c, B = FIELDS[Math.max(0, n - 1)].c, from = { hole, ring: ringAt(), clock: clockAt(), left: [-X() * .47, 0], right: [X() * .47, 0], mid: [0, 0] }[FIELDS[n].from], [ax, ay] = spot(cam, ...from), at = [ax / W * 2 - 1, 1 - ay / H * 2], R = n ? seg(b, FIELDS[n].t, FIELDS[n].t + .55, io) * (Math.hypot(asp * (1 + Math.abs(at[0])), 1 + Math.abs(at[1])) + .05) : 99;
    if (gl) {
      gl.viewport(0, 0, glc.width, glc.height); gl.disable(gl.BLEND); gl.useProgram(back.p); gl.bindVertexArray(back.vao); gl.uniform3fv(back.u.A, A); gl.uniform3fv(back.u.B, B); gl.uniform2fv(back.u.at, at); gl.uniform1f(back.u.R, R); gl.uniform1f(back.u.asp, asp); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(prog.p); gl.bindVertexArray(vao); const u = prog.u;
      [m.a, m.b].forEach((f, j) => { gl.bindBuffer(gl.ARRAY_BUFFER, f.buf); [[0, 3, 0], [1, 3, 3], [2, 3, 6], [3, 2, 9]].forEach(([n, c, o]) => gl.vertexAttribPointer(n + j * 4, c, gl.FLOAT, false, Q * 4, o * 4)); });
      gl.bindBuffer(gl.ARRAY_BUFFER, twinBuf); gl.vertexAttribPointer(8, 2, gl.FLOAT, false, 0, 0);
      const f = 2 * CAM / STAGE, n = .05, z = 90; gl.uniformMatrix4fv(u.P, false, [f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, -(z + n) / (z - n), -1, 0, 0, -2 * z * n / (z - n), 0]);
      gl.uniformMatrix3fv(u.M0, false, M0); gl.uniformMatrix3fv(u.M1, false, M1); gl.uniform3fv(u.h0, h0); gl.uniform3fv(u.h1, h1); gl.uniform3fv(u.cam, cam); gl.uniform4fv(u.w, w); gl.uniform4f(u.b, m.a.ball || 0, m.b.ball || 0, m.a.wave || 0, m.b.wave || 0); gl.uniform1f(u.T, T); gl.uniform1f(u.px, glc.height * CAM / STAGE * (1 + beat)); gl.uniform1f(u.cover, 1); gl.drawArrays(gl.POINTS, 0, N); return;
    }
    // no graphics card: the same picture with fewer dots, worked out here
    g.globalAlpha = 1; g.fillStyle = css(B); g.fillRect(0, 0, W, H); g.fillStyle = css(A); g.beginPath(); g.arc(ax, ay, R * H / 2, 0, 7); g.fill();
    const a = m.a.a, e = m.b.a, U = H / STAGE;
    for (let i = 0; i < N; i++) { const o = i * Q; let k = c01((w[0] - e[o + 10] * w[2]) / (w[1] - w[2])); k = io(k); const p = by(M0, [a[o + 3], a[o + 4], a[o + 5]]), q = by(M1, [e[o + 3], e[o + 4], e[o + 5]]), v = [0, 1, 2].map(j => mix(p[j] + a[o + j] + h0[j], q[j] + e[o + j] + h1[j], k)), D = cam[2] - v[2]; if (D < .3) continue; const f = U * CAM / D, r = Math.max(1, mix(a[o + 9], e[o + 9], k) * f), face = mix(m.a.ball && p[2] < 0 ? 0 : 1, m.b.ball && q[2] < 0 ? 0 : 1, k); g.fillStyle = css([0, 1, 2].map(j => mix(a[o + 6 + j], e[o + 6 + j], k)), face); g.beginPath(); g.arc(W / 2 + (v[0] - cam[0]) * f, H / 2 - (v[1] - cam[1]) * f, r / 2, 0, 7); g.fill(); }
  }
  let twinBuf = null;

  const spot = (cam, x, y, z = 0) => { const f = H / STAGE * CAM / Math.max(.05, cam[2] - z); return [W / 2 + (x - cam[0]) * f, H / 2 - (y - cam[1]) * f, f]; };
  const HUD = [0, 0, CAM];
  function write(i, b, cam) {
    if (b < i.at || b > i.end) return; const { p } = i, view = i.cam ? cam : HUD, [x, y, f] = spot(view, i.x, i.y), z = i.z * f, k0 = 0, k1 = still.matches ? 1 : seg(b, i.at, i.at + i.len, q => .5 * soft(q) + .5 * q);
    if (!i.name) { // each letter comes up from behind the line it stands on
      const n = p.weight === 500 || !LATIN.test(p.text) ? 1 : p.text.length, k = still.matches ? 9 : (b - i.at) / .5, o = still.matches ? -9 : (b - (i.end - .3)) / .3; g.save(); g.beginPath(); g.rect(x - z * .1, y - z * .86, p.w * z + z * .3, z * 1.15); g.clip(); g.font = FACE(p.weight, z); g.fillStyle = css(i.c);
      for (let j = 0; j < n; j++) { const up = 1 - (1 - c01(k - j * .055)) ** 4, off = c01(o - j / n * .25) ** 3, dy = (1 - up) * 1.2 - off * 1.35; if (dy > 1.18 || dy < -1.3) continue; g.fillText(n === 1 ? p.text : p.text[j], x + (n === 1 ? 0 : g.measureText(p.text.slice(0, j + 1)).width - g.measureText(p.text[j]).width), y + dy * z); }
      g.restore(); return; }
    const path = c => { c.beginPath(); const l0 = k0 * p.len, l1 = k1 * p.len; let pen = false; for (const [px, py, l, first] of p.pts) { if (l < l0 || l > l1) { pen = false; continue; } if (first || !pen) c.moveTo(px, py); else c.lineTo(px, py); pen = true; } };
    if (k0 === 0 && k1 === 1) { g.font = FACE(p.weight, z); g.fillStyle = css(i.c); g.fillText(p.text, x, y); }
    else { const m = mask.getContext("2d"); m.setTransform(1, 0, 0, 1, 0, 0); const x0 = Math.max(0, x - z * .3), y0 = Math.max(0, y - z * 1.2), w = Math.min(W - x0, p.w * z + z * .6), h = Math.min(H - y0, z * 1.7); if (w > 0 && h > 0) { m.clearRect(x0 - 2, y0 - 2, w + 4, h + 4); m.globalCompositeOperation = "source-over"; m.setTransform(z, 0, 0, z, x, y); m.lineWidth = p.weight === 900 ? .3 : .24; m.lineCap = m.lineJoin = "round"; m.strokeStyle = "#fff"; path(m); m.stroke(); m.setTransform(1, 0, 0, 1, 0, 0); m.save(); m.beginPath(); m.rect(x0, y0, w, h); m.clip(); m.globalCompositeOperation = "source-in"; m.font = FACE(p.weight, z); m.fillStyle = css(i.c); m.fillText(p.text, x, y); m.restore(); m.globalCompositeOperation = "source-over"; g.drawImage(mask, x0, y0, w, h, x0, y0, w, h); } }
    g.globalAlpha = 1;
  }
  let fg = PAPER; // what is written on the field of this part
  const label = (txt, x, y, size, a, { c = fg, al = "center", w = 500, max = 0, box = null } = {}) => { if (a <= .01) return; g.globalAlpha = a; g.fillStyle = css(c); g.textAlign = al; g.font = FACE(w === 900 && !LATIN.test(txt) ? 700 : w, size); let q = txt; const full = max && g.measureText(q).width; if (full > max) g.font = FACE(w, size * Math.max(.78, max / full)); if (max && g.measureText(q).width > max) { while (q.length > 1 && g.measureText(q + "…").width > max) q = q.slice(0, -1); q = q.trimEnd() + "…"; } if (box) { const w = g.measureText(q).width; g.fillStyle = css(box); g.fillRect(x - size * .3, y - size * 1.0, w + size * .6, size * 1.36); g.fillStyle = css(c); } g.fillText(q, x, y); g.globalAlpha = 1; g.textAlign = "left"; };
  function line(points, c, w, a = 1) { if (points.length < 2 || a <= 0) return; g.lineCap = g.lineJoin = "round"; g.globalAlpha = a; g.strokeStyle = css(c); g.lineWidth = w; g.beginPath(); points.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); g.globalAlpha = 1; }

  // the big numbers, solid: they fill from left to right behind the dots that arrive, and open again when the dots leave
  function print(q, b, cam) {
    if (!q || b < q.in0 || b > q.out1) return; const [x, y, f] = spot(cam, q.x, q.y), z = q.size * f, w = q.p.w, from = b > q.out0 ? c01((b - q.out0) / (q.out1 - q.out0)) * w : -1, to = still.matches ? 99 : b < q.in1 ? c01((b - q.in0) / (q.in1 - q.in0)) * w : 99; g.font = FACE(q.p.weight, z);
    for (const c of q.cuts) { const x0 = Math.max(c.x0, from), x1 = Math.min(c.x1, to); if (x1 <= x0) continue; g.save(); g.beginPath(); g.rect(x + x0 * z, y - z * 1.1, (x1 - x0) * z, z * 1.5); g.clip(); g.fillStyle = css(c.c); g.fillText(q.p.text, x, y); g.restore(); }
  }

  function ink(b, cam) {
    if (gl) g.clearRect(0, 0, W, H); const u = H / STAGE, fs = Math.max(14 * dpr, u * .32), A = X();
    // the days: the pen runs over the week
    fg = DARK; { const a = during(b, 6.1, 8.0, .3), k = still.matches ? 1 : seg(b, 6.05, 7.05, q => .4 * soft(q) + .6 * q), gone = seg(b, 7.75, 8.2, io); if (a > 0 && gone < 1) { const x0 = -A * 1.02, x1 = dayX(d.upto - 1) + A * (d.upto < 7 ? .27 : .2), pts = []; for (let i = 0; i <= 180; i++) { const q = i / 180; if (q < gone || q > k) continue; const x = mix(x0, x1, q); pts.push(spot(cam, x, curve(x) + .06)); } line(pts, DARK, u * .055);
        s.days.forEach((m, j) => { const [x, y] = spot(cam, dayX(j), dayY(0)), v = a * (j < d.upto ? 1 : .4), pass = seg(k, (dayX(j) - x0) / (x1 - x0), (dayX(j) - x0) / (x1 - x0) + .08) * (1 - gone); label(SHORT[j], x, y + u * .62, fs, v, { w: j === s.best ? 700 : 500 }); if (m > 0) label(hm(m), x, spot(cam, 0, dayY(m))[1] - u * .3, j === s.best ? u * .75 : fs, pass, { w: j === s.best ? 900 : 500 }); });
        const [x, y] = spot(cam, dayX(s.best), dayY(s.days[s.best]) + .06), p = seg(b, 6.95, 7.2, out) * (1 - gone); g.fillStyle = css(RED); g.beginPath(); g.arc(x, y, u * .16 * p, 0, 7); g.fill(); } }
    // subjects
    fg = PAPER; { const a = during(b, 8.7, 10.0, .3); if (a > 0) { const [cx, cy] = ringAt(), [x, y] = spot(cam, cx, cy); label(hours(s.min), x, y + u * .35, Math.min(u * 2, u * 7 / hours(s.min).length), a, { w: 900 }); label("hours", x, y + u * .95, fs, a); s.cuts.slice(0, 8).forEach((c, i) => { if (c.a1 - c.a0 < .025) return; const q = Math.PI / 2 - (c.a0 + c.a1) / 2 * TAU, r = 3.42, [lx, ly] = spot(cam, cx + Math.cos(q) * r, cy + Math.sin(q) * r), al = Math.cos(q) > .25 ? "left" : Math.cos(q) < -.25 ? "right" : "center", v = a * seg(b, 8.75 + i * .06, 9 + i * .06), up = -fs * (.25 + Math.sin(q) * .8); label(c.name, lx, ly + up, fs, v, { al, w: 600, max: u * (al === "left" ? A - cx - Math.cos(q) * r - .2 : 3) }); label(hm(c.min), lx, ly + up + fs * 1.2, fs * .9, v, { al }); }); } }
    // the time of day
    fg = DARK; { const a = during(b, 10.6, 12, .3); if (a > 0) { const [cx, cy] = clockAt(); [[0, "midnight"], [6, "6 am"], [12, "noon"], [18, "6 pm"]].forEach(([h, n]) => { const q = Math.PI / 2 - h / 24 * TAU, r = 3.72, [x, y] = spot(cam, cx + Math.cos(q) * (r + (h % 12 ? .1 : 0)), cy + Math.sin(q) * r); label(n, x, y + fs * .35, fs, a * .85, { al: h === 6 ? "left" : h === 18 ? "right" : "center" }); }); } }
    // the Earth: the way you have come, and where you are
    fg = PAPER; { const a = during(b, 15.4, 19.85, .4); if (a > 0) { const m = turn(...globeTurn(b)), c = globeAt(b), put = p => { const q = by(m, p); return [...spot(cam, c[0] + q[0], c[1] + q[1], q[2]), q[2]]; }; const go = still.matches ? 1 : seg(b, 16.6, 18, io) * Math.max(1, d.seen); 
        for (let i = 0; i < d.seen; i++) { const p = ball(ROUTE[i][2], ROUTE[i][3]), q = ball(ROUTE[i + 1][2], ROUTE[i + 1][3]), w = Math.acos(p[0] * q[0] + p[1] * q[1] + p[2] * q[2]), pts = []; for (let j = 0; j <= 60 * c01(go * (still.matches ? 9 : 1) - i); j++) { const k = j / 60, e = [0, 1, 2].map(n => (Math.sin((1 - k) * w) * p[n] + Math.sin(k * w) * q[n]) / Math.sin(w) * 3.34 * (1 + .07 * w * Math.sin(k * Math.PI))), r = put(e); if (r[3] > .3) pts.push(r); } line(pts, rgb("#ffd60a"), u * .05, a); }
        ROUTE.forEach((r, i) => { const [x, y, , z] = put(ball(r[2], r[3], 3.34)), v = a * seg(z, .6, 1.4), here = i === d.at; if (v <= 0) return; if (here) { const p = still.matches ? .5 : (b * 2) % 1; g.strokeStyle = css(rgb("#ffd60a"), v * (1 - p)); g.lineWidth = u * .03; g.beginPath(); g.arc(x, y, u * (.12 + p * .6), 0, 7); g.stroke(); } g.fillStyle = css(here ? YELLOW : PAPER, v * (i <= d.seen ? 1 : .6)); g.beginPath(); g.arc(x, y, u * (here ? .1 : .055), 0, 7); g.fill(); if (here || (i <= d.seen + 1 && Math.abs(i - d.at) === 1)) { const o = ROUTE[d.at], [hx, hy] = put(ball(o[2], o[3], 3.34)), up = !here && r[2] > o[2] ? 1 : -1, near = Math.abs(x - hx) < u * 2.5; label(r[0], x + u * .3, here ? y + fs * .35 : up > 0 ? Math.min(y - u * .1, near ? hy - fs * 1.25 : 1e9) : Math.max(y + u * .4, near ? hy + fs * 2.05 : 0), here ? fs * 1.35 : fs, v, { al: "left", w: here ? 900 : 500, c: here ? DARK : PAPER, box: here ? YELLOW : rgb("#101b4d") }); } }); } }
    // everybody
    { const a = during(b, 22.4, 24, .3); if (a > 0) people.forEach((q, i) => { const [x, y] = spot(cam, q.x, q.y - q.r), v = a * seg(b, 22.4 + i / people.length * .5, 22.7 + i / people.length * .5), z = Math.max(13 * dpr, Math.min(fs * 1.1, q.full * u * .38)), max = q.cw * u * .92; label(q.p.name, x, y + z * 1.35, z, v, { w: q.p.me ? 700 : 500, c: q.p.me ? YELLOW : PAPER, max }); label(hm(q.p.min), x, y + z * 2.55, z * .88, v * .8, { max }); }); }
    // the race: every line has its own dot of light, the name goes with it
    { const a = during(b, 25.95, 29.95, .3); if (a > 0) { const go = still.matches ? 1 : seg(b, 26.1, 29.1, q => .35 * soft(q) + .65 * q), cut = seg(b, 29.55, 29.95, io), xh = mix(race.x0, race.x1, go), n = race.all.length, z = Math.max(12 * dpr, Math.min(fs, race.gap * u * .72));
        [...race.all].sort((p, q) => (p === race.me) - (q === race.me)).forEach(l => { const me = l === race.me, c = me ? rgb("#ffd60a") : rgb(l.p.color), pts = []; for (let i = 0; i <= 200; i++) { const x = mix(race.x0 - .5, xh, mix(cut, 1, i / 200)); pts.push(spot(cam, x, l.y(x))); } line(pts, c, u * (me ? .11 : Math.min(.05, race.gap * .11)), a); const e = pts.at(-1); g.globalAlpha = a; g.fillStyle = css(c); g.beginPath(); g.arc(e[0], e[1], u * Math.min(.17, race.gap * .3) * (me ? 1.15 : .8), 0, 7); g.fill(); g.globalAlpha = 1; const clear = me ? 1 : c01((Math.min(9, ...race.all.filter(o => o !== l).map(o => Math.abs(o.y(xh) - l.y(xh)))) / race.gap - .35) / .4); label(l.p.name, e[0] + u * .34, e[1] + z * .35, me ? Math.min(z * 1.15, u * race.gap) : z, a * clear, { al: "left", w: me ? 900 : 500, c: me ? c : PAPER, max: W - e[0] - u * .5 }); });
        const f = go * (d.upto - 1), day = Math.min(d.upto - 1, Math.round(f)); for (let k = 0; k < d.upto; k++) { const x = d.upto > 1 ? mix(race.x0, race.x1, k / (d.upto - 1)) : race.x1; label(SHORT[k], spot(cam, x, 0)[0], H / 2 + u * 3.95, fs, a * (k === day ? 1 : k < day ? .6 : .25), { w: k === day ? 700 : 500 }); } } }
    for (const n in solid) if (n !== "name") print(solid[n], b, cam);
    items.forEach(i => write(i, b, cam));
  }

  function draw(b) { t = b; const cam = camera(b); if (gl) dots(b, cam); else dots(b, cam); ink(b, cam); hud(b); }
  function hud(b) {
    let c = CHAPTERS.length - 1; while (c > 0 && b < CHAPTERS[c][0] - .001) c--;
    [...bar.children].forEach((e, i) => { const a = CHAPTERS[i][0], z = CHAPTERS[i + 1]?.[0] ?? END; e.firstChild.style.transform = `scaleX(${still.matches ? +(i <= c) : c01((b - a) / (z - a))})`; });
    if (c !== chapterNow) { chapterNow = c; const n = SAY[c]; if (n !== lastSay && s) { lastSay = n; say.textContent = spoken(d, s)[n]; } }
    const c1 = css(tone(b - .25)); if (c1 !== hudTone) { hudTone = c1; root.style.setProperty("--stc", c1); root.style.setProperty("--stb", css(tone(b - .25), .16)); } const over = b >= END - .01; again.hidden = !over; pause.hidden = over || still.matches;
  }

  /* ---------- playing ---------- */
  function size() {
    dpr = Math.min(gl ? 2 : 1, devicePixelRatio || 1); const r = root.getBoundingClientRect(), w = Math.round(r.width * dpr), h = Math.round(r.height * dpr); if (!w || (w === W && h === H)) return false;
    W = w; H = h; asp = W / H; for (const c of [glc, inkc]) { c.width = W; c.height = H; } mask = new OffscreenCanvas(W, H); return true;
  }
  const sing = () => { sounding = !still.matches && !muted() && tune.start("story", t * BAR); };
  function frame(at) { if (!going) return; t = Math.min(END, (at - base) / 1000 / BAR); draw(t); if (t >= END) { going = false; wake(); state(); return; } raf = requestAnimationFrame(frame); }
  function state() { root.classList.toggle("playing", going); pause.setAttribute("aria-label", going ? "Pause" : "Play"); pause.dataset.on = going ? "1" : ""; }
  function play() { if (going || still.matches) return; if (t >= END - .01) t = 0; going = true; base = performance.now() - t * BAR * 1000; sing(); state(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); wake(); }
  function hold() { if (!going) return; going = false; cancelAnimationFrame(raf); tune.stop(.3); state(); wake(); }
  function seek(b) { t = Math.max(0, Math.min(END, b)); if (going) { base = performance.now() - t * BAR * 1000; sing(); } else draw(t); }
  function step(n) { let c = CHAPTERS.length - 1; while (c > 0 && t < CHAPTERS[c][0] - .001) c--; if (n < 0 && !still.matches && t - CHAPTERS[c][0] > .7) n = 0; c = Math.max(0, Math.min(CHAPTERS.length - 1, c + n)); seek(still.matches ? CHAPTERS[c][1] : CHAPTERS[c][0]); wake(); }
  function wake() { root.classList.add("awake"); clearTimeout(idle); if (going) idle = setTimeout(() => root.classList.remove("awake"), 2200); }

  root.addEventListener("pointermove", wake); inkc.onclick = () => going ? hold() : play();
  pause.onclick = () => going ? hold() : play(); again.onclick = () => { t = 0; play(); pause.focus(); };
  addEventListener("resize", () => { if (on && size()) { build(); if (!going) draw(t); } });
  document.addEventListener("visibilitychange", () => { if (document.hidden) hold(); });

  return {
    async open(data) {
      d = data; s = script(d); on = true; t = 0; chapterNow = lastSay = -1; bar.innerHTML = CHAPTERS.map(([a], i) => `<span style="flex:${(CHAPTERS[i + 1]?.[0] ?? END) - a}"><b></b></span>`).join("");
      const sound = still.matches || muted() ? 0 : tune.load("story"); await Promise.all([poster(), Promise.race([sound, new Promise(r => setTimeout(r, 4000))]), ...[500, 600, 700].map(w => document.fonts.load(`${w} 40px Hanken`, d.name + "Aa1")).map(p => p.catch(() => 0))]);
      if (!on) return; W = H = 0; size(); pens.clear(); build(); if (gl) { twinBuf ||= gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, twinBuf); gl.bufferData(gl.ARRAY_BUFFER, twins, gl.STATIC_DRAW); }
      if (still.matches) { draw(CHAPTERS[0][1]); wake(); } else play();
    },
    close() { on = false; going = false; cancelAnimationFrame(raf); clearTimeout(idle); tune.stop(.8); state(); },
    key(e) { if (e.key === "ArrowRight") step(1); else if (e.key === "ArrowLeft") step(-1); else if (e.code === "Space" && !e.target.closest?.("button")) { e.preventDefault(); going ? hold() : play(); } else return; wake(); },
    step, seek, hold, play, draw: b => { hold(); draw(b); }, get t() { return t; }, get webgl() { return !!gl; }
  };
}
