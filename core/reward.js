// What happens when something is finished or won, on the phone and the laptop. Each one is a real thing doing what it does:
// a counter rolls, a flap turns over, chips cross the table, a stamp comes down. No confetti. Short, and skipped by a tap.
import { stamp } from "../stamps.js";
import { inCairo, play, tune } from "./sound.js";
import { lamps } from "./lamps.js";
const NS = "http://www.w3.org/2000/svg", LEN = 2 * Math.PI * 104;
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k !== null && k !== undefined && k !== "")); return e; };
const svg = (tag, a, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); e.append(...kids); return e; };
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const at = (n, ms) => { n.style.setProperty("--at", ms + "ms"); return n; };

// A counter: every digit is a wheel that rolls to its number, the last one longest.
export function counter(text, ms = 0) {
  const box = el("span", "ct"); box.setAttribute("role", "text"); box.setAttribute("aria-label", text);
  let n = 0; for (const c of text) {
    if (!/\d/.test(c)) { box.append(el("i", "ct-c", c)); continue; }
    const turns = 10 * (1 + (n > 1)), wheel = el("i", "ct-w"); for (let k = 0; k <= turns + Number(c); k++) wheel.append(el("i", "", String(k % 10)));
    wheel.style.setProperty("--to", turns + Number(c)); at(wheel, ms); wheel.style.setProperty("--t", 900 + n++ * 220 + "ms"); box.append(el("i", "ct-d", wheel));
  }
  return box;
}
// A flap, like an old departure board: a question mark turns over and shows what you got.
export const flap = (text, ms) => { const f = at(el("span", "fl", el("i", "fl-a", "?"), el("i", "fl-b", text)), ms); f.setAttribute("aria-label", text); return f; };
// Passing a friend: the two lines change places. o: { me, name, was, now, theirs, face, myFace, rank, more }
export function passing(o, ms) {
  const line = (cls, face, name, pts) => el("div", "rw-ps rw-" + cls, face, el("b", "", name), el("span", "", pts));
  return at(el("div", "psg", el("div", "ps-h", `You passed ${o.name}${o.more ? ` and ${o.more} more` : ""}`), el("div", "ps-box", el("i", "ps-n rw-one", String(o.rank)), el("i", "ps-n rw-two", String(o.rank + 1)), line("them", o.face, o.name, o.theirs), line("me", o.myFace, "You", o.now))), ms);
}
export const face = (name, color) => { const f = el("i", "rw-face", name.slice(0, 1).toUpperCase()); f.style.background = color; return f; };
const pts = (d, ms, unit) => at(el("div", "rw-pts", "+", counter(String(d.pts), ms), unit ? el("small", "", unit) : null), ms);
function ring(part, ms) {
  const arc = svg("circle", { cx: 130, cy: 130, r: 104, class: "rw-ring-arc", "stroke-dasharray": LEN }); arc.style.setProperty("--off", LEN * (1 - part)); arc.style.setProperty("--len", LEN);
  return at(el("div", "rw-ring", svg("svg", { viewBox: "0 0 260 260", "aria-hidden": "true" }, svg("circle", { cx: 130, cy: 130, r: 104, class: "rw-ring-track" }), arc)), ms);
}

