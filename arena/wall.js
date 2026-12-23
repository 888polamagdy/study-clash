// The knockout wall: a dark stone hall in Cairo, the bracket let into the wall in metal, a name plate for everyone, and at the top a niche with the
// golden lotus cup. Your plate is gold. When you win it climbs, and molten gold fills the line behind it, on the beat of sound/cairo-*.mp3.
import { T, clamp, soft, span, mix, out3, rnd, beat, surface, profile, plate, engrave, dust, sparks } from "./stage.js";
const W = 2.6, H = 2.5, PW = 2.12, PH = .56, V = (x, y, z = 0) => new T.Vector3(x, y, z);

/* the cup: a lotus flower in gold, two rows of petals, a flower on each side */
function petals(a, v, n, top, turn) { // how far a petal stands out here
  const c = ((a / 6.28319 * n + turn) % 1 + 1) % 1 * 2 - 1, k = v / top; if (k >= 1 || k < 0) return 0; const w = Math.min(1, 1.03 * Math.sqrt(Math.max(0, 1 - k ** 2.6)) * (.8 + .4 * Math.sin(k * 2.2))), x = Math.abs(c) / w; if (x >= 1) return 0;
  return (1 - x ** 5) * (.75 + .25 * (1 - x * x)) + .3 * Math.exp(-((c / .06) ** 2)) * (1 - k);
}
export function lotusCup(gold) {
  const g = new T.Group(), body = profile([[.0, 0], [.52, 0], [.56, .03], [.54, .075], [.42, .11], [.22, .2], [.115, .36], [.095, .56], [.1, .7], [.165, .75], [.175, .79], [.12, .83], [.15, .88], [.3, .98], [.455, 1.16], [.545, 1.4], [.585, 1.68], [.66, 1.93], [.685, 1.965], [.67, 1.99]]);
  const outer = surface((u, v, p) => { const a = -u * Math.PI * 2, q = body(v), k = (q.y - .86) / 1.06, foot = q.y < .62 && q.y > .1 ? .012 * Math.cos(a * 16) * soft((q.y - .1) / .06) * soft((.62 - q.y) / .1) * (q.x / .2) : 0, r = q.x + foot + (k > 0 ? .03 * Math.max(petals(a, k, 8, .97, 0) * .72, petals(a, k, 8, .7, .5) * 1.35) * soft(k * 9) : 0); p.set(Math.cos(a) * r, q.y, Math.sin(a) * r); }, 384, 260, true);
  const inn = profile([[.67, 1.99], [.645, 1.975], [.63, 1.9], [.555, 1.66], [.51, 1.4], [.41, 1.17], [.2, 1.02], [0, .99]]), inside = surface((u, v, p) => { const a = -u * Math.PI * 2, q = inn(v); p.set(Math.cos(a) * q.x, q.y, Math.sin(a) * q.x); }, 96, 40, true);
  g.add(new T.Mesh(outer, gold), new T.Mesh(inside, gold)); const bud = profile([[.0, 0], [.035, .01], [.085, .08], [.115, .2], [.16, .31], [.13, .3], [.05, .24], [0, .22]]);
  const flower = surface((u, v, p) => { const a = -u * Math.PI * 2, q = bud(v), r = q.x * (1 + .13 * Math.cos(a * 8) * soft(v * 3)), y = q.y + (v > .45 && v < .75 ? .05 * Math.max(0, Math.cos(a * 8)) * Math.sin((v - .45) / .3 * Math.PI) : 0); p.set(Math.cos(a) * r, y, Math.sin(a) * r); }, 128, 60, true);
  for (const s of [-1, 1]) {
    const c = new T.CatmullRomCurve3([V(s * .15, .77), V(s * .36, .74), V(s * .62, .86), V(s * .82, 1.14), V(s * .86, 1.42), V(s * .8, 1.62)]), tube = new T.TubeGeometry(c, 60, .03, 14); g.add(new T.Mesh(tube, gold)); const f = new T.Mesh(flower, gold); f.position.set(s * .8, 1.6, 0); f.rotation.z = s * .2; f.scale.setScalar(1.05); g.add(f);
    const c2 = new T.CatmullRomCurve3([V(s * .72, .97), V(s * .74, 1.16), V(s * .67, 1.3), V(s * .58, 1.34)]); g.add(new T.Mesh(new T.TubeGeometry(c2, 24, .018, 10), gold));
  }
  g.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); return g;
}

