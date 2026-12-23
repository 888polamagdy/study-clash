// The phone's tab bar as real glass. The chosen tab sits under a lens: what is inside the lens is drawn a second time, larger, and the lens cuts
// it out of the row below, so the icons bend through it as it passes. It moves on one spring, follows a finger, and rests when nobody touches it.
// The bar's own edge bends the page behind it. Only Chrome (Android) can do that part; an iPhone gets the same lens on lightly frosted glass.
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const canBend = () => /Chrome\//.test(navigator.userAgent) && CSS.supports?.("backdrop-filter", "url(#g)") && !matchMedia("(prefers-reduced-transparency:reduce),(prefers-contrast:more)").matches;
const NS = "http://www.w3.org/2000/svg";

// How far each point of the glass moves what is behind it: nothing in the middle, more and more over the last pixels before the rounded edge.
function bendMap(w, h, r, rim) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"), d = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = x + .5 - w / 2, py = y + .5 - h / 2, qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r);
    let nx, ny, depth; if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; depth = r - l; nx = qx / l; ny = qy / l; } else if (qx > qy) { depth = r - qx; nx = 1; ny = 0; } else { depth = r - qy; nx = 0; ny = 1; }
    const k = Math.max(0, 1 - Math.max(0, depth) / rim), m = 1 - Math.sqrt(Math.max(0, 1 - k * k)), i = (y * w + x) * 4;
    d.data[i] = 128 - 127 * m * nx * Math.sign(px); d.data[i + 1] = 128 - 127 * m * ny * Math.sign(py); d.data[i + 2] = 128; d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0); return c.toDataURL();
}

