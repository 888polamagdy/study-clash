// The room behind the Focus page: a night desk by a rainy window, rendered in Blender (.pm/redesign/looks/blender/desk.py).
// Two pictures of the same room, lamp off and lamp on; the lamp switches on when your timer starts.
// A new scene is one more line in LIST: its name, the two pictures (16:9), and if it has them a black and white picture of
// the rainy glass (white = glass) and the top of a steaming cup. The picker in desktop.js shows itself once there are two.
// air: 1 rain on the glass, 2 snow falling outside, 0 nothing. sea: the water that moves, from its lower to its upper edge (0 to 1,
// counted from the bottom). flame: candles that flicker. film: a short silent loop instead of the drawing.
// idle: how far the lamp is up before the timer starts (dark places need more). bright: how much extra shade the words need, 0 to 1 (check with .pm/redesign/check/contrast.mjs <port> views).
// How the scenes are made: .pm/redesign/scenes/ (render.sh, then finish.py). The rain on the glass is drawn live on top and stands still under "reduce motion". Without WebGL the two pictures stay.
window.Scenes = (() => {
const still = matchMedia("(prefers-reduced-motion: reduce)");
const pics = k => ({ off: `scene/${k}-off.webp`, on: `scene/${k}-on.webp`, glass: `scene/${k}-glass.webp` }), CUP = [.763, .195]; // the cup on the desk by a city window
const LIST = {
  desk: { name: "Night desk", off: "scene/desk-off.webp", on: "scene/desk-on.webp", glass: "scene/desk-glass.webp", cup: CUP, air: 1, bright: .1, idle: .75 }, // cup: from the left and from the bottom, 0 to 1
  cafe: { name: "Café", ...pics("cafe"), cup: [.763, .165], air: 1, bright: .38 },
  library: { name: "Library", ...pics("library"), glass: "", flame: true, bright: .2, idle: .6 },
  beach: { name: "Beach", off: "scene/beach.webp", on: "scene/beach.webp", film: "scene/beach.mp4", bright: .45 },
  cairo: { name: "Cairo", ...pics("cairo"), cup: CUP, bright: .3 },
  alexandria: { name: "Alexandria", ...pics("alexandria"), cup: CUP, sea: [.30, .655], bright: .3 },
  istanbul: { name: "Istanbul", ...pics("istanbul"), cup: CUP, sea: [.30, .612], bright: .52 },
  lisbon: { name: "Lisbon", ...pics("lisbon"), cup: CUP, sea: [.47, .62], bright: .4 },
  kyoto: { name: "Kyoto", ...pics("kyoto"), cup: CUP, air: 1, bright: .2, idle: .7 },
  newyork: { name: "New York", ...pics("newyork"), cup: CUP, air: 2, sea: [.30, .66], bright: .2, idle: .7 },
};
// By day (core/theme.js) every room has its own two pictures with the sun up: the same places, dry, the lamp off until your timer starts.
// Made by .pm/redesign/scenes/day.py. The beach is a picture then, and its sea moves the way the water of the cities does.
const byDay = () => document.documentElement.dataset.look === "light";
const DAYS = { desk: { name: "Sunny desk" }, beach: { glass: "scene/beach-day-sea.webp", film: "", sea: [.24, .682] } };
const view = k => byDay() ? { ...LIST[k], air: 0, flame: false, idle: 0, ...DAYS[k], off: `scene/${k}-day-off.webp`, on: `scene/${k}-day-on.webp` } : LIST[k];
const IDLE = .32; // the lamp turned low while nothing runs
let box, canvas, gl, U, on = false, moving = true, level = IDLE, target = IDLE, from = IDLE, t0 = 0, last = 0, ready = false, imgs = {}, fixed = 7, id = "desk", turn = 0, tex = [], film, begun = false;
const VERT = "attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}";
const FRAG = `precision highp float;varying vec2 v;uniform sampler2D A,B,M;uniform vec2 fit,cup,sea;uniform float t,lamp,air;
float h1(float n){return fract(sin(n*91.345)*47453.5453);}
vec3 h3(vec2 p){vec3 q=vec3(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)),dot(p,vec2(419.2,371.9)));return fract(sin(q)*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h3(i).x,h3(i+vec2(1,0)).x,f.x),mix(h3(i+vec2(0,1)).x,h3(i+vec2(1,1)).x,f.x),f.y);}
float bead(vec2 d,float r){return max(0.,1.-dot(d,d)/(r*r));}
// drops that sit on the glass, slowly growing and drying
float resting(vec2 p,float n){vec2 g=p*n,c=floor(g);vec3 r=h3(c);float life=fract(t*.012+r.z),k=smoothstep(0.,.12,life)*smoothstep(1.,.75,life);
 return bead((g-c-.5-(r.xy-.5)*.55)*vec2(1.,.86),(.09+.17*r.z*r.z)*k+.001)*step(.42,r.x);}
// drops that run down, stop, and run again, leaving beads behind them
float running(vec2 p,float n,float seed){float x=p.x*n,c=floor(x),r=h1(c+seed);float len=1.5,s=t*(.022+.03*r)+r*9.,run=floor(s/len);
 float q=h1(c*3.1+run+seed),y=1.25-mod(s,len)-.05*sin(s*17.+r*6.)*q;float wob=(q-.5)*.5+.10*sin(p.y*21.+q*9.)+.04*sin(p.y*53.);
 vec2 d=vec2(x-c-.5-wob,(p.y-y)*n);float drop=bead(d*vec2(1.,d.y>0.?.62:1.),.17);
 float above=p.y-y,cell=floor(p.y*n*2.6),rr=h1(cell*1.7+c+seed+run);vec2 b=vec2(x-c-.5-wob,(fract(p.y*n*2.6)-.5)/2.6);
 float trail=step(0.,above)*smoothstep(.62,.02,above)*bead(b,.035+.06*rr)*step(.25,rr);return max(drop,trail*.8);}
float water(vec2 p){return max(max(resting(p,34.),resting(p+7.3,19.)*.9),max(running(p,13.,0.),running(p+.37,8.,41.)));}
// snow outside: four layers, the near flakes bigger and faster
float snow(vec2 p){float s=0.;for(int i=0;i<4;i++){float k=float(i),n=26.-k*5.5;vec2 q=p*n+vec2(sin(t*.23+k*2.)*.7+k*3.7,t*(.55+k*.22));vec2 c=floor(q);vec3 r=h3(c+k*17.);vec2 d=q-c-.5-(r.xy-.5)*.7-vec2(sin(t*.9+r.z*6.)*.10,0.);s+=smoothstep(.055+.05*r.z,.0,length(d))*step(.45,r.z)*(.35+k*.13);}return s;}
vec3 room(vec2 u){vec3 a=texture2D(A,u).rgb,b=texture2D(B,u).rgb;return mix(a,b,lamp);}
void main(){vec2 u=(v-.5)*fit+vec2(.5,.5);u.y=clamp(u.y,0.,1.);vec3 c=room(u);
 float m=texture2D(M,u).r;
 // the water moves: far waves small and slow, near ones wider
 if(m>.5&&u.y>sea.x&&u.y<sea.y){float k=(sea.y-u.y)/(sea.y-sea.x),z=.10+k*.90;vec2 w=vec2(noise(vec2(u.x*26./z,u.y*110./z-t*.55))-.5,noise(vec2(u.x*17./z+9.,u.y*78./z+t*.42))-.5)*vec2(.0046,.0040)*z*smoothstep(0.,.05,k);
  float e=(texture2D(M,u+vec2(.007,0.)).r+texture2D(M,u-vec2(.007,0.)).r+texture2D(M,u+vec2(0.,.008)).r+texture2D(M,u-vec2(0.,.008)).r)*.25; // still beside the frame and the desk things
  vec2 q=u+w*smoothstep(.55,1.,e);if(q.y<sea.y)c=room(q);}
 if(air>1.5&&m>.01)c+=vec3(.44,.49,.58)*snow(vec2(u.x*1.7778,u.y))*m;
 if(air>.5&&air<1.5&&m>.01){vec2 p=vec2(u.x*1.7778,u.y);float e=.0011,h=water(p);vec2 n=vec2(water(p+vec2(e,0.))-h,water(p+vec2(0.,e))-h);
  if(h>.002||dot(n,n)>0.){float k=smoothstep(0.,.25,h);vec3 d=room(clamp(u-n*.085,0.,1.));
   float rim=clamp(n.y*2.2,-.5,1.);d=d*(1.02+rim*.55)+vec3(.05,.06,.075)*smoothstep(.55,1.,h);c=mix(c,d,k*m);}}
 // steam from the cup
 vec2 s=(u-cup)/vec2(.030,.20);if(s.y>0.&&s.y<1.){float w=(noise(vec2(s.y*2.2-t*.16,3.))-.5)*1.5*s.y;float a=smoothstep(.55+.4*s.y,0.,abs(s.x-w))*smoothstep(0.,.10,s.y)*smoothstep(1.,.25,s.y);
  a*=.35+.9*noise(vec2(s.x*1.6-w,s.y*4.-t*.42));c+=vec3(1.,.86,.70)*a*(.035+.075*lamp);}
 gl_FragColor=vec4(c,1.);}`;
function shader(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
function texture(i, img) {
  gl.activeTexture(gl.TEXTURE0 + i); if (tex[i]) gl.deleteTexture(tex[i]); gl.bindTexture(gl.TEXTURE_2D, tex[i] = gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
}
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
// Puts a scene's pictures on the page and in the drawing. A slower, older choice never replaces a newer one.
async function dress(next) {
  const s = view(next), my = ++turn, none = document.createElement("canvas"); none.width = none.height = 1;
  const all = await Promise.all([load(s.off), load(s.on), s.glass ? load(s.glass) : none]); if (my !== turn) return;
  canvas.hidden = !ready || !!s.film; box.style.setProperty("--b", s.bright || 0); roll(s);
  id = next; imgs.off.src = s.off; imgs.on.src = s.on;
  if (ready) { all.forEach((x, i) => texture(i, x)); gl.uniform2fv(U.cup, s.cup || [-9, -9]); gl.uniform2fv(U.sea, s.sea || [9, 9]); gl.uniform1f(U.air, s.air || 0); }
  draw();
}
// The beach is a silent loop. Under "reduce motion" its film is never fetched, the picture stays.
function roll(s) {
  if (!s.film || still.matches) { if (film) { film.pause(); film.removeAttribute("src"); film.load(); film.remove(); film = null; } return; }
  film = film || Object.assign(document.createElement("video"), { muted: true, loop: true, playsInline: true, preload: "auto" });
  film.src = s.film; canvas.after(film); film.oncanplay = () => film?.classList.add("ready"); play();
}
function play() { if (!film) return; if (on && moving && !still.matches && !document.hidden) film.play().catch(() => {}); else film.pause(); }
async function start() {
  try {
    gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true }); if (!gl) return;
    const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    U = Object.fromEntries(["A", "B", "M", "fit", "cup", "sea", "air", "t", "lamp"].map(k => [k, gl.getUniformLocation(p, k)]));
    gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1); gl.uniform1i(U.M, 2);
    canvas.addEventListener("webglcontextlost", () => { ready = false; canvas.hidden = true; });
    ready = true; await dress(id); size(); draw();
  } catch (e) { console.warn("The rain can't be drawn here:", e.message || e); }
}
function size() {
  if (!ready) return;
  // Never sharper than needed: at most 1600 wide, so ordinary laptops keep up.
  const w = innerWidth, h = innerHeight, k = Math.min(devicePixelRatio || 1, 1600 / w);
  canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); gl.viewport(0, 0, canvas.width, canvas.height);
  const a = w / h, b = 16 / 9; gl.uniform2f(U.fit, a < b ? a / b : 1, a < b ? 1 : b / a);
}
function draw() {
  if (imgs.on) imgs.on.style.opacity = level;
  const s = view(id); if (!ready || s.film) return;
  const f = s.flame ? 1 - level * .07 * (1 + Math.sin(fixed * 7.3) * .5 + Math.sin(fixed * 12.7 + 1) * .3 + Math.sin(fixed * 3.1) * .2) : 1;
  gl.uniform1f(U.t, fixed); gl.uniform1f(U.lamp, level * f); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
// A real lamp doesn't fade in: it catches, drops, and holds.
function lampAt(ms) {
  if (still.matches || ms > 420) return target;
  if (target < from) return target + (from - target) * Math.max(0, 1 - ms / 160);
  return ms < 60 ? from + (target - from) * .85 : ms < 130 ? from + (target - from) * .30 : ms < 420 ? target * (.88 + .12 * (ms - 130) / 290) : target;
}
function loop(now) {
  requestAnimationFrame(loop);
  if (!on || document.hidden || now - last < 32) return;
  const dt = Math.min(100, now - last); last = now;
  const l = lampAt(now - t0), changed = l !== level;
  level = l;
  const rain = moving && !still.matches; if (rain) fixed += dt / 1000;
  if (rain || changed) draw();
}
function begin() {
  begun = true;
  for (const k of ["off", "on"]) imgs[k].src = view(id)[k];
  box.style.setProperty("--b", LIST[id].bright || 0); start(); if (view(id).film) dress(id).catch(() => {});
}
document.addEventListener("visibilitychange", play);
let lit = null; // what show() was last asked for
addEventListener("look", () => { if (begun) dress(id).catch(() => {}); target = aim(lit); level = target; t0 = 0; });
still.addEventListener?.("change", () => { if (begun) { roll(view(id)); draw(); } }); // the setting can change while the page is open
const aim = light => light === null ? view(id).idle ?? IDLE : light;
return {
  get list() { return Object.keys(LIST).map(k => [k, view(k).name]); }, get name() { return view(id).name; },
  get id() { return id; },
  pick(next) { if (!LIST[next] || next === id) return; if (begun) return dress(next).catch(() => {}); id = next; },
  mount(el, first) {
    if (LIST[first]) id = first;
    box = el; for (const k of ["off", "on"]) { const i = imgs[k] = new Image(); i.alt = ""; el.append(i); }
    canvas = document.createElement("canvas"); canvas.id = "sceneCanvas"; canvas.hidden = true; el.append(canvas);
    const shade = document.createElement("div"); shade.className = "shade"; el.append(shade);
    draw(); addEventListener("resize", () => { size(); draw(); }); requestAnimationFrame(loop);
  },
  // Nothing is downloaded until the room is shown for the first time, so with the room switched off it costs nothing.
  // visible: is the room on screen; light: 1 lit, 0 off, null low; rain: may it move
  show(visible, light, rain) {
    if (visible && !begun) begin();
    lit = light; const next = aim(light);
    if (next !== target) { from = level; target = next; t0 = performance.now(); }
    if (moving !== rain || on !== visible) { moving = rain; on = visible; play(); }
  }
};
})();
