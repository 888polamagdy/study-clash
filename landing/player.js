// The landing film: half a minute, once, when you win your way into a new city (laptop and iPad only). The film is a video; the two moments
// that are about you (your name, your hours) are drawn live on top of it, frame by frame, by the same code that made the film. No film for
// this browser, a slow line or an error: play() answers false and you go straight to the passport, as before.
import { muted } from "../core/sound.js";
const X = 16 / 9, HERE = new URL(".", import.meta.url).href, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), seg = (t, a, b) => clamp((t - a) / (b - a)), out = k => 1 - (1 - k) ** 4;
// per city: its file, its lettering, the pictures its live moments need, and the colour around the film
const FILMS = {
  1: { id: "alx", name: "Alexandria", fonts: [["Anton", "anton"]], bg: "#0b0e14" },
  2: { id: "ist", name: "Istanbul", fonts: [["Unbounded", "unbounded-900", "900"], ["Unbounded", "unbounded-900-ext", "900", "U+0100-02BA,U+1E00-1E9F"]], pics: { domeS: "ist-dome" }, bg: "#0c2f4f" },
  3: { id: "lis", name: "Lisbon", fonts: [["Mono1", "mono-one"]], pics: { tiles: "lis-tiles", alfS: "lis-alfama" }, bg: "#1c3f9e" },
  4: { id: "kyo", name: "Kyoto", fonts: [["Dela", "dela"]], pics: { pag: "kyo-pagoda" }, bg: "#15120f" },
  5: { id: "nyc", name: "New York", fonts: [["League", "league"]], pics: { day2: "nyDay", dusk2: "nyNight", skyS: "nyc-sky" }, bg: "#1b1c1f" }
};
export const hasFilm = city => !!FILMS[city];
const font = async ([name, file, weight = "400", unicodeRange]) => { const f = new FontFace(name, `url(${HERE}../fonts/${file}.woff2)`, { weight, ...(unicodeRange && { unicodeRange }) }); document.fonts.add(await f.load()); };