// The stake crosses over, coin by coin, to whoever won. Both people see the same two stacks, each from their own side.
// The coins land inside the short piece of music: the last one on its strong beat, 2.18 s for a win and 2.04 s for a loss.
const FLY = 640, coins = stake => Math.max(3, Math.min(10, Math.round(stake / 3))), lands = (n, i, won) => Math.round(950 + (won ? 1230 : 1090) * i / (n - 1));
// one flat coin: lying on the stack, and the same coin seen round while it spins through the air
const coin = (i, ms, cls = "rw-coin") => { const c = at(el("i", cls, el("i", "rw-arc", el("i", "rw-lie"), el("i", "rw-spin", el("i")))), ms); c.style.setProperty("--i", i); return c; };
function table(d, mine) {
  const n = coins(d.stake), count = (sign, on) => at(el("div", "rw-sum" + (on ? " rw-up" : ""), sign, counter(String(d.stake), 1050)), 900);
  const side = (f, name, won) => el("div", "rw-side" + (won ? " rw-won" : ""), f, el("b", "", name), el("div", "rw-well"), count(won ? "+" : "\u2212", won));
  return el("div", "rw-table rw-duel" + (mine ? "" : " rw-away"), side(d.me, "You", mine), side(d.face, d.name, !mine),
    el("div", "rw-coins", ...Array.from({ length: n }, (_, i) => { const c = coin(i, lands(n, i, mine) - FLY); c.style.setProperty("--back", n - 1 - i); return c; })));
}
function hand(beat, d, mine, tuned) { const n = coins(d.stake); if (!calm()) for (let i = 0; i < n; i++) { const t = lands(n, i, mine); beat(t - FLY, () => play.toss()); beat(t - 30, () => play.coin(i, mine), i === n - 1 ? (mine ? [14, 50, 22] : [30]) : 6); } if (!tuned) beat(lands(n, n - 1, mine) + 160, () => mine ? play.duel() : play.lost()); }
// a bet: your three coins, then three more drop on top
const BET = [700, 1000, 1300], stack = () => el("div", "rw-bet", ...[0, 1, 2].map(i => coin(i, 80 + i * 90, "rw-coin rw-set")), ...BET.map((t, i) => coin(3 + i, t - 480, "rw-coin rw-fall")));
const crown = () => el("i", "rw-crown", svg("svg", { viewBox: "0 0 24 16", "aria-hidden": "true" }, svg("path", { d: "M2 15 1 4l6 4 5-7 5 7 6-4-1 11z" })));

// The flat bracket, for a device without 3D: two people, the line goes up from one of them, and that one stands on top.
function pair(a, b, up) {
  const l = (p, c, i) => { const x = svg("path", { d: p, pathLength: 1, class: c }); x.style.setProperty("--i", i); return x; }, on = f => { const c = f.cloneNode(true); c.classList.add("rw-top"); return c; };
  return el("div", "rw-ko rw-pair", svg("svg", { viewBox: "0 0 320 150", "aria-hidden": "true" }, l("M40 122V84H280V122M160 84V56", "", 0), l(up === "b" ? "M280 122V84H160V48" : "M40 122V84H160V48", up === "b" ? "rw-theirs" : "rw-mine", 1.6)), el("div", "rw-feet", a, b), on(up === "b" ? b : a));
}
// the medals: the metal and the ribbon of each, the same as in My stats
export const TIER = { Bronze: ["#cf9566", "#7c2f22"], Silver: ["#c9c6bd", "#3d5364"], Gold: ["#e6bf72", "#4e5f3a"], Platinum: ["#b9cfc9", "#5b4460"], Diamond: ["#bcd3e6", "#2c3f56"] };
const STAR = "M60 28l9.700 19.700 21.700 3.200-15.700 15.300 3.700 21.600L60 77.600l-19.400 10.200 3.700-21.600-15.700-15.300 21.700-3.200z";
function medal(d) { // hangs from its ribbon, and turns from the old metal to the new one
  const disc = (tier, cls) => el("i", "rw-disc " + cls, svg("svg", { viewBox: "0 0 120 120" }, svg("circle", { cx: 60, cy: 60, r: 58, fill: TIER[tier][0] }), svg("circle", { cx: 60, cy: 60, r: 47, fill: "none", stroke: "rgba(0,0,0,.28)", "stroke-width": 2 }), svg("path", { d: STAR, fill: "rgba(0,0,0,.3)" }))), rib = TIER[d.tier][1];
  return el("div", "rw-medal", el("div", "rw-hang", svg("svg", { viewBox: "0 0 120 96", class: "rw-rib", "aria-hidden": "true" }, svg("path", { d: "M18 0h34l24 82-18 12z", fill: rib }), svg("path", { d: "M102 0H68L44 82l18 12z", fill: rib }), svg("path", { d: "M102 0H68L44 82l18 12z", fill: "rgba(255,255,255,.1)" })), el("div", "rw-turn", disc(d.from, "rw-old"), disc(d.tier, "rw-new")), el("i", "rw-shine")));
}
// two or more rings come from both sides and close into a chain
export const chain = (faces, cls = "") => { const n = faces.length, c = el("div", "chain " + cls, ...faces.map((f, i) => { const r = el("i", "ch", f); r.style.setProperty("--k", i - (n - 1) / 2); r.style.zIndex = i; return r; })); c.setAttribute("aria-hidden", "true"); return c; };
const LAMP = i => 250 + i * 170;
const hall = (kind, d, more) => ({ scene: "wall", data: { kind, me: d.mine_, board: d.board, path: d.path, at: d.at, ...more } }), score = (a, b) => `${a} to ${b}`;

