// The 3D stage for the big moments (core/reward.js): a dark hall, real gold, light that glows, and a film that is worked out from the time alone,
// so it stays with the music and can jump to any second. Throws without a graphics card; then the page shows its flat version.
import * as T from "../globe/three.module.min.js";
export { T };
export const clamp = x => Math.max(0, Math.min(1, x)), soft = x => (x = clamp(x), x * x * (3 - 2 * x)), span = (t, a, b) => clamp((t - a) / (b - a)), mix = (a, b, k) => a + (b - a) * k;
export const out3 = x => 1 - (1 - clamp(x)) ** 3, rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
export const EIGHTH = 60 / 85 / 2, beat = n => .06 + n * EIGHTH; // where the notes of sound/cairo-*.mp3 are

// a surface drawn by a formula: f(u, v, point), u and v from 0 to 1. closed: the two ends of u are the same line
export function surface(f, nu, nv, closed) {
  const g = new T.BufferGeometry(), pos = new Float32Array((nu + 1) * (nv + 1) * 3), uv = new Float32Array((nu + 1) * (nv + 1) * 2), idx = [], p = new T.Vector3(); let k = 0;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) { f(i / nu, j / nv, p); p.toArray(pos, k * 3); uv[k * 2] = i / nu; uv[k * 2 + 1] = j / nv; if (i < nu && j < nv) { const a = k, b = k + 1, c = k + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); } }
  g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("uv", new T.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (closed) { const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu; p.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, p.x, p.y, p.z); n.setXYZ(b, p.x, p.y, p.z); } }
  return g;
}
// a curve through [r, y] points, read at v
export const profile = pts => { const c = new T.CatmullRomCurve3(pts.map(([r, y]) => new T.Vector3(r, y, 0)), false, "centripetal"), q = new T.Vector3(); return v => c.getPoint(clamp(v), q); };
export function plate(w, h, d, r, bevel = .02) {
  const s = new T.Shape(), x = w / 2 - bevel, y = h / 2 - bevel; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  const g = new T.ExtrudeGeometry(s, { depth: d - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 8 }); g.translate(0, 0, bevel); return g;
}
// smooth random hills that repeat at the edges, 0 to 1
function hills(n, cells, seed) {
  const g = Float32Array.from({ length: cells * cells }, (_, i) => rnd(i + seed * 991)), o = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const fx = x / n * cells, fy = y / n * cells, i = fx | 0, j = fy | 0, u = soft(fx - i), v = soft(fy - j), a = (a, b) => g[(b % cells) * cells + a % cells]; o[y * n + x] = mix(mix(a(i, j), a(i + 1, j), u), mix(a(i, j + 1), a(i + 1, j + 1), u), v); }
  return o;
}
function stone(n, joints) { // blocks laid in rows, worn at the joints. 6 by 6 metres, in rows of 1.5. Without joints: one smooth piece
  const a = hills(n, 5, 1), b = hills(n, 17, 2), c = hills(n, 61, 3), d = hills(n, 170, 4), e = hills(n, 340, 5), H = new Float32Array(n * n), nor = new Uint8Array(n * n * 4), col = new Uint8Array(n * n * 4);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    const Y = y / n * 4, row = Y | 0, X = (x / n * 2 + (row % 2) * .5 + (row === 2 ? .13 : 0)) % 2, m = Math.min(Math.abs(Y - Math.round(Y)) * 1.5, Math.abs(X - Math.round(X)) * 3), j = joints ? soft((m + (b[i] - .5) * .012 + (c[i] - .5) * .01 - .002) / .02) : 1, grain = d[i] * .5 + e[i] * .5, pit = Math.max(0, c[i] * .6 + d[i] * .4 - .7);
    H[i] = j * .7 + (joints ? soft(m / .1) * .25 : 0) + a[i] * .7 + b[i] * .4 + c[i] * .2 + grain * .11 - pit * 1.6; const s = 255 * clamp(((joints ? .7 + rnd(row * 7 + (X | 0) * 3) * .24 : .82) + (a[i] - .5) * .3 + (b[i] - .5) * .22 + (grain - .5) * .22 - pit * .8) * (.4 + .6 * j)); col[i * 4] = s; col[i * 4 + 1] = s * .93; col[i * 4 + 2] = s * .82; col[i * 4 + 3] = 255;
  }
  const f = n / 512 * 2.1; for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const r = y * n, dx = (H[r + (x || n) - 1] - H[r + (x + 1) % n]) * f, dy = (H[((y || n) - 1) * n + x] - H[((y + 1) % n) * n + x]) * f, l = 127.5 / Math.sqrt(dx * dx + dy * dy + 1); nor[i * 4] = dx * l + 127.5; nor[i * 4 + 1] = dy * l + 127.5; nor[i * 4 + 2] = l + 127.5; nor[i * 4 + 3] = 255; }
  const tex = (d, srgb) => { const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: tex(col, 1), normalMap: tex(nor) };
}
export function words(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); draw(x, w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }

