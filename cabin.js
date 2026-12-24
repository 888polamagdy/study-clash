// Focus while your flight is in the air: the plane window. The cabin is rendered in Blender, one picture per light
// (.pm/redesign/looks/blender/cabin.py; the wall by day: LIGHT=fill EXP=3.74). The sky and the 3D clouds are drawn live, and their light colours the window frame.
// The flight goes from a golden evening to lavender, blue, night, and down over the city lights as your minutes add up.
// Under "reduce motion" one still view is drawn. Without WebGL 2 a picture of it stays.
window.Cabin = (() => {
const still = matchMedia("(prefers-reduced-motion: reduce)");
const WIN = [.385, .45, .23, .48]; // the window's place in the picture: left, bottom, width, height
let box, all, canvas, gl, P = {}, T = {}, on = false, light = .3, level = .3, prog = 0, shown = -1, speed = .3, moving = true, pos = 0, last = 0, dirty = true, begun = false, ready = false;
const HEAD = "#version 300 es\nprecision highp float;precision highp sampler3D;in vec2 v;out vec4 o;\n";
const HASH = `vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}float h1(vec3 p){return h3(p).x;}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
// a block of cloud noise that repeats without a seam: soft masses in red, small billows in green and blue
const NOISE = HEAD + HASH + `uniform float z;
float worley(vec3 p,float n){p*=n;vec3 c=floor(p);float d=1.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int k=-1;k<2;k++){vec3 g=c+vec3(x,y,k),q=g+h3(mod(g,n)+n)-p;d=min(d,dot(q,q));}return 1.-sqrt(d);}
vec3 gr(vec3 p,float n){return h3(mod(p,n)+17.)*2.-1.;}
float perlin(vec3 p,float n){p*=n;vec3 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);
#define G(a) dot(gr(i+a,n),f-a)
return mix(mix(mix(G(vec3(0)),G(vec3(1,0,0)),u.x),mix(G(vec3(0,1,0)),G(vec3(1,1,0)),u.x),u.y),mix(mix(G(vec3(0,0,1)),G(vec3(1,0,1)),u.x),mix(G(vec3(0,1,1)),G(vec3(1,1,1)),u.x),u.y),u.z);}
void main(){vec3 p=vec3(v,z);float f=perlin(p,4.)+perlin(p,8.)*.5+perlin(p,16.)*.25;f=clamp(f*.55+.5,0.,1.);
 float w=worley(p,4.)*.625+worley(p,8.)*.25+worley(p,16.)*.125;o=vec4(clamp((f-(w-1.)*.0)*.45+w*.62-.05,0.,1.),worley(p,6.)*.6+worley(p,12.)*.4,worley(p,14.)*.6+worley(p,24.)*.4,f);}`;
const SKY = HEAD + HASH + `uniform sampler3D N;uniform float pos,t,H,G,night,star;uniform vec3 top,hor,sunc,amb,sd,glow;const float TH=1.55;
vec3 sky(vec3 d){float e=max(d.y,0.);vec3 c=mix(hor,top,1.-exp(-e*6.5));float a=pow(max(dot(normalize(vec3(d.x,.0,d.z)),normalize(vec3(sd.x,.0,sd.z)))*.5+.5,0.),24.);return c+glow*exp(-e*11.)*(.35+.65*a);}
float dens(vec3 p,bool fine){float h=(p.y+H+TH)/TH;if(h<0.||h>1.)return 0.;vec3 q=vec3(p.x+pos,p.y,p.z);
 float c=texture(N,vec3(q.xz/31.,.3).xzy).r*.62+texture(N,vec3(q.z/13.,.7,q.x/13.)).r*.38,tall=mix(.30,1.,smoothstep(.42,.66,c));
 float s=texture(N,q/vec3(5.2,4.6,5.2)).r,shape=smoothstep(0.,.12,h)*(1.-smoothstep(tall*.45,tall,h)),d=s-(1.-shape*.62-.17*smoothstep(.36,.62,c));
 if(d<=-.05)return 0.;
 if(fine){vec4 k=texture(N,q/1.75+.13);float w=k.g*.62+k.b*.38;d-=(1.-w)*.17;d-=(1.-texture(N,q/.62).b)*.055;}else d-=.10;
 return clamp(d*5.5,0.,1.);}