/* d: { kind: in | round | cup | out | final, board: rounds of [{ a, b, pa, pb, win }] (names; null: empty place, undefined: not decided),
      path: [slot in round 1, slot in round 2...], at: the round it is about, sun: the Master's sun } */
export function wall(S, d) {
  // one match: only the round before it is on the wall below, so the two names stay close to each other
  if (d.at > 1 && d.kind !== "cup") { const k = d.at - 1; d = { ...d, board: d.board.slice(k), path: d.path.slice(k), at: 1 }; }
  const { scene, cam, look, fx } = S, n = d.board.length, size = 2 ** n, X = (l, i) => ((i + .5) * 2 ** l - size / 2) * W, Y = l => l * H, top = Y(n), sill = top + .62, NW = 1.75, NH = 4.5;
  const cam0 = V(0, 0, 0), aim = V(0, 0, 0), heat = { value: V(0, 0, 0) }, power = { value: 0 };
  // stone
  const rock = o => new T.MeshStandardMaterial({ map: S.stone.map, normalMap: S.stone.normalMap, normalScale: new T.Vector2(1.5, 1.5), roughness: .86, color: 0x6a6056, ...o }), half = size / 2 * W + 9, tall = top + 15;
  const face = new T.Shape([V(-half, -9), V(half, -9), V(half, tall), V(-half, tall)]), hole = new T.Path([V(-NW, sill), V(-NW, sill + NH), V(NW, sill + NH), V(NW, sill)]); face.holes.push(hole);
  const uv6 = g => { const u = g.attributes.uv, p = g.attributes.position, m = g.attributes.normal; for (let i = 0; i < u.count; i++) Math.abs(m.getX(i)) > .7 ? u.setXY(i, p.getZ(i) / 6, p.getY(i) / 6) : Math.abs(m.getY(i)) > .7 ? u.setXY(i, p.getX(i) / 6, p.getZ(i) / 6) : u.setXY(i, p.getX(i) / 6, p.getY(i) / 6); return g; };
  const put = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.receiveShadow = true; o.castShadow = true; scene.add(o); return o; }, stone = rock(), plain = rock({ map: S.slab.map, normalMap: S.slab.normalMap, normalScale: new T.Vector2(.8, .8), color: 0x7a6c5a });
  put(uv6(new T.ShapeGeometry(face)), stone); const slab = (w, h, z, x, y, zz, m = plain) => put(uv6(new T.BoxGeometry(w, h, z)), m, x, y, zz);
  slab(NW * 2, NH, .3, 0, sill + NH / 2, -2.15, rock({ color: 0x453a2e })); for (const s of [-1, 1]) slab(.3, NH, 2.2, s * (NW + .15), sill + NH / 2, -1.1); slab(NW * 2, .3, 2.2, 0, sill + NH + .15, -1.1); slab(NW * 2 + .9, .34, 3.1, 0, sill - .17, -.75); slab(1.7, .26, 1.7, 0, sill + .13, -.75); slab(1.36, .2, 1.36, 0, sill + .36, -.75);
  // papyrus columns beside the niche, and the hollow Egyptian cornice over it
  const stalk = profile([[.5, 0], [.56, .12], [.44, .3], [.42, NH * .5], [.36, NH - .95], [.38, NH - .84], [.36, NH - .8], [.42, NH - .7], [.62, NH - .2], [.7, NH]]), col = surface((u, v, p) => { const a = -u * Math.PI * 2, q = stalk(v), r = q.x * (.86 + .17 * Math.abs(Math.cos(a * 4)) ** .8) ; p.set(Math.cos(a) * r, q.y, Math.sin(a) * r); }, 160, 70, true);
  { const u = col.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * .55, u.getY(i) * .75); }
  for (const s of [-1, 1]) { put(col, plain, s * (NW + .95), sill, .22); slab(1.5, .3, 1.5, s * (NW + .95), sill - .19, .15); slab(1.15, .3, 1.15, s * (NW + .95), sill + NH + .15, .2); }
  const cw = NW + 1.9; slab(cw * 2, .55, .95, 0, sill + NH + .57, .32); put(surface((u, v, p) => { const e = v ** 2.1; p.set((u - .5) * 2 * (cw + .5 * e), sill + NH + .86 + v * 1.15, .74 + .62 * e + .035 * Math.abs(Math.sin(u * 60 * Math.PI))); }, 720, 24), plain); slab(cw * 2 + 1, .22, 1.4, 0, sill + NH + 2.1, .66);
  const floor = put(new T.PlaneGeometry(half * 2, 40).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x17120d, roughness: .6, envMapIntensity: .15 }), 0, -6, 18);
  // the lines of the bracket: a dark groove with old bronze in it
  const segs = [], leg = (l, i) => { const a = V(X(l, i), Y(l) + PH / 2), b = V(X(l + 1, i >> 1), Y(l + 1) - PH / 2), m = Y(l) + H / 2; return [a, V(a.x, m), V(b.x, m), b]; };
  for (let l = 0; l < n; l++) for (let i = 0; i < 2 ** (n - l); i++) { const p = leg(l, i); segs.push([p[0], p[1]], [p[1], p[2]]); if (!(i % 2)) segs.push([p[2], p[3]]); }
  const old = new T.MeshStandardMaterial({ color: 0x5b4226, metalness: 1, roughness: .5, envMapIntensity: .9 }), bars = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), old, segs.length), groove = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0x030201 }), segs.length), mm = new T.Matrix4();
  segs.forEach(([a, b], i) => { const w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y), c = a.clone().add(b).multiplyScalar(.5); bars.setMatrixAt(i, mm.makeScale(w + .07, h + .07, .05).setPosition(c.x, c.y, .012)); groove.setMatrixAt(i, mm.makeScale(w + .14, h + .14, .012).setPosition(c.x, c.y, .003)); }); bars.receiveShadow = true; bars.frustumCulled = groove.frustumCulled = false; scene.add(bars, groove);
  // every place has its frame, also when nobody is in it yet
  const places = []; for (let l = 0; l <= n; l++) for (let i = 0; i < 2 ** (n - l); i++) places.push([X(l, i), Y(l)]);
  const rimmed = new T.InstancedMesh(plate(PW + .12, PH + .12, .052, .09, .01), old, places.length), empty = new T.InstancedMesh(plate(PW + .03, PH + .03, .054, .07, .002), new T.MeshStandardMaterial({ color: 0x0b0806, roughness: 1 }), places.length); places.forEach(([x, y], i) => { mm.makeTranslation(x, y, 0); rimmed.setMatrixAt(i, mm); empty.setMatrixAt(i, mm); }); rimmed.receiveShadow = empty.receiveShadow = true; rimmed.frustumCulled = empty.frustumCulled = false; scene.add(rimmed, empty);
  // molten gold: it is drawn up to p metres, white hot at the front, then it cools
  const pour = (pts, wide = .085, cold = 0) => { let len = 0; const pos = [], along = [], nor = [], idx = []; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], L = a.distanceTo(b), t = b.clone().sub(a).normalize(), s = V(-t.y, t.x).multiplyScalar(wide / 2), e = t.clone().multiplyScalar(wide / 2), k = pos.length / 3; for (const [q, o, u] of [[a, -1, -wide / 2], [b, 1, L + wide / 2]]) for (const [side, z] of [[-1, .02], [-.6, .062], [.6, .062], [1, .02]]) { const w = q.clone().addScaledVector(e, o).addScaledVector(s, side); pos.push(w.x, w.y, z); along.push(len + u); const m = V(s.x * side, s.y * side).normalize().multiplyScalar(Math.abs(side) > .9 ? .9 : .25); nor.push(m.x, m.y, 1); } for (let j = 0; j < 3; j++) idx.push(k + j, k + j + 1, k + 4 + j, k + j + 1, k + 5 + j, k + 4 + j); len += L; }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); g.setAttribute("along", new T.Float32BufferAttribute(along, 1)); g.setIndex(idx); const p = { value: 0 }, warm = { value: 1 }, m = new T.MeshStandardMaterial({ color: cold ? 0xdfe4ea : 0xffa42a, metalness: 1, roughness: .34, envMapIntensity: cold ? 1 : .8, side: T.DoubleSide });
    m.onBeforeCompile = s => { s.uniforms.pp = p; s.uniforms.warm = warm; s.vertexShader = "attribute float along;varying float al;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nal=along;"); s.fragmentShader = "uniform float pp,warm;varying float al;\n" + s.fragmentShader.replace("#include <emissivemap_fragment>", `if(al>pp)discard;float hq=exp(-(pp-al)*3.)*warm*warm;totalEmissiveRadiance+=warm*(${cold ? "vec3(.5,.56,.66)*.5+vec3(3.,3.4,4.)*hq" : "vec3(1.,.44,.04)*.4+vec3(15.,6.2,1.1)*hq"});`); };
    const o = new T.Mesh(g, m); o.frustumCulled = false; scene.add(o); return { p, warm, len, mesh: o }; };
  // name plates
  const shape = plate(PW, PH, .1, .07), pin = new T.CylinderGeometry(.034, .034, .03, 16).rotateX(Math.PI / 2), bronze = new T.MeshStandardMaterial({ color: 0x4b3a28, metalness: 1, roughness: .46, envMapIntensity: 1.1 }), mine = S.gold.clone(); mine.roughness = .3; mine.envMapIntensity = 1.3;
  function nameplate(name, pts, me) {
    const g = new T.Group(), b = new T.Mesh(shape, me ? mine : bronze); b.castShadow = b.receiveShadow = true; g.add(b); const lab = new T.Mesh(new T.PlaneGeometry(PW - .3, PH - .08), new T.MeshStandardMaterial({ transparent: true, metalness: 1, roughness: .8, map: engrave(name, pts, me) }));
    lab.position.z = .103; g.add(lab); for (const s of [-1, 1]) { const q = new T.Mesh(pin, me ? S.gold : old); q.position.set(s * (PW / 2 - .1), 0, .11); g.add(q); } g.lab = lab; scene.add(g); return g;
  }
  const others = {}, at = d.at ?? 0, path = d.path || [], climb = d.kind === "cup" ? 0 : at, key = (l, i) => l + ":" + i;
  d.board.forEach((ms, l) => { if (l > at && d.kind !== "cup") return; ms.forEach((m, j) => [[m.a, m.pa], [m.b, m.pb]].forEach(([u, p], s) => { const i = j * 2 + s; if (!u || i === path[l]) return; const g = nameplate(u, m.b && m.a ? p : null); g.position.set(X(l, i), Y(l), .02); others[key(l, i)] = g; if (d.kind !== "in" && m.win && m.win !== (s ? "b" : "a") && i !== (path[l] ^ 1)) g.lab.material.opacity = .4; })); });
  const mePts = d.kind === "in" || d.kind === "cup" ? null : d.board[at][path[at] >> 1][path[at] % 2 ? "pb" : "pa"], me = nameplate(d.me, mePts, true); const rival = l => others[key(l, path[l] ^ 1)];
  // the cup in its niche
  const cup = lotusCup(S.gold); cup.scale.setScalar(1.36); cup.position.set(0, sill + .46, -.75); scene.add(cup);
  // light
  const hand = new T.PointLight(0xffa23a, 0, 14, 1.7); scene.add(hand); const rake = new T.SpotLight(0xffc98a, 0, 60, .62, .9, 1.2); rake.castShadow = true; rake.shadow.mapSize.set(2048, 2048); rake.shadow.bias = -.0004; rake.shadow.normalBias = .03; rake.shadow.camera.near = 2; rake.shadow.camera.far = 40; scene.add(rake, rake.target);
  const beam = new T.SpotLight(0xffd595, 0, 26, .3, .7, 1); beam.position.set(0, sill + 10.5, 7.5); beam.target.position.set(0, sill + 1.4, -.75); beam.castShadow = true; beam.shadow.mapSize.set(2048, 2048); beam.shadow.bias = -.0003; beam.shadow.normalBias = .02; scene.add(beam, beam.target); const back = new T.PointLight(0xff8a2a, 0, 7, 1.6); back.position.set(0, sill + 1.7, -1.75); scene.add(back); const rim = new T.PointLight(0x9db8ff, 0, 9, 1.6); rim.position.set(-1.5, sill + 3.9, .2); scene.add(rim);
  const shaft = new T.Mesh(new T.CylinderGeometry(.5, 2.1, 9.5, 64, 1, true).translate(0, -4.75, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { k: { value: 0 }, t: { value: 0 } }, vertexShader: "varying vec3 n,e,w;varying vec2 u;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-p.xyz);w=position;gl_Position=projectionMatrix*p;}", fragmentShader: "uniform float k,t;varying vec3 n,e,w;varying vec2 u;void main(){float f=pow(abs(dot(n,e)),2.4);float s=.75+.25*sin(w.x*5.+t*.3)*sin(w.x*11.-t*.2);gl_FragColor=vec4(vec3(1.,.74,.38)*k*f*s*smoothstep(0.,.35,u.y)*(.35+.65*u.y),1.);}" })); shaft.position.copy(beam.position).setZ(4.2); shaft.position.y = sill + 9.2; shaft.lookAt(0, sill + .3, -.75); shaft.rotateX(-Math.PI / 2); scene.add(shaft);
  // the Master's sun, behind the cup
  let sun = null; if (d.sun) { sun = new T.Mesh(new T.CircleGeometry(1.32, 96), new T.MeshBasicMaterial({ color: 0, fog: false })); sun.position.set(0, sill + 2.75, -1.96); scene.add(sun); }
  const motes = dust(S.tall ? 260 : 520, V(6, 5, 4), heat, power); scene.add(motes.mesh);

  /* ---------- the film ---------- */
  // corners are rounded for the plate; the metal itself keeps them
  const way = (l, i) => { const a = V(X(l, i), Y(l)), b = V(X(l + 1, i >> 1), Y(l + 1)), m = Y(l) + H / 2, dx = Math.sign(b.x - a.x), r = .45; const p = new T.CurvePath(); p.add(new T.LineCurve3(a, V(a.x, m - r))); p.add(new T.QuadraticBezierCurve3(V(a.x, m - r), V(a.x, m), V(a.x + dx * r, m))); p.add(new T.LineCurve3(V(a.x + dx * r, m), V(b.x - dx * r, m))); p.add(new T.QuadraticBezierCurve3(V(b.x - dx * r, m), V(b.x, m), V(b.x, m + r))); p.add(new T.LineCurve3(V(b.x, m + r), b)); return p; };
  const story = { in: 1, round: 1, out: 1, final: 1, cup: 1 }[d.kind] && make(); scene.updateMatrixWorld();
  function make() {
    const K = d.kind, win = K === "round" || K === "cup", legs = [], births = [], big = beat(32);
    // when each climb starts and lands: one for a match, all of them for the cup, spread over the three bars of the procession
    if (K === "round") legs.push({ l: at, a: beat(4), b: beat(10) });
    if (K === "cup") for (let k = 0; k < n; k++) { const from = 8, to = 29, st = (to - from) / n; legs.push({ l: k, a: beat(from + st * k + (k ? Math.min(1.4, st * .28) : 0)), b: beat(from + st * (k + 1)) }); }
    if (K === "out" || K === "final") legs.push({ l: at, a: beat(2), b: beat(K === "out" ? 7 : 8), them: true });
    for (const g of legs) { const i = g.them ? path[g.l] ^ 1 : path[g.l]; g.way = way(g.l, i); const p = leg(g.l, i); g.flow = pour(p, .09, g.them); g.plate = g.them ? rival(g.l) : me; if (!g.them) { births.push({ t: g.b, p: V(X(g.l + 1, path[g.l] >> 1), Y(g.l + 1), .15), n: K === "cup" ? 90 : 70, v: 4.2 }); for (let q = 1; q < 14; q++) { const x = g.way.getPoint(q / 14); births.push({ t: mix(g.a, g.b, .5 - Math.sin(Math.asin(1 - 2 * (q / 14)) / 3)), p: V(x.x, x.y - .2, .1), n: 7, v: 1.6, over: .15, up: -.3, life: .6 }); } } }
    // what lies behind you already is gold
    const past = []; if (K === "round" || K === "final" || K === "out") for (let l = 0; l < at; l++) { const f = pour(leg(l, path[l]), .09); f.p.value = 99; f.warm.value = K === "round" ? .6 : .9; past.push(f); }
    const frame = K === "cup" ? [-1, 1].map(s => pour([V(s * PW / 2, top), V(s * (NW + 2.05), top), V(s * (NW + 2.05), sill + NH + .55), V(0, sill + NH + .55)], .1)) : []; frame.forEach(f => { f.mesh.position.z = .03; f.mesh.scale.z = 1; });
    if (K === "cup") for (const s of [-1, 1]) for (let q = 0; q < 5; q++) births.push({ t: big + q * .05, p: V(s * (NW - .1), sill + .1 + q * .2, .4), n: 60, v: 4.6, up: 5.2, over: .5, life: 1.6 });
    if (K === "in") births.push({ t: beat(4), p: V(X(0, path[0]), 0, .15), n: 46, v: 2.8 });
    const up = K === "in" ? pour(leg(0, path[0]), .09) : null, fire = sparks(births); scene.add(fire.mesh); const home = V(X(climb, path[climb]), Y(climb)), P = V(0, 0), Q = V(0, 0), E = V(0, 0), A = V(0, 0);
    const spot = t => { P.copy(home); let lift = 0, lean = 0; for (const g of legs) { if (g.them) continue; if (t >= g.b) P.copy(g.way.getPoint(1)); else if (t > g.a) { const k = soft(span(t, g.a, g.b)); P.copy(g.way.getPoint(k)); lift = Math.sin(Math.PI * clamp(k * 1.02)) ** .5; const x = g.way.getPoint(Math.min(1, k + .02)).x - P.x; lean = -x * 1.6; } } return { lift, lean }; };
    const shake = t => legs.reduce((s, g) => s + (!g.them && t > g.b ? Math.exp(-(t - g.b) * 7) : 0), 0) + (K === "cup" && t > big ? 1.6 * Math.exp(-(t - big) * 4) : 0) + (K === "in" && t > beat(4) ? .5 * Math.exp(-(t - beat(4)) * 8) : 0);
    const wide = () => S.tall ? 2 : 1, card = { in: beat(5), round: beat(10.6), cup: beat(36), out: beat(8.5), final: beat(12) }[K];
    return { card, len: { in: 7.5, round: 8.5, cup: 24, out: 9.5, final: 12.5 }[K], film(t) {
      const m = spot(t), sh = shake(t), low = K === "out" || K === "final", dim = low ? 1 - .6 * soft(span(t, beat(1), beat(4))) * (1 - .7 * soft(span(t, card - 1, card + 1.2))) : 1; let hot = 0;
      me.position.set(P.x, P.y, .02 + m.lift * .34); me.rotation.set(m.lift * -.16, m.lift * m.lean * .8, m.lift * m.lean * .35);
      if (K === "in") { const a = clamp(t / beat(4)), k = a ** 2.4, z = (1 - k) * 4.2; me.position.set(P.x + (1 - k) * .5, P.y + (1 - k) * .9, .02 + z); me.rotation.set((1 - k) * -1.5, (1 - k) * 1.1, (1 - k) * .4); up.p.value = up.len * .62 * out3(span(t, beat(4), beat(11))) - .1; hot = t > beat(4) ? Math.exp(-(t - beat(4)) * 2.2) : 0; }
      for (const g of legs) { const k = soft(span(t, g.a, g.b)); g.flow.p.value = t < g.a ? -1 : k * g.flow.len + .05; if (g.them) { g.plate.position.copy(g.way.getPoint(k)).setZ(.02 + .3 * Math.sin(Math.PI * k) ** .6); if (t > g.a) hot = 0; } else { hot = Math.max(hot, t > g.a ? t < g.b ? 1 : Math.exp(-(t - g.b) * 1.4) : 0); g.flow.warm.value = t < g.b ? 1 : mix(.3, 1, Math.exp(-(t - g.b) * 1.5)); const r = rival(g.l); if (r) { // one pin gives way, the plate swings on the other, then it falls
        const f = t - g.a + (K === "round" ? .72 : .85), sx = path[g.l] % 2 ? 1 : -1; if (f > 0) { const sw = Math.min(f, .72), an = 1.25 * (1 - Math.exp(-sw * 3) * Math.cos(sw * 7)), fall = Math.max(0, f - .72), R = PW / 2 - .1, bx = X(g.l, path[g.l] ^ 1) + R * sx; r.position.set(bx - R * sx * Math.cos(an), Y(g.l) - R * Math.sin(an) - 5.2 * fall * fall, .06 + fall * 1.1); r.rotation.set(fall * 1.6, fall * .9, sx * an + fall * 1.3 * sx); r.visible = fall < 1.6; r.lab.material.opacity = 1 - .5 * clamp(f); } else { r.position.set(X(g.l, path[g.l] ^ 1), Y(g.l), .02); r.rotation.set(0, 0, 0); r.visible = true; } } } }
      frame.forEach(f => { f.p.value = t < beat(29) ? -1 : f.len * soft(span(t, beat(29), big)) + .05; f.warm.value = t < big ? 1 : .36 + .7 * Math.exp(-(t - big) * 1.2); });
      // the camera: low, close to the plate and looking up; for the cup it rises in front of the niche and turns slowly around it
      const lit = K === "cup" ? t >= big ? 1 : 0 : 0, w = wide(), sway = Math.sin(t * .35) * .35;
      Q.set(mix(P.x, X(climb, path[climb]), 0), P.y, 0); A.copy(Q); E.set(Q.x + sway * .8, Q.y - 1.25, 6.4 * w);
      if (K === "in") { const k = soft(span(t, 0, 6)); E.set(Q.x - 1.3 + k * 1.1, Q.y - .7 - .35 * k, (3.6 + 2.5 * k) * w); A.y += .1 + .85 * k; }
      if (K === "round" || low) { const mid = (X(at, path[at]) + X(at, path[at] ^ 1)) / 2, k = 1 - (low ? soft(span(t, card - 1.5, card + .6)) : soft(span(t, beat(4), beat(7)))); E.x = mix(E.x, mid + (P.x - mid) * .1, k); A.x = mix(A.x, mid, k); E.z = mix(5.7, S.tall ? 12 : at ? 8 : 6.6, k) * w; A.y += .22 * (1 - k); }
      if (K === "cup") { const a = soft(span(t, 0, beat(8))), k = span(t, beat(8), beat(29)); E.set(P.x + mix(-1.5, .7 * Math.sin(k * 5), a), P.y + mix(-.35, -1.6, a), S.tall ? mix(mix(6.5, 15, a), 11, soft(span(t, beat(9), beat(13)))) : mix(2.7, 6.3, a)); A.y += mix(0, .75, a); { const side = (path[0] % 2 ? -1 : 1) * (S.tall ? 1.3 * a : 1.3) * (1 - soft(span(t, beat(8.5), beat(11)))) * (rival(0) ? 1 : .3); A.x += side; E.x += side * a; }
        const c = soft(span(t, beat(26.5), beat(32.5))), o = -.42 + .1 * (t - big) * .55 + (S.tall ? .2 : 0), far = soft(span(t, big + .4, big + 9)), R = mix(7.8, 12.6, far) * (S.tall ? 1.3 : 1), ty = sill + mix(1.3, 2.35, far); E.lerp(cam0.set(Math.sin(o) * R, ty - .9 + .6 * soft(span(t, big, big + 8)), -.75 + Math.cos(o) * R), c); A.lerp(aim.set(0, ty, -.75), c); }
      if (K === "final") { const k = soft(span(t, beat(3), beat(8))) * (1 - soft(span(t, card - 1.5, card + .6))); A.y += 3.5 * k; E.y += .9 * k; E.z += 2.6 * k; } if (K === "out") A.y += .9 * soft(span(t, beat(3), beat(7))) * (1 - soft(span(t, card - 1.5, card + .6)));
      E.x += (rnd(Math.floor(t * 50)) - .5) * .05 * sh; E.y += (rnd(Math.floor(t * 50) + 9) - .5) * .06 * sh; cam.position.copy(E); look.copy(A);
      // light: the gold itself lights the stone
      hand.position.set(P.x, P.y - .62, .8); hand.intensity = (low ? 5 * dim : 3 + 11 * hot) * (K === "cup" ? soft(t / 1.6) * (1 - .75 * lit * soft(span(t, big, big + 1))) : 1); hand.color.setHex(0xffa23a);
      heat.value.copy(K === "cup" && t > beat(30) ? aim.set(0, sill + 2, .6) : hand.position); power.value = (.35 + hot * .7 + lit * 1.6) * dim; motes.at(t, A, S.r.domElement.height); fire.at(t);
      rake.position.set(A.x - 9, A.y + 9, 7.5); rake.target.position.set(A.x + 1, A.y - .5, 0); rake.intensity = (K === "cup" ? mix(16, 62, soft(span(t, beat(4), beat(9)))) * (1 - .72 * soft(span(t, beat(27), beat(30)))) : low ? mix(60, 34, 1 - dim) : 62);
      const z = K === "cup" ? t < big ? .02 + .03 * soft(span(t, beat(27), big)) : 1 : K === "final" ? .3 * soft(span(t, beat(3), beat(7))) : .05; beam.intensity = z * 210; back.intensity = K === "cup" ? (t < big ? 3.2 * soft(span(t, beat(26), beat(30))) : 9) : K === "final" ? 5 : 2; rim.intensity = K === "cup" ? 9 * soft(span(t, beat(26), beat(30))) : 1.5; shaft.material.uniforms.k.value = lit * (.2 + .4 * Math.exp(-(t - big) * 1.3)); shaft.material.uniforms.t.value = t;
      if (sun) { const k = lit * out3((t - big) / 1.2); sun.material.color.setRGB(1.7 * k + .01, .62 * k + .004, .05 * k); sun.position.y = sill + mix(1.2, 2.75, k); }
      cup.rotation.y = .35 + t * .16; fx.flash.value = K === "cup" && t > big ? 1.1 * Math.exp(-(t - big) * 3.6) : 0; fx.dark.value = soft(t / .45) * (low ? mix(1, .86, 1 - dim) : 1);
      // room for the words: the picture moves aside
      const c = soft(span(t, card - .5, card + 1.1)); S.shift = S.tall ? [0, -.36 * c] : [-.29 * c, 0];
    } };
  }
  return story;
}
