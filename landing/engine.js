// The machine behind the four city films. Real footage and thousands of flat pieces share one camera; pieces carry their bit of the picture with them,
// so a city can fall apart into tiles, become a word or a number, and slam back together as another place. Everything is worked out from the time t.
export const c01 = x => x < 0 ? 0 : x > 1 ? 1 : x, mix = (a, b, k) => a + (b - a) * k, soft = x => x * x * (3 - 2 * x), out = x => 1 - (1 - x) ** 4, inn = x => x ** 3, io = x => x < .5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2, back = x => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;
export const seg = (t, a, b, e = soft) => e(c01((t - a) / (b - a))), hash = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); }, TAU = Math.PI * 2, rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
export const M = { t: (x, y, z = 0) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]), s: (x, y = x, z = 1) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]), rx: a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }, ry: a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); }, rz: a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }, x: (...m) => m.reduce(mul) };
const sub = (a, b) => a.map((v, i) => v - b[i]), nrm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const VS = `#version 300 es
layout(location=0) in vec2 q; layout(location=1) in vec4 a0; layout(location=2) in vec4 a1; layout(location=3) in vec4 a2; layout(location=4) in vec4 a3; layout(location=5) in vec4 a4; layout(location=6) in vec4 a5;
uniform mat4 VP; out vec2 p; out vec2 uA; out vec2 uB; out vec4 col; out vec3 k; flat out vec3 N;
void main(){ float cz=cos(a1.z),sz=sin(a1.z),cx=cos(a1.w),sx=sin(a1.w),cy=cos(a2.x),sy=sin(a2.x); vec3 v=vec3(q*a1.xy,0.); mat3 Z=mat3(cz,sz,0.,-sz,cz,0.,0.,0.,1.),X=mat3(1.,0.,0.,0.,cx,sx,0.,-sx,cx),Y=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy); mat3 R=Y*X*Z; N=R*vec3(0.,0.,1.);
 gl_Position=VP*vec4(a0.xyz+R*v,1.); p=q*2.; vec2 h=q+.5; uA=a3.xy+h*a3.zw; uB=a4.xy+h*a4.zw; col=vec4(a5.rgb,a0.w); k=vec3(a2.y,a2.z,a2.w); }`;
const FS = `#version 300 es
precision highp float; in vec2 p; in vec2 uA; in vec2 uB; in vec4 col; in vec3 k; flat in vec3 N; uniform sampler2D A,B; uniform int shape; uniform vec4 backc; uniform vec2 ar; uniform float lum; out vec4 o;
float sd(vec2 p){ vec2 a=abs(p); if(shape==0) return max(a.x,a.y)-1.; if(shape==1) return length(p)-1.; if(shape==2){ float s=max(a.x,a.y), r=(a.x+a.y)*.7071; return min(s,r)-.74; } if(shape==3){ return p.y<.3?max(a.x,-p.y)-1.+0.:length(vec2(p.x,(p.y-.3)/.7))-1.; } if(shape==4) return a.y-(1.-p.x*p.x); if(shape==5){ return max(a.x,a.y)-.86; } return max(abs(p.x)-1.,abs(p.y)-1.); }
void main(){ float d=sd(p); float w=fwidth(d); float m=shape==0?1.:clamp(.5-d/w,0.,1.); if(m*col.a<.01) discard; vec3 c=col.rgb; float s=mix(1.,.66+.34*abs(N.z),.8);
 if(k.x>0.){ vec3 tx=texture(A,uA).rgb; if(k.y>0.) tx=mix(tx,texture(B,uB).rgb,k.y); c=mix(c,tx,k.x); }
 if(!gl_FrontFacing){ if(backc.a>1.5) c=mix(c,texture(B,vec2(uB.x,uB.y)).rgb,1.); else if(backc.a>.5) c=backc.rgb; }
 o=vec4(c*s,1.)*(m*col.a); }`;