export function glassBar(nav, lens) {
  const row = document.createElement("span"); row.className = "lrow"; lens.replaceChildren(row);
  const flat = () => matchMedia("(min-width:960px)").matches; // on a wide screen the bar stands upright and has no lens
  const buttons = () => [...nav.querySelectorAll("button")].filter(b => b.offsetWidth);
  // x and w: the lens now. lift: 0 resting, 1 held or moving. Each has its own speed.
  const s = { x: 0, w: 0, lift: 0, vx: 0, vw: 0, vl: 0 }, to = { x: 0, w: 0, lift: 0 }; let raf = 0, last = 0, placed = false, held = null, size = "";

  function copy() { // the row again, for inside the lens
    row.replaceChildren(...buttons().map(b => { const c = document.createElement("span"); c.className = "lb" + (b.classList.contains("news") ? " news" : ""); c.innerHTML = b.innerHTML; c.style.left = b.offsetLeft + "px"; c.style.width = b.offsetWidth + "px"; return c; }));
    row.style.width = nav.clientWidth + "px";
  }
  function draw() {
    const pull = Math.min(.22, Math.abs(s.vx) / 5200), grow = s.lift * 9, w = s.w * (1 + pull) + grow, h = 1 + s.lift * .16 - pull * .5, x = s.x - (w - s.w) / 2, zoom = 1 + s.lift * .16;
    lens.style.width = w + "px"; lens.style.transform = `translateX(${x}px) scaleY(${h})`; lens.style.setProperty("--lift", s.lift.toFixed(3));
    row.style.transformOrigin = `${x + w / 2}px 50%`; row.style.transform = `translateX(${-x}px) scale(${zoom},${zoom / h})`;
    for (const b of buttons()) { // the row below has a hole exactly where the lens is
      const a = Math.max(0, Math.min(b.offsetWidth, x - b.offsetLeft)), z = Math.max(0, Math.min(b.offsetWidth, x + w - b.offsetLeft)), m = z > a ? `linear-gradient(90deg,#000 ${a}px,transparent ${a}px,transparent ${z}px,#000 ${z}px)` : "";
      if (b._m !== m) { b._m = m; b.style.webkitMaskImage = b.style.maskImage = m; }
    }
  }
  const spring = (k, v, dt, pull, damp) => { s[v] += ((to[k] - s[k]) * pull - s[v] * damp) * dt; s[k] += s[v] * dt; };
  function step(t) {
    let dt = Math.min(.034, (t - last) / 1000 || .016); last = t;
    for (; dt > 0; dt -= .004) { const d = Math.min(dt, .004); held ? spring("x", "vx", d, 1500, 70) : spring("x", "vx", d, 330, 29); spring("w", "vw", d, 330, 32); spring("lift", "vl", d, 420, 34); }
    if (!held) to.lift = Math.abs(to.x - s.x) > 10 ? 1 : 0; // it settles onto the bar as it arrives
    const rest = !held && Math.abs(to.x - s.x) < .1 && Math.abs(s.vx) < 2 && Math.abs(to.w - s.w) < .1 && Math.abs(s.lift) < .004 && Math.abs(s.vl) < .05;
    if (rest) { s.x = to.x; s.w = to.w; s.lift = s.vx = s.vw = s.vl = 0; raf = 0; } else raf = requestAnimationFrame(step);
    lens.classList.toggle("moving", !rest); draw();
  }
  const run = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
  function bend() { // made again only when the bar changes size
    const w = nav.offsetWidth, h = nav.offsetHeight; if (!w || size === w + "x" + h || !canBend()) return; size = w + "x" + h;
    let box = document.getElementById("bendBox"); if (!box) { box = document.createElementNS(NS, "svg"); box.id = "bendBox"; box.setAttribute("aria-hidden", "true"); box.setAttribute("width", 0); box.setAttribute("height", 0); box.style.position = "absolute"; document.body.append(box); }
    box.innerHTML = `<filter id="bend" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${bendMap(w, h, Math.min(32, h / 2), 22)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale="64" xChannelSelector="R" yChannelSelector="G"/></filter>`;
    nav.classList.add("bends");
  }
  function place() {
    bend(); if (flat()) { buttons().forEach(b => { b._m = ""; b.style.webkitMaskImage = b.style.maskImage = ""; }); return; }
    const b = nav.querySelector("button.on"); if (!b?.offsetWidth) return; copy(); if (held?.moved) return;
    to.x = b.offsetLeft; to.w = b.offsetWidth;
    if (!placed || calm()) { placed = true; Object.assign(s, { x: to.x, w: to.w, lift: 0, vx: 0, vw: 0, vl: 0 }); draw(); } else if (to.x !== s.x || to.w !== s.w) run(); else if (!raf) draw();
  }
  // a finger on the bar picks the lens up and takes it along; where it lets go is the tab
  const near = x => buttons().reduce((a, b) => Math.abs(b.offsetLeft + b.offsetWidth / 2 - x) < Math.abs(a.offsetLeft + a.offsetWidth / 2 - x) ? b : a);
  const inside = e => { const r = nav.getBoundingClientRect(); return (e.clientX - r.left) * nav.offsetWidth / r.width; };
  nav.addEventListener("pointerdown", e => { if (flat() || calm() || e.button) return; held = { id: e.pointerId, from: e.clientX, moved: false }; });
  addEventListener("pointermove", e => {
    if (!held || e.pointerId !== held.id) return; if (!held.moved && Math.abs(e.clientX - held.from) < 8) return;
    held.moved = true; const x = inside(e), b = near(x); to.w = b.offsetWidth; to.x = Math.max(4, Math.min(nav.clientWidth - to.w - 4, x - to.w / 2)); to.lift = 1; run();
  }, { passive: true });
  const drop = e => {
    if (!held || e.pointerId !== held.id) return; const was = held; held = null; if (!was.moved) return;
    const stop = c => { if (c.isTrusted) { c.stopPropagation(); c.preventDefault(); } }; nav.addEventListener("click", stop, true); setTimeout(() => nav.removeEventListener("click", stop, true), 60); // letting go is not a second tap
    const b = e.type === "pointerup" ? near(to.x + to.w / 2) : nav.querySelector("button.on"); if (b.classList.contains("on")) { to.x = b.offsetLeft; to.w = b.offsetWidth; run(); } else b.click();
  };
  addEventListener("pointerup", drop); addEventListener("pointercancel", drop);
  document.fonts?.ready.then(place);
  return { place };
}
