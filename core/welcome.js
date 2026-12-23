// Setting up a new person, on the phone and the laptop: one ring from start to finish. The group sits around it, it carries your initial,
// splits into your subjects, turns to set your hours, shows one focus, and then flies into place as your timer.
import { play } from "./sound.js";
const C = 104, NS = "http://www.w3.org/2000/svg", STEPS = ["hello", "name", "subjects", "weekly", "split", "focus"], MAX_WEEK = 60;
const GOALS = [[25, "Short", "25 min"], [45, "Standard", "45 min"], [60, "Long", "1 hour"], [90, "Deep", "1.5 hours"]];
export const PRESETS = ["Biology", "Chemistry", "Physics", "Maths", "English", "Computer Science"];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const svg = (tag, a) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); return e; };
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const wait = ms => new Promise(r => setTimeout(r, ms));

/* o: first, name, placeholder, color, friends [{ name, color }], subjects, targets, goal, room { off, on }?, buzz(pattern),
      save(data) (throws a readable error), cancel(), land() (shows the page behind, returns what the ring becomes), done() */
export function createWelcome(root, o) {
  const buzz = o.buzz || (() => {}), from = o.first ? 0 : 1;
  const W = { i: from, name: o.name || "", subjects: [...(o.subjects || [])], targets: { ...(o.targets || {}) }, goal: o.goal || 45, busy: false };
  const sum = () => W.subjects.reduce((n, k) => n + (W.targets[k] || 0), 0);
  let weekly = Object.values(W.targets).reduce((a, b) => a + (Number(b) || 0), 0), split = !!weekly, turn = null; weekly ||= 10;
  root.className = "wl"; root.replaceChildren();

  if (o.room) { const r = el("div", "wl-room"); for (const k of ["off", "on"]) { const i = el("img", k); i.src = o.room[k]; i.alt = ""; r.append(i); } root.append(r); }
  const top = el("header", "wl-top"), back = el("button", "wl-back"), bar = el("div", "wl-bar"), fill = el("i"), skip = el("button", "wl-skip", o.first ? "Skip" : "Cancel");
  back.type = skip.type = "button"; back.setAttribute("aria-label", "Back"); back.append(svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" })); back.firstChild.append(svg("path", { d: "M15 5l-7 7 7 7" }));
  bar.append(fill); top.append(back, bar, skip);
  const stage = el("div", "wl-stage"), ring = svg("svg", { viewBox: "0 0 260 260", "aria-hidden": "true" }), ticks = svg("g", { class: "wl-ticks" }), core = el("div", "wl-core");
  for (let i = 0; i < 60; i++) ticks.append(svg("line", { x1: 130, x2: 130, y1: i % 5 ? 7 : 4, y2: 10, transform: `rotate(${i * 6} 130 130)`, class: i % 5 ? "" : "m" }));
  ring.append(ticks, svg("circle", { cx: 130, cy: 130, r: C, class: "wl-track" }));
  const segs = Array.from({ length: 12 }, () => { const c = svg("circle", { cx: 130, cy: 130, r: C, pathLength: 1, class: "wl-seg" }); ring.append(c); return c; });
  const head = svg("circle", { cx: 130, cy: 26, r: 9, class: "wl-head" }); ring.append(head);
  const faces = el("div", "wl-faces"), shown = (o.friends || []).slice(0, 8);
  shown.forEach((f, i) => { const a = (i / shown.length) * Math.PI * 2 - Math.PI / 2, d = el("i", "", f.name.slice(0, 1).toUpperCase()); d.style.cssText = `--x:${(Math.cos(a) * 40).toFixed(2)}%;--y:${(Math.sin(a) * 40).toFixed(2)}%;--n:${i};background:${f.color}`; faces.append(d); });
  stage.append(ring, faces, core);
  const pane = el("div", "wl-pane"), foot = el("footer", "wl-foot"), err = el("p", "wl-err"), next = el("button", "wl-next");
  next.type = "button"; err.setAttribute("role", "alert"); foot.append(err, next);
  root.append(top, stage, pane, foot);

  // list = lengths that add up to at most 1; several pieces get a gap between them.
  function arcs(list) {
    let at = 0; const gap = list.length > 1 ? .034 : 0;
    segs.forEach((c, i) => {
      const len = list[i] || 0;
      c.style.strokeDasharray = `${Math.max(0, len - gap).toFixed(4)} 2`; c.style.transform = `rotate(${((at + gap / 2) * 360 - 90).toFixed(2)}deg)`; c.style.opacity = len > gap ? 1 : 0; at += len;
    });
    head.style.transform = `rotate(${(at * 360).toFixed(2)}deg)`;
  }
  function middle(big, small) {
    let b = core.querySelector("b"); if (!b) { core.replaceChildren(b = el("b"), el("span")); }
    if (b.textContent !== big) { b.textContent = big; }
    core.lastChild.textContent = small;
  }
  const share = () => { const t = sum(); return t ? W.subjects.map(k => (W.targets[k] || 0) / t) : W.subjects.map(() => 1 / W.subjects.length); };
  const even = () => { const n = W.subjects.length, base = Math.floor(weekly / n); let extra = weekly - base * n; W.targets = Object.fromEntries(W.subjects.map(k => [k, base + (extra-- > 0 ? 1 : 0)])); split = true; };
  const round = (text, label, on) => { const b = el("button", "wl-round", text); b.type = "button"; b.setAttribute("aria-label", label); b.onclick = on; return b; };

  const DRAW = {
    hello() {
      const names = (o.friends || []).map(f => f.name), n = names.length;
      const who = n > 3 ? `${names[0]}, ${names[1]} and ${n - 2} others are already here. ` : n > 1 ? `${names.slice(0, -1).join(", ")} and ${names[n - 1]} are already here. ` : n ? `${names[0]} is already here. ` : "";
      core.replaceChildren(); arcs(n ? [] : [.2]);
      return ["Welcome to Study Clash", who + "Let's set up your timer. It takes about a minute.", [], "Let's go"];
    },
    name() {
      const me = el("div", "wl-me"), i = el("input", "wl-input"), say = () => { me.textContent = (W.name.trim() || o.placeholder).slice(0, 1).toUpperCase(); };
      me.style.background = o.color; core.replaceChildren(me); say(); arcs([]);
      i.maxLength = 24; i.placeholder = o.placeholder; i.value = W.name; i.setAttribute("aria-label", "Name"); i.autocomplete = "off"; i.oninput = () => { W.name = i.value; say(); };
      i.dataset.first = "";
      return ["What should friends call you?", "This is the name they see in the rankings.", [i]];
    },
    subjects() {
      const all = [...PRESETS, ...W.subjects.filter(x => !PRESETS.includes(x))], tags = el("div", "wl-tags"), row = el("div", "wl-add"), i = el("input", "wl-input"), add = el("button", "wl-plain", "Add");
      const show = () => { arcs(W.subjects.map(() => 1 / W.subjects.length)); middle(String(W.subjects.length), W.subjects.length === 1 ? "subject" : "subjects"); };
      const flip = (k, on) => {
        if (on && W.subjects.length >= 12) { err.textContent = "Up to 12 subjects."; return false; }
        W.subjects = on ? [...W.subjects, k] : W.subjects.filter(x => x !== k); split = false; err.textContent = ""; buzz(4); play.pick(); show(); return true;
      };
      const tag = k => { const b = el("button", "wl-tag", k); b.type = "button"; b.setAttribute("aria-pressed", W.subjects.includes(k)); b.onclick = () => { const on = !W.subjects.includes(k); if (flip(k, on)) b.setAttribute("aria-pressed", on); }; return b; };
      add.type = "button"; add.onclick = () => {
        const v = i.value.trim().slice(0, 24); if (!v) return;
        const same = all.find(x => x.toLowerCase() === v.toLowerCase());
        if (same) { if (!W.subjects.includes(same)) [...tags.children].find(b => b.textContent === same).click(); } else if (flip(v, true)) { all.push(v); tags.append(tag(v)); }
        if (!err.textContent) i.value = "";
      };
      i.maxLength = 24; i.placeholder = "Another subject"; i.setAttribute("aria-label", "Another subject"); i.onkeydown = e => { if (e.key === "Enter" && i.value.trim()) { e.preventDefault(); e.stopPropagation(); add.onclick(); } };
      tags.append(...all.map(tag)); row.append(i, add); show();
      return ["What are you studying?", "Each subject gets its own hours and its own study room.", [tags, row]];
    },
    weekly() {
      const row = el("div", "wl-day"), hint = el("span");
      const show = () => { arcs([weekly / MAX_WEEK]); middle(String(weekly), weekly === 1 ? "hour a week" : "hours a week"); hint.textContent = `About ${(weekly / 7).toFixed(1).replace(/\.0$/, "")} hours a day`; stage.setAttribute("aria-valuenow", weekly); };
      const set = v => { v = Math.max(1, Math.min(MAX_WEEK, Math.round(v))); if (v === weekly) return; weekly = v; split = false; buzz(4); play.notch(); show(); };
      turn = { set: f => { const v = f * MAX_WEEK; if (Math.abs(v - weekly) < MAX_WEEK / 2) set(v); }, step: d => set(weekly + d) };
      row.append(round("−", "Less", () => set(weekly - 1)), hint, round("+", "More", () => set(weekly + 1))); show();
      return ["How many hours a week?", "Turn the ring. Around 10 is a good start.", [row]];
    },
    split() {
      if (!split) even();
      const list = el("div", "wl-list"), show = () => { weekly = Math.max(1, sum()); arcs(share()); middle(String(sum()), "hours a week"); };
      list.append(...W.subjects.map((k, n) => {
        const r = el("div", "wl-row"), v = el("b", "", (W.targets[k] || 0) + " h"), set = d => { const was = W.targets[k] || 0, now = Math.max(0, Math.min(30, was + d)); if (now === was) return; W.targets[k] = now; v.textContent = now + " h"; buzz(4); play.notch(); show(); };
        r.onpointerenter = () => segs[n].classList.add("hot"); r.onpointerleave = () => segs[n].classList.remove("hot");
        r.append(el("span", "", k), round("−", "Less " + k, () => set(-1)), v, round("+", "More " + k, () => set(1))); return r;
      }));
      show(); return ["Share them out", "Give more time to the ones that need it.", [list]];
    },
    focus() {
      const box = el("div", "wl-goals"), show = () => { arcs([Math.min(1, W.goal / 90)]); middle(W.goal + ":00", "one focus"); [...box.children].forEach(b => b.setAttribute("aria-pressed", Number(b.dataset.v) === W.goal)); };
      box.append(...GOALS.map(([v, a, b]) => { const x = el("button", "wl-goal"); x.type = "button"; x.dataset.v = v; x.append(el("span", "", a), el("small", "", b)); x.onclick = () => { W.goal = v; buzz(4); play.pick(); show(); }; return x; }));
      show(); return ["How long is one focus?", "Your goal for one session. You can change it every time.", [box], o.first ? "Finish" : "Save"];
    }
  };
  function draw(dir) {
    const step = STEPS[W.i]; turn = null; err.textContent = ""; segs.forEach(c => c.classList.remove("hot")); root.dataset.step = step; root.classList.toggle("lit", W.i > 0);
    ["role", "tabindex", "aria-label", "aria-valuemin", "aria-valuemax", "aria-valuenow"].forEach(a => stage.removeAttribute(a));
    const [title, lead, parts, label = "Next"] = DRAW[step](), h = el("h1", "", title); h.tabIndex = -1;
    if (turn) { const a = { role: "slider", tabindex: 0, "aria-label": "Hours a week", "aria-valuemin": 1, "aria-valuemax": MAX_WEEK, "aria-valuenow": weekly }; for (const k in a) stage.setAttribute(k, a[k]); }
    const all = [h, el("p", "wl-lead", lead), ...parts]; all.forEach((n, i) => { n.classList.add("wl-in"); n.style.setProperty("--n", i); });
    pane.classList.toggle("back", dir < 0); pane.replaceChildren(...all); pane.scrollTop = 0;
    fill.style.transform = `scaleX(${(W.i - from) / (STEPS.length - 1 - from)})`; back.classList.toggle("off", W.i === from); back.disabled = W.i === from; next.textContent = label;
    const f = pane.querySelector("[data-first]"); (f && matchMedia("(pointer:fine)").matches ? f : h).focus({ preventScroll: true });
  }
  const data = () => { if (!W.subjects.length) W.subjects = PRESETS.slice(0, 4); if (!split) even(); return { name: W.name.trim().slice(0, 24) || o.placeholder, subjects: W.subjects, targets: Object.fromEntries(W.subjects.map(k => [k, W.targets[k] || 0])), goal: W.goal }; };
  async function finish() {
    if (W.busy) return; W.busy = true; next.disabled = skip.disabled = true; err.textContent = "";
    const keep = { subjects: [...W.subjects], split };
    try { await o.save(data()); } catch (e) { W.subjects = keep.subjects; split = keep.split; W.busy = false; next.disabled = skip.disabled = false; err.textContent = e.message; return; }
    if (!o.first) return o.done();
    // The ring closes, then flies to the timer it becomes.
    buzz([8, 60, 14]); play.start(); root.dataset.step = "end"; middle(W.goal + ":00", ""); arcs([1]);
    if (!calm()) await wait(900);
    const goal = o.land(), to = goal?.getBoundingClientRect(), r = stage.getBoundingClientRect(); root.classList.add("land");
    if (to?.width && !calm()) {
      // the timer it becomes stays out of sight until the ring is there, so there is never a second one
      goal.animate([{ opacity: 0 }, { opacity: 0, offset: o.fade ? .55 : .99 }, { opacity: 1 }], { duration: 800 });
      const k = o.fade ? to.height / r.height : to.width / r.width, move = `translate(${to.left + to.width / 2 - r.left - r.width / 2}px,${to.top + to.height / 2 - r.top - r.height / 2}px) scale(${k})`;
      await stage.animate([{ transform: "none", opacity: 1 }, { opacity: 1, offset: .45 }, { transform: move, opacity: o.fade ? 0 : 1 }], { duration: 800, easing: "cubic-bezier(.65,0,.2,1)", fill: "forwards" }).finished.catch(() => {});
    }
    o.done();
  }
  next.onclick = () => {
    if (W.busy) return;
    if (STEPS[W.i] === "subjects" && !W.subjects.length) { err.textContent = "Pick at least one subject."; buzz([20, 40, 20]); return; }
    if (W.i === STEPS.length - 1) return finish();
    W.i++; buzz(6); draw(1);
  };
  back.onclick = () => { if (W.i > from && !W.busy) { W.i--; buzz(4); draw(-1); } };
  skip.onclick = () => { if (!W.busy) o.first ? finish() : o.cancel(); };
  root.onkeydown = e => {
    e.stopPropagation(); // the page behind has its own keys
    if (e.key === "Enter" && !e.target.closest("button")) { e.preventDefault(); next.onclick(); }
    else if (turn && e.target === stage && /^Arrow/.test(e.key)) { e.preventDefault(); turn.step(/Up|Right/.test(e.key) ? 1 : -1); }
  };
  // Turning the ring with a finger or the mouse.
  const angle = e => { const r = stage.getBoundingClientRect(), a = Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) / Math.PI / 2; return a < 0 ? a + 1 : a; };
  stage.onpointerdown = e => { if (!turn) return; e.preventDefault(); stage.setPointerCapture(e.pointerId); stage.classList.add("held"); turn.set(angle(e)); };
  stage.onpointermove = e => { if (turn && stage.classList.contains("held")) turn.set(angle(e)); };
  stage.onpointerup = stage.onpointercancel = () => stage.classList.remove("held");
  root.classList.add("fresh"); draw(1); requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("fresh")));
}