// a name cut into a metal plate, with a number at its end if there is one
export const engrave = (name, pts, me) => words(768, 200, (x, w, h) => {
  const num = pts === undefined || pts === null ? "" : String(typeof pts === "number" ? Math.round(pts) : pts); x.textBaseline = "middle"; let f = 104; const font = () => x.font = `600 ${f}px Hanken, system-ui, sans-serif`; font(); const room = w - 16 - (num ? x.measureText(num).width + 40 : 0); let s = name; while (x.measureText(s).width > room && f > 66) { f -= 2; font(); } while (x.measureText(s).width > room) s = s.slice(0, -2).trimEnd() + "…";
  const ink = (c, o) => { x.fillStyle = c; x.textAlign = num ? "left" : "center"; x.fillText(s, num ? 8 : w / 2, h / 2 + 6 + o); x.textAlign = "right"; if (num) x.fillText(num, w - 8, h / 2 + 6 + o); }; if (me) { ink("#ffe9a0", 4); ink("#140b00", 0); } else { ink("#000", -3); ink("#e9dcc6", 0); } });

const FULL = "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";
const DOWN = "uniform sampler2D a;uniform vec2 px;uniform float first;varying vec2 v;vec3 s(vec2 o){vec3 c=texture2D(a,v+o*px).rgb;return first>.5?min(c,vec3(30.)):c;}void main(){vec3 c=s(vec2(0.))*.125;c+=(s(vec2(-1.,1.))+s(vec2(1.,1.))+s(vec2(-1.,-1.))+s(vec2(1.,-1.)))*.125;c+=(s(vec2(-2.,2.))+s(vec2(2.,2.))+s(vec2(-2.,-2.))+s(vec2(2.,-2.)))*.03125;c+=(s(vec2(0.,2.))+s(vec2(0.,-2.))+s(vec2(2.,0.))+s(vec2(-2.,0.)))*.0625;gl_FragColor=vec4(c,1.);}";
const UP = "uniform sampler2D a;uniform vec2 px;varying vec2 v;vec3 s(vec2 o){return texture2D(a,v+o*px).rgb;}void main(){vec3 c=s(vec2(0.))*4.+2.*(s(vec2(1.,0.))+s(vec2(-1.,0.))+s(vec2(0.,1.))+s(vec2(0.,-1.)))+s(vec2(1.))+s(vec2(-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.));gl_FragColor=vec4(c/16.,1.);}";
const LAST = `uniform sampler2D a,b;uniform float glow,t,dark,flash;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec3 c=texture2D(a,v).rgb+texture2D(b,v).rgb*glow;vec2 q=v-.5;c*=1.-dot(q,q)*.95;c*=1.+flash*vec3(1.,.8,.45);c*=dark;gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.rgb+=(h(gl_FragCoord.xy+fract(t)*61.)-.5)*.022;}`;