// four cities: the film's own engine. It covers the video while a live moment lasts
async function pieces(F, cv, who) {
  const [{ engine }, city] = await Promise.all([import("./engine.js"), import(`./${F.id}.js`), ...F.fonts.map(font), document.fonts.load("500 20px Hanken")]);
  const w = Math.min(1600, Math.max(1120, Math.round(cv.clientWidth * Math.min(devicePixelRatio, 1.25) / 16) * 16)); cv.width = w; cv.height = w / X;
  const G = engine(cv, cv.width, cv.height, 3), pic = G.pic, canvas = G.canvas;
  G.pic = (n, url) => F.pics[n] ? pic(n, `${HERE}pics/${F.pics[n]}.webp`) : null; G.canvas = (n, ...a) => /^n\d/.test(n) && canvas(n, ...a); // the rest of the city is in the video
  await city.setup(G, who, () => {});
  // the heaviest moment of each live part decides how much motion blur this computer can carry: 3 pictures in each frame, or 2, or 1
  const speed = async draw => { let worst = 0; for (const [a, b] of city.LIVE) for (const t of [a + .3, (a + b) / 2 + .2]) { await draw(t); const t0 = performance.now(); await draw(t + .03); G.gl.readPixels(0, 0, 1, 1, G.gl.RGBA, G.gl.UNSIGNED_BYTE, new Uint8Array(4)); worst = Math.max(worst, performance.now() - t0); } G.sub = worst < 14 ? 3 : worst < 24 ? 2 : 1; };
  return { live: city.LIVE, end: city.T.end, speed, draw: t => { const [a, b] = city.LIVE.find(r => t < r[1] - .004) || city.LIVE[city.LIVE.length - 1]; return G.frame((q, g) => city.draw(clamp(q, a + 1e-4, b - .002), g), t); }, // the open shutter must not reach into the next shot: its pictures are only in the video
    free: () => G.gl.getExtension("WEBGL_lose_context")?.loseContext() };
}
// Alexandria: big letters that stand behind the fort and behind the harbour. The roofs are measured from the pictures
async function letters(F, cv, who) {
  const [r] = await Promise.all([fetch(HERE + "alx-roofs.json").then(x => { if (!x.ok) throw Error("roofs"); return x.json(); }), ...F.fonts.map(font), document.fonts.load("500 20px Hanken")]);
  const W = cv.width = Math.min(1920, Math.round(cv.clientWidth * Math.min(devicePixelRatio, 2))), H = cv.height = Math.round(W / X), x = cv.getContext("2d"), M = H * .06, u = H / 1080, BONE = "#f7efdc";
  const tops = d => { let v = 0; return d.map((q, i) => v = i ? v + q : q); }, fort = r.fort.tops.map(tops), port = tops(r.harbour.tops);
  const big = (s, X0, Y, w, hmax, c = BONE, al = "center") => { x.font = "1000px Anton,Hanken"; const m = x.measureText(s), cap = x.measureText("H").actualBoundingBoxAscent, f = Math.min(w / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight), hmax / cap); x.font = `${1000 * f}px Anton,Hanken`; x.textAlign = al; x.fillStyle = c; x.fillText(s, X0, Y); };
  const sky = ([iw, ih], top, s, fy) => { const k = Math.max(W / iw, H / ih) * s, w = iw * k, h = ih * k, a = (W - w) / 2, b = clamp((H - h) * fy, H - h, 0); x.beginPath(); x.moveTo(0, -9); top.forEach((v, i) => { x.lineTo(a + i / top.length * w, b + v / 2000 * h); x.lineTo(a + (i + 1) / top.length * w, b + v / 2000 * h); }); x.lineTo(W, -9); x.closePath(); x.clip(); };
  const small = (s, a, b) => { x.font = `500 ${34 * u}px Hanken`; x.textAlign = "left"; x.fillStyle = BONE; x.fillText(s, a, b); };
  const draw = async t => {
    x.clearRect(0, 0, W, H); x.save();
    if (t < 15.65) { const n = String(Math.max(1, Math.round(who.hours * seg(t, 3.4, 14.1) ** .92))); big(n, M, H - M, 1e5, H * .2, BONE, "left"); const w = x.measureText("8".repeat(n.length)).width; small(n === "1" ? "hour" : "hours", M + w + 18 * u, H - M - 42 * u); small("you studied", M + w + 18 * u, H - M); }
    else if (t < 19.41) { const e = t - 17.53, s = 1.06 + .14 * (1 - out(seg(e, 0, .6))) + .03 * e, k = out(seg(e, -.08, .3)); sky(r.fort.size, fort[clamp(Math.floor(e * 30), 0, fort.length - 1)], s, 1); big(who.name, W / 2, H * .525 + (1 - k) * H * .5, W - M * 2, H * .455); }
    else { const e = t - 27.18, s = 1 + .035 * out(seg(e, 0, 1.2)) + .008 * e, k = out(seg(e, -.08, .36)); sky(r.harbour.size, port, s, .4); big(`${who.hours} HOUR${who.hours === 1 ? "" : "S"}`, W / 2, H * .555 + (1 - k) * H * .5, W - M * 2, H * .42, "#ff4a1c"); }
    x.restore();
  };
  return { live: [[3.4, 15.65], [17.53, 19.41], [27.18, 31.4]], end: 31.4, draw, free() {} };
}