const VQ = `#version 300 es
layout(location=0) in vec2 q; uniform mat4 VP; uniform vec4 uv; out vec2 u; out vec2 s; void main(){ gl_Position=VP*vec4(q,0.,1.); u=uv.xy+(q+.5)*uv.zw; s=q+.5; }`;
// mode 0 picture, 1 letters (colour from tint, form from alpha), 2 picture with its sky removed, 3 two flat colours cut by light (a print), 4 plain colour, 5 rows of lines as thick as the picture is dark
const FQ = `#version 300 es
precision highp float; in vec2 u; in vec2 s; uniform sampler2D A; uniform int mode; uniform vec4 tint, tint2; uniform vec4 tint3; uniform vec4 pr; uniform float alpha; uniform vec4 clip; out vec4 o;
void main(){ if(s.x<clip.x||s.y<clip.y||s.x>clip.z||s.y>clip.w) discard; vec4 t=texture(A,u); float L=dot(t.rgb,vec3(.299,.587,.114));
 if(mode==0) o=vec4(mix(mix(vec3(L),t.rgb,pr.x)*pr.y+pr.z,tint.rgb,tint.a),1.); else if(mode==1){ float a=t.a; o=vec4(tint.rgb,1.)*a; }
 else if(mode==2){ float sky=smoothstep(pr.x,pr.x+pr.y,pr.w>.5?t.b*1.2-t.r*.3:L)*smoothstep(pr.z-.03,pr.z+.03,s.y); o=vec4(t.rgb,1.)*(1.-sky); }
 else if(mode==3){ float a=smoothstep(pr.x-pr.y,pr.x+pr.y,L); o=vec4(mix(tint.rgb,tint2.rgb,a),1.); } else if(mode==4) o=vec4(tint.rgb,1.);
 else if(mode==6){ vec2 P=(s-.5)*vec2(pr.w*2.,2.); vec2 a=(P-vec2(0.,pr.y))/pr.x; float x=abs(a.x), d=a.y>.35?length(vec2(x+.45,a.y-.35))-1.45:max(x-1.,-a.y-1.35); float w=fwidth(d); float f=1./pow(pow(pr.x*1.75,-4.)+pow(1.06,-4.),.25);
  vec3 c=texture(A,.5+P/(2.*vec2(1.7778,1.)*f)).rgb; c=mix(c,tint.rgb,clamp(.5+d/w,0.,1.)); c=mix(c,tint2.rgb,clamp(.5+(d-.10)/w,0.,1.)); c=mix(c,tint3.rgb,clamp(.5+(d-.46)/w,0.,1.)); o=vec4(c,1.)*clamp(.5-(d-pr.z)/w,0.,1.); }
 else if(mode==7){ vec2 P=(s-.5)*vec2(pr.w*2.,2.); float R=length(P), a=atan(P.y,P.x)+pr.x, k=3.14159265/pr.y; a=mod(a,2.*k); a=abs(a-k); vec2 z=R*vec2(cos(a),sin(a))*pr.z; float e=min(abs(a),abs(k-a))*R; vec2 v=vec2(.5+z.y*.5+tint3.x,.12+z.x*.42+tint3.y); v=1.-abs(1.-mod(v,2.)); vec3 c=texture(A,v).rgb; c=mix(c,tint.rgb,tint.a*clamp(.5-(e-tint3.z)/fwidth(R),0.,1.)); o=vec4(c,1.); }
 else { float yy=s.y+tint3.x*sin(3.14159*s.x*tint3.y)*sin(tint3.z+floor(s.y*pr.x)*1.7); float r=fract(yy*pr.x+pr.y); vec4 t2=texture(A,vec2(u.x,(floor(yy*pr.x)+.5)/pr.x)); L=mix(L,dot(t2.rgb,vec3(.299,.587,.114)),.7); float th=mix(pr.z,pr.w,1.-L); float a=clamp(.5-(abs(r-.5)-th*.5)/fwidth(yy*pr.x),0.,1.); o=vec4(tint.rgb,1.)*a; if(tint2.a>0.) o=vec4(mix(tint2.rgb,tint.rgb,a),1.); }
 o*=alpha; }`;
const VP2 = `#version 300 es
layout(location=0) in vec2 q; out vec2 u; void main(){ gl_Position=vec4(q*2.,0.,1.); u=q+.5; }`;
const FP = `#version 300 es
precision highp float; in vec2 u; uniform sampler2D A; uniform float f; uniform vec4 z; out vec4 o; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+z.w)*43758.5453); }
void main(){ vec3 c=texture(A,u).rgb*f; if(z.x>0.) c+=(h(gl_FragCoord.xy)-.5)*z.x; o=vec4(c,1.); }`;