export async function createStage(host) {
  if (!document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true })) throw new Error("no WebGL 2 on a graphics card");
  const r = new T.WebGLRenderer({ antialias: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.setClearColor(0, 1); host.append(r.domElement);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(34, 1, .1, 120), look = new T.Vector3(); scene.fog = new T.FogExp2(0x050403, .022);
  // what the gold sees: a dark room with a few tall lights
  const pm = new T.PMREMGenerator(r), room = new T.Scene(), box = (x, y, z, w, h, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  room.add(new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.MeshBasicMaterial({ color: 0x0b0805, side: T.BackSide })));
  box(-7, 2, 5, 1.6, 11, 0xffd9a0, 9); box(7.5, 3, 3, 1, 10, 0xffe8c8, 7); box(0, 10, 2, 8, 3, 0xffe2b0, 7); box(3, -5, 8, 9, 1.6, 0xff9a3c, 1.6); box(-3, 1, -9, 3, 9, 0x9fb8ff, 1.2); box(2.4, 3, 9, .5, 7, 0xfff2dc, 5);
  const env = pm.fromScene(room, .025); scene.environment = env.texture; scene.environmentIntensity = .5;
  const tri = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), post = new T.Scene(); post.add(tri); tri.frustumCulled = false;
  const mat = (f, u, add) => new T.ShaderMaterial({ vertexShader: FULL, fragmentShader: f, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, blending: add ? T.AdditiveBlending : T.NoBlending });
  const down = mat(DOWN, { a: null, px: new T.Vector2(), first: 0 }), up = mat(UP, { a: null, px: new T.Vector2() }, 1), last = mat(LAST, { a: null, b: null, glow: .07, t: 0, dark: 1, flash: 0 });
  let main = null, chain = [], w = 0, h = 0, scale = Math.min(1.5, devicePixelRatio || 1), slow = 0, raf = 0, over = false; const HDR = { type: T.HalfFloatType, depthBuffer: false };
  const api = { T, scene, cam, r, look, fx: last.uniforms, shift: [0, 0], stone: stone(1024, true), slab: stone(512, false), frames: [], tall: false,
    gold: new T.MeshPhysicalMaterial({ color: 0xffc04a, metalness: 1, roughness: .2, envMapIntensity: 2 }), size, draw,
    // film(t): puts everything where it is t seconds in. Runs until end()
    run(film, clock) { let was = 0; const go = now => { if (over) return; raf = requestAnimationFrame(go); if (document.hidden) return; const d = now - was; was = now; if (d < 200) { api.frames.push(d); slow = slow * .9 + (d > 24 ? 1 : 0) * .1; if (slow > .75 && scale > .6) { scale *= .8; slow = 0; size(); } } film(clock()); draw(clock()); }; raf = requestAnimationFrame(go); },
    end() { over = true; cancelAnimationFrame(raf); removeEventListener("resize", size); scene.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { for (const k of ["map", "normalMap", "alphaMap"]) m[k]?.dispose(); m.dispose(); } }); env.dispose(); pm.dispose(); main?.dispose(); chain.forEach(c => c.dispose()); r.dispose(); r.forceContextLoss(); r.domElement.remove(); } };
  function size() {
    w = host.clientWidth || innerWidth; h = host.clientHeight || innerHeight; api.tall = w < h; r.setPixelRatio(scale); r.setSize(w, h); const W = Math.round(w * scale), H = Math.round(h * scale); main?.dispose(); chain.forEach(c => c.dispose());
    main = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: 4 }); chain = []; let a = W, b = H; for (let i = 0; i < 6 && Math.min(a, b) > 8; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); chain.push(new T.WebGLRenderTarget(a, b, HDR)); }
  }
  const pass = (m, to) => { tri.material = m; r.setRenderTarget(to); r.render(post, flat); };
  function draw(t) {
    cam.aspect = w / h; cam.updateProjectionMatrix(); cam.projectionMatrix.elements[8] += api.shift[0]; cam.projectionMatrix.elements[9] += api.shift[1]; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.lookAt(look);
    r.autoClear = true; r.setRenderTarget(main); r.render(scene, cam); r.autoClear = false; let from = main;
    chain.forEach((c, i) => { down.uniforms.a.value = from.texture; down.uniforms.px.value.set(1 / from.width, 1 / from.height); down.uniforms.first.value = i ? 0 : 1; pass(down, c); from = c; });
    for (let i = chain.length - 1; i > 0; i--) { up.uniforms.a.value = chain[i].texture; up.uniforms.px.value.set(1 / chain[i].width, 1 / chain[i].height); pass(up, chain[i - 1]); }
    last.uniforms.a.value = main.texture; last.uniforms.b.value = chain[0].texture; last.uniforms.t.value = t; pass(last, null);
  }
  addEventListener("resize", size); size(); return api;
}