let playing = null;
export const stop = () => playing?.();
// root: the sheet with a video, a canvas, a line of text and a button. Answers true when the film was shown (or skipped), false when it couldn't be
export function play({ root, city, name, hours, still, ready }) {
  stop();
  const F = FILMS[city], box = root.querySelector(".ld-box"), v = root.querySelector("video"), wait = root.querySelector(".ld-wait"), btn = root.querySelector("button");
  let cv = root.querySelector("canvas"), show = null, over = false, busy = false, timer, raf, frame; { const c = cv.cloneNode(); cv.replaceWith(c); cv = c; } // a canvas keeps its first kind of drawing, so each film gets a fresh one
  const who = { name: (name.trim() || "You").toLocaleUpperCase("en"), hours: Math.max(1, Math.floor(hours)) };
  root.style.setProperty("--ld", F.bg); root.classList.remove("ld-on", "ld-end", "ld-quiet"); box.onclick = null; btn.textContent = "Skip"; wait.textContent = `Landing in ${F.name}`; cv.style.visibility = "hidden"; v.removeAttribute("src"); v.removeAttribute("poster");
  // the film may lose a sliver at the edge to fill the window, never more
  const fit = () => { const W = root.clientWidth, H = root.clientHeight, a = Math.min(W, H * X), b = Math.max(W, H * X), w = Math.min(b, a * 1.03); box.style.width = w + "px"; box.style.height = w / X + "px"; root.style.setProperty("--ldt", Math.round(Math.max(0, (H - w / X) / 2)) + "px"); }; fit();
  return new Promise(done => {
    const finish = ok => { if (over) return; over = true; playing = null; clearTimeout(timer); cancelAnimationFrame(raf); frame && v.cancelVideoFrameCallback?.(frame); v.pause(); v.removeAttribute("src"); v.load(); removeEventListener("resize", fit); document.removeEventListener("visibilitychange", hide); v.onended = v.onerror = btn.onclick = null; show?.free(); done(ok); };
    const paint = async t => { const on = show.live.some(([a, b]) => t >= a - .004 && t < b - .004) || t >= show.end - .1; if (!on) { cv.style.visibility = "hidden"; return; } if (busy) return; busy = true; try { await show.draw(Math.min(t, show.end - .04)); if (!over) cv.style.visibility = "visible"; } finally { busy = false; } };
    const close = () => { root.classList.add("ld-end"); btn.textContent = "Continue"; };
    const hide = () => { if (!root.classList.contains("ld-on") || v.ended || still) return; document.hidden ? v.pause() : v.play().catch(() => {}); };
    playing = () => finish(true); btn.onclick = () => finish(true); addEventListener("resize", fit); document.addEventListener("visibilitychange", hide);
    timer = setTimeout(() => finish(false), 15000); // a slow line: the passport is waiting
    v.onerror = () => v.getAttribute("src") && finish(false);
    const film = still ? null : new Promise(ok => { v.oncanplaythrough = ok; v.preload = "auto"; v.src = `${HERE}${F.id}.mp4`; v.load(); });
    Promise.all([(F.id === "alx" ? letters : pieces)(F, cv, who), film]).then(async ([s]) => {
      if (over) return s.free(); show = s;
      if (still) { if (F.id === "alx") { v.poster = HERE + "pics/alx-end.webp"; } await paint(show.end); clearTimeout(timer); root.classList.add("ld-on"); ready?.(); return close(); }
      if (show.speed) await show.speed(show.draw); else for (const [a] of show.live) await show.draw(a + .3); cv.style.visibility = "hidden"; // everything is on the graphics card before the first second
      if (document.hidden) { clearTimeout(timer); await new Promise(ok => document.addEventListener("visibilitychange", ok, { once: true })); } // nobody is looking: it waits for you
      if (over) return; v.muted = muted(); v.volume = 1;
      // a browser that wants a tap before any sound (iPad) starts silent and says so
      await v.play().catch(e => { if (v.muted || e.name !== "NotAllowedError") throw e; v.muted = true; wait.textContent = "Tap for sound"; root.classList.add("ld-quiet"); box.onclick = () => { v.muted = false; root.classList.remove("ld-quiet"); box.onclick = null; }; return v.play(); }); if (over) return; clearTimeout(timer); root.classList.add("ld-on"); ready?.();
      v.onended = () => { cancelAnimationFrame(raf); paint(show.end); close(); };
      const err = e => { console.warn("The landing film stopped:", e.message || e); finish(false); };
      if (v.requestVideoFrameCallback) { const next = (_, m) => { if (over) return; paint(m.mediaTime).catch(err); frame = v.requestVideoFrameCallback(next); }; frame = v.requestVideoFrameCallback(next); }
      else { const next = () => { if (over || v.ended) return; paint(v.currentTime).catch(err); raf = requestAnimationFrame(next); }; next(); }
    }).catch(e => { console.warn("The landing film can't play here:", e.message || e); finish(false); });
  });
}
