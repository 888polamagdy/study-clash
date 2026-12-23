// The first time on a laptop or iPad: darkness, and the Sun runs once around the edge of the Earth like the hand of a clock. Then a plane flies around the world, your six cities light up one after the other, down to Cairo, and into the
// dark study room, where the lamp clicks on. About 23 seconds, on the beat of the Cairo music (core/sound.js), once. Only the Skip button ends it early: a click, a key or a scroll anywhere else does nothing. The Earth is the Travel tab's own globe.
import { play, music, BAR } from "./sound.js";
const DAWN = BAR * 2000, TURN = BAR * 3000, DIVE = BAR * 1000, ORDER = [4, 5, 3, 2, 1, 0], STOPS = [0, 8, 14, 18, 20, 22]; // east from Kyoto, around the world, home to Cairo; the stops are eighths of the music, closer and closer
const wait = ms => new Promise(r => setTimeout(r, ms));
const ease = x => x < .5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2;

/* o: route (core/rules.js ROUTE), base (site folder), name, desk (false: stop in the dark, setting up comes next), done() */
export async function entrance(o) {
  const box = document.createElement("div"); box.className = "entr"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Welcome to Study Clash");
  box.innerHTML = `<div class="en-sky"><div class="en-globe"></div><svg class="en-ring" aria-hidden="true"><circle class="r1"/><circle class="r2"/></svg><i class="en-sun"></i><div class="en-names" aria-hidden="true"></div></div><div class="en-room"><img src="scene/desk-off.webp" alt=""><img class="en-lit" src="scene/desk-on.webp" alt=""></div><div class="en-hi"><small>Welcome to your desk</small><b></b></div><button type="button" class="en-skip">Skip</button>`;
  const q = s => box.querySelector(s), names = o.route.map(c => { const e = document.createElement("span"); e.append(document.createElement("i"), c[0]); if (["Alexandria", "Lisbon"].includes(c[0])) e.className = "en-left"; // Cairo is right beside one, the line runs out of the other
    q(".en-names").append(e); return e; });
  q(".en-hi b").textContent = o.name || ""; document.body.append(box); box.tabIndex = -1; box.focus({ preventScroll: true });
  let over = false, globe = null, raf = 0;
  const end = fast => {
    if (over) return; over = true; cancelAnimationFrame(raf); for (const t of BLOCK) removeEventListener(t, hold, true);
    globe?.end(); o.done(fast); box.classList.add("en-out"); setTimeout(() => box.remove(), fast ? 400 : 1300);
  };
  const skip = q(".en-skip"), BLOCK = ["keydown", "wheel", "touchmove"];
  // Nothing reaches the page underneath. Tab goes to Skip, and Enter or Space there presses it; the browser's own shortcuts still work.
  const hold = e => { if (e.type === "keydown" && (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key) || (e.target === skip && ["Enter", " "].includes(e.key)))) return void e.stopPropagation(); if (e.cancelable) e.preventDefault(); e.stopPropagation(); if (e.key === "Tab") skip.focus(); };
  for (const t of BLOCK) addEventListener(t, hold, { capture: true, passive: false }); skip.onclick = () => end(true);

  const tape = Promise.race([music.load(), wait(3000)]); // the music, or without it if it takes too long
  // A slow connection or no graphics card: straight to the room.
  try { const m = import("../globe/globe.js").then(m => m.createGlobe(q(".en-globe"), o.route, { matches: true })); globe = await Promise.race([m, wait(7000).then(() => null)]); if (!globe) m.then(g => g.end(), () => {}); }
  catch { globe = null; }
  if (over) { globe?.end(); return; }
  if (globe) {
    globe.show(true); const lit = new Set(), fly = globe.film(ORDER.slice(1).map((c, i) => [ORDER[i], c]), STOPS);
    // the Sun behind the Earth: a line of light grows around its edge, one turn in two bars, and breaks open at the top
    const ring = q(".en-ring"), lines = ring.querySelectorAll("circle"), sun = q(".en-sun");
    const dawn = p => {
      const w = innerWidth, h = innerHeight, view = Math.tan(16 * Math.PI / 180) * (w < h ? h / w * .82 : 1), r = Math.tan(Math.asin(1 / 5.6)) / view * h / 2 + 1, a = p * 2 * Math.PI;
      for (const c of lines) { c.setAttribute("cx", w / 2); c.setAttribute("cy", h / 2); c.setAttribute("r", r); c.setAttribute("transform", `rotate(-90 ${w / 2} ${h / 2})`); c.style.strokeDasharray = `${r * a} 9999`; }
      sun.style.translate = `${w / 2 + Math.sin(a) * r}px ${h / 2 - Math.cos(a) * r}px`; sun.style.scale = .35 + .65 * p * p;
    };
    globe.onframe = () => names.forEach((e, i) => { const p = lit.has(i) && globe.spot(i); e.classList.toggle("on", !!p); if (p) e.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; });
    dawn(0); fly(0, 0, 0, 0); await Promise.all([tape, wait(120)]); if (over) return; box.classList.add("en-go"); music.start(0, 1);
    const t0 = performance.now() + 30; let dove = false, risen = false, then = t0;
    await new Promise(done => { const frame = now => {
      if (over) return done(); const s = Math.max(0, now - t0), p = Math.min(1, s / DAWN), t = Math.max(0, s - DAWN);
      if (!risen) { dawn(p * p * (3 - 2 * p)); if (p === 1) { risen = true; box.classList.add("en-risen"); } } const d = Math.max(0, Math.min(1, (t - TURN) / DIVE)), at = t / TURN * 24;
      fly(at, ease(Math.min(1, t / 1900)), d, Math.min(60, Math.max(0, now - then))); then = now;
      // each city lights up on a beat of the music as the plane reaches it
      if (risen) ORDER.forEach((c, i) => { if (!lit.has(c) && at >= STOPS[i]) { lit.add(c); play.city(i); } });
      if (d > 0 && !dove) { dove = true; box.classList.add("en-dive"); play.dive(); }
      d < 1 ? raf = requestAnimationFrame(frame) : done(); }; raf = requestAnimationFrame(frame); });
  } else { box.classList.add("en-go"); await wait(300); }
  if (over) return;
  box.classList.add("en-in"); if (globe) { globe.end(); globe = null; }
  if (o.desk === false) { await wait(500); return end(); }
  await wait(BAR * 500); if (over) return; box.classList.add("en-lit"); play.lamp();
  await wait(BAR * 1500); end();
}