/* ---------- small things every scene uses ---------- */
// dust in the air, seen only where the light is. lamp: { value: Vector3 }, power: { value }
export function dust(n, half, lamp, power) {
  const g = new T.BufferGeometry(), a = Float32Array.from({ length: n * 3 }, (_, i) => rnd(i + 5)); g.setAttribute("position", new T.BufferAttribute(a, 3));
  const u = { t: { value: 0 }, mid: { value: new T.Vector3() }, half: { value: half }, lamp, power, px: { value: 1 } };
  const m = new T.Points(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: "uniform float t,power,px;uniform vec3 mid,half_,lamp;varying float k;void main(){vec3 s=position,p=mod(s*2.*half_+vec3(sin(t*.21+s.y*40.)*.3+t*.03,t*(.03+.05*s.x)+sin(t*.3+s.z*30.)*.1,cos(t*.17+s.x*50.)*.3)-mid+half_,2.*half_)-half_+mid;vec3 d=p-lamp;k=power/(.5+dot(d,d))*(.3+s.z);vec4 q=viewMatrix*vec4(p,1.);k*=smoothstep(.6,1.6,-q.z);gl_Position=projectionMatrix*q;gl_PointSize=px*(.5+s.y)/-q.z;}".replaceAll("half_", "halfs"),
    fragmentShader: "varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.78,.42)*k*pow(max(0.,1.-d),2.),1.);}" }));
  u.halfs = u.half; m.frustumCulled = false; return { mesh: m, at(t, mid, H) { u.t.value = t; u.mid.value.copy(mid); u.px.value = H * .022; } };
}
// sparks: thrown at a moment, they fall like hot metal. births: [{ t, p: Vector3, n, v }]
export function sparks(births, floor = -1e9) {
  const all = births.flatMap((b, j) => Array.from({ length: b.n }, (_, i) => { const s = j * 997 + i * 13, a = rnd(s) * 6.283, e = rnd(s + 1), v = (b.v || 3) * (.25 + rnd(s + 2) ** 2 * 1.1); return { t: b.t + rnd(s + 3) * (b.over || .03), p: b.p, v: new T.Vector3(Math.cos(a) * v * Math.sqrt(1 - e * e * .5), Math.sin(a) * v + (b.up ?? 1.2), .4 + e * v * .9), life: .35 + rnd(s + 4) * (b.life || .9) }; }));
  const pos = new Float32Array(all.length * 6), col = new Float32Array(all.length * 6), g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("color", new T.BufferAttribute(col, 3));
  const mesh = new T.LineSegments(g, new T.LineBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); mesh.frustumCulled = false;
  const where = (s, a, k) => { const d = (1 - Math.exp(-a * 1.5)) / 1.5; pos[k] = s.p.x + s.v.x * d; pos[k + 1] = Math.max(floor, s.p.y + s.v.y * d - 3.6 * a * a); pos[k + 2] = s.p.z + s.v.z * d; };
  return { mesh, at(t) { all.forEach((s, i) => { const a = t - s.t, k = i * 6; if (a <= 0 || a > s.life) { col.fill(0, k, k + 6); return; } where(s, a, k); where(s, Math.max(0, a - .05), k + 3); const h = (1 - a / s.life) ** 1.5; col.set([26 * h, 13 * h * h, 3.4 * h ** 4, 5 * h, 2 * h * h, .3 * h ** 4], k); }); g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; } };
}
