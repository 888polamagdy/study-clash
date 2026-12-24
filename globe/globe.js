// The Earth on the Travel tab: NASA's day, night and cloud pictures, lit by the real sun, with your route and your plane on it.
// Drag to turn it, scroll to come closer. It only draws while the tab is open. Without WebGL the page shows a still picture instead.
import * as T from "./three.module.min.js";
const V = (lat, lon, R = 1) => { const a = lat * Math.PI / 180, o = lon * Math.PI / 180; return new T.Vector3(R * Math.cos(a) * Math.cos(o), R * Math.sin(a), -R * Math.cos(a) * Math.sin(o)); };
const here = import.meta.url.replace(/[^/]*$/, "");
const VS = `varying vec3 n,p;varying vec2 u;void main(){u=uv;n=normalize(position);vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const GROUND = `uniform sampler2D D,N,C;uniform vec3 sun,eye;uniform float drift,pale;varying vec3 n,p;varying vec2 u;
void main(){vec3 e=normalize(eye-p);float s=mix(dot(n,sun),.45+.55*dot(n,e),pale),day=smoothstep(-.12,.22,s);
 vec3 d=texture2D(D,u).rgb;float sea=smoothstep(.02,.10,d.b-d.r)*(1.-smoothstep(.25,.5,d.r));
 d=mix(d,d*vec3(.75,.9,1.05),sea);
 float cl=texture2D(C,u+vec2(drift,0.)).r,sh=texture2D(C,u+vec2(drift,0.)+vec2(.0016,-.0012)*sign(s)).r;
 float spec=pow(max(dot(reflect(-sun,n),e),0.),38.)*sea*.55;
 vec3 lit=d*1.35*max(s,0.)*(1.-.45*sh)+spec*vec3(1.,.86,.66);
 lit=mix(lit,vec3(1.02,1.,.98)*(max(s,0.)*.95+.02),cl*.92);
 vec3 dusk=vec3(1.,.42,.16)*smoothstep(-.10,.04,s)*(1.-smoothstep(.04,.22,s))*.20;
 vec3 ni=texture2D(N,u).rgb*2.6*(1.-cl*.75)+d*vec3(.030,.042,.075);
 float rim=pow(1.-max(dot(n,e),0.),3.2);
 vec3 c=mix(ni,lit+dusk*(cl*.8+.25),day)+vec3(.28,.55,1.)*rim*(.75*smoothstep(-.25,.5,s)+.05);
 c=mix(c,(d*1.75*(.55+.45*s)+cl*vec3(.42))*(1.-.35*rim),pale); // by day: a globe in a bright room, all of it lit
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const AIR = `uniform vec3 sun,eye;varying vec3 n,p;void main(){vec3 e=normalize(eye-p);float a=pow(clamp(dot(-n,e)*3.4,0.,1.),2.6);gl_FragColor=vec4(vec3(.25,.52,1.)*a*(.95*smoothstep(-.35,.45,dot(n,sun))+.03),1.);}`;

export async function createGlobe(host, cities, still) {
  if (!document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true })) throw new Error("no WebGL 2 on a graphics card");
  const r = new T.WebGLRenderer({ antialias: true, powerPreference: "low-power", failIfMajorPerformanceCaveat: true }); // throws without WebGL
  r.setPixelRatio(Math.min(1.5, devicePixelRatio || 1)); host.append(r.domElement);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .1, 100), route = new T.Group(); scene.add(route);
  const load = new T.TextureLoader(), tex = (f, c) => load.loadAsync(here + f).then(t => { t.anisotropy = 8; t.wrapS = T.RepeatWrapping; if (c) t.colorSpace = T.SRGBColorSpace; return t; });
  const [D, N, C] = await Promise.all([tex("earth-day.jpg", 1), tex("earth-night.jpg", 1), tex("earth-cloud.jpg")]);
  const U = { D: { value: D }, N: { value: N }, C: { value: C }, sun: { value: new T.Vector3() }, eye: { value: cam.position }, drift: { value: 0 }, pale: { value: 0 } };
  scene.add(new T.Mesh(new T.SphereGeometry(1, 128, 96), new T.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: GROUND })));
  const air = new T.Mesh(new T.SphereGeometry(1.045, 96, 64), new T.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: AIR, side: T.BackSide, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); scene.add(air);
  const n = 1200, a = new Float32Array(n * 3), k = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const b = Math.pow(Math.random(), 4) * .7 + .1; new T.Vector3().randomDirection().multiplyScalar(40).toArray(a, i * 3); k.set([b, b, b * 1.05], i * 3); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(a, 3)); g.setAttribute("color", new T.BufferAttribute(k, 3));
  const stars = new T.Points(g, new T.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true })); scene.add(stars);

  // Where the sun stands overhead right now
  const sunNow = () => { if (held) return; const d = new Date(), day = (d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5; U.sun.value.copy(V(-23.44 * Math.cos((day + 10) * 2 * Math.PI / 365.25), (12 - d.getUTCHours() - d.getUTCMinutes() / 60) * 15)); };
  const arc = (i, k = i + 1) => {
    const p = V(cities[i][2], cities[i][3]), q = V(cities[k][2], cities[k][3]), w = p.angleTo(q), out = [];
    for (let j = 0; j <= 80; j++) { const t = j / 80; out.push(p.clone().multiplyScalar(Math.sin((1 - t) * w)).add(q.clone().multiplyScalar(Math.sin(t * w))).divideScalar(Math.sin(w)).normalize().multiplyScalar(1.004 + Math.sin(Math.PI * t) * w * .10)); }
    return out;
  };
  const PLANE = new T.Shape([[0, .034], [.004, .026], [.004, .01], [.032, -.006], [.032, -.011], [.004, -.004], [.003, -.02], [.011, -.027], [.011, -.031], [0, -.028], [-.011, -.031], [-.011, -.027], [-.003, -.02], [-.004, -.004], [-.032, -.011], [-.032, -.006], [-.004, .01], [-.004, .026]].map(x => new T.Vector2(...x)));
  let key = "", spots = [], posed = false;
  let lat = 34, lon = 14, dist = 4.3, vl = 0, on = false, want = null, grab = null, last = 0, dirty = true, held = false, pale = false;
  // at: the city you are in; prog: how far you have flown (null when you aren't flying); to: where; seen: the furthest city you know
  function set(at, prog, to = Math.min(at + 1, cities.length - 1), seen = at) {
    const id = [at + ">" + to, seen, prog === null ? "-" : Math.round(prog * 80)].join(":"); if (id === key) return;
    const moved = key.split(":")[0] !== at + ">" + to; key = id; dirty = true;
    route.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); route.clear();
    const add = (geo, color, o = 1) => { const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color, transparent: o < 1, opacity: o, side: T.DoubleSide })); route.add(m); return m; };
    const tube = (p, R, o) => { if (p.length < 2) return; const c = new T.CatmullRomCurve3(p); if (pale) add(new T.TubeGeometry(c, 80, R * 2.1, 6), 0x15140f, o < 1 ? o * .8 : 1).renderOrder = 1; const m = add(new T.TubeGeometry(c, 80, R * (pale ? 1.25 : 1), 6), 0xffd60a, pale ? 1 : o); if (pale) { m.material.depthTest = true; m.material.polygonOffset = true; m.material.polygonOffsetFactor = -8; m.material.polygonOffsetUnits = -8; m.renderOrder = 2; } };
    cities.slice(0, -1).forEach((_, i) => {
      if (prog !== null && Math.min(at, to) === i && Math.max(at, to) === i + 1) return;
      const p = arc(i); i < seen ? tube(p, .0024, 1) : tube(p, i === seen ? .0016 : .0012, i === seen ? .6 : .28);
    });
    if (prog !== null) {
      const p = arc(at, to), j = Math.max(1, Math.min(79, Math.round(prog * 80))); if (j) tube(p.slice(0, j + 1), .0030, 1); tube(p.slice(j), .0016, .6);
      const m = add(new T.ShapeGeometry(PLANE), 0xffffff), y = p[j + 1].clone().sub(p[j - 1]).normalize(), z = p[j].clone().normalize(), x = y.clone().cross(z).normalize();
      m.matrixAutoUpdate = false; const s = Math.min(1, .3 + p[0].angleTo(p[80]) * 3); m.matrix.makeBasis(x.multiplyScalar(s), y.multiplyScalar(s), z).setPosition(p[j].clone().multiplyScalar(1.006));
    }
    const near = at !== to && V(cities[at][2], cities[at][3]).angleTo(V(cities[to][2], cities[to][3])) < .1 ? .55 : 1;
    cities.forEach((c, i) => { if (i === at && prog !== null) return; const p = V(c[2], c[3], 1.003), m = add(i <= seen ? new T.CircleGeometry(.0095, 28) : new T.RingGeometry(.007, .0105, 28), i <= seen ? 0xffd60a : 0xffffff); m.scale.setScalar(near); m.position.copy(p); m.lookAt(p.clone().multiplyScalar(2)); });
    spots = cities.map(c => V(c[2], c[3], 1.01));
    if (moved) { const mid = at !== to ? arc(at, to)[40].clone().normalize() : spots[at].clone().normalize(), w = at !== to ? spots[at].angleTo(spots[to]) : .3; want = [Math.asin(mid.y) * 180 / Math.PI * (w < .4 ? 1 : .8), Math.atan2(-mid.z, mid.x) * 180 / Math.PI, w < .1 ? 2 : w < .4 ? 3.2 : 4.3]; if (still.matches || !last) { [lat, lon, dist] = want; want = null; } }
  }
  const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; r.setSize(w, h); cam.aspect = w / h; cam.fov = w < h ? 2 * Math.atan(Math.tan(16 * Math.PI / 180) * h / w * .82) * 180 / Math.PI : 32; cam.updateProjectionMatrix(); dirty = true; };
  const el = r.domElement; el.style.touchAction = "pan-y"; addEventListener("resize", size);
  el.onpointerdown = e => { grab = [e.clientX, e.clientY]; want = null; el.setPointerCapture(e.pointerId); };
  el.onpointermove = e => { if (!grab) return; const s = .055 * (dist - 1); vl = -(e.clientX - grab[0]) * s; lon += vl; lat = Math.max(-80, Math.min(80, lat + (e.clientY - grab[1]) * s)); grab = [e.clientX, e.clientY]; dirty = true; };
  el.onpointerup = el.onpointercancel = () => { grab = null; if (still.matches) vl = 0; };
  el.addEventListener("wheel", e => { e.preventDefault(); want = null; dist = Math.max(1.6, Math.min(5.5, dist * Math.exp(e.deltaY * .0008))); dirty = true; }, { passive: false });
  const api = { frames: 0, set, onframe: null,
    // the light look: a white room instead of space, no stars, no glow of the air
    day(v) { pale = v; U.pale.value = v ? 1 : 0; scene.background = v ? new T.Color(0xefeeea) : null; stars.visible = air.visible = !v; key = ""; dirty = true; },
    // the opening holds the camera and the sun itself, then puts everything away
    view(a, o, d, sunLon, sunLat) { held = true; want = null; [lat, lon, dist] = [a, o, d]; cam.near = .01; cam.updateProjectionMatrix(); U.sun.value.copy(V(sunLat, sunLon)); dirty = true; },
    // The opening's flight around the world and home. legs: pairs of cities; stops: when each one is reached. The camera flies behind the
    // plane with the sunrise on the horizon ahead, the line is drawn behind it, and over the last city it looks straight down again.
    film(legs, stops) {
      held = true; want = null; key = "film"; cam.near = .01; cam.updateProjectionMatrix(); route.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); route.clear();
      const add = (geo, color, o, glow) => { const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color, transparent: true, opacity: o, side: T.DoubleSide, depthWrite: !glow, blending: glow ? T.AdditiveBlending : T.NormalBlending })); route.add(m); return m; };
      const ways = legs.map(([a, b]) => { const c = new T.CatmullRomCurve3(arc(a, b)), tube = (R, k, o, glow) => { const m = add(new T.TubeGeometry(c, 160, R, k), glow ? 0xff9d1a : 0xffd60a, o, glow); m.renderOrder = glow ? 0 : 1; /* the line itself stays pure gold, on top of its glow */ m.geometry.setDrawRange(0, 0); m.full = m.geometry.index.count; m.ring = k * 6; return m; }; return { c, parts: [tube(.0020, 8, 1), ...[[.0035, .16], [.0055, .09], [.008, .05], [.011, .03], [.015, .018]].map(([R, o]) => tube(R, 12, o, 1))] }; });
      spots = cities.map(c => V(c[2], c[3], 1.01)); const plane = add(new T.ShapeGeometry(PLANE), 0xffffff, 1), halo = [[.05, .10], [.026, .2]].map(([R, o]) => add(new T.CircleGeometry(R, 40), 0xffdf80, o, 1)); plane.matrixAutoUpdate = false; plane.renderOrder = 2;
      const from = ways[0].c.getPoint(0).normalize(), north = d => new T.Vector3(0, 1, 0).addScaledVector(d, -d.y).normalize(), mix = (a, b, k) => a.clone().lerp(b, k), soft = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
      const dir = from.clone(), head = north(from), end = stops.at(-1);
      // s: where on the journey; rise: 0 the Sun is behind the Earth, 1 it has come up; d: the dive, 0 to 1; dt: milliseconds since the last picture
      return (s, rise, d, dt) => {
        s = Math.max(0, Math.min(end, s)); let i = 0; while (i < legs.length - 1 && s >= stops[i + 1]) i++; const u = Math.min(.9999, (s - stops[i]) / (stops[i + 1] - stops[i]));
        ways.forEach((w, k) => w.parts.forEach(m => m.geometry.setDrawRange(0, k < i ? m.full : k > i ? 0 : Math.floor(m.full * u / m.ring) * m.ring)));
        const p = ways[i].c.getPointAt(u), y = ways[i].c.getTangentAt(u), z = p.clone().normalize(); y.addScaledVector(z, -y.dot(z)).normalize(); const x = y.clone().cross(z);
        const small = .55 + .45 * soft((end - 3 - s) / 4), show = soft(rise * 1.6) * (1 - soft(d * 3)); plane.matrix.makeBasis(x.multiplyScalar(small * 1.25), y.clone().multiplyScalar(small * 1.25), z).setPosition(p.clone().multiplyScalar(1.004)); plane.material.opacity = show;
        halo.forEach((h, k) => { h.position.copy(p).multiplyScalar(1.002); h.lookAt(p.clone().multiplyScalar(2)); h.scale.setScalar(small); h.material.opacity = [.1, .2][k] * show; });
        const f = 1 - Math.exp(-dt / 330); dir.lerp(z, f).normalize(); head.lerp(y, 1 - Math.exp(-dt / 620)); head.addScaledVector(dir, -head.dot(dir)); if (head.lengthSq() < .01) head.copy(north(dir)); head.normalize();
        const chase = soft(s / (stops[1] * .55)) * (1 - soft((s - stops[2] - 1) / (end - stops[2] - 2))), up = mix(north(dir), head, chase).normalize(), far = 5.6 + (2.2 - 5.6) * chase + (chase < 1 && s > stops[2] ? (2.75 - 5.6) * (1 - chase) : 0);
        const back = .5 * chase, eye = dir.clone().multiplyScalar(Math.cos(back)).addScaledVector(up, -Math.sin(back)).normalize(), home = 1.07 + (far - 1.07) * (1 - d * d * d), right = up.clone().cross(eye).normalize();
        cam.position.copy(eye).multiplyScalar(home); cam.up.copy(up); cam.lookAt(dir.clone().multiplyScalar(.86 * chase));
        const day = eye.clone().multiplyScalar(-.42).addScaledVector(up, .35 + .55 * chase).addScaledVector(right, .8 - .5 * chase).normalize(); U.sun.value.copy(mix(eye.clone().negate(), day, rise).normalize());
        posed = true; dirty = true;
      };
    },
    end() { on = false; clearInterval(minute); removeEventListener("resize", size); [D, N, C].forEach(t => t.dispose()); r.dispose(); r.forceContextLoss(); el.remove(); },
    show(v) { if (v === on) return; on = v; if (on) { sunNow(); size(); requestAnimationFrame(loop); } },
    // where a city is on the page, or null when it is behind the Earth
    spot(i) { const p = spots[i]; if (!p || p.clone().normalize().dot(cam.position.clone().sub(p).normalize()) < .12) return null; const q = p.clone().project(cam); return [(q.x + 1) / 2 * host.clientWidth, (1 - q.y) / 2 * host.clientHeight]; } };
  function loop(t) {
    if (!on) return; requestAnimationFrame(loop); if (document.hidden) return;
    const dt = Math.min(60, t - last || 16); last = t;
    if (want) { const f = 1 - Math.exp(-dt / 420); lat += (want[0] - lat) * f; lon += (((want[1] - lon + 540) % 360) - 180) * f; dist += (want[2] - dist) * f; dirty = true; if (Math.abs(want[1] - lon) + Math.abs(want[0] - lat) < .05) want = null; }
    if (!grab && Math.abs(vl) > .01) { lon += vl; vl *= .94; dirty = true; }
    if (!still.matches) { U.drift.value += dt * 4e-7; dirty = true; }
    if (!dirty) return; dirty = false;
    if (!posed) { cam.position.copy(V(lat, lon, dist)); cam.lookAt(0, 0, 0); } r.render(scene, cam); api.frames++; api.onframe?.();
  }
  const minute = setInterval(() => on && (sunNow(), dirty = true), 60000);
  return api;
}