float hg(float c,float g){return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.25;}
void main(){vec3 d=normalize(vec3((v.x-.5)*.25,(v.y-.60)*.295,1.));float e=d.y;vec3 c=sky(d),haze=sky(vec3(d.x,0.,d.z));
 vec2 sg=d.xy*340.,sc=floor(sg);float sr=h1(vec3(sc,5.));if(sr>.965&&e>0.)c+=vec3(.8,.87,1.)*star*smoothstep(.30,.02,length(sg-sc-.5))*(sr-.965)*22.*smoothstep(0.,.05,e)*(.75+.25*sin(t*1.9+sr*900.));
 float far=1e4;
 if(e<-.0015){float k=G/-e;far=k;vec2 g=vec2(d.x*k+pos,d.z*k);float fade=exp(-k*.045);vec3 gc=mix(vec3(.010,.013,.020),amb*.16+vec3(.004,.007,.012),1.-night);
  float town=smoothstep(.46,.70,n3(vec3(g*.13,1.)))*.9+smoothstep(.58,.78,n3(vec3(g*.5,2.)))*.6;
  for(int i=0;i<2;i++){float m=i==0?1.:2.3;vec2 lg=g*vec2(11.,8.)*m,lc=floor(lg);float r=h1(vec3(lc,9.+m));vec2 q=lg-lc-.5-(h3(vec3(lc,3.)).xy-.5)*.6;float soft=.10+.010*k*m;
   float road=smoothstep(.07,0.,abs(fract(g.x*.9+.12*sin(g.y*1.4))-.5))+smoothstep(.07,0.,abs(fract(g.y*.62+.15*sin(g.x*1.1))-.5));
   gc+=mix(vec3(1.,.55,.20),vec3(.82,.9,1.),step(.84,h1(vec3(lc,6.))))*smoothstep(soft+.13,0.,length(q))*step(.70-.6*min(1.,road*town),r)*town*(.45+1.3*road)*night/m*1.6;}
  gc+=vec3(.15,.068,.024)*town*night*.45;c=mix(haze,gc,fade);}
 float a0=-H/e,a1=(-H-TH)/e,n=max(min(a0,a1),0.),x=min(min(max(a0,a1),150.),far);
 if(x>n&&n<150.){float mu=dot(d,sd),ph=mix(hg(mu,.55),hg(mu,-.25),.4)*3.4,Tr=1.,q=n;vec3 acc=vec3(0.);
  bool gap=false;float back=0.,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));q+=j*max(.035,q*.010);
  for(int i=0;i<130;i++){if(q>x||Tr<.015)break;float st=max(.035,q*.0105);vec3 p=d*q;float s=dens(p,q<30.);
   if(s>0.&&gap){q-=back*.72;gap=false;continue;}
   if(s>0.){float u=0.,l=.05;for(int k=0;k<5;k++){u+=dens(p+sd*l,k<2)*l*.9;l*=2.1;}
    float h=(p.y+H+TH)/TH,b=max(exp(-u*7.5),.38*exp(-u*1.6)),oc=1.-.62*dens(p+vec3(0.,.20,0.),false);
    vec3 col=sunc*b*ph*(1.-.55*exp(-s*5.))+amb*(.22+.95*h*h)*oc;
    col=mix(haze,col,exp(-q*.021));float al=1.-exp(-s*st*17.);acc+=Tr*al*col;Tr*=1.-al;q+=st;}
   else{back=st*1.7;q+=back;gap=true;}}
  c=c*Tr+acc;}
 o=vec4(pow(c*.25,vec3(.5)),1.);}`;
const MIX = HEAD + HASH + `uniform sampler2D S,D,L,F,M,W;uniform vec4 win;uniform vec2 map;uniform vec3 day;uniform float lamp,up;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}vec3 sk(vec2 q){vec2 p=.8/vec2(textureSize(S,0));q=clamp(q,.004,.996);vec3 c=texture(S,q).rgb*.36+(texture(S,q+vec2(p.x,p.y*.4)).rgb+texture(S,q+vec2(-p.x,-p.y*.4)).rgb+texture(S,q+vec2(-p.x*.4,p.y)).rgb+texture(S,q+vec2(p.x*.4,-p.y)).rgb)*.16;return c*c*4.;}
void main(){vec2 u=vec2(.5+(v.x-.5)*map.x,1.-(1.-v.y)*map.y),q=(u-win.xy)/win.zw;float m=texture(M,u).r;
 vec3 lc=vec3(1.,.70,.46)*.12*lamp,dl=lin(texture(D,u).rgb),c=dl*day*(.35+.5*smoothstep(.0,.16,dl.g))+lin(texture(L,u).rgb)*lc+mix(lin(texture(F,u).rgb)*(vec3(.030,.036,.050)+day*.006),lin(texture(W,u).rgb)*vec3(1.75,1.70,1.61),up);
 vec2 g=max(abs(q-.5)-vec2(.45,.46),0.)*win.zw*vec2(1.78,1.);c+=day*.011*exp(-length(g)*13.)*(1.-m);
 if(m>.003&&q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec3 w=sk(q);
  // the pane itself: fine scratches, frost creeping in from the lower rim, a faint reflection of the lamp
  vec2 e=(q-.5)*2.;float rim=pow(pow(abs(e.x)/.88,3.4)+pow(abs((e.y+.02))/.90,3.4),1./3.4),ice=n3(vec3(q*vec2(95.,198.),1.))*.45+n3(vec3(q*vec2(260.,540.),4.))*.55;
  float fr=smoothstep(.80,1.02,rim+(ice-.5)*.20-.07*e.y-.085)*.26,sc=smoothstep(.80,.97,n3(vec3((q.x*.8+q.y*.45)*560.,(q.y-q.x*.4)*8.,2.)));
  vec3 air=sk(vec2(.5,.72))*.6+sk(vec2(.5,.35))*.4;w=mix(w,air*(.75+.7*ice),fr);w+=air*sc*.022;
  w+=lin(texture(L,vec2(1.-u.x,u.y-.34)).rgb)*lc*.030;w*=1.-.30*smoothstep(.86,1.02,rim);c=mix(c,w,m);}
 c=1.-exp(-c*1.55);c=pow(c,vec3(1./2.2));c+=(h1(vec3(gl_FragCoord.xy,1.))-.5)/85.;o=vec4(c,1.);}`;
// colours at moments of the flight: [progress, sky above, horizon, glow by the sun, sunlight on the clouds, light from the sky, sun height, light on the frame, night]
const EVENING = [
  [0, [.13, .24, .50], [.62, .47, .42], [.85, .36, .10], [1.75, 1.0, .52], [.30, .36, .55], .13, [4.6, 3.6, 2.7], 0],
  [.30, [.19, .22, .44], [.55, .40, .44], [.62, .27, .12], [1.45, .74, .52], [.33, .32, .50], .07, [3.6, 3.0, 3.1], 0],
  [.52, [.10, .13, .31], [.32, .25, .36], [.34, .12, .07], [.55, .33, .36], [.20, .21, .38], .06, [1.9, 1.75, 2.35], .15],
  [.70, [.018, .032, .090], [.062, .080, .170], [.05, .02, .02], [.16, .20, .34], [.045, .060, .125], .30, [.52, .68, 1.2], .8],
  [.86, [.004, .008, .024], [.016, .026, .058], [0, 0, 0], [.17, .215, .34], [.017, .025, .052], .45, [.26, .37, .70], 1],
  [1, [.004, .007, .020], [.020, .024, .046], [.012, .006, .002], [.10, .12, .18], [.020, .022, .036], .45, [.34, .32, .44], 1]];
// The light look flies by day: a blue morning over white clouds that turns gold on the way down.
const SUNNY = [
  [0, [.11, .27, .62], [.50, .66, .84], [.30, .26, .16], [2.3, 2.1, 1.85], [.46, .58, .80], .55, [3.0, 3.05, 3.1], 0],
  [.65, [.12, .27, .60], [.55, .66, .80], [.42, .32, .16], [2.2, 1.9, 1.55], [.44, .54, .74], .38, [3.1, 3.0, 2.9], 0],
  [1, [.14, .26, .52], [.64, .56, .52], [.70, .36, .12], [1.9, 1.3, .80], [.36, .42, .58], .18, [3.6, 3.1, 2.6], 0]];
const byDay = () => document.documentElement.dataset.look === "light";
const mixAt = p => { const DAY = byDay() ? SUNNY : EVENING; let i = 0; while (i < DAY.length - 2 && p > DAY[i + 1][0]) i++; const a = DAY[i], b = DAY[i + 1], k = Math.max(0, Math.min(1, (p - a[0]) / (b[0] - a[0]))), m = (x, y) => x + (y - x) * k; return a.map((x, n) => Array.isArray(x) ? x.map((y, z) => m(y, b[n][z])) : m(x, b[n])); };
const ease = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const load = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `scene/cabin-${n}.webp`; });
function program(src) {
  const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, "#version 300 es\nin vec2 a;out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}"], [gl.FRAGMENT_SHADER, src]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
  gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const x = gl.getActiveUniform(p, i).name; u[x] = gl.getUniformLocation(p, x); } return { p, u };
}
const par = (kind, wrap, min) => { for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(kind, k, wrap); gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR); };
async function begin() {
  begun = true; const pic = new Image(); const still1 = () => { pic.src = `scene/cabin-still${byDay() ? "-day" : ""}.webp`; dirty = true; }; still1(); addEventListener("look", still1); pic.alt = ""; box.append(pic); canvas = document.createElement("canvas"); canvas.hidden = true; all.append(canvas);
  try {
    gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true }); if (!gl) throw new Error("no WebGL 2");
    canvas.addEventListener("webglcontextlost", () => { ready = false; canvas.hidden = true; });
    const pics = await Promise.all(["day", "lamp", "fill", "mask", "wall"].map(load));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    P.noise = program(NOISE); P.sky = program(SKY); P.mix = program(MIX);
    const Z = 96; T.noise = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, T.noise); gl.texStorage3D(gl.TEXTURE_3D, 7, gl.RGBA8, Z, Z, Z); par(gl.TEXTURE_3D, gl.REPEAT, gl.LINEAR);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, Z, Z); gl.useProgram(P.noise.p);
    for (let i = 0; i < Z; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T.noise, 0, i); gl.uniform1f(P.noise.u.z, (i + .5) / Z); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.deleteFramebuffer(fb); T.fb = gl.createFramebuffer(); T.sky = gl.createTexture();
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    T.pics = pics.map(i => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i); par(gl.TEXTURE_2D, gl.CLAMP_TO_EDGE, gl.LINEAR); return x; });
    ready = true; size(); addEventListener("resize", size); canvas.hidden = false;
  } catch (e) { ready = false; canvas.hidden = true; console.warn("The plane window can't be drawn live here:", e.message || e); }
  requestAnimationFrame(loop);
}
function size() {
  if (!ready) return; dirty = true; const w = all.clientWidth, h = all.clientHeight, fw = box.offsetWidth, fh = box.offsetHeight, k = Math.min(devicePixelRatio || 1, 1920 / w); if (!w || !fw) return; T.map = [w / fw, h / fh]; canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
  const s = Math.min(1.25, 560 / (fw * k * WIN[2])); T.w = Math.round(fw * k * WIN[2] * s); T.h = Math.round(fh * k * WIN[3] * s);
  gl.bindTexture(gl.TEXTURE_2D, T.sky); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, T.w, T.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); par(gl.TEXTURE_2D, gl.CLAMP_TO_EDGE, gl.LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.sky, 0);
}
function draw(now) {
  api.frames++; if (!ready) return; const calm = still.matches || !moving, t = calm ? 0 : now / 1000, up = ease(0, .07, shown) * (1 - ease(.87, .985, shown)), [, top, hor, glow, sunc, amb, el, day, night] = mixAt(shown);
  const az = .16, sd = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  let q = P.sky; gl.useProgram(q.p); gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.viewport(0, 0, T.w, T.h); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, T.noise); gl.uniform1i(q.u.N, 0);
  for (const [k, x] of Object.entries({ pos, t, night, star: ease(.60, .82, shown), H: -2.15 + 3.0 * up, G: .62 + 3.3 * up })) gl.uniform1f(q.u[k], x);
  for (const [k, x] of Object.entries({ top, hor, glow, sunc, amb, sd })) gl.uniform3fv(q.u[k], x);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  q = P.mix; gl.useProgram(q.p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
  [T.sky, ...T.pics].forEach((x, i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(q.u["SDLFMW"[i]], i + 1); });
  gl.uniform4fv(q.u.win, WIN); gl.uniform2fv(q.u.map, T.map); gl.uniform3fv(q.u.day, day); gl.uniform1f(q.u.lamp, level); gl.uniform1f(q.u.up, byDay() ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function loop(now) {
  requestAnimationFrame(loop); if (!on || document.hidden || now - last < 32) return;
  const dt = Math.min(100, now - last) / 1000; last = now; const go = moving && !still.matches;
  const l = still.matches ? light : level + (light - level) * Math.min(1, dt * 5); if (Math.abs(l - level) > .002) { level = l; dirty = true; }
  if (shown < 0 || still.matches) { if (shown !== prog) { shown = prog; dirty = true; } } else if (Math.abs(prog - shown) > 1e-5) { shown += (prog - shown) * Math.min(1, dt * .8); dirty = true; }
  if (go) { speed += ((light === 1 ? 1 : .35) - speed) * Math.min(1, dt); pos = (pos + dt * .055 * speed) % 4030; }
  if (go || dirty) { dirty = false; draw(now); }
}
const api = { frames: 0,
  mount(el) { all = el; box = el.appendChild(document.createElement("div")); box.className = "frame"; },
  // visible: on the page; lamp: 1 on, 0 off, null low; p: how much of the flight is flown, 0 to 1; move: may it move
  show(visible, lamp, p, move) { if (visible && !begun) begin(); if ((visible && !on) || move !== moving) dirty = true; on = visible; light = lamp === null ? .3 : lamp; prog = Math.max(0, Math.min(1, p || 0)); moving = move; } };
return api;
})();