export function engine(canvas, W, H, SUB = 6) {
  const gl = canvas.getContext("webgl2", { antialias: false, preserveDrawingBuffer: true, alpha: false }); gl.getExtension("EXT_color_buffer_float"); gl.getExtension("OES_texture_float_linear");
  const prog = (v, f) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const P = prog(VS, FS), Q = prog(VQ, FQ), F = prog(VP2, FP), MAX = 60000, STR = 24, buf = new Float32Array(MAX * STR);
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-.5, -.5, .5, -.5, -.5, .5, .5, .5]), gl.STATIC_DRAW);
  const v1 = gl.createVertexArray(); gl.bindVertexArray(v1); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const inst = gl.createBuffer(), v2 = gl.createVertexArray(); gl.bindVertexArray(v2); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 6; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, STR * 4, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
  const ms = gl.createFramebuffer(), rc = gl.createRenderbuffer(), rd = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA8, W, H); gl.bindRenderbuffer(gl.RENDERBUFFER, rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.DEPTH_COMPONENT24, W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rc); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rd);
  const target = (i, f, t) => { const x = gl.createTexture(), b = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, i, W, H); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); return { x, b }; };
  const one = target(gl.RGBA8), acc = target(gl.RGBA16F), blank = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, blank); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  const an = gl.getExtension("EXT_texture_filter_anisotropic"), upload = (img, tex = gl.createTexture(), pre = false) => { gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pre); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); an && gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); return tex; };
  const load = async u => { const r = await fetch(u); if (!r.ok) throw Error(u); return createImageBitmap(await r.blob(), { imageOrientation: "flipY" }); };
  let VPm, eye;
  const G = {
    W, H, A: W / H, gl,
    // the picture is 2 high at z = 0 when the camera stands at z = D
    cam({ at = [0, 0, 0], from = [0, 0, 3.2], roll = 0, fov, shake = 0, seed = 0 } = {}) { const f = 1 / Math.tan((fov ?? 2 * Math.atan(1 / 3.2)) / 2), n = .02, r = 400; const fr = [...from], to = [...at]; if (shake) for (const i of [0, 1]) { const d = (hash(seed, i) - .5) * shake; fr[i] += d; to[i] += d; } const z = nrm(sub(fr, to)), up = [Math.sin(roll), Math.cos(roll), 0], x = nrm(cross(up, z)), y = cross(z, x); eye = fr; VPm = mul(new Float32Array([f / G.A, 0, 0, 0, 0, f, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]), new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, fr), -dot(y, fr), -dot(z, fr), 1])); },
    bg(c) { gl.clearColor(c[0], c[1], c[2], 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); },
    flat() { gl.clear(gl.DEPTH_BUFFER_BIT); },
    quad(tex, m, o = {}) { gl.useProgram(Q.p); gl.bindVertexArray(v1); gl.uniformMatrix4fv(Q.u.VP, false, mul(VPm, m)); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex?.tex || tex || blank); gl.uniform1i(Q.u.A, 0); gl.uniform1i(Q.u.mode, o.mode || 0); gl.uniform4fv(Q.u.tint, o.tint ? [...o.tint, o.tint[3] ?? (o.mode && o.mode !== 7 ? 1 : 0)].slice(0, 4) : [0, 0, 0, 0]); gl.uniform4fv(Q.u.tint2, o.tint2 ? [...o.tint2, 1] : [0, 0, 0, 0]); gl.uniform4fv(Q.u.tint3, o.tint3 ? [...o.tint3, 1].slice(0, 4) : [0, 0, 0, 0]); gl.uniform4fv(Q.u.pr, o.pr || [1, 1, 0, 0]); gl.uniform1f(Q.u.alpha, o.alpha ?? 1); gl.uniform4fv(Q.u.uv, o.uv || [0, 0, 1, 1]); gl.uniform4fv(Q.u.clip, o.clip || [0, 0, 1, 1]); o.depth ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); },
    // full frame picture; k zooms in, x and y move the window
    shot(tex, o = {}) { const a = tex.w / tex.h, k = o.k || 1, w = Math.max(G.A * 2, 2 * a) * k, h = w / a, w2 = h < 2 * k ? 2 * k * a : w; G.quad(tex, M.x(M.t(o.x || 0, o.y || 0, o.z || 0), M.rz(o.r || 0), M.s(w2, w2 / a)), o); },
    word(s, m, color, o = {}) { const w = G.text(s, o.font, o); G.quad(w, M.x(m, M.s(w.w, w.h)), { mode: 1, tint: color, ...o }); return w; },
    rect(x, y, w, h, color, o = {}) { G.quad(null, M.x(M.t(x, y, o.z || 0), M.rz(o.r || 0), M.s(w, h)), { mode: 4, tint: color, ...o }); },
    // fn(i, p) fills p: x y z a, w h rz rx, ry k(texture) m(A to B) _, uA4, uB4, r g b. Return false to leave a piece out
    pieces(n, fn, { A, B, shape = 0, back, depth = true, additive } = {}) {
      let c = 0; const p = { x: 0, y: 0, z: 0, a: 1, w: .1, h: .1, rz: 0, rx: 0, ry: 0, k: 0, m: 0, uA: [0, 0, 1, 1], uB: [0, 0, 1, 1], c: [1, 1, 1] };
      gl.useProgram(P.p); gl.bindVertexArray(v2); gl.uniformMatrix4fv(P.u.VP, false, VPm); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A?.tex || blank); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B?.tex || blank); gl.uniform1i(P.u.A, 0); gl.uniform1i(P.u.B, 1); gl.uniform1i(P.u.shape, shape); gl.uniform4fv(P.u.backc, back === "B" ? [0, 0, 0, 2] : back ? [...back, 1] : [0, 0, 0, 0]); depth ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST);
      const go = () => { gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.subarray(0, c * STR)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, c); c = 0; };
      for (let i = 0; i < n; i++) { p.a = 1; p.rz = p.rx = p.ry = p.k = p.m = 0; if (fn(i, p) === false) continue; const o = c * STR; buf[o] = p.x; buf[o + 1] = p.y; buf[o + 2] = p.z; buf[o + 3] = p.a; buf[o + 4] = p.w; buf[o + 5] = p.h; buf[o + 6] = p.rz; buf[o + 7] = p.rx; buf[o + 8] = p.ry; buf[o + 9] = p.k; buf[o + 10] = p.m; buf.set(p.uA, o + 12); buf.set(p.uB, o + 16); buf.set(p.c, o + 20); if (++c === MAX) go(); }
      c && go();
    },
    texts: new Map(),
    text(s, font = "800 100px Hanken", o = {}) { const key = s + "|" + font + "|" + (o.gap || 0); if (G.texts.has(key)) return G.texts.get(key); const px = o.px || 340, m = new OffscreenCanvas(1, 1).getContext("2d"), f = font.replace(/\d+px/, px + "px"); m.font = f; m.letterSpacing = (o.gap || 0) * px + "px"; const b = m.measureText(s), pad = 8, w = Math.ceil(b.actualBoundingBoxLeft + b.actualBoundingBoxRight) + pad * 2, h = Math.ceil(b.actualBoundingBoxAscent + b.actualBoundingBoxDescent) + pad * 2, c = new OffscreenCanvas(w, h), g = c.getContext("2d"); g.font = f; g.letterSpacing = m.letterSpacing; g.fillStyle = "#fff"; g.fillText(s, pad + b.actualBoundingBoxLeft, pad + b.actualBoundingBoxAscent); const r = { tex: upload(c, undefined, false), w: w / px, h: h / px, c, px, s }; G.texts.set(key, r); return r; },   // sizes in ems
    // n points spread evenly inside the letters, in ems around the middle: what pieces fly to when they become a word
    cells: (() => { const mem = new Map(); return (s, font, step, o) => { const key = s + font + step; if (mem.has(key)) return mem.get(key); const w = G.text(s, font, o), d = w.c.getContext("2d").getImageData(0, 0, w.c.width, w.c.height).data, r = [], st = step * w.px; for (let y = st / 2; y < w.c.height; y += st) for (let x = st / 2; x < w.c.width; x += st) if (d[((y | 0) * w.c.width + (x | 0)) * 4 + 3] > 128) r.push([(x - w.c.width / 2) / w.px, (w.c.height / 2 - y) / w.px]); r.w = w.w; r.h = w.h; mem.set(key, r); return r; }; })(),
    pics: new Map(), clips: new Map(),
    async pic(name, url) { const b = await load(url); G.pics.set(name, { tex: upload(b), w: b.width, h: b.height }); },
    canvas(name, w, h, fn) { const c = new OffscreenCanvas(w, h), g = c.getContext("2d"); fn(g, w, h); G.pics.set(name, { tex: upload(c), w, h }); },
    clip(name, dir, n, fps, w, h) { G.clips.set(name, { dir, n, fps, w, h, at: -1, tex: gl.createTexture() }); },
    // the frame of a clip that belongs to second s of it; frames are fetched before drawing starts (see film.html)
    need: new Map(), pics_: 0,
    foot(name, s) { const c = G.clips.get(name); if (!c) return G.pics.get(name); const f = Math.max(0, Math.min(c.n - 1, Math.floor(s * c.fps + 1e-3))); if (G.dry) { G.need.set(name, f); return c; } return c; },
    async fetchNeeded() { await Promise.all([...G.need].map(async ([name, f]) => { const c = G.clips.get(name); if (c.at === f) return; const b = await load(`${c.dir}/${String(f + 1).padStart(4, "0")}.jpg`); c.w = b.width; c.h = b.height; upload(b, c.tex); c.at = f; b.close(); })); G.need.clear(); },
    // one frame of film: the shutter stays open for `open` of a frame, SUB pictures are added up
    async frame(draw, t, fps = 30, open = .55, grain = .02) { G.now = t;
      if (G.clips.size) { G.dry = true; const real = { quad: G.quad, pieces: G.pieces }; G.quad = G.pieces = () => {}; draw(t, G); Object.assign(G, real); G.dry = false; await G.fetchNeeded(); }
      gl.viewport(0, 0, W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, acc.b); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); const n = G.sub || SUB;
      for (let i = 0; i < n; i++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL); G.cam(); draw(t + i / n * open / fps, G);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, one.b); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, acc.b); gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(F.p); gl.bindVertexArray(v1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, one.x); gl.uniform1f(F.u.f, 1 / n); gl.uniform4f(F.u.z, 0, 0, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.BLEND); gl.useProgram(F.p); gl.bindTexture(gl.TEXTURE_2D, acc.x); gl.uniform1f(F.u.f, 1); gl.uniform4f(F.u.z, grain, 0, 0, Math.floor(t * fps) % 97); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };
  return G;
}