/* o: behind (made inert while it shows), busy() (wait while true), closed(), buzz(pattern) */
export function createRewards(o) {
  const layer = el("div", "rw"), queue = []; let now = null, timers = [];
  layer.setAttribute("role", "dialog"); layer.setAttribute("aria-modal", "true"); layer.tabIndex = -1; layer.hidden = true; document.body.append(layer); // a click keeps the keys here, so Escape still works
  // the big ones are a film in the 3D hall (site/arena), kept together by one clock, the music's. Without a graphics card, or with "reduce motion", the flat picture shows
  let film = null, stood = 0; const clock = () => film ? stood = (performance.now() - film.t0) / 1000 : stood; // while it fades out the picture stands still
  const jump = to => { film.t0 = performance.now() - to * 1000; film.tune && tune.start(film.tune, to); };
  async function roll(job, card) {
    const me = now, f = job.film, host = el("div", "rw-stage"); layer.classList.add("rw-film"); layer.prepend(host); let stage = null, late = false;
    const build = (async () => { const [{ createStage }, scene] = await Promise.all([import("../arena/stage.js"), import(`../arena/${f.scene}.js`), f.tune && tune.load(f.tune), document.fonts?.load("600 40px Hanken")]); if (late) throw 0; const s = await createStage(host); try { const story = scene[f.scene](s, f.data); s.size(); story.film(0); await s.r.compileAsync(s.scene, s.cam); s.draw(0); return { s, story }; } catch (e) { s.end(); throw e; } })();
    try { const x = await Promise.race([build, new Promise((_, no) => setTimeout(no, 7000))]); stage = x.s; if (now !== me) { stage.end(); return; }
      film = { ...x, tune: f.tune, t0: performance.now(), end: () => stage.end() }; if (f.tune) tune.start(f.tune); layer.classList.add("rw-on"); stage.run(x.story.film, clock);
      const watch = () => { if (now !== me) return; const t = clock(); if (t >= x.story.card && !film.told) { film.told = true; layer.classList.add("rw-told"); } if (t >= x.story.len) return close(); timers.push(setTimeout(watch, 60)); }; watch(); (f.buzz || []).forEach(([ms, b]) => timers.push(setTimeout(() => o.buzz?.(b), ms)));
    } catch (e) { late = true; if (!stage) build.then(x => x.s.end(), () => {}); if (now !== me) return; host.remove(); layer.classList.remove("rw-film"); card.prepend(job.art); flat(job); }
  }
  const flat = job => {
    const me = now, name = job.tune || job.film?.tune; if (!job.stay) timers.push(setTimeout(close, name ? 9000 : 6500));
    if (!name) return job.start?.();
    layer.classList.add("rw-hold"); // the picture waits for its music, at most a second
    Promise.race([tune.load(name), new Promise(ok => setTimeout(ok, 1000))]).catch(() => {}).then(() => { if (now !== me) return; layer.classList.remove("rw-hold"); const tuned = tune.start(name); if (job.tune || !tuned) job.start?.(tuned); });
  };
  const beat = (ms, sound, buzz) => { timers.push(setTimeout(() => { sound(); if (buzz) o.buzz?.(buzz); }, calm() ? 0 : ms)); };
  const pay = (ms, sound) => { if (!calm()) beat(ms, () => play.roll(1200)); beat(ms + 1200, () => play[sound](), [10, 50, 14]); }; // the points roll in, then its own sound
  function close() {
    if (!now) return; const { back, why } = now; now = null; timers.forEach(clearTimeout); timers = []; layer.classList.add("out"); o.behind.inert = false; o.closed?.(why); tune.stop(); const reel = film; film = null;
    setTimeout(() => { reel?.end(); if (now) return; layer.hidden = true; layer.classList.remove("rw-film", "rw-on", "rw-told"); layer.replaceChildren(); layer.classList.remove("out"); if (back?.isConnected) back.focus?.({ preventScroll: true }); pump(); }, calm() ? 0 : reel ? 420 : 260);
  }
  function pump() {
    if (now || !queue.length) return;
    if (o.busy() || document.hidden) { clearTimeout(pump.t); pump.t = setTimeout(pump, 900); return; }
    const job = queue.shift(), it = job(), { title, sub, art, extra } = it, movie = it.film && !calm(); now = { back: document.activeElement, why: job.why };
    const btn = el("button", "rw-go", "Continue"); btn.type = "button";
    const h = el("h2", "", title), card = el("div", "rw-card", movie ? null : art, h, sub ? el("p", "", sub) : null, ...(extra || []), btn);
    layer.setAttribute("aria-label", title); layer.classList.remove("out", "rw-hold"); layer.replaceChildren(card); layer.hidden = false; o.behind.inert = true; btn.focus({ preventScroll: true });
    movie ? roll(it, card) : flat(it);
  }
  layer.onclick = () => film && !film.told ? jump(film.story.card) : close(); layer.onkeydown = e => { e.stopPropagation(); if (e.key === "Escape") close(); if (e.key === "Tab") e.preventDefault(); };
  document.addEventListener("visibilitychange", pump);
  const add = job => { queue.push(job); pump(); };

  const WIN = {
    duel: d => ({ title: "You won the duel", tune: inCairo() && "duel", sub: `${d.name}'s ${d.stake} points are yours.`, art: table(d, true), start: tuned => hand(beat, d, true, tuned) }),
    loss: d => ({ title: `${d.name} won the duel`, tune: inCairo() && "lost", sub: `Your ${d.stake} points went over. Tomorrow is a new day.`, art: table(d, false), start: tuned => hand(beat, d, false, tuned) }),
    // the best of the month: the crown comes down on your head
    master: d => ({ title: `Master of ${d.month}`, sub: `You beat ${d.name}, ${d.mine} to ${d.theirs}.`, extra: [pts(d, d.board && !calm() ? 500 : 2500)], film: d.board && { ...hall("cup", d, { sun: true }), tune: "cup", buzz: [[11350, [40, 60, 40, 60, 90]]] },
      art: el("div", "rw-master", el("i", "rw-rays"), crown(), d.me, d.face), start: () => { play.master(); if (!calm()) { beat(2350, () => {}, [30, 60, 30, 60, 60]); beat(2500, () => play.roll(1200)); } } }),
    // the stake you put down gets matched
    bet: d => ({ title: "Bet won", sub: `You said ${d.hours} h, and you did it.`, extra: [pts(d, 1400)], art: stack(), start: () => { if (!calm()) { [0, 1, 2].forEach(i => beat(200 + i * 90, () => play.coin(i, false))); BET.forEach((t, i) => { beat(t - 480, () => play.toss()); beat(t - 30, () => play.coin(3 + i, true), 8); }); } pay(1400, "bet"); } }),
    // one ring for each teammate, closing one after the other
    quest: d => ({ title: "Team quest done", sub: d.sub, extra: [pts(d, 900 + d.faces.length * 260, "each")],
      art: el("div", "rw-team", ...d.faces.map((f, i) => { const r = ring(1, 200 + i * 260); r.append(f); return r; })), start: () => { if (!calm()) d.faces.forEach((_, i) => beat(1000 + i * 260, () => play.step(i), 6)); pay(900 + d.faces.length * 260, "team"); } }),
    // the knockout, on the wall of names. d.board and d.path come from koBoard or koEntryBoard (core/rules.js), d.mine_ is your name on the plate
    koin: d => ({ title: "You qualified", sub: `The knockout starts on ${d.day} at 6 PM. The 16 people with the most points play.`, art: pair(d.me, face("?", "var(--fill2)"), "a"), film: { ...hall("in", d), tune: "in", buzz: [[1470, 18]] } }),
    koround: d => ({ title: `You beat ${d.name}`, sub: `${score(d.mine, d.theirs)}. Next is the ${d.next}.`, art: pair(d.me, d.face, "a"), film: { ...hall("round", d), tune: "round", buzz: [[3590, [20, 40, 30]]] } }),
    koout: d => ({ title: `${d.name} goes through`, sub: `${score(d.theirs, d.mine)}. Your points still count everywhere else.`, art: pair(d.me, d.face, "b"), film: { ...hall("out", d), tune: "out" } }),
    kofinal: d => ({ title: `Second of ${d.players}`, sub: `${d.name} won the final, ${score(d.theirs, d.mine)}. You got all the way there.`, art: pair(d.me, d.face, "b"), film: { ...hall("final", d), tune: "final" } }),
    masterlost: d => ({ title: `Second in ${d.month}`, sub: `${d.name} won the Master final, ${score(d.theirs, d.mine)}.`, art: pair(d.me, d.face, "b"), film: { ...hall("final", d), tune: "final" } }),
    knockout: d => ({ title: "Knockout champion", sub: `${d.players} started. You're the last one left.`, extra: [pts(d, d.board && !calm() ? 500 : 1900)], film: d.board && { ...hall("cup", d), tune: "cup", buzz: [[11350, [40, 60, 40, 60, 90]]] },
      art: el("div", "rw-ko", svg("svg", { viewBox: "0 0 320 150", "aria-hidden": "true" }, ...[["M20 140V112H60V140M100 140V112H140V140M180 140V112H220V140M260 140V112H300V140", 0, ""], ["M40 112V84H120V112M200 112V84H280V112", 1, ""], ["M80 84V56H240V84", 2, ""], ["M20 140V112H40V84H80V56H160V44", 3, "rw-mine"]].map(([p, i, c]) => { const l = svg("path", { d: p, pathLength: 1, class: c }); l.style.setProperty("--i", i); return l; })), d.me),
      start: () => { if (!calm()) [0, 1, 2, 3].forEach(i => beat(250 + i * 350, () => play.round(i), 6)); beat(calm() ? 0 : 930, () => play.champion()); beat(1850, () => {}, [14, 60, 14, 60, 20]); } }),
    // the stamp comes down on the page
    flight: d => { const page = el("div", "rw-page"); page.innerHTML = stamp(d.city, d.code, d.date, { cls: "rw-stamp" }); // only our own city names go in here
      return { title: `Welcome to ${d.city}`, sub: "Stamped in your passport, and the city is open as a room on a laptop.", extra: d.pts ? [pts(d, 1100)] : [], art: page, start: () => { beat(420, () => play.stamp()); if (!calm()) beat(745, () => {}, 24); beat(1300, () => play.land()); } }; }
  };
  WIN.together = d => ({ title: "You all finished", sub: d.sub, extra: [pts(d, 1500, "each")], art: chain(d.faces, "big go"), start: () => { beat(260, () => play.link(), 12); pay(1500, "team"); } });
  // a round number of days: the lamps light one after the other, up to today
  WIN.streak = d => { const n = Math.min(7, d.days), art = el("div", "rw-lamps"); art.innerHTML = lamps(d.city, d.days, "row"); // only our own drawings go in here
    return { title: `${d.days} days in a row`, sub: d.days < 7 ? "Study 30 minutes tomorrow and the next lamp lights." : "Study 30 minutes tomorrow to keep them all lit.", art, start: () => { for (let i = 0; i < n; i++) if (!calm() || i === n - 1) beat(LAMP(i), () => play.streak(i, i === n - 1), i === n - 1 ? [12, 40, 12] : 5); } }; };
  WIN.medal = d => ({ title: `${d.tier} in ${d.subject}`, sub: `${d.hours} hours studied.${d.next ? ` ${d.next} comes at ${d.nextAt}.` : " There is nothing above this one."}`, art: medal(d), start: () => beat(620, () => play.medal(), [10, 60, 20]) });
  WIN.week = d => ({ title: "The week is yours", sub: `${d.pts} points, more than anyone else.`, art: el("div", "rw-master rw-week", el("i", "rw-rays"), crown(), d.me), start: () => beat(300, () => play.week(), [0, 740, 40]) });
  return {
    win: (kind, data, shown) => add(Object.assign(() => { shown?.(); return WIN[kind](data()); }, { why: kind })),
    // a finished session on the phone: the ring you were watching, with what it earned
    session: s => add(() => {
      const r = ring(Math.min(1, s.minutes / s.goal), 150), mid = el("div", "rw-ring-in", counter(s.total.toFixed(1), 150), el("small", "", "points")); r.append(mid);
      let ms = 1300; const row = (a, b) => at(el("div", "rw-row", el("span", "", a), b), ms += 160);
      const rows = [...s.rows.map(([a, b]) => row(a, el("b", "", b)))];
      if (s.surprise) rows.push(row("Surprise bonus", flap("+" + s.surprise, ms + 350)));
      const flip = ms + 700; if (s.passed) rows.push(passing(s.passed, ms += 500));
      return { title: s.title, sub: s.sub, art: at(r, 150), extra: [el("div", "rw-rows", ...rows)], stay: true,
        start: () => { if (!calm()) { beat(150, () => play.roll(1150)); if (s.surprise) beat(flip - 230, () => play.flap(), 12); if (s.passed) beat(ms + 450, () => play.pass(), [10, 50, 14]); } beat(1350, () => s.minutes >= s.goal ? play.goal() : play.done(), [8, 40, 8]); } };
    }),
    job: (kind, d) => WIN[kind](d),
    get showing() { return !!now; }, close
  };
}
/* News waits, without a sound, until you open the tab it belongs to: the tab gets a small light, and the animation and its sound come together
   when you go there. If you are on that tab already, it waits for your next movement, so nothing plays in an empty room.
   o: here() the tab you see, place(home) the tab a kind of news lives on, busy() something else is open, mark(tab, on), play(kind, data, shown) */