// the real Earth, cut into n pieces: where each one sits on the ball and which bit of the satellite picture it carries
export const globe = n => Array.from({ length: n }, (_, i) => { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963229728653, lon = ((a / TAU) % 1) - .5, lat = Math.asin(y) / Math.PI; return { x: r * Math.sin(lon * TAU), y, z: r * Math.cos(lon * TAU), u: lon + .5, v: lat + .5, lon: lon * 360, lat: lat * 180 }; });
export const spot = (lat, lon) => { const a = lat * Math.PI / 180, b = lon * Math.PI / 180; return [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)]; };
export const spin = ([x, y, z], ry, rx) => { const a = x * Math.cos(ry) + z * Math.sin(ry), b = -x * Math.sin(ry) + z * Math.cos(ry); return [a, y * Math.cos(rx) - b * Math.sin(rx), y * Math.sin(rx) + b * Math.cos(rx)]; };
export const slerp = (a, b, k) => { const w = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])), s = Math.sin(w); return a.map((v, i) => (v * Math.sin((1 - k) * w) + b[i] * Math.sin(k * w)) / s); };
export const hit = (t, list, d = .3) => { let h = 0; for (const x of list) if (t >= x && t < x + d * 4) h = Math.max(h, Math.exp(-(t - x) / d)); return h; };   // 1 on the stroke, then dying away