export const HOME = { koin: "challenges", duel: "challenges", loss: "challenges", bet: "challenges", quest: "challenges", together: "challenges", lead: "challenges", koround: "knockout", koout: "knockout", kofinal: "knockout", knockout: "knockout", master: "knockout", masterlost: "knockout", flight: "travel", lamp: "me", streak: "me", medal: "me", week: "me", join: "challenges" };
export function createNews(o) {
  let list = [], marked = new Set(), free = 0;
  const at = n => o.place(HOME[n.kind]);
  function sign() { const on = new Set(list.map(at)); for (const t of new Set([...on, ...marked])) if (on.has(t) !== marked.has(t)) o.mark(t, on.has(t)); marked = on; }
  function open() { if (document.hidden || performance.now() < free || o.busy()) return; const go = list.filter(n => at(n) === o.here()); if (go.length) { list = list.filter(n => !go.includes(n)); go.forEach(n => o.play(n.kind, n.data, n.shown)); } sign(); }
  for (const t of ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"]) addEventListener(t, () => { if (list.length) open(); }, { passive: true });
  return { add(kind, data, shown) { if (kind === "lead") list = list.filter(n => n.kind !== "lead"); list.push({ kind, data, shown }); sign(); }, open, sign, hold(ms) { free = performance.now() + ms; setTimeout(open, ms + 20); } }; // hold: the page is still changing
}
// The place a moment was about lights up once when you are back on the page.
export function glow(box) { if (!box || calm()) return; for (const e of [box.querySelector("h3,b,.big,.kick") || box]) e.animate([{ color: "#ffd60a" }, { color: "#ffd60a", offset: .4 }, {}], { duration: 1800, easing: "ease-out" }); }
// The bar of a duel swings from the other side when the lead has changed hands.
export function swing(bar) { if (!bar || calm()) return; const w = parseFloat(bar.style.width); bar.animate([{ width: 100 - w + "%" }, { width: w + "%" }], { duration: 900, easing: "cubic-bezier(.3,1.3,.4,1)" }); }

// Streaks, medals, a won week, everyone in: each is told once on this device. The first time, what you already had stays quiet.
// o: uid, list (achievements in core/rules.js), store(key, value), add(why, data, shown)
const told = new Set();
export function achieve({ uid, list, store, add }) {
  const key = "sc_ach_" + uid, read = () => { try { return JSON.parse(store(key) || "null"); } catch { return null; } }, old = read();
  if (!Array.isArray(old)) { store(key, JSON.stringify(list.map(a => a.id))); return; }
  for (const a of list) { if (old.includes(a.id) || told.has(uid + a.id)) continue; told.add(uid + a.id); add(a.why, a, () => { const all = [...(read() || []), a.id], days = all.filter(x => /^(lamp|streak|join):/.test(x)); store(key, JSON.stringify([...all.filter(x => !days.includes(x)), ...days.slice(-20)])); }); }
}
// Today's lamp lights where it hangs, and the rings of a study together close where they are.
export function light(box) { const l = box?.querySelector(".lamps"); if (!l) return; const n = l.querySelectorAll(".lit").length; l.classList.remove("go"); void l.offsetWidth; l.classList.add("go"); play.streak(n - 1, true); }
export function join(box) { const c = box?.querySelector(".chain"); if (!c) return; c.classList.remove("go"); void c.offsetWidth; c.classList.add("go"); play.link(); }

// A duel you are in, counted live: tells when the lead changes hands. A hidden rival's timer is never given away, only what they saved.
let led = {};
export function leadChange(S, c, uid, nowMs) {
  const run = Object.entries(c.duelResults).find(([, r]) => !r.over && nowMs < r.to && (r.fromUid === uid || r.toUid === uid)); if (!run) return null;
  const [id, r] = run, mine = r.fromUid === uid, rival = mine ? r.toUid : r.fromUid;
  const live = (u, seen) => { const a = S.active[u]; return a && !a.pending && seen(a) && a.startMs >= r.from ? Math.max(0, (nowMs - a.startMs - (a.pausedMs || 0)) / 60000) : 0; };
  const gap = (mine ? r.a - r.b : r.b - r.a) + live(uid, () => true) - live(rival, a => !a.hidden), side = gap > .5 ? 1 : gap < -.5 ? -1 : 0, was = led[id];
  if (!side) return null; led[id] = side; return was && was !== side ? { ahead: side > 0, rival } : null;
}
// Who you went past today with this session. before = { uid: points }, me = your points before, add = what the session earned.
export function overtaken(before, uid, add) {
  const was = before[uid] || 0, now = was + add, list = Object.entries(before).filter(([u, p]) => u !== uid && p > was + 1e-9 && p < now - 1e-9).sort((a, b) => b[1] - a[1]);
  return list.length ? { uid: list[0][0], theirs: list[0][1], was, now, more: list.length - 1, rank: 1 + Object.entries(before).filter(([u, p]) => u !== uid && p >= now - 1e-9).length } : null;
}
