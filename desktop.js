// The laptop and iPad page: screens only. Points come from core/rules.js, the database from core/data.js.
import { createCuts, createSettings } from "./core/admin.js";
import * as D from "./core/data.js";
import * as R from "./core/rules.js";
import { COLORS, CROWN, icon, lamp } from "./core/look.js";
import { guide } from "./core/guide.js";
import { createWelcome } from "./core/welcome.js";
import { counter, createRewards, createNews, glow, swing, face, flap, leadChange, overtaken, passing, achieve, light, join, TIER } from "./core/reward.js";
import { alarm, music, muted, play, setCity, setMuted } from "./core/sound.js";
import { lamps } from "./core/lamps.js";
import { entrance } from "./core/entrance.js";
import { createRooms } from "./rooms.js";
import { createTravel } from "./travel.js";
const { MAX_MIN, DAY, KO_QUALIFY, KO_HOUR, QUEST_HOURS, PTS_PER_HOUR, START_WIN,
  DUEL_STAKES, togetherStake, ptsFor, dayKey, startOfWeek, addDays, atHour } = R;

/* ---------- small helpers ---------- */
const $ = id => document.getElementById(id);
const now = D.now;
const rule = (ms = now()) => R.ruleAt(S, ms); // the admin's numbers
const TZ = "Africa/Cairo";
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const still = matchMedia("(prefers-reduced-motion: reduce)");
function store(k, v) {
  try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, String(v)); } catch { return null; }
}

// Every name and text goes through esc(). The html`` tag runs it on everything it is given,
// so a name can never turn into code. Only pieces built by html`` or raw() go in as they are.
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
const raw = s => new Raw(s);
const safe = v => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(safe).join("") : v === false || v === null || v === undefined ? "" : esc(v);
const html = (s, ...v) => new Raw(s.reduce((a, x, i) => a + x + (i < v.length ? safe(v[i]) : ""), ""));

// Redraws only when something changed, and keeps the keyboard where it was.
function paint(box, content) {
  const s = safe(content);
  if (box._h === s) return;
  const f = box.contains(document.activeElement) ? document.activeElement.dataset.f : null;
  const on = box.classList.contains("slides") && box.querySelector(".on"), was = on && on.getBoundingClientRect();
  box.innerHTML = box._h = s;
  if (was?.width) glide(box, on.dataset.id, was);
  if (f) box.querySelector(`[data-f="${CSS.escape(f)}"]`)?.focus();
}
// The yellow line (or the light behind a switch) slides from the old choice to the new one.
const GLIDE = "cubic-bezier(.3,.9,.25,1)";
function glide(box, was, r) {
  const n = box.querySelector(".on"); if (!n || n.dataset.id === was || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const q = n.getBoundingClientRect(), o = { pseudoElement: "::after", duration: 420, easing: GLIDE };
  if (Math.abs(q.top - r.top) > 2) n.animate([{ transform: "scaleX(0)" }, { transform: "none" }], o); // it went to another row
  else n.animate([{ left: `${r.left - q.left}px`, right: `${q.right - r.right}px` }, { left: 0, right: 0 }], o);
}
// A ranked list whose rows slide to their new place. The order on screen is the order for the keyboard too.
function ranked(box, items) {
  const old = new Map([...box.children].map(e => [e.dataset.k, e])), tops = new Map([...old].map(([k, e]) => [k, e.offsetTop]));
  const had = box.contains(document.activeElement) ? document.activeElement : null;
  items.forEach((x, i) => {
    let e = old.get(x.k);
    if (!e) { e = document.createElement("button"); e.dataset.k = x.k; }
    old.delete(x.k);
    e.className = x.cls; if (x.act) { e.dataset.act = x.act; e.dataset.id = x.id; } else { delete e.dataset.act; }
    const s = safe(x.body); if (e._h !== s) e.innerHTML = e._h = s;
    if (box.children[i] !== e) box.insertBefore(e, box.children[i] || null);
  });
  old.forEach(e => e.remove());
  if (had?.isConnected && document.activeElement !== had) had.focus();
  if (still.matches) return;
  for (const e of box.children) {
    const dy = tops.has(e.dataset.k) ? tops.get(e.dataset.k) - e.offsetTop : 0;
    if (dy) e.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 450, easing: "cubic-bezier(.2,.7,.2,1)" });
  }
}

const pad = n => String(n).padStart(2, "0");
const fmtClock = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return pad(Math.floor(s / 60)) + ":" + pad(s % 60); };
const hm = min => { const m = Math.round(min); return `${Math.floor(m / 60)}:${pad(m % 60)}`; };
const hrs = min => (min / 60).toFixed(1);
const fmtPts = p => (Math.round(p * 10) / 10).toLocaleString("en-US");
const fmtLeft = ms => { if (ms <= 0) return "ended"; const h = Math.floor(ms / 3600000); return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h left` : h ? `${h}h left` : `${Math.ceil(ms / 60000)}m left`; };
const when = (ms, opts) => new Date(ms).toLocaleString("en-US", { timeZone: TZ, ...opts });
const dayDate = ms => when(ms, { month: "short", day: "numeric" });
const clockTime = ms => when(ms, { hour: "numeric", minute: "2-digit" });
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], LONG_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SUBJECTS = ["Biology", "Chemistry", "Physics", "Maths", "Computer Science", "English", "Arabic", "History", "Other"];
const PRESETS = ["Biology", "Chemistry", "Physics", "Maths", "English", "Computer Science"];
const CROWN_SVG = raw(CROWN);

/* ---------- state ---------- */
const S = {
  uid: null, username: "", isAdmin: false, ready: false,
  users: {}, teams: {}, sessions: [], active: {}, duels: {}, bets: {}, buys: {}, together: {}, meta: {},
  view: "home", per: "week", who: "people", calc: null,
  goal: Number(store("sc_goal")) || 45, subject: store("sc_subject") || "", mode: store("sc_mode") || "timer",
  brk: JSON.parse(store("sc_brk") || "null"),
  dim: store("sc_dim") !== "0", rain: store("sc_video") !== "0", window: store("sc_window") !== "0", env: store("sc_env") !== "0", clock: ["low", "off"].includes(store("sc_clock")) ? store("sc_clock") : "mid",
  sound: ["Rain", "Lo-fi", "Off"].includes(store("sc_snd")) ? store("sc_snd") : "Rain",
  stake: 10, duelH: Math.min(24, Math.max(1, Math.round(Number(localStorage.getItem("sc_duel_h"))) || 8)), tgMin: 45, stopping: false
};

/* ---------- people and points ---------- */
const nameOf = uid => S.users[uid]?.name || S.users[uid]?.username || "Someone";
const colorOf = uid => COLORS[[...uid].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
const teamOf = uid => Object.entries(S.teams).find(([, t]) => (t.members || []).includes(uid));
const teamName = uid => teamOf(uid)?.[1].name || "No team";
const seasonStart = () => S.meta.seasonStartMs || 0;
const questHours = () => S.meta.questHours || QUEST_HOURS;
function calc() {
  if (!S.calc || Math.abs(now() - S.calc.nowMs) > 10000) S.calc = R.compute(S, now());
  return S.calc;
}
const totals = (uid, from, to) => R.totals(calc(), uid, from, to);
const range = period => R.range(period === "day" ? "today" : period, now());
// Points count from one restart to the next: a week, unless the admin made it longer (rules.js, round).
const round = () => R.round(S, now());
const byName = (a, b) => nameOf(a).localeCompare(nameOf(b));
const everyone = () => Object.keys(S.users).sort(byName);
// Last week's winner on points wears the crown everywhere.
function crowned() {
  const c = calc();
  if (c.crowned) return c.crowned;
  const we = startOfWeek(now()), ws = addDays(we, -7);
  const pts = Object.keys(S.users).map(u => [u, totals(u, ws, we).pts]);
  const best = Math.max(0, ...pts.map(x => x[1]));
  return c.crowned = new Set(best > 0 ? pts.filter(x => x[1] === best).map(x => x[0]) : []);
}
const isLive = uid => !!S.active[uid] && !S.active[uid].pausedAtMs;
const crown = uid => crowned().has(uid) ? html`<i class="crown" title="Last week's winner">${CROWN_SVG}</i>` : "";
const av = (uid, size = 32) => html`<span class="av${isLive(uid) ? " live" : ""}${size < 32 ? " sm" : ""}" style="background:${colorOf(uid)};width:${size}px;height:${size}px">${nameOf(uid).slice(0, 1).toUpperCase()}</span>`;
const studied = a => Math.min(MAX_MIN * 60000, Math.max(0, now() - a.startMs - a.pausedMs));
const available = () => Math.max(0, Math.floor(R.available(S, S.uid, now(), undefined, calc())));
const mySubjects = () => { const l = S.users[S.uid]?.subjects; return l?.length ? l : SUBJECTS; };
const mine = () => S.sessions.filter(s => s.uid === S.uid);

/* ---------- toast, dialogs and layers ---------- */
function toast(msg, ms = 2800) {
  const t = $("toast"); t.innerHTML = safe(msg); t.classList.add("on");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), ms);
}
// Shows the friendly message if something didn't work. Resolves to true when it did.
const act = p => Promise.resolve(p).then(() => true, e => { toast(e.message); return false; });
const LAYERS = ["landSheet", "storySheet", "doneSheet", "modal", "confirm", "ritual"];
// Only the top layer can be clicked or reached with Tab.
function lock() {
  const top = [...LAYERS].reverse().find(id => $(id).classList.contains("on"));
  $("app").inert = !!top || $("guide").classList.contains("on") || !$("welcome").hidden || Rewards.showing;
  LAYERS.forEach(id => { $(id).inert = id !== top && $(id).classList.contains("on"); });
}
function openLayer(id, focus) {
  if (G) endGuide(); // something that needs an answer comes before the guide
  const l = $(id);
  if (!l.classList.contains("on")) l._back = document.activeElement;
  l.classList.add("on"); closePops(); lock();
  (focus || l.querySelector("input:not([hidden]):not([readonly]),button,select"))?.focus();
}
function closeLayer(id) {
  const l = $(id); if (!l.classList.contains("on")) return;
  l.classList.remove("on"); lock();
  if (l._back?.isConnected) l._back.focus();
}
let modal = null; // {draw, live}
function openModal(label, draw, live, cls = "") {
  modal = { draw, live };
  const box = $("modalBox"); box.className = "box " + cls; box._h = null; box.innerHTML = "";
  $("modal").setAttribute("aria-label", label);
  draw(box); openLayer("modal");
}
const closeModal = () => { modal = null; closeLayer("modal"); };
let answerConfirm = null;
function ask(text, value, yesTxt = "OK", noTxt = "Cancel") { // closing it without a choice: false, or null when the buttons have their own words
  answerConfirm?.(value === undefined ? false : "");
  return new Promise(res => {
    const inp = $("confirmInput");
    $("confirmText").textContent = text; inp.hidden = value === undefined; inp.value = value || "";
    $("confirmYes").textContent = yesTxt; $("confirmNo").textContent = noTxt;
    answerConfirm = yes => { answerConfirm = null; closeLayer("confirm"); res(value === undefined ? (noTxt !== "Cancel" && yes === null ? null : !!yes) : yes ? inp.value.trim() : ""); };
    openLayer("confirm", value !== undefined ? inp : $(noTxt === "Cancel" ? "confirmNo" : "confirmYes"));
  });
}
$("confirmYes").onclick = () => answerConfirm?.(true);
$("confirmNo").onclick = () => answerConfirm?.(false);
$("confirmInput").onkeydown = e => { if (e.key === "Enter") answerConfirm?.(true); };

/* ---------- signing in ---------- */
function gate(id) { ["boot", "login", "newpass", "app"].forEach(x => { $(x).hidden = x !== id; }); }
$("loginForm").onsubmit = async e => {
  e.preventDefault(); $("loginErr").textContent = ""; $("loginGo").disabled = true;
  try { await D.signIn($("lu").value, $("lp").value); }
  catch (x) { $("loginErr").textContent = x.message; }
  finally { $("loginGo").disabled = false; }
};
document.querySelectorAll("[data-show]").forEach(b => b.onclick = () => {
  const i = $(b.dataset.show), on = i.type === "password";
  i.type = on ? "text" : "password"; b.textContent = on ? "Hide" : "Show"; b.setAttribute("aria-pressed", on);
});
$("npForm").onsubmit = async e => {
  e.preventDefault(); $("npErr").textContent = ""; $("npGo").disabled = true;
  try { await D.changePassword($("npNow").value, $("npNew").value); toast("Password changed"); enter(); }
  catch (x) { $("npErr").textContent = x.message; }
  finally { $("npGo").disabled = false; }
};
D.onAccount(a => {
  if (!a) {
    if (S.uid) { location.reload(); return; } // start clean for the next person
    const why = store("sc_out"); if (why) { $("loginErr").textContent = why; store("sc_out", ""); }
    return gate("login");
  }
  if (!a.member) { location.replace("join.html"); return; }
  S.uid = a.uid; S.username = a.username; S.isAdmin = a.isAdmin;
  $("pmAdmin").hidden = !S.isAdmin;
  if (a.mustChange) { $("npUser").value = a.username; gate("newpass"); } else enter();
}, e => { $("boot").textContent = e.message; });

function enter() {
  gate("boot");
  D.watch(data => {
    if (!data.ready) return; // wait until everything has arrived
    const first = !S.ready;
    Object.assign(S, data, { ready: true, calc: null });
    const a = S.active[S.uid], me = S.users[S.uid] || {};
    if (a) {
      useMode(a.mode);
      // A Pomodoro started here ends itself here; one started on the phone ends on the phone.
      if (S.startedPomo && !a.pending) { S.startedPomo = false; store("sc_pomo_own", a.startMs); }
      if (ritualT) cancelRitual();
    }
    if (first) {
      if (me.goal && !store("sc_goal")) S.goal = me.goal;
      gate("app"); go(S.view);
      const next = () => {
        if (!(S.users[S.uid] || {}).onboardedAtMs) openWelcome(S.users[S.uid] || {});
        // Someone who joined on a phone hasn't seen this page yet.
        else if (!store("sc_guide_d") && !a) setTimeout(() => { if (S.ready && !document.querySelector(".sheet.on,.ritual.on") && !S.active[S.uid]) startGuide(); }, document.body.classList.contains("arriving") ? 1900 : 900);
      };
      // The first time on this laptop, also with an account made on a phone. A running timer goes first: then it waits for the next visit.
      if (!store("sc_entered") && !a && !still.matches) openEntrance(next); else next();
    }
    // A hidden timer has to be visible to teammates while you study together.
    if (a?.hidden && !a.pending && !a.switchedOff && liveTogether()) showForTogether(liveTogether().id);
    render();
  }, why => {
    if (why !== "removed") { toast("Lost the connection. Reload the page."); return; }
    store("sc_out", "You're not in this group any more. Ask Pola."); D.signOut();
  });
}

// Never without the person's yes (D-32).
async function showForTogether(id) {
  if (D.agreedTogether(id)) return act(D.showTimer());
  if (S.askedTogether === id || answerConfirm) return; // asked already, or another question is open
  S.askedTogether = id;
  if (!(await ask("Your team is studying together. Press OK to join: everyone sees your live timer while it runs, and your subject stays private."))) return;
  D.agreeTogether(id); act(D.showTimer());
}

/* ---------- tabs ---------- */
const DOCK = [["home", "Focus", "focus"], ["rooms", "Rooms", "rooms"], ["travel", "Travel", "travel"], ["ranks", "Rankings", "ranks"], ["challenges", "Challenges", "challenges"], ["knockout", "Knockout", "knockout"], ["me", "My stats", "me"]];
paint($("dock"), DOCK.map(([k, l, i]) => html`<button class="dk" data-go="${k}" title="${l}"${k === "knockout" ? raw(" hidden") : ""}>${raw(icon(i))}<span>${l}</span></button>`)); { const i = document.createElement("i"); i.id = "dkLine"; $("dock").append(i); }
// Changing tabs: a soft band of dark passes over the page towards the tab you chose. The old page goes out in front of it and the new one
// is already lit behind it, drifting the last bit into place. One movement for the whole page, no boxes jumping.
// Only clipping and moving, never masks: two moving masks over the 3D pictures sometimes crashed Chrome.
const ORDER = [...DOCK.map(x => x[0]), "admin"], LAYER = { home: "scene", rooms: "roomScene", travel: "travelScene" }, SWEEP = { duration: 680, easing: "cubic-bezier(.4,.1,.35,1)", fill: "both" }; let endSweep = null;
function sweep(from, to) {
  endSweep?.(); if (still.matches || !from || !S.ready) return;
  const dir = ORDER.indexOf(to) > ORDER.indexOf(from) ? 1 : -1, ground = v => v === "home" && document.body.classList.contains("flying") ? $("cabin") : $(LAYER[v]), band = $("sweep"), all = [];
  const run = (e, k, o = SWEEP) => e && all.push(e.animate(k, o)), cut = (l, r) => ({ clipPath: `inset(0 ${r}% 0 ${l}%)` }), OUT = 122, IN = -22;
  // the edge between the two pages runs from one side to the other, always under the middle of the band
  const fresh = dir > 0 ? [cut(0, OUT), cut(0, IN)] : [cut(OUT, 0), cut(IN, 0)], gone = dir > 0 ? [cut(IN, 0), cut(OUT, 0)] : [cut(0, IN), cut(0, OUT)];
  const old = [$(from), ground(from)].filter(Boolean); old.forEach(e => { e.classList.add("going"); run(e, gone); }); [$(to), ground(to)].forEach(e => run(e, fresh));
  band.hidden = false; run(band, [{ transform: `translateX(${dir > 0 ? -44 : 100}vw)` }, { transform: `translateX(${dir > 0 ? 100 : -44}vw)` }]);
  if ($(to).querySelector(":scope > .wrap")) run($(to), [{ transform: `translateX(${36 * dir}px)` }, { transform: "none" }], { duration: 840, easing: "cubic-bezier(.16,.8,.24,1)" });
  const end = endSweep = () => { clearTimeout(t); endSweep = null; band.hidden = true; old.forEach(e => e.classList.remove("going")); all.forEach(a => a.cancel()); }, t = setTimeout(end, 860);
}
// the yellow line under the tabs is one line that runs to the next tab: its front leaves first, its back catches up
let lineAt = null;
function line(run) {
  const on = document.querySelector(".dk.on"), i = $("dkLine"); if (!on || !on.offsetWidth) { i.style.opacity = 0; lineAt = null; return; }
  const box = on.getBoundingClientRect(), to = { left: box.left - $("dock").getBoundingClientRect().left, w: box.width }, k = p => ({ transform: `translateX(${p.left}px)`, width: p.w + "px" }), a = lineAt; i.style.opacity = 1; Object.assign(i.style, k(to)); lineAt = to;
  if (run && a && !still.matches && a.left !== to.left) { const l = Math.min(a.left, to.left), r = Math.max(a.left + a.w, to.left + to.w); i.getAnimations().forEach(x => x.cancel()); i.animate([{ ...k(a), easing: "cubic-bezier(.4,0,.6,1)" }, { ...k({ left: l + (r - l) * (to.left > a.left ? .3 : .08), w: (r - l) * .62 }), offset: .42, easing: "cubic-bezier(.2,.7,.2,1)" }, k(to)], 460); }
}
addEventListener("resize", () => line(false)); document.fonts?.ready.then(() => line(false));
// When a page opens, its pictures draw themselves once: bars fill, the week grows, the city stands up. The words are simply there.
let drawT = 0;
function draw(v) { const e = $(v); clearTimeout(drawT); document.querySelectorAll(".screen.fresh").forEach(x => x.classList.remove("fresh")); if (still.matches) return; void e.offsetWidth; e.classList.add("fresh"); drawT = setTimeout(() => e.classList.remove("fresh"), 2200); }
// The knockout's tab comes when it begins and goes a day after its result. The number keys follow the tabs that are there.
const tabsNow = () => [...document.querySelectorAll(".dk:not([hidden])")];
function koTab(open) {
  const b = document.querySelector(".dk[data-go=knockout]"); if (b.hidden === !open && b.dataset.set) return;
  b.hidden = !open; b.dataset.set = 1; tabsNow().forEach((x, i) => x.title = `${x.textContent} (${i + 1})`); line(false);
  if (!open && S.view === "knockout") go("challenges");
}
function go(v) {
  if (v === "admin" && !S.isAdmin) return;
  const changed = S.view !== v, from = S.view; S.view = v; closePops();
  document.querySelectorAll(".screen").forEach(s => s.classList.toggle("on", s.id === v));
  document.querySelectorAll(".dk").forEach(b => { const on = b.dataset.go === v; b.classList.toggle("on", on); on ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"); });
  document.body.classList.toggle("v-home", v === "home"); document.body.classList.toggle("v-rooms", v === "rooms");
  document.body.classList.toggle("v-travel", v === "travel");
  if (changed) { v === "rooms" ? Rooms.enter() : Rooms.leave(); v === "travel" ? Travel.enter() : Travel.leave(); }
  if (changed) $(v).scrollTop = 0;
  render(); line(changed); if (changed) draw(v); if (changed) { if (from && !S.entering && !G) play.tab(ORDER.indexOf(v) > ORDER.indexOf(from) ? 1 : -1); sweep(from, v); News.sign(); News.hold(still.matches ? 0 : 700); } // first the page, then its news
}

function render() {
  if (!S.ready) return;
  const move = settle(); setCity(cityAt());
  koTab(R.koOpen(calc()));
  paint($("profBtn"), html`${av(S.uid)}<b>${nameOf(S.uid)}</b>${crown(S.uid)}<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`);
  paint($("pmHead"), html`${av(S.uid, 40)}<div><b>${nameOf(S.uid)}</b><div class="muted small">${teamName(S.uid)}</div></div>`);
  ({ home: renderHome, rooms: Rooms.render, travel: Travel.render, ranks: renderRanks, challenges: renderChallenges, knockout: renderKnockout, me: renderMe, admin: renderAdmin })[S.view]();
  if (modal?.live) modal.draw($("modalBox"));
  celebrate();
  tick(); move?.();
}
setInterval(() => { if (S.ready) { S.calc = null; render(); } }, 10000);

/* ---------- focus: chips, friends, today's board ---------- */
function chip(act, value, label, on, off) {
  return html`<button class="chip${on ? " on" : ""}" data-act="${act}" data-id="${value}" data-f="${act}:${value}" aria-pressed="${on}" ${off ? raw("disabled") : ""}>${label}</button>`;
}
function renderHome() {
  const a = S.active[S.uid], others = Object.keys(S.active).filter(u => u !== S.uid && S.users[u]).sort((x, y) => S.active[x].startMs - S.active[y].startMs);
  paint($("friends"), html`<div class="fl-h">Studying now</div>${others.length ? others.slice(0, 5).map(u => html`<button class="friend" data-act="person" data-id="${u}" data-f="p:${u}">${raw(lamp(isLive(u)))}<span><b>${nameOf(u)}${crown(u)}</b><small>${S.active[u].subject}, <span class="num" data-live="${u}"></span></small></span></button>`) : html`<p>Nobody else is studying right now.</p>`}${others.length > 5 ? html`<p class="muted small">and ${others.length - 5} more</p>` : ""}<button class="link" data-go="rooms" data-f="seeroom">See the room</button>`);

  const list = mySubjects();
  if (!list.includes(S.subject)) S.subject = list[0];
  const shown = a && !list.includes(a.subject) ? [...list, a.subject] : list;
  paint($("subj"), shown.map(x => chip("subject", x, x, x === (a ? a.subject : S.subject), !!a)));
  paint($("mode"), [["timer", "Timer"], ["pomo", "Pomodoro"]].map(([k, l]) => chip("mode", k, l, S.mode === k, !!a)));
  paint($("goal"), [...new Set([25, 45, 60, 90, S.goal])].sort((x, y) => x - y).map(m => chip("goal", m, `${m} min`, m === S.goal, !!a)));

  const [ds, de] = range("today");
  const rows = everyone().map(u => ({ u, ...totals(u, ds, de) })).sort((x, y) => y.pts - x.pts || y.min - x.min);
  const fit = innerHeight < 840 ? 6 : 8;
  let top = rows.slice(0, fit);
  const meAt = rows.findIndex(r => r.u === S.uid);
  if (meAt >= fit) top = [...rows.slice(0, fit - 1), rows[meAt]];
  ranked($("lb"), top.map(r => ({
    k: r.u, cls: "lr" + (r.u === S.uid ? " me" : ""), act: "person", id: r.u,
    body: html`<span class="rk num">${rows.indexOf(r) + 1}</span><span><b>${nameOf(r.u)}${crown(r.u)}</b><small>${S.active[r.u] ? (S.active[r.u].pausedAtMs ? "On a break" : "Studying " + S.active[r.u].subject) : hm(r.min) + " today"}</small></span><span class="pt num">${Math.round(r.pts)}</span>`
  })));
  const anyone = rows.some(r => r.min > 0) || Object.keys(S.active).length;
  $("lbEmpty").hidden = !!anyone; $("lbEmpty").textContent = "No study yet today. The first session takes the lead.";
  $("liveN").textContent = `${Object.keys(S.active).length} studying`;
  rivalCheck(rows);
}

// "X just passed you on today's board": at most once a day, never after 9 PM.
let above = null, aboveDay = "";
function rivalCheck(rows) {
  const today = dayKey(now()), at = rows.findIndex(r => r.u === S.uid);
  const set = new Set(rows.slice(0, at).filter(r => r.pts > rows[at].pts).map(r => r.u));
  if (above && aboveDay === today) {
    const passer = [...set].find(u => !above.has(u));
    if (passer && store("sc_rival") !== today && R.cairoParts(now()).hour < 21) {
      store("sc_rival", today);
      toast(html`<span class="rival">${av(passer, 30)}<span><b>${nameOf(passer)} just passed you</b><span class="muted small">on today's board. One session puts you back ahead.</span></span></span>`, 4200);
    }
  }
  above = set; aboveDay = today;
}

/* ---------- how Focus moves ---------- */
// When the timer starts, stops or takes a break, what stays glides to its new place, what leaves fades out and what is new fades in. Words never fly.
let stage = "";
const parts = () => new Map([...$("centre").querySelectorAll(":scope > :not(.gorow,.lengths,#subj),.gorow > button,#subj .chip,.lengths .chip")].filter(e => e.offsetWidth && getComputedStyle(e).visibility !== "hidden").map(e => [e.id || e.dataset.f, { e, r: e.getBoundingClientRect() }]));
function settle() {
  const a = S.active[S.uid], is = `${!!a}|${!!a?.pausedAtMs}|${S.mode}|${!!S.brk}`, was = stage; stage = is;
  if (!was || was === is || S.view !== "home" || still.matches || $("app").inert) return null;
  const old = parts();
  return () => {
    const now_ = parts(); let i = 0;
    for (const [k, { e, r }] of now_) {
      const b = old.get(k); if (b) { const x = b.r.left + b.r.width / 2 - r.left - r.width / 2, y = b.r.top - r.top; if (Math.abs(x) + Math.abs(y) > 1) e.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: "none" }], { duration: 620, easing: GLIDE }); }
      else e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 480, delay: 160 + 30 * i++, easing: "ease-out", fill: "backwards" });
    }
    let j = 0;
    for (const [k, { e, r }] of old) if (!now_.has(k)) {
      const g = document.createElement("div"), c = e.cloneNode(true); g.className = "ghost" + (e.matches(".chip") ? " chips" : e.closest(".gorow") ? " gorow" : ""); c.removeAttribute("id"); c.hidden = false; g.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; g.setAttribute("aria-hidden", "true"); g.inert = true; g.append(c); $("home").append(g);
      g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, delay: 14 * j++, easing: "ease-out", fill: "forwards" }).finished.finally(() => g.remove());
    }
  };
}
// The clock turns to a new length like the drums of an old counter: one step for each digit that changes, up for longer and down for shorter.
function turn(t) {
  const c = $("clock"), old = shown; setClock(t); if (still.matches || !old || old === t || S.view !== "home") return false;
  const same = old.length === t.length, up = Number(t.replace(/\D/g, "")) > Number(old.replace(/\D/g, "")); play.dial(); let k = 0;
  [...t].forEach((ch, i) => {
    const from = same ? old[i] : "0"; if (!/\d/.test(ch) || from === ch) return;
    const run = up ? [from, ch] : [ch, from];
    const e = c.children[i], reel = document.createElement("i"); reel.className = "reel"; reel.append(...run.map(x => { const b = document.createElement("b"); b.textContent = x; return b; })); e.textContent = ""; e.classList.add("turning"); e.append(reel);
    reel.animate(up ? [{ transform: "none" }, { transform: "translateY(-1em)" }] : [{ transform: "translateY(-1em)" }, { transform: "none" }], { duration: 340 + 60 * k++, easing: "cubic-bezier(.5,.05,.2,1)", fill: "forwards" }).finished.then(() => { if (reel.parentNode === e) { e.classList.remove("turning"); e.textContent = ch; } }, () => {});
  });
  return true;
}
const freshText = e => e && !still.matches && e.animate([{ opacity: .15 }, { opacity: 1 }], { duration: 360, easing: "ease-out" }); // words change in place
// Every choice, on any page or in any window, takes on its colour softly and with one quiet touch.
document.addEventListener("click", e => {
  const b = e.target.closest?.(".chip,.seg button"); if (!b || b.disabled || b.classList.contains("on") || !b.dataset.f) return; const f = CSS.escape(b.dataset.f);
  setTimeout(() => { const n = document.querySelector(`[data-f="${f}"].on`); if (!n) return; if (!/^(goal|mode):/.test(n.dataset.f)) play.pick(); if (!still.matches) n.animate([{ color: byDay() ? "#77746a" : "#a1a1a8", ...(getComputedStyle(n).backgroundColor === "rgba(0, 0, 0, 0)" ? {} : { backgroundColor: "rgba(120,120,128,.3)" }) }, {}], { duration: 280, easing: "ease-out" }); });
}, true);

/* ---------- the timer ---------- */
const POMO_FOCUS = 25, POMO_SET = 4, MAX_BREAK = 20 * 60000;
const breakMin = () => Math.max(1, Math.round(S.goal / 5));
const pomoCount = () => store("sc_pomo_day") === dayKey(now()) ? Number(store("sc_pomo_n")) || 0 : 0;
const pomoHere = a => Number(store("sc_pomo_own")) === a.startMs;
// The study-together session you're in right now, if any.
const liveTogether = () => Object.values(calc().togetherResults).find(x => !x.over && x.rows.some(y => y.uid === S.uid && y.state === "live"));

function setMode(m) {
  if (S.active[S.uid] || m === S.mode) return;
  useMode(m); if (!turn(fmtClock(S.goal * 60000))) play.pick();
  render(); freshText($("sub"));
}
function useMode(m) {
  if (m === S.mode) return;
  S.mode = m; store("sc_mode", m);
  if (m === "pomo") { store("sc_goal_timer", S.goal); S.goal = POMO_FOCUS; }
  else { S.goal = Number(store("sc_goal_timer")) || S.goal; setBreak(null); }
  store("sc_goal", S.goal);
}
function setBreak(b) { S.brk = b; store("sc_brk", JSON.stringify(b)); }
function startBreak() {
  const n = pomoCount() + 1, long = n % POMO_SET === 0, len = breakMin() * (long ? 3 : 1) * 60000;
  store("sc_pomo_n", n); store("sc_pomo_day", dayKey(now()));
  setBreak({ end: now() + len, len, long });
  chime(); toast(long ? `Set done. Take ${len / 60000} minutes.` : `Nice. Take ${len / 60000} minutes.`, 4000);
  render();
}
function endBreak(quiet) {
  setBreak(null);
  if (!quiet) { call("Break's over", 60); toast("Break's over. Ready for the next focus?"); }
  render();
}

// The study room. Sitting down starts the timer; the camera's way to your desk takes the place of the countdown.
const Rooms = createRooms({ $, S, D, html, paint, av, nameOf, crown, isLive, mySubjects, still,
  sit: async () => { if (S.brk) setBreak(null); play.start(); return begin(); },
  toDesk: () => { go("home"); $("go").focus({ preventScroll: true }); } });
$("roomGo").onclick = () => Rooms.press();
for (const t of ["pointermove", "keydown", "wheel"]) addEventListener(t, () => Rooms.stay(), { passive: true });

const Travel = createTravel({ $, S, D, R, html, raw, safe, paint, av, chip, nameOf, everyone, mySubjects, teamOf, calc, now, hm, clockTime, dayDate, act, ask, toast, openModal, closeModal, openLayer, closeLayer, store, still, chime: () => chime() });
S.redrawModal = () => { if (modal) modal.draw($("modalBox")); };

// A 3 second countdown, then the timer starts.
let ritualT = 0;
function ritual(then) {
  let n = 3;
  const lines = ["Phone away. Breathe in.", "Breathe out. One subject only.", `${S.subject}. Here we go.`];
  const step = () => {
    if (!n) { cancelRitual(); play.start(); then(); return; }
    $("rtN").textContent = n; $("rtS").textContent = lines[3 - n];
    $("rtN").classList.remove("go-pop"); void $("rtN").offsetWidth; $("rtN").classList.add("go-pop");
    play.count(n); n--; ritualT = setTimeout(step, 1000);
  };
  openLayer("ritual", $("rtCancel")); step();
}
function cancelRitual() { clearTimeout(ritualT); ritualT = 0; closeLayer("ritual"); }
$("rtCancel").onclick = cancelRitual;

async function begin() {
  if (S.active[S.uid]) return;
  const mode = S.mode === "pomo" ? "pomo" : "timer";
  S.startedPomo = mode === "pomo";
  return act(D.start(S.subject || mySubjects()[0], mode));
}
function startClick() {
  if (!S.ready || S.active[S.uid] || ritualT) return;
  if (S.brk) setBreak(null);
  still.matches ? begin() : ritual(begin);
}
async function stopClick() {
  const a = S.active[S.uid], t = a && liveTogether();
  if (!a) return;
  if (t) {
    const left = t.minutes - Math.floor((now() - Math.max(a.startMs, t.from)) / 60000);
    if (left > 0 && !(await ask(`You're studying together. Stopping now, ${left} min early, means everyone on your team loses ${t.stake}.`))) return;
  }
  stop(false);
}
async function stop(quiet, max) {
  const a = S.active[S.uid];
  if (!a || S.stopping) return;
  S.stopping = true;
  // What the records were before this session, so a new best can be told apart.
  const prior = mine(), today = dayKey(now()), byDay = {};
  for (const s of prior) byDay[dayKey(s.startMs)] = (byDay[dayKey(s.startMs)] || 0) + s.minutes;
  const [dayFrom, dayTo] = range("day"), pts = Object.fromEntries(everyone().map(u => [u, totals(u, dayFrom, dayTo).pts]));
  const before = { pts, longest: Math.max(0, ...prior.map(s => s.minutes)), day: Math.max(0, ...Object.entries(byDay).filter(([k]) => k !== today).map(x => x[1])), today: byDay[today] || 0, n: prior.length };
  const { startMs, mode, subject, pausedMs } = a;
  const slow = setTimeout(() => toast("No internet yet. Keep this page open and it saves by itself."), 6000);
  try {
    const minutes = await D.stop(max);
    if (minutes === null) return;
    if (!minutes) { toast("Under a minute, so it wasn't saved."); return; }
    if (quiet && mode === "pomo") toast(`Saved ${minutes} min, +${fmtPts(ptsFor({ startMs, minutes, mode }))} pts`);
    else openDone({ minutes, mode, subject, startMs, pausedMs, before });
    return true;
  } catch (e) { S.retryAt = Date.now() + 15000; toast(e.message); }
  finally { clearTimeout(slow); S.stopping = false; }
}
// A timer someone forgot shouldn't earn 3 hours. After 90 minutes it asks once; without an answer it waits, and nothing is lost.
const ASK_MIN = 90; let askedFor = 0;
const sure = a => a.mode === "pomo" || Number(store("sc_sure")) === a.startMs || !!liveTogether();
async function stillStudying(a) {
  if (askedFor === a.startMs || answerConfirm) return; askedFor = a.startMs; calling = false; alarm.start("Still studying?");
  const over = now() - a.startMs >= MAX_MIN * 60000;
  const yes = await ask(over ? "Your timer reached 3 hours. Did you study the whole time?" : "Still studying? Your timer has been running for an hour and a half.", undefined, over ? "Yes, all of it" : "Yes, still going", "No, save 90 min");
  alarm.stop();
  if (S.active[S.uid]?.startMs !== a.startMs) return;
  if (yes === null) return void setTimeout(() => { askedFor = 0; }, 60000); // closed without an answer
  if (yes === false) stop(false, ASK_MIN); else store("sc_sure", a.startMs);
}
// The break's end and the last two minutes of a long one ring as well; any press or key on the page stops those.
let calling = false, warned = 0; const BREAK_WARN = 2 * 60000;
function call(words, sec) { calling = true; alarm.start(words, sec); }
for (const t of ["pointerdown", "keydown"]) addEventListener(t, () => { if (calling) { calling = false; alarm.stop(); } }, true);
function breakEnds(a) {
  if (warned === a.pausedAtMs) return; warned = a.pausedAtMs;
  call("Your break is ending", 20); toast("Your break ends in 2 minutes, then the session is saved. Press Resume to go on.", 8000);
}
const autoStop = () => Date.now() < (S.retryAt || 0) ? Promise.resolve(false) : stop(true);

function openDone({ minutes, mode, subject, startMs, pausedMs, before }) {
  S.calc = null;
  const id = `${S.uid}_${startMs}`, base = ptsFor({ startMs, minutes, mode }), drop = R.surpriseFor({ id, startMs, minutes }), boost = calc().boosted[id], long = R.longFor(calc(), S.uid, id);
  const news = [];
  if (before.longest && minutes > before.longest) news.push(["Longest session", `${minutes} min`, `old best ${before.longest} min`]);
  if (before.day && before.today + minutes > before.day && before.today <= before.day) news.push(["Biggest day", `${hrs(before.today + minutes)} h`, `old best ${hrs(before.day)} h`]);
  const extra = boost ? boost.extra : 0, total = base + extra + drop + long;
  let d = .5; const next = () => `--d:${(d += .4).toFixed(1)}s`;
  const box = $("doneBox");
  box.innerHTML = safe(html`<div class="dn-top"><div><div class="muted small">Session complete</div><h2>${minutes} min of ${subject}</h2>${pausedMs >= 60000 ? html`<div class="muted small">${Math.round(pausedMs / 60000)} min of breaks left out.</div>` : ""}</div></div>
    <div class="dn-pts"><span class="num" id="dnPts"></span><small>points</small></div>
    <div class="dn-list">
      <div class="dn-row" style="${next()}"><span>Session points</span><b class="num">+${base.toFixed(1)}</b></div>
      ${boost ? html`<div class="dn-row" style="${next()}"><span>${boost.kind === "booster" ? "Booster 1.25×" : `Comeback ${R.comebackX(startMs)}×`}</span><b class="num">+${extra.toFixed(1)}</b></div>` : ""}
      ${long ? html`<div class="dn-row" style="${next()}"><span>Long day, double points</span><b class="num">+${long.toFixed(1)}</b></div>` : ""}
      ${drop ? html`<div class="dn-row drop" style="${next()}"><span>Surprise bonus</span><b class="num" id="dnDrop"></b></div>` : ""}
      <div class="dn-row" style="${next()}"><span>New building in your city</span><b>#${before.n + 1}</b></div>
      ${news.map(([k, v, o]) => html`<div class="dn-row best" style="${next()}"><span><em>New best</em> ${k}</span><b class="num">${v}<small>${o}</small></b></div>`)}
    </div><div id="dnPass"></div><div class="dn-city">${citySVG(before.n + 1, true)}</div><button class="btn pri wide" data-act="closeDone">Nice</button>`);
  openLayer("doneSheet", box.querySelector("button"));
  play.roll(1250); setTimeout(() => minutes >= S.goal ? play.goal() : play.done(), 1450);
  $("dnPts").append(counter(total.toFixed(1), 250));
  if (drop) { const ms = parseFloat(box.querySelector(".drop").style.getPropertyValue("--d")) * 1000 + 450; $("dnDrop").append(flap("+" + drop, ms)); if (!still.matches) setTimeout(() => play.flap(), ms - 80); }
  const p = overtaken(before.pts, S.uid, total);
  if (p) { const ms = d * 1000 + 500; $("dnPass").append(passing({ name: nameOf(p.uid), now: p.now.toFixed(1), theirs: p.theirs.toFixed(1), rank: p.rank, more: p.more, face: face(nameOf(p.uid), colorOf(p.uid)), myFace: face(nameOf(S.uid), colorOf(S.uid)) }, ms)); if (!still.matches) setTimeout(() => play.pass(), ms + 450); }
}

// City skyline: one building for every finished session.
const byDay = () => document.documentElement.dataset.look === "light";
function citySVG(n, rise) {
  const sun = byDay(), P = sun ? { cols: ["#d9775b", "#e9dcc0", "#7f9fb5", "#f3c98b", "#a9b89a"], back: "#c3d3db", sky: "#dcebf2", mast: "#4c4a42", roof: "#4c4a42", street: "#8f8b80", w: ["#33566b", "#fffdf6"] } : { cols: ["#3a3a3f", "#2f3340", "#44403a", "#34393a", "#3d3642"], back: "#1a1a1d", sky: "#0c0c0e", mast: "#8e8e96", roof: "#26262a", street: "#1c1c1e", w: ["#ffd60a", "#64d2ff"] };
  const W = 520, H = 150; let x = 6, out = "", back = "", k = 0;
  const seed = v => { const s = Math.sin(v * 12.9898) * 43758.5453; return s - Math.floor(s); };
  const COLS = P.cols;
  for (let i = 0; i < 26; i++) { const w = 14 + seed(i + 300) * 22, hh = 30 + seed(i + 400) * 60; back += `<rect x="${i * 21}" y="${H - 12 - hh}" width="${w}" height="${hh}" fill="${P.back}"/>`; }
  // The newest sessions are shown once the street is full.
  for (k = Math.max(0, n - 26); k < n && x < W - 10; k++) {
    const r = seed(k + 1), w = 12 + Math.round(r * 6), hh = 26 + Math.round(seed(k + 50) * 92), y = H - 12 - hh, col = COLS[k % 5];
    let win = "";
    for (let yy = y + 6; yy < H - 18; yy += 7) for (let xx = x + 3; xx < x + w - 3; xx += 5) if (seed(xx * 7 + yy) > .45) win += `<rect x="${xx}" y="${yy}" width="2.2" height="3" fill="${seed(xx + yy * 3) > .3 ? P.w[0] : P.w[1]}" opacity="${sun ? .9 : .45 + seed(xx * yy) * .5}"/>`;
    const roof = r > .7 ? `<path d="M${x} ${y} L${x + w / 2} ${y - 9} L${x + w} ${y} Z" fill="${col}"/>` : r > .45 ? `<rect x="${x + w / 2 - 1}" y="${y - 12}" width="2" height="12" fill="${P.mast}"/>` : `<rect x="${x + 2}" y="${y - 3}" width="${w - 4}" height="3" fill="${P.roof}"/>`;
    out += `<g class="${rise && k === n - 1 ? "rise" : ""}" style="--i:${k - Math.max(0, n - 26)};transform-origin:${x + w / 2}px ${H - 12}px"><rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${col}"/>${roof}${win}</g>`;
    x += w + 1 + Math.round(seed(k + 90) * 3);
  }
  return raw(`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax meet" role="img" aria-label="A city with ${Number(n)} buildings"><rect width="${W}" height="${H}" fill="${P.sky}"/>${sun ? `<circle cx="446" cy="22" r="11" fill="#ffd60a"/>` : `<circle cx="460" cy="34" r="12" fill="#ffffff" opacity=".85"/><circle cx="455" cy="31" r="12" fill="#0c0c0e"/>`}${back}${out}<rect x="0" y="${H - 12}" width="${W}" height="12" fill="${P.street}"/></svg>`);
}

/* ---------- sound: plays only while the timer runs ---------- */
let ac = null, sndNodes = null, sndKind = "";
const audio = () => (ac = ac || new AudioContext());
const chime = () => play.goal();
function sndStart(kind) {
  try {
    audio().resume();
    const out = ac.createGain(); out.gain.setValueAtTime(0, ac.currentTime); out.gain.linearRampToValueAtTime(1, ac.currentTime + 1.5); out.connect(ac.destination);
    const nodes = [out];
    const noise = (sec, fn) => { const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) d[i] = fn(i, () => { const w = Math.random() * 2 - 1; l = (l + .04 * w) / 1.04; return l; }); const n = ac.createBufferSource(); n.buffer = b; n.loop = true; return n; };
    if (kind === "Rain") {
      const n = noise(3, (i, brown) => brown() * 3 + (Math.random() < .0009 ? (Math.random() * 2 - 1) * .9 : 0));
      const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 2200; const g = ac.createGain(); g.gain.value = .22; n.connect(f).connect(g).connect(out); n.start(); nodes.push(n);
      const hi = noise(2, () => Math.random() * 2 - 1); const hf = ac.createBiquadFilter(); hf.type = "bandpass"; hf.frequency.value = 5200; hf.Q.value = .6; const hg = ac.createGain(); hg.gain.value = .025; hi.connect(hf).connect(hg).connect(out); hi.start(); nodes.push(hi);
    } else {
      const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1300; const mg = ac.createGain(); mg.gain.value = .05; lp.connect(mg).connect(out);
      const chords = [[174.6, 220, 261.6, 329.6], [164.8, 196, 246.9, 293.7], [146.8, 174.6, 220, 261.6], [130.8, 164.8, 196, 246.9]], bar = 2.4; let next = ac.currentTime + .05, k = 0;
      const play = () => { while (next < ac.currentTime + 2) {
        chords[k % 4].forEach((f, j) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = j ? "triangle" : "sine"; o.frequency.value = f * (j ? 1 : .5); o.detune.value = (Math.random() - .5) * 12; g.gain.setValueAtTime(0, next); g.gain.linearRampToValueAtTime(j ? .5 : .9, next + .08); g.gain.exponentialRampToValueAtTime(.001, next + bar * .98); o.connect(g).connect(lp); o.start(next); o.stop(next + bar); });
        [0, .6, 1.2, 1.8].forEach((b, q) => { const t = next + b, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(q % 2 ? 180 : 120, t); o.frequency.exponentialRampToValueAtTime(45, t + .12); g.gain.setValueAtTime(q % 2 ? 0 : .35, t); g.gain.exponentialRampToValueAtTime(.001, t + .18); o.connect(g).connect(out); o.start(t); o.stop(t + .2); });
        next += bar; k++; } };
      play(); const iv = setInterval(play, 500); nodes.push({ stop: () => clearInterval(iv) });
    }
    sndNodes = nodes; sndKind = kind;
  } catch {}
}
function sndStop() {
  if (!sndNodes) return;
  const [out, ...rest] = sndNodes; sndNodes = null;
  try { out.gain.cancelScheduledValues(ac.currentTime); out.gain.setValueAtTime(out.gain.value, ac.currentTime); out.gain.linearRampToValueAtTime(0, ac.currentTime + .8); setTimeout(() => { rest.forEach(n => { try { n.stop(); } catch {} }); out.disconnect(); }, 900); } catch {}
}

/* ---------- the clock, four times a second ---------- */
let shown = "";
// One box per character, all the same width, so the time never wobbles.
function setClock(t) {
  if (t === shown) return;
  const c = $("clock");
  if (t.length !== c.children.length) c.replaceChildren(...[...t].map(() => document.createElement("span")));
  [...t].forEach((ch, i) => { const e = c.children[i]; if (e.textContent !== ch) { e.textContent = ch; e.className = ch === ":" ? "c" : ""; } });
  c.classList.toggle("long", t.length > 5);
  shown = t; c.setAttribute("aria-label", t);
}
// The last minute before your goal: a quiet watch, and in the last ten seconds the clock beats once a second.
let watched = -1;
function watchGoal(left, clock) {
  if (left === watched) return; watched = left; if (left < 1 || left > 60) return;
  if (S.view === "home") play.watch(left); // the tick belongs to the clock you see
  if (left <= 10 && !matchMedia("(prefers-reduced-motion:reduce)").matches) clock.animate([{ transform: "none" }, { transform: `scale(${1.012 + .002 * (10 - left)})`, offset: .2 }, { transform: "none" }], { duration: 480, easing: "ease-out" });
}
function watchDuel() {
  const x = leadChange(S, calc(), S.uid, now()); if (!x) return;
  News.add("lead", x); // quiet while you study: Challenges gets its light, and shows and sounds it when you open it
}
let prevFrac = 0;
function tick() {
  const a = S.ready ? S.active[S.uid] : null, paused = !!a?.pausedAtMs, running = !!a && !paused;
  const needs = a && liveTogether()?.minutes;
  if (calling && a && !a.pausedAtMs) { calling = false; alarm.stop(); } // someone went on, here or on another device
  if (S.ready && !a && alarm.on && !calling) alarm.stop(); // the timer was stopped on another device
  if (a && S.brk) endBreak(true);
  // The rules of the game end a timer: Pomodoro focus done, a 20 minute break, or 3 hours.
  if (a && !a.pending && !S.stopping) {
    if (!paused && !sure(a) && studied(a) >= ASK_MIN * 60000) stillStudying(a);
    if (now() - a.startMs >= MAX_MIN * 60000) { if (sure(a) || studied(a) < ASK_MIN * 60000) autoStop(); }
    else if (paused && now() - a.pausedAtMs >= MAX_BREAK - BREAK_WARN && now() - a.pausedAtMs < MAX_BREAK) breakEnds(a);
    else if (paused && now() - a.pausedAtMs >= MAX_BREAK) autoStop().then(ok => { if (ok) toast("Your break passed 20 minutes, so the session was saved.", 5000); });
    else if (running && a.mode === "pomo" && pomoHere(a) && !needs && studied(a) >= S.goal * 60000) autoStop().then(ok => { if (ok) startBreak(); });
  }
  let frac = 0, big, sub;
  if (a) {
    const ms = studied(a), goal = S.goal * 60000, secs = Math.floor(ms / 1000) * 1000;
    const elsewhere = a.mode === "pomo" && !pomoHere(a) && !S.startedPomo;
    frac = elsewhere ? 0 : clamp(ms / goal);
    if (paused) { big = fmtClock(now() - a.pausedAtMs); sub = `Break, not counted. Studied ${fmtClock(ms)}`; }
    else if (elsewhere) { big = fmtClock(ms); sub = "Pomodoro from another device"; }
    else { big = ms < goal ? fmtClock(goal - secs) : "+" + fmtClock(secs - goal); sub = `${ms >= goal ? "Goal reached. " : ""}${fmtClock(ms)} studied, +${ptsFor({ startMs: a.startMs, minutes: ms / 60000, mode: a.mode }).toFixed(1)} pts`; }
    if (running && !elsewhere && a.mode !== "pomo" && frac >= 1 && prevFrac > 0 && prevFrac < 1) { chime(); toast("Goal reached. Keep going or stop."); if (!still.matches) $("ringbox").animate([{ transform: "none" }, { transform: "scale(1.04)", offset: .3 }, { transform: "none" }], { duration: 900, easing: "ease-out" }); }
    if (running && !elsewhere) watchGoal(Math.ceil((goal - ms) / 1000), $("clock"));
    if (running) watchDuel();
  } else if (S.brk) {
    const left = S.brk.end - now();
    if (left <= 0) { endBreak(false); return; }
    frac = left / S.brk.len; big = fmtClock(left); sub = S.brk.long ? "Long break" : "Break";
  } else { big = fmtClock(S.goal * 60000); sub = `${S.goal} min goal, ${S.subject || "pick a subject"}`; }
  prevFrac = a ? frac : 0;
  const trip = S.ready && Travel.flying();
  setClock(big); $("sub").textContent = trip ? `${sub}. ${trip.left > 0 ? `${trip.leftTxt} to ${trip.to}` : `Over ${trip.to}, save to ${trip.fresh ? "get your landing duel" : "land"}`}` : sub;
  $("fg").style.transform = `scaleX(${frac.toFixed(4)})`;
  $("ringbox").classList.toggle("brk", paused || (!a && !!S.brk));

  const n = pomoCount();
  $("go").textContent = a ? "Stop and save" : S.brk ? "Start next focus" : S.mode === "pomo" ? `Start focus ${n % POMO_SET + 1} of ${POMO_SET}` : "Start focus";
  $("go").classList.toggle("stop", !!a);
  $("breakBtn").hidden = !a || (!paused && (a.mode === "pomo" || !!needs));
  $("breakBtn").textContent = paused ? "Resume" : "Take a break";
  $("joinTg").hidden = !(a?.hidden && !a.pending && liveTogether());
  $("skipBtn").hidden = !!a || !S.brk;
  $("cancelBtn").hidden = !a;
  const note = S.ready ? (R.comebackNow(S, calc(), S.uid) ? `Comeback ${R.comebackX(now())}×: your team is last.` : R.shop(calc(), S.uid).booster ? `Booster 1.25× on ${a ? "this" : "your next"} session.` : S.mode === "pomo" ? `A break of ${breakMin()} min after each focus, ${breakMin() * 3} after ${POMO_SET}.` : "") : "";
  $("pomoInfo").textContent = note; $("pomoInfo").hidden = !note;
  $("sndName").textContent = S.sound; $("sndBtn").classList.toggle("off", S.sound === "Off");

  // The room: on Focus only. The lamp switches on when the timer starts, off for a break, and stays low before that.
  const home = S.view === "home", onBreak = paused || (!a && !!S.brk);
  document.body.classList.toggle("running", !!a);
  document.body.classList.toggle("quiet", running && home && S.dim && !still.matches && Date.now() - touched > 5000 && !document.querySelector(".slip.on"));
  const f = S.ready && Travel.flying(), fly = f && S.window && S.env ? f : null, lamp = running ? 1 : onBreak ? 0 : null;
  document.body.classList.toggle("flying", !!fly); document.body.classList.toggle("noenv", !S.env);
  // The clock can sit low or leave, so the room is seen. Without a room it is always there.
  clockTo(S.env && (S.clock === "off" || (!fly && S.clock === "low")), S.env && S.clock === "off");
  $("sceneName").textContent = !S.env ? "Off" : fly ? "Plane window" : Scenes.name;
  openRoom(); Scenes.show(home && !fly && S.env, lamp, S.rain); Cabin.show(home && !!fly, lamp, fly ? fly.prog : 0, S.rain);
  const wantSound = running && !S.landing && S.sound !== "Off" && navigator.userActivation?.hasBeenActive;
  if (sndNodes && (!wantSound || sndKind !== S.sound)) sndStop();
  else if (wantSound && !sndNodes) sndStart(S.sound);

  document.querySelectorAll("[data-live]").forEach(e => { const x = S.active[e.dataset.live]; if (x) e.textContent = x.pausedAtMs ? "on a break" : fmtClock(studied(x)); });
  document.querySelectorAll("[data-since]").forEach(e => { e.textContent = fmtClock(now() - Number(e.dataset.since)); });
}
// After five seconds without the mouse or a key, the extras fade and leave the clock, the button and your friends.
let touched = Date.now();
const wake = () => { touched = Date.now(); if (document.body.classList.contains("quiet")) { document.body.classList.remove("quiet"); return true; } };
for (const t of ["pointermove", "keydown", "focusin", "wheel"]) addEventListener(t, wake, { passive: true });
// On a touch screen the first tap only brings them back; it never presses something that couldn't be seen.
let swallow = 0;
addEventListener("pointerdown", e => { const b = e.target.closest("button"); if (wake() && e.pointerType === "touch" && !(b && (b.id === "go" || b.classList.contains("friend")))) swallow = Date.now(); }, true);
addEventListener("click", e => { if (Date.now() - swallow < 700) { swallow = 0; e.preventDefault(); e.stopPropagation(); } }, true);
setInterval(tick, 250);
window.Fresh.busy = () => !!S.active[S.uid] || !!S.brk || !!S.stopping || LAYERS.some(id => $(id).classList.contains("on")); // no update by itself now (core/fresh.js)

$("go").onclick = e => { if (e.detail > 1) return; S.active[S.uid] ? stopClick() : startClick(); };
$("breakBtn").onclick = () => { const a = S.active[S.uid]; if (a) { a.pausedAtMs ? play.resume() : play.pause(); act(a.pausedAtMs ? D.resume() : D.pause()); } };
$("skipBtn").onclick = () => endBreak(true);
$("cancelBtn").onclick = async () => { if (await ask("Discard this session without saving it?")) act(D.cancel()); };
$("sndBtn").onclick = () => { S.sound = ["Rain", "Lo-fi", "Off"][(["Rain", "Lo-fi", "Off"].indexOf(S.sound) + 1) % 3]; store("sc_snd", S.sound); play.pick(); tick(); freshText($("sndName")); };
// Full screen is only the clock and the room. A click anywhere brings the start or stop button and the way out; another click, or four seconds, takes them away.
let immT = 0;
const inFull = () => document.body.classList.contains("immersive");
function controls(on) { clearTimeout(immT); document.body.classList.toggle("controls", on); if (on) immT = setTimeout(() => document.activeElement?.matches(":focus-visible") && $("home").contains(document.activeElement) ? controls(true) : controls(false), 4000); }
document.addEventListener("click", e => { if (inFull() && !S.entering && !$("app").inert && !e.target.closest("button,a,input,.sheet,.ritual,.rw")) controls(!document.body.classList.contains("controls")); });
function immersive(on) {
  document.body.classList.toggle("immersive", on); controls(false);
  if (on) { go("home"); document.documentElement.requestFullscreen?.().catch(() => {}); document.activeElement?.blur(); }
  else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
$("immBtn").onclick = () => immersive(true);
$("immExit").onclick = () => { immersive(false); $("immBtn").focus(); };
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) { document.body.classList.remove("immersive"); controls(false); } });

/* ---------- the room's own settings ---------- */
// When the clock moves or leaves, the button glides to its new place instead of jumping.
let clockWas = "";
function clockTo(low, off) {
  const is = `${low}${off}`, b = document.body.classList; if (is === clockWas) return;
  const from = clockWas && S.view === "home" ? $("go").getBoundingClientRect().top : null; clockWas = is;
  b.toggle("clock-low", low); b.toggle("clock-off", off);
  if (from !== null && !still.matches) $("centre").animate([{ transform: `translateY(${from - $("go").getBoundingClientRect().top}px)` }, { transform: "none" }], { duration: 600, easing: "cubic-bezier(.3,.7,.2,1)" });
}
// A city's room is open while you are in that city. Every other place is always open.
const CITY_ROOM = { cairo: 0, alexandria: 1, istanbul: 2, lisbon: 3, kyoto: 4, newyork: 5 };
const cityAt = () => S.ready ? Travel.at() : 0, been = k => S.ready && CITY_ROOM[k] <= (calc().trips[S.uid]?.stamps.length || 0), locked = k => k in CITY_ROOM && cityAt() !== CITY_ROOM[k];
let roomState = "";
// A room kept from before, or by someone else on this laptop, is only used once it is open; until then it's the night desk.
function openRoom() {
  if (!S.ready) return;
  const kept = store("sc_scene") || "desk", want = locked(kept) ? "desk" : kept, state = `${S.uid} ${cityAt()} ${want}`;
  if (state === roomState) return;
  roomState = state; Scenes.pick(want); drawPop(); setTimeout(drawPop, 400);
}
function drawPop() {
  const row = (act, on, label) => html`<div class="setrow"><span>${label}</span><button class="switch${on ? " on" : ""}" role="switch" aria-checked="${on}" aria-label="${label}" data-act="${act}" data-f="${act}"></button></div>`;
  paint($("scenePop"), html`<h3>Your room</h3>${row("envSw", S.env, "Show a room behind the timer")}${S.env ? html`<div class="views">${Scenes.list.map(([k, n]) => html`<button class="view${k === Scenes.id ? " on" : ""}${locked(k) ? " shut" : ""}" data-act="scene" data-id="${k}" data-f="scene${k}" aria-pressed="${k === Scenes.id}" aria-label="${locked(k) ? `${n}, locked until you ${been(k) ? "fly back" : "land there"}` : n}"><img src="scene/thumb/${k}${byDay() ? "-day" : ""}.webp" alt="" width="88" height="56">${locked(k) ? html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none"/><rect x="6" y="11" width="12" height="8" rx="2"/></svg>` : ""}<span>${n}</span></button>`)}</div>${cityAt() < 5 ? html`<p class="muted small">Locked cities open when you land there in Travel.</p>` : ""}<div class="setrow"><span>Clock</span><div class="seg" role="group" aria-label="Clock">${[["mid", "Middle"], ["low", "Low"], ["off", "Hidden"]].map(([k, l]) => html`<button class="${S.clock === k ? "on" : ""}" data-act="clockAt" data-id="${k}" data-f="clock${k}" aria-pressed="${S.clock === k}">${l}</button>`)}</div></div>${row("rainSw", S.rain, "Moving weather and water")}${row("winSw", S.window, "Plane window during a flight")}` : ""}${row("dimSw", S.dim, "Hide the extras while I focus")}<p class="muted small">Move the mouse to bring them back. The lamp comes on when you start.</p>`);
}
function closePops() {
  $("profMenu").classList.remove("on"); $("profBtn").setAttribute("aria-expanded", "false");
  $("scenePop").classList.remove("on"); $("sceneBtn").setAttribute("aria-expanded", "false");
}
function togglePop(pop, btn) {
  const open = !$(pop).classList.contains("on"); closePops();
  if (open) { $(pop).classList.add("on"); $(btn).setAttribute("aria-expanded", "true"); }
}
$("profBtn").onclick = () => togglePop("profMenu", "profBtn");
const isLight = () => document.documentElement.dataset.look === "light", pmLook = () => { $("pmLook").textContent = isLight() ? "Dark look" : "Light look"; }; pmLook(); addEventListener("look", pmLook);
$("pmLook").onclick = () => { Look.set(isLight() ? "dark" : "light"); play.pick(); };
$("sceneBtn").onclick = () => togglePop("scenePop", "sceneBtn");

/* ---------- rankings ---------- */
function spark(uid) {
  const ws = startOfWeek(now()), v = [0, 1, 2, 3, 4, 5, 6].filter(k => !k || dayKey(addDays(ws, k)) <= dayKey(now())).map(k => calc().per[uid]?.days[dayKey(addDays(ws, k))]?.min || 0), mx = Math.max(...v, 60);
  return raw(`<svg class="sp" viewBox="0 0 104 26" aria-hidden="true"><path pathLength="1" d="${v.map((x, k) => `${k ? "L" : "M"}${(1 + k * 16.3).toFixed(1)} ${(23 - x / mx * 20).toFixed(1)}`).join(" ")}" fill="none" stroke="${colorOf(uid)}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
}
function renderRanks() {
  paint($("segPer"), [["day", "Today"], ["week", R.roundName(round().weeks).replace("t", "T")], ["month", "This month"]].map(([k, l]) => html`<button class="${S.per === k ? "on" : ""}" data-act="per" data-id="${k}" data-f="per${k}" aria-pressed="${S.per === k}">${l}</button>`));
  paint($("segWho"), [["people", "People"], ["teams", "Teams"]].map(([k, l]) => html`<button class="${S.who === k ? "on" : ""}" data-act="who" data-id="${k}" data-f="who${k}" aria-pressed="${S.who === k}">${l}</button>`));
  // Points and teams start again within a month, so a month is ranked by hours, and people only.
  const [from, to] = S.per === "week" ? [round().from, round().to] : range(S.per), month = S.per === "month"; $("segWho").hidden = month;
  let items;
  if (S.who === "people" || month) items = everyone().map(u => ({ k: "p" + u, uid: u, name: nameOf(u), sub: teamName(u), ...totals(u, from, to), avs: av(u, 32) }));
  else items = Object.entries(S.teams).map(([id, t]) => {
    const f = Math.max(from, seasonStart()), members = (t.members || []).filter(u => S.users[u]);
    const { min, pts } = R.teamTotals(S, calc(), id, f, to);
    return { k: "t" + id, tid: id, name: t.name, sub: members.map(nameOf).join(", ") || "No players", min, pts, avs: html`<span class="avs">${members.slice(0, 3).map(u => av(u, 24))}${members.length > 3 ? html`<span class="muted small">+${members.length - 3}</span>` : ""}</span>` };
  });
  items.sort((a, b) => (month ? 0 : b.pts - a.pts) || b.min - a.min || a.name.localeCompare(b.name));
  const any = items.some(x => x.pts || x.min);
  const podium = any ? [0, 1, 2].filter(r => items[r]) : [];
  paint($("podium"), podium.map(r => { const x = items[r]; return html`<div class="pod"><div class="h num p${r + 1}">${r + 1}</div><div class="podname">${x.name}${x.uid ? crown(x.uid) : ""}</div><div class="muted small">${month ? "" : `${Math.round(x.pts)} pts, `}${hm(x.min)} h${x.tid ? " each" : ""}</div></div>`; }));
  const myT = teamOf(S.uid)?.[0], last7 = [6, 5, 4, 3, 2, 1, 0].map(k => addDays(atHour(now(), 12), -k));
  $("rHead").hidden = !(S.who === "people" || month) || !items.length;
  paint($("rHead"), html`<span></span><span></span><span></span><span class="days7">${last7.map((d, i) => html`<span>${i === 6 ? "Today" : DAYS[(new Date(dayKey(d) + "T12:00:00Z")).getUTCDay()]}</span>`)}</span><span class="r">Hours</span><span class="r">${month ? "" : "Points"}</span><span></span>`);
  ranked($("rlist"), items.map((x, i) => {
    const me = x.uid ? x.uid === S.uid : x.tid === myT;
    const comeback = x.tid && S.per === "week" && calc().lastBehind(now(), x.tid);
    return { k: x.k, cls: "rr" + (me ? " me" : "") + (x.tid ? " team" : ""), act: x.uid ? "person" : "", id: x.uid,
      body: html`<span class="num rk">${i + 1}</span>${x.avs}<span class="who"><b>${x.name}${x.uid ? crown(x.uid) : ""}</b><small class="muted">${x.sub}</small></span><span class="sparkbox">${x.uid ? html`${S.per !== "day" ? spark(x.uid) : ""}<span class="days7">${last7.map(d => { const m = calc().per[x.uid]?.days[dayKey(d)]?.min || 0, h = Math.min(100, Math.round(m / 2.4)); return html`<span class="${h > 47 ? "hot" : ""}" style="--h:${h}%">${m ? hm(m) : ""}</span>`; })}</span>` : ""}</span><span class="num r muted">${hm(x.min)} h</span><span class="num r pts">${month ? "" : Math.round(x.pts)}</span><span class="r">${comeback ? html`<span class="tag t-or">1.5×</span>` : me ? html`<span class="tag">You</span>` : ""}</span>` };
  }));
  const empty = !items.length ? (S.who === "teams" ? `No teams yet. New ones come ${R.nextTeams(S, now())}.` : "Nobody has joined yet.") : !any ? "No study in this period yet." : "";
  $("rEmpty").hidden = !empty; $("rEmpty").textContent = empty;
}

/* ---------- a person ---------- */
function openPerson(uid) {
  openModal(nameOf(uid), box => {
    const [ds, de] = range("today"), [ws, we] = range("week"), t = totals(uid, ds, de), w = totals(uid, ws, we), rd = round(), x = S.active[uid];
    const days = [0, 1, 2, 3, 4, 5, 6].map(k => calc().per[uid]?.days[dayKey(addDays(ws, k))]?.min || 0), mx = Math.max(...days, 60);
    paint(box, html`<div class="person">${av(uid, 48)}<div><h2>${nameOf(uid)}</h2><div class="muted small">${teamName(uid)}. ${x ? (x.pausedAtMs ? "On a break" : `Studying ${x.subject} now`) : "Not studying right now"}</div></div></div>
      <div class="three"><div><div class="muted small">Today</div><div class="num big">${hm(t.min)}</div></div><div><div class="muted small">This week</div><div class="num big">${hrs(w.min)} h</div></div><div><div class="muted small">Points${rd.weeks > 1 ? `, ${R.roundName(rd.weeks)}` : ""}</div><div class="num big">${Math.round(totals(uid, rd.from, rd.to).pts)}</div></div></div>
      <div class="week low">${days.map((m, k) => html`<div class="${dayKey(addDays(ws, k)) === dayKey(now()) ? "t" : ""}"><i style="height:${m / mx * 80}%"></i>${DAYS[k]}</div>`)}</div>
      <div class="btns">${uid !== S.uid ? html`<button class="btn pri" data-act="duel" data-id="${uid}" data-f="duelB">Challenge to a duel</button>` : ""}<button class="btn" data-act="close" data-f="close">Close</button></div>`);
  }, true);
}

/* ---------- duels ---------- */
// A duel invite can be answered for a day, a team invite until midnight.
const openInvite = x => "team" in x ? x.status === "pending" && dayKey(x.createdAtMs) === dayKey(now()) : R.duelInvited(S, x, now());
// "today at 9:15 PM": when a duel ends if it is accepted now.
const duelEnds = id => { const t = now(), to = R.duelEnd(S, id, t), k = dayKey(to); return `${k === dayKey(t) ? "today" : k === dayKey(addDays(t, 1)) ? "tomorrow" : when(to, { weekday: "long" })} at ${when(to, { hour: "numeric", minute: "2-digit" })}`; };
function openDuel(them) {
  openModal(`Duel ${nameOf(them)}`, box => {
    box.innerHTML = safe(html`<div class="person">${av(S.uid, 40)}<span class="dim">vs</span>${av(them, 40)}<div><h2>Duel ${nameOf(them)}</h2><div class="muted small">Starts when they accept. Most study wins.</div></div></div>
      <label class="setrow" for="dhr"><span class="muted">How long</span><b class="num" id="dhv"></b></label>
      <input type="range" id="dhr" min="${R.DUEL_HOURS[0]}" max="${R.DUEL_HOURS[1]}" step="1" value="${S.duelH}">
      <p class="muted small" id="dhEnd"></p>
      <label class="setrow" for="stk"><span class="muted">Stake from each of you</span><b class="num" id="stv"></b></label>
      <input type="range" id="stk" min="${DUEL_STAKES[0]}" max="${DUEL_STAKES[DUEL_STAKES.length - 1]}" step="5" value="${S.stake}">
      <p class="muted small" id="duelNote"></p><p class="why" id="duelWhy" role="status"></p>
      <div class="btns"><button class="btn" data-act="close">Cancel</button><button class="btn pri" id="duelGo">Send challenge</button></div>`);
    const update = () => {
      const [ok, why] = R.canDuel(S, S.uid, them, S.stake, now());
      $("dhv").textContent = R.hoursText(S.duelH); $("dhEnd").textContent = `If they accept now, it ends ${duelEnds(R.duelId(S.duelH, ""))}.`; $("dhr").setAttribute("aria-valuetext", R.hoursText(S.duelH));
      $("stv").textContent = `${S.stake} pts`;
      $("duelNote").textContent = `You each put up ${S.stake}. The winner takes both. You have ${available()} points free.`;
      $("duelWhy").textContent = why; $("duelGo").disabled = !ok;
    };
    $("dhr").oninput = () => { S.duelH = Number($("dhr").value); store("sc_duel_h", S.duelH); update(); };
    $("stk").oninput = () => { S.stake = Number($("stk").value); update(); };
    $("duelGo").onclick = async () => {
      if (!R.canDuel(S, S.uid, them, S.stake, now())[0]) return update();
      $("duelGo").disabled = true;
      if (await act(D.sendDuel(them, S.stake, S.duelH))) { closeModal(); toast(`Challenge sent to ${nameOf(them)}`); }
    };
    update();
  }, false);
}
function duelCard() {
  const c = calc(), me = S.uid, t = now();
  const all = Object.entries(S.duels).filter(([, d]) => d.kind !== "team" && (d.from === me || d.to === me));
  const invites = all.filter(([, d]) => openInvite(d) && d.to === me);
  const run = all.find(([id]) => c.duelResults[id] && !c.duelResults[id].over);
  const sent = all.find(([, d]) => openInvite(d) && d.from === me);
  let tag = "None yet", tagCls = "", body;
  if (run) {
    const [id, d] = run, r = c.duelResults[id], meA = d.from === me, a = meA ? r.a : r.b, b = meA ? r.b : r.a, other = meA ? d.to : d.from;
    tag = a > b ? "You lead" : b > a ? `${nameOf(other)} leads` : "Level"; tagCls = a >= b ? "t-go" : "t-or";
    body = html`<div class="vs duo">${av(me)}<span><b class="num">${hm(a)}</b><small>You</small></span><span><b class="num">${hm(b)}</b><small>${nameOf(other)}</small></span>${av(other)}</div>
      <div class="bar"><i style="width:${a + b ? a / (a + b) * 100 : 50}%"></i></div>
      <p class="muted small">${d.stake} points each, the winner takes both. ${r.wait ? "" : `You need at least ${rule(r.from).duelMin} minutes to win. `}${r.wait ? "Study time is over. The final result comes at " + clockTime(r.final) + ", so timers still running can be saved." : `Ends ${when(r.to, { weekday: "long", hour: "numeric", minute: "2-digit" })}, ${fmtLeft(r.to - t)}. Save your last session within an hour after that.`}</p>${!r.wait && S.active[me]?.startMs < r.from ? html`<p class="why">Your timer started before this duel, so it doesn't count. Stop it and start a new one.</p>` : ""}`;
  } else if (sent) {
    const [id, d] = sent; tag = "Waiting";
    body = html`<p class="lead">Waiting for ${nameOf(d.to)} to accept. ${d.stake} points each, for ${R.hoursText(R.duelHours(S, id, t))} from when they do.</p><button class="btn" data-act="withdrawDuel" data-id="${id}" data-f="withdraw">Withdraw</button>`;
  } else {
    const team = teamOf(me)?.[1].members || [];
    const others = everyone().filter(u => u !== me && !team.includes(u) && !R.inKnockout(S, u, t));
    const closed = R.inKnockout(S, me, t) ? "You're still in the knockout. You can duel again when you're out or it ends." : R.duelsClosed(S, t);
    body = closed ? html`<p class="lead">${closed}</p>` : others.length ? html`<p class="lead">Challenge someone</p><div class="chips left people${others.length > 16 ? " many" : ""}">${others.map(u => html`<button class="chip person-chip" data-act="duel" data-id="${u}" data-f="duel:${u}">${av(u, 24)}${nameOf(u)}</button>`)}</div><p class="muted small">You choose how long it lasts, up to 24 hours. One at a time. Not teammates, and not the same person twice in a row.</p>` : html`<p class="lead">Nobody to duel yet.</p>`;
  }
  return html`<h3>Duel<span class="tag ${tagCls}">${tag}</span></h3>${invites.map(([id, d]) => {
    const [ok, why] = R.canDuel(S, me, d.from, d.stake, t, id);
    return html`<div class="invite">${av(d.from, 32)}<span class="grow"><b>${nameOf(d.from)} challenged you</b><small>${d.stake} points each, for ${R.hoursText(R.duelHours(S, id, t))}. Accept now and it ends ${duelEnds(id)}.</small>${ok ? "" : html`<small class="why">${why}</small>`}</span><button class="btn" data-act="declineDuel" data-id="${id}" data-f="no:${id}">Decline</button><button class="btn pri" data-act="acceptDuel" data-id="${id}" data-f="yes:${id}" ${ok ? "" : raw("disabled")}>Accept</button></div>`;
  })}${body}`;
}

/* ---------- team quest and bet ---------- */
function questCard() {
  const team = teamOf(S.uid), target = questHours();
  if (!team) return html`<h3>Team quest</h3><p class="lead">You're not on a team yet. New teams come ${R.nextTeams(S, now())}.</p>`;
  const [tid, t] = team, members = t.members || [], info = calc().quests[tid + "@" + startOfWeek(now())];
  const rows = info ? info.rows : members.map(u => ({ uid: u, min: 0, hit: 0 }));
  return html`<h3>Team quest<span class="tag ${info?.done ? "t-go" : ""}">${info?.done ? "Done" : fmtLeft(addDays(startOfWeek(now()), 7) - now())}</span></h3>
    ${members.length < 2 ? html`<p class="lead">Quests need at least 2 teammates.</p>` : html`<p class="muted small">${t.name}: each of you ${target} h this week. All hit it, +${rule().questPts} each. One misses, nobody gets it.</p>
    <div class="scroll">${rows.map(r => html`<div class="qrow"><div class="setrow"><span>${nameOf(r.uid)}${r.uid === S.uid ? " (you)" : ""}</span><span class="num muted">${hrs(r.min)} of ${target} h</span></div><div class="bar"><i style="width:${clamp(r.min / (target * 60)) * 100}%"></i></div></div>`)}</div>`}`;
}
function stepper(name, value, label) {
  return html`<div class="stepper"><button class="btn" data-act="step" data-id="${name}:-1" data-f="${name}-" aria-label="Less">−</button><span><b class="num">${value}</b><small class="muted">${label}</small></span><button class="btn" data-act="step" data-id="${name}:1" data-f="${name}+" aria-label="More">+</button></div>`;
}
function betCard() {
  const c = calc(), today = Object.values(c.betResults).find(b => b.uid === S.uid && (b.wait || dayKey(b.createdAtMs) === dayKey(now())));
  if (today) {
    const b = today;
    return html`<h3>Bet on yourself<span class="tag ${b.won ? "t-go" : "t-gd"}">${b.won ? `Won, +${b.win}` : `${b.stake} pts staked`}</span></h3><div class="num huge">${hm(b.m)} <span class="muted">of ${hm(b.hours * 60)}</span></div><div class="bar"><i style="width:${clamp(b.m / (b.hours * 60)) * 100}%"></i></div><p class="muted small">${b.won ? "You hit your goal today." : b.wait ? "Study time is over. The result comes at 1 AM, so a timer still running can be saved." : `Study it before midnight to win ${b.win} points. Miss it and you lose the ${b.stake}. A session counts once you stop it, by 1 AM at the latest.`}</p>`;
  }
  // Hidden until the day has been long enough.
  const run = S.active[S.uid], sameDay = run && dayKey(run.startMs) === dayKey(now()), live = sameDay ? Math.floor(clamp((((run.pausedAtMs || now()) - run.startMs - (run.pausedMs || 0)) / 60000) / MAX_MIN) * MAX_MIN) : 0, l = R.longDay(S, c, S.uid, now(), live);
  if (!l) return "";
  const full = l.min >= l.to, got = l.pts >= .05 ? ` You have ${l.pts.toFixed(1)} extra points so far.` : "";
  return html`<h3>Double points<span class="tag ${full ? "" : "t-go"}">${full ? "Done for today" : "Open today"}</span></h3><div class="num huge">${hm(l.min)} <span class="muted">today</span></div><div class="bar"><i style="width:${clamp((l.min - l.from) / (l.to - l.from)) * 100}%"></i></div><p class="muted small">${full ? `That was the most that counts double in one day.${got}` : `You passed ${l.from / 60} hours, so every hour now counts double, up to ${l.to / 60} hours.${got}`}</p>`;
}

/* ---------- study together ---------- */
const togetherOk = invite => {
  const r = R.canJoinTogether(S, S.uid, invite, now()), tid = teamOf(S.uid)?.[0];
  return !r[0] || D.canStartTogether(tid) ? r : [false, "Everyone on your team has to stop their last timer first."];
};
function togetherCard() {
  const title = tag => html`<h3>Study together${tag || ""}</h3>`, team = teamOf(S.uid);
  if (!team) return html`${title()}<p class="lead">You're not on a team yet. New teams come ${R.nextTeams(S, now())}.</p>`;
  const [tid, t] = team, members = t.members || [];
  if (members.length < 2) return html`${title()}<p class="lead">You need a teammate for this.</p>`;
  const res = calc().togetherResults;
  const list = Object.entries(S.together).filter(([, x]) => x.team === tid).sort((a, b) => b[1].createdAtMs - a[1].createdAtMs);
  const pending = list.find(([, x]) => openInvite(x)), live = list.map(([id]) => res[id]).find(r => r && !r.over), last = list.map(([id]) => res[id]).find(r => r && r.over);
  const hidden = S.users[S.uid]?.hidden ? html`<p class="muted small">You hide your timer. Joining shows your live timer to everyone while it runs. Your subject stays private.</p>` : "";
  const lastLine = last && !live && !pending ? html`<p class="small ${last.won ? "ok" : "why"}">${last.won ? `Last time: all of you finished, +${last.win} each.` : `Last time: someone stopped early, everyone lost ${last.stake}.`}</p>` : "";
  if (live) {
    const wait = live.from + START_WIN - now(), me = live.rows.find(r => r.uid === S.uid);
    const WORDS = { live: "Studying", done: "Done", waiting: "Not started", quit: "Stopped early", missed: "Missed" };
    return html`${title(html`<span class="tag t-go">Live, ${live.minutes} min</span>`)}<p class="muted small">${wait > 0 ? `Everyone starts within ${Math.ceil(wait / 60000)} min. Nobody stops before ${live.minutes} min.` : `Nobody stops before ${live.minutes} min, or you all lose ${live.stake}.`}</p>
      <div class="chain${live.rows.every(r => r.state === "live") ? "" : " apart"}" aria-hidden="true">${live.rows.map((r, i) => raw(`<i class="ch" style="--k:${i - (live.rows.length - 1) / 2};z-index:${i}">${av(r.uid)}</i>`))}</div><div class="scroll">${live.rows.map(r => html`<div class="trow2">${av(r.uid)}<span class="grow">${nameOf(r.uid)}${r.uid === S.uid ? " (you)" : ""}</span><span class="tstate">${WORDS[r.state]}${r.state === "live" ? html` <span class="num" data-since="${r.startMs}">${fmtClock(now() - r.startMs)}</span>` : ""}</span></div>`)}</div>
      ${me?.state === "waiting" ? html`<button class="btn pri" data-act="startTogether" data-id="${live.id}" data-f="startTogether">Start my timer</button>` : ""}<p class="muted small">All finish: +${live.win} each. One fails: everyone loses ${live.stake}.</p>${hidden}`;
  }
  if (pending) {
    const [id, x] = pending, mineSent = x.from === S.uid, [ok, why] = mineSent ? [true, ""] : togetherOk({ ...x, id });
    return html`${title(html`<span class="tag">Waiting</span>`)}<p class="lead">${x.minutes} min together, ${R.togetherPay(S, x.minutes, now())} points each</p>${mineSent
      ? html`<p class="muted small">Waiting for a teammate to accept. Your timer starts when you press Start.</p><button class="btn" data-act="withdrawTogether" data-id="${id}" data-f="withdrawT">Cancel invite</button>`
      : html`<p class="muted small">${nameOf(x.from)} wants to study together now. Accepting starts your timer. Everyone starts within 10 min and studies ${x.minutes} min, or everyone loses ${R.togetherPay(S, x.minutes, now())}.</p>${hidden}<div class="btns"><button class="btn" data-act="declineTogether" data-id="${id}" data-f="noT">Decline</button><button class="btn pri" data-act="acceptTogether" data-id="${id}" data-f="yesT" ${ok ? "" : raw("disabled")}>Accept and start</button></div>${ok ? "" : html`<p class="why">${why}</p>`}`}`;
  }
  const stake = R.togetherPay(S, S.tgMin, now()), [ok, why] = togetherOk({ minutes: S.tgMin, stake: togetherStake(S.tgMin) });
  return html`${title()}<p class="muted small">Your team starts now and studies the full length. If one person stops early, you all lose the points.</p>
    ${stepper("tgMin", S.tgMin, "minutes together")}<div class="stakes"><span><b class="num ok">+${stake}</b><small>each if you all finish</small></span><span><b class="num why">−${stake}</b><small>each if one stops</small></span></div>
    <p class="muted small">The points follow the time: ${R.togetherPay(S, 60, now())} an hour, on top of your normal points. ${R.times(rule().togetherMax)} a day at most.</p>
    <button class="btn pri" data-act="inviteTeam" data-f="inviteTeam" ${ok ? "" : raw("disabled")}>Invite my team</button>${ok ? "" : html`<p class="why">${why}</p>`}${hidden}${lastLine}`;
}
async function joinTogether(id) {
  const x = S.together[id];
  if (!x) return;
  const [ok, why] = togetherOk({ ...x, id });
  if (!ok) return toast(why);
  D.agreeTogether(id);
  if (await act(D.answerTogether(id, true))) { go("home"); if (!S.active[S.uid]) await begin(); }
}

/* ---------- finished challenges ---------- */
function recentCard() {
  const c = calc(), rec = [];
  for (const [id, d] of Object.entries(S.duels)) {
    const r = c.duelResults[id];
    if (![d.from, d.to].includes(S.uid) || !r?.over) continue;
    const meA = d.from === S.uid, won = r.win && (r.win === "A") === meA;
    rec.push([r.to, `Duel vs ${nameOf(meA ? d.to : d.from)}`, `${hm(meA ? r.a : r.b)} to ${hm(meA ? r.b : r.a)}, ${d.stake} points each, ${dayDate(r.from)}`, won ? ["ok", `+${r.stake}`] : r.win ? ["why", `−${r.stake}`] : ["muted", "Tie"]]);
  }
  for (const b of Object.values(c.betResults)) if (b.uid === S.uid && (b.won || b.over)) rec.push([b.end, `Bet: ${b.hours} h in a day`, dayDate(b.createdAtMs), b.won ? ["ok", `+${b.win}`] : ["why", `−${b.stake}`]]);
  for (const r of Object.values(c.togetherResults)) if (r.over && r.rows.some(x => x.uid === S.uid)) rec.push([r.from + r.minutes * 60000, `Studied together, ${r.minutes} min`, r.won ? "Everyone finished" : "Someone stopped early", r.won ? ["ok", `+${r.win}`] : ["why", `−${r.stake}`]]);
  rec.sort((a, b) => b[0] - a[0]);
  return html`<h3>Recent results</h3>${rec.length ? rec.slice(0, 5).map(([, t, sub, [cls, v]]) => html`<div class="invite"><span class="grow"><b>${t}</b><small>${sub}</small></span><b class="num ${cls}">${v}</b></div>`) : html`<p class="muted">Nothing finished yet.</p>`}`;
}

/* ---------- knockout ---------- */
const roundName = (i, n) => i === n - 1 ? "Final" : i === n - 2 ? "Semi-final" : i === n - 3 ? "Quarter-final" : `Round ${i + 1}`;
// In Challenges: only what you need for the next one.
function koReminder() {
  const t = now(), next = atHour(addDays(R.koStart(t), 7), KO_HOUR), need = R.koEntry(S, t), q = R.koPoints(S, S.uid, addDays(next, -7), next, t), inn = R.koCounts(S, t).counts.find(x => x[0] === need)?.[1] ?? 0, inIt = q >= need;
  return html`<div class="setrow"><b>${inIt ? "You qualified for the next knockout" : `${Math.ceil(need - q)} points to get into the next knockout`}</b><span class="num">${Math.round(q)} of ${need}</span></div><div class="bar"><i style="width:${Math.min(100, q / need * 100)}%"></i></div><p class="muted small">It starts on Sunday at ${clockTime(next)}. The winner gets +${rule(next).koPrize}, and every round before the final gives +${rule(next).koRound}. ${inIt ? "The 16 people with the most points play, so keep studying." : "Only points from studying count, without the booster."} ${inn} ${inn === 1 ? "person is" : "people are"} in so far.${S.isAdmin && inn < 4 ? html` <button class="link" data-act="go" data-id="admin" data-f="kolow">Lower the points to get in</button>` : ""}${R.koOpen(calc()) ? html` <button class="link" data-go="knockout" data-f="kosee">See this week's knockout</button>` : ""}</p>`;
}
function renderKnockout() {
  const t = now(), start = R.koStart(t), k = R.knockout(S, start, t), running = k.rounds.length > 0 && t < k.end, waits = k.rounds.length > 0 && t >= k.end && t < k.final, need = R.koEntry(S, t);
  const r = Math.min(Math.floor((t - k.start) / DAY), k.rounds.length - 1), mine = k.rounds[r]?.find(m => m.a === S.uid || m.b === S.uid), lost = k.rounds.flat().find(m => (m.a === S.uid || m.b === S.uid) && m.win !== undefined && m.win !== S.uid);
  const say = (b, p) => html`<div class="banner"><b>${b}</b><span class="muted">${p}</span></div>`; let top = "";
  if (running && mine && !lost && !mine.bye) {
    const me = mine.a === S.uid, a = me ? mine.pa : mine.pb, b = me ? mine.pb : mine.pa, op = me ? mine.b : mine.a, gap = Math.abs(Math.round(a) - Math.round(b)) || "less than a point";
    top = html`<div class="komatch"><div class="setrow"><b>Knockout live: ${roundName(r, k.rounds.length)}</b><span class="muted">${fmtLeft(mine.to - t)}</span></div>
      <div class="kvs">${av(S.uid, 64)}<span><b class="num">${Math.round(a)}</b><small>You</small></span><span class="dim">vs</span><span class="kr"><b class="num">${Math.round(b)}</b><small>${nameOf(op)}</small></span>${av(op, 64)}</div>
      <div class="bar"><i style="width:${a + b ? a / (a + b) * 100 : 50}%"></i></div>
      <p class="muted small">${a === b ? "Level." : a > b ? `You lead by ${gap}.` : `${nameOf(op)} leads by ${gap}.`} The round ends on ${when(mine.to, { weekday: "long" })} at ${clockTime(mine.to)}. No duels until you're out or it ends.</p></div>`;
  } else if (running) top = say(`Knockout live: ${roundName(r, k.rounds.length)}.`, !(S.uid in k.seed) ? "You didn't qualify this week. You can follow the bracket below." : lost ? "You're out this week. Your points still count everywhere else." : "You go straight through this round, because you came in with some of the most points.");
  else if (waits) top = say(`${k.leader === S.uid ? "You're" : `${nameOf(k.leader)} is`} in front.`, "The last round is over. The final result comes at 1 AM.");
  else if (k.champ) top = say(`${k.champ === S.uid ? "You" : nameOf(k.champ)} won this week's knockout.`, `+${rule(k.start).koPrize} points. The next one starts on Sunday at 6 PM.`);
  // On its day the Master final comes first.
  const M = R.masterNow(calc()), final = M?.a && t >= M.from && t < M.final;
  paint($("koLive"), html`${final ? html`<div class="komatch">${masterCard(u => u === S.uid ? "You" : nameOf(u), t)}</div>` : ""}${top}`);
  const who = u => u === null ? "Straight through" : u === undefined ? "To be decided" : u === S.uid ? "You" : nameOf(u);
  paint($("koTitle"), html`Bracket${k.rounds.length ? html` <span class="muted small">${when(k.start, { weekday: "long", month: "short", day: "numeric" })}, rounds of 24 hours</span>` : ""}`);
  paint($("bracket"), !k.rounds.length ? html`<p class="muted">There was no knockout this week. Everyone with ${need} points in the week before Sunday 6 PM gets a place, up to 16 people.</p>` : html`<div class="br" style="--r:${k.rounds.length}">${k.rounds.map((ms, i) => html`<div class="bcol"><div class="dim small">${roundName(i, k.rounds.length)}</div>${ms.map(m => html`<div class="m${m.a === S.uid || m.b === S.uid ? " me" : ""}">${[[m.a, m.pa], [m.b, m.pb]].map(([u, p]) => html`<div class="${m.win === undefined ? "" : m.win === u ? "w" : "l"}"><span>${who(u)}</span><span class="num">${u && !m.bye && t >= m.from ? Math.round(p) : ""}</span></div>`)}</div>`)}</div>`)}
    <div class="bcol champ"><div class="dim small">Champion</div><div class="champname">${k.champ ? who(k.champ) : waits ? `${who(k.leader)}, final at 1 AM` : "To be decided"}</div><div class="muted small">+${rule(k.start).koPrize} points</div></div></div>${rule(k.start).koRound && k.rounds.length > 1 ? html`<p class="muted small">Every round you win before the final gives +${rule(k.start).koRound} points.</p>` : ""}`);
  paint($("koMaster"), final ? "" : masterCard(who, t));
}
// The month's two best knockout players meet once.
function masterCard(who, t) {
  const c = calc(), m = R.masterNow(c), last = R.lastMaster(c); if (!m) return "";
  const month = when(Date.parse(m.key + "-15T12:00:00Z"), { month: "long" }), w = n => `${n} ${n === 1 ? "win" : "wins"}`, live = m.a && t < m.to, [x, y] = m.a ? [m.a, m.b] : m.board.map(b => b.uid), of = u => m.board.find(b => b.uid === u);
  const side = (u, p) => html`<div class="mside">${u ? av(u, 40) : html`<i class="mnone"></i>`}<b>${u ? who(u) : "Open place"}</b><span class="muted small">${u ? w(of(u).wins) : "no wins yet"}</span>${m.a ? html`<span class="num mpts">${Math.round(p)}</span>` : ""}</div>`;
  return html`<div class="master"><div class="mtext"><h3>${m.champ ? `${month}'s Master champion` : `${month}'s Master final`}</h3><p class="muted small">${m.champ ? `${who(m.champ)} won, +${rule(m.from).masterPrize} points.` : live ? `Live now. Most study points by ${when(m.to, { weekday: "long" })} 6 PM wins, +${rule(m.from).masterPrize}.` : m.a ? "Time is up. The final result comes at 1 AM." : `${when(m.from, { weekday: "long", day: "numeric", month: "long" })}, 6 PM. The two people with the most knockout wins this month, one day, +${rule(m.from).masterPrize} points.`}</p>${last && last !== m ? html`<p class="muted small">Champion now: <b>${who(last.champ)}</b></p>` : ""}</div>${side(x, m.pa)}<span class="dim">vs</span>${side(y, m.pb)}</div>`;
}
function renderChallenges() {
  paint($("koBanner"), koReminder());
  paint($("duelCard"), duelCard());
  paint($("togetherCard"), togetherCard());
  paint($("questCard"), questCard());
  const extra = betCard(); $("betCard").hidden = !extra; paint($("betCard"), extra);
  paint($("recentCard"), recentCard());
}

function openRules() {
  openModal("How it works", box => {
    box.innerHTML = safe(html`<div class="setrow"><h2>How it works</h2><button class="btn" data-act="opening">Play the opening</button><button class="btn" data-act="guide">Show me around</button><button class="btn" data-act="close">Close</button></div>${guide(S, now()).RULES.map(([h, l]) => html`<h4>${h}</h4><ul>${l.map(([b, t]) => html`<li><b>${b}:</b> ${t}</li>`)}</ul>`)}`);
  }, false, "rules");
}

/* ---------- the first time here ---------- */
function openEntrance(next) {
  const me = S.users[S.uid] || {}; S.entering = true; $("app").inert = true; go("home");
  entrance({ route: R.ROUTE, name: me.onboardedAtMs ? nameOf(S.uid) : "", desk: !!me.onboardedAtMs, done: fast => {
    store("sc_entered", "1"); S.entering = false; $("app").inert = false;
    if (!fast && me.onboardedAtMs) { document.body.classList.add("arriving"); setTimeout(() => document.body.classList.remove("arriving"), 2200); }
    // The music goes on, quieter, through the setup and the guide; without them it finishes its phrase.
    next(); const more = !me.onboardedAtMs || !store("sc_guide_d"); if (fast && more) music.stop(.3), music.start(6, .6); else if (more) music.soft(.6, 12); else music.after(6);
  } });
}

/* ---------- the guide: one light on each thing, from page to page ---------- */
let TOUR = guide(S, now()).TOURS.desktop; // the words are filled in again when the tour starts
let G = null;
function startGuide() {
  TOUR = guide(S, now()).TOURS.desktop; G = { i: 0, step: 1 }; $("app").inert = true; $("guide").classList.add("on"); showGuide();
}
async function showGuide() {
  const g = $("guide"), at = G, s = TOUR[G.i], turn = G.turn = {}, wait = ms => new Promise(r => setTimeout(r, ms));
  if (S.view !== s.go) { go(s.go); await wait(420); }
  if (G !== at || at.turn !== turn) return;
  const n = document.querySelector(s.sel), r0 = n?.getBoundingClientRect();
  if (!r0?.height || !r0.width || getComputedStyle(n).visibility === "hidden") { G.i += G.step; return G.i < 0 ? (G.i = 0, G.step = 1, showGuide()) : G.i >= TOUR.length ? endGuide() : showGuide(); } // not there just now
  if (r0.top < 72 || r0.bottom > innerHeight - 24) { n.scrollIntoView({ block: "center", behavior: "instant" }); await wait(60); if (G !== at || at.turn !== turn) return; }
  const q = n.getBoundingClientRect(), p = 8, W = innerWidth, H = innerHeight, x = Math.max(8, q.left - p), y = Math.max(8, q.top - p), w = Math.min(W - 8, q.right + p) - x, h = Math.min(H - 8, q.bottom + p, y + H * .62) - y;
  Object.assign(g.querySelector(".ghole").style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
  g.querySelector(".gstep").textContent = `${G.i + 1} of ${TOUR.length}`; g.querySelector("h3").textContent = s.title; g.querySelector("p").textContent = s.text;
  g.querySelector(".gback").hidden = !G.i; g.querySelector(".gnext").textContent = G.i === TOUR.length - 1 ? "Done" : "Next";
  // Beside, under or over the light, wherever there is room; never on top of it.
  const c = g.querySelector(".gcard"), cw = c.offsetWidth, ch = c.offsetHeight, gap = 16, mid = Math.min(W - cw - 24, Math.max(24, x + w / 2 - cw / 2)), side = Math.min(H - ch - 24, Math.max(24, y));
  const [cx, cy] = y + h + gap + ch < H - 16 ? [mid, y + h + gap] : y - gap - ch > 16 ? [mid, y - gap - ch] : x + w + gap + cw < W - 16 ? [x + w + gap, side] : x - gap - cw > 16 ? [x - gap - cw, side] : [mid, H - ch - 24];
  Object.assign(c.style, { left: Math.round(cx) + "px", top: Math.round(cy) + "px" }); g.classList.add("set"); g.querySelector(".gnext").focus({ preventScroll: true });
}
function stepGuide(d) { if (!G || G.i + d < 0) return; G.step = d; G.i += d; G.i >= TOUR.length ? endGuide() : showGuide(); }
function endGuide() {
  G = null; music.stop(4); store("sc_guide_d", "1"); $("guide").classList.remove("on", "set"); $("app").inert = false; go("home");
}
$("guide").onclick = e => { const b = e.target.closest("button"); if (b) b.classList.contains("gnext") ? stepGuide(1) : b.classList.contains("gback") ? stepGuide(-1) : endGuide(); };
$("guide").onkeydown = e => {
  e.stopPropagation();
  if (e.key === "Escape") endGuide(); else if (e.key === "ArrowRight") stepGuide(1); else if (e.key === "ArrowLeft") stepGuide(-1);
};
addEventListener("resize", () => { if (G) showGuide(); });

/* ---------- my stats ---------- */
// The weeks you won on points, oldest first.
function crownWeeks() {
  const c = calc(), out = [], first = Math.min(now(), ...S.sessions.map(s => s.startMs));
  for (let ws = startOfWeek(first); ws < startOfWeek(now()); ws = addDays(ws, 7)) {
    const we = addDays(ws, 7), pts = totals(S.uid, ws, we).pts;
    if (pts > 0 && Object.keys(c.per).every(u => totals(u, ws, we).pts <= pts)) out.push(ws);
  }
  return out;
}
// Every Sunday the week that ended becomes a film, for everyone, and it can be watched that day only (rules.js, filmOpen).
const filmWeek = () => R.filmOpen(S, now());
function story() { const w = filmWeek(), s = w && R.weeklyStory(S, calc(), S.uid, w); return s && s.group.min > 0 ? s : null; }
const seenFilm = () => `sc_film_${S.uid}`;
function renderMe() {
  const c = calc(), me = S.uid, ws = startOfWeek(now()), [from, to] = range("week"), week = totals(me, from, to), last = totals(me, addDays(ws, -7), ws), rd = round();
  const order = everyone().map(u => ({ u, pts: totals(u, rd.from, rd.to).pts })).sort((a, b) => b.pts - a.pts), rank = order.findIndex(x => x.u === me), ahead = order[rank - 1];
  const diff = (week.min - last.min) / 60, streak = R.currentStreak(c, me), sh = R.shop(c, me), list = mine();
  const done7 = story(), ready = done7 && store(seenFilm()) !== dayKey(done7.weekStart);
  $("storyTitle").textContent = ready ? "Your film of last week is ready" : done7 ? "Last week as a film" : "Your week is becoming a film";
  $("storySub").textContent = done7 ? `${dayDate(done7.weekStart)} to ${dayDate(addDays(done7.weekStart, 6))}. ${rule().filmDays === 1 ? "Only today" : `Until ${when(addDays(startOfWeek(now()), rule().filmDays) - 1, { weekday: "long" })} night`}.` : `It opens on Sunday${rule().filmDays === 1 ? ", for that day only" : ""}.`;
  $("storyTile").disabled = !done7;
  paint($("meStats"), [["This week", `${hrs(week.min)} h`, `${diff >= 0 ? "+" : ""}${diff.toFixed(1)} h on last week`], [rd.weeks > 1 ? `Points, ${R.roundName(rd.weeks)}` : "Points", Math.round(order[rank]?.pts || 0), order[rank]?.pts ? `Rank ${rank + 1} of ${order.length}${rank ? `, ${Math.ceil(ahead.pts - order[rank].pts)} behind ${nameOf(ahead.u)}` : ""}` : "Study to get on the board"], ["Streak", html`<span class="strk">${streak} day${streak === 1 ? "" : "s"}${raw(lamps(cityAt(), streak))}</span>`, sh.shield ? "Shield ready if you miss a day" : `Study ${rule().streakMin} minutes a day to keep it`]]
    .map(([l, v, s]) => html`<div class="card"><div class="muted small">${l}</div><div class="num stat">${v}</div><div class="muted small">${s}</div></div>`));

  const a = S.active[me], liveMin = a ? studied(a) / 60000 : 0, today = dayKey(now());
  const days = [0, 1, 2, 3, 4, 5, 6].map(k => { const key = dayKey(addDays(ws, k)); return { key, min: (c.per[me]?.days[key]?.min || 0) + (key === today ? liveMin : 0) }; });
  const mx = Math.max(...days.map(d => d.min), 60);
  paint($("myWeek"), days.map((d, k) => html`<div class="${d.key === today ? "t" : ""}"><span class="num">${hrs(d.min)}</span><i style="height:${d.min / mx * 75}%"></i>${DAYS[k]}</div>`));

  const targets = S.users[me]?.targets || {}, medals = Object.fromEntries(R.medals(S, me).map(m => [m.subject, m])), done = {};
  for (const s of list) if (s.startMs >= ws) done[s.subject] = (done[s.subject] || 0) + s.minutes;
  if (a) done[a.subject] = (done[a.subject] || 0) + liveMin;
  const subjects = [...new Set([...(S.users[me]?.subjects || []), ...Object.keys(medals)])];
  paint($("mySub"), !list.length && !a ? html`<p class="muted">No sessions yet. Your first one starts your medals.</p>` : subjects.map(n => {
    const m = medals[n] || { hours: 0, tier: "Bronze", next: "Silver", toNext: 20 }, [col, ribbon] = TIER[m.tier], min = done[n] || 0, tgt = Number(targets[n]) || 0;
    return html`<div class="subrow"><div class="medal" title="${m.tier}"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M9 2h5l2 6-4 2zM23 2h-5l-2 6 4 2z" fill="${ribbon}"/><circle cx="16" cy="20" r="10" fill="${col}"/><circle cx="16" cy="20" r="7.4" fill="none" stroke="rgba(0,0,0,.25)"/><path d="M16 15l1.5 3.1 3.4.5-2.5 2.4.6 3.4-3-1.6-3 1.6.6-3.4-2.5-2.4 3.4-.5z" fill="rgba(0,0,0,.28)"/></svg></div><div class="grow"><div class="setrow"><span>${n} <span class="tier" style="color:${col}">${m.tier}</span></span><span class="num muted small">${hrs(min)}${tgt ? ` of ${tgt}` : ""} h this week</span></div>${tgt ? html`<div class="bar"><i style="width:${clamp(min / 60 / tgt) * 100}%;${min / 60 >= tgt ? "background:var(--good)" : ""}"></i></div>` : ""}<div class="dim small">${m.hours.toFixed(1)} h all time${m.next ? `, ${m.toNext.toFixed(1)} h to ${m.next}` : ", top level"}</div></div></div>`;
  }));

  $("cityN").textContent = `${list.length} building${list.length === 1 ? "" : "s"}`;
  paint($("city"), citySVG(list.length));
  $("cityNote").textContent = list.length ? "Every finished session adds a building." : "Empty plot for now. Finish a session to raise your first building.";
  const rec = R.records(S, c, me);
  paint($("recs"), [["Longest session", `${rec.longestSession} min`], ["Biggest day", `${hrs(rec.biggestDay)} h`], ["Best week", `${hrs(rec.bestWeek)} h`], ["Longest streak", `${rec.longestStreak} days`], ["Crowns won", rec.crowns]].map(([k, v]) => html`<div class="rec"><span class="muted">${k}</span><b class="num">${v}</b></div>`));
  $("coins").textContent = `${sh.coins} coins`;
  const won = crownWeeks();
  paint($("coll"), html`<div class="tiles">${won.slice(-6).map(w => html`<div class="crown-t"><i>${CROWN_SVG}</i><small>${dayDate(w)}</small></div>`)}<div class="crown-t lock"><i>${CROWN_SVG}</i><small>Win a week</small></div></div>`);
  const fixes = R.corrections(S, me, addDays(ws, -7)).slice(0, 3);
  paint($("sessLog"), html`${fixes.map(x => html`<div class="sess"><span>${x.n > 0 ? "Added" : "Taken off"} by the admin</span><span class="num muted">${x.unit === "minute" ? `${x.n > 0 ? "+" : "−"}${Math.abs(x.n) < 60 ? `${Math.abs(x.n)} min` : `${hm(Math.abs(x.n))} h`}` : ""}</span><span class="num">${x.unit === "point" ? `${x.n > 0 ? "+" : "−"}${Math.abs(x.n).toFixed(1)}` : ""}</span><span class="muted small w">for ${dayKey(x.at) === today ? "today" : dayDate(x.at)}</span></div>`)}${list.length ? list.slice(0, 6).map(s => html`<div class="sess"><span>${s.subject}</span><span class="num muted">${s.minutes} min</span><span class="num">+${ptsFor(s).toFixed(1)}</span><span class="muted small w">${dayKey(s.startMs) === today ? "Today" : dayDate(s.startMs)} ${clockTime(s.startMs)}</span></div>`) : html`<p class="muted">No sessions yet.</p>`}`);
}

/* ---------- weekly story: the film itself is story.js, loaded when someone presses Play ---------- */
const hourOf = ms => Number(when(ms, { hour: "numeric", hourCycle: "h23" }));
function storyData() {
  const w = story(); if (!w) return null;
  const c = calc(), me = S.uid, ws = w.weekStart, we = addDays(ws, 7), running = we > now(), trip = R.journey(S, c, me), days = [0, 1, 2, 3, 4, 5, 6].map(k => addDays(ws, k)), subjects = {}, clock = Array(24).fill(0);
  const upto = running ? days.filter(d => d <= now()).length : 7, mineMin = w.me?.min || 0;
  for (const x of S.sessions) if (x.startMs >= ws && x.startMs < we) {
    if (x.uid === me) subjects[x.subject] = (subjects[x.subject] || 0) + x.minutes;
    if (x.uid === me || !mineMin) for (let m = 0; m < x.minutes; m += 5) clock[hourOf(x.startMs + m * 60000)] += Math.min(5, x.minutes - m);
  }
  const people = everyone().map(u => { const all = totals(u, ws, we); return { name: nameOf(u), me: u === me, color: colorOf(u), min: all.min, pts: all.pts, days: days.map(d => c.per[u]?.days[dayKey(d)]?.min || 0), run: days.slice(0, upto).map((_, k) => totals(u, ws, addDays(ws, k + 1)).pts) }; }).sort((a, b) => b.pts - a.pts);
  people.forEach((p, i) => p.rank = i + 1); const own = people.find(p => p.me);
  return { name: nameOf(me), mine: mineMin, last: totals(me, addDays(ws, -7), ws).min, days: own?.days || Array(7).fill(0), upto, running, subjects: Object.entries(subjects).sort((a, b) => b[1] - a[1]), clock, streak: running ? R.currentStreak(c, me) : c.per[me]?.days[dayKey(addDays(we, -1))]?.streak || 0, at: trip.at, seen: trip.seen,
    points: own?.pts || 0, rank: own?.rank || 1, of: people.length, people, group: w.group };
}
let film = null, filmAsked = 0;
async function openStory() {
  const data = storyData(); if (!data) return; store(seenFilm(), dayKey(filmWeek())); renderMe();
  const ask = ++filmAsked; openLayer("storySheet", $("pauseS")); if (document.activeElement !== $("pauseS")) $("nextS").focus();
  try {
    if (!film) { const { createStory } = await import("./story.js"); film ||= window.STORY = createStory({ root: $("storySheet"), still, onClose: closeStory }); }
    if (ask === filmAsked && $("storySheet").classList.contains("on")) await film.open(data);
  } catch (e) { console.warn("The story can't start:", e.message || e); closeStory(); toast("The story couldn't load. Check your connection and try again."); }
}
const closeStory = () => { filmAsked++; film?.close(); closeLayer("storySheet"); };
$("storyTile").onclick = openStory; $("closeS").onclick = closeStory;
$("prevS").onclick = () => film?.step(-1); $("nextS").onclick = () => film?.step(1);

/* ---------- shop ---------- */
function openShop() {
  openModal("Shop", box => {
    const me = R.shop(calc(), S.uid), need = c => me.coins < c ? `Need ${c - me.coins} more coins` : "";
    const row = (item, name, what, cost, block) => html`<div class="invite"><span class="grow"><b>${name}</b><small>${what}</small>${block ? html`<small class="why">${block}</small>` : ""}</span><button class="btn" data-act="buy" data-id="${item}" data-f="buy:${item}" ${block ? raw("disabled") : ""}>${cost} coins</button></div>`;
    paint(box, html`<div class="setrow"><h2>Shop</h2><button class="btn" data-act="close" data-f="close">Close</button></div><div class="num huge">${me.coins} <span class="muted">coins</span></div>
      ${row("shield", "Shield", "Saves your streak for one missed day.", rule().shield, me.shield ? "You already hold one" : need(rule().shield))}
      ${row("booster", "Booster", "1.25× points on your next session, up to 60 minutes.", rule().booster, me.booster ? "Waiting for your next session" : me.boughtBoosterThisWeek ? "One a week, back on Sunday" : need(rule().booster))}`);
  }, true);
}
async function buy(item) {
  const cost = item === "shield" ? rule().shield : rule().booster, have = R.shop(calc(), S.uid).coins;
  if (!(await ask(`Buy a ${item} for ${cost} coins? You'll have ${have - cost} left.`))) return;
  if (!(await act(D.buyItem(item, cost)))) return;
  S.calc = null; render(); play.buy();
  toast(item === "booster" ? "Booster ready. It works on your next session." : R.shop(calc(), S.uid).shield ? "Shield ready. It saves your next missed day." : "Shield used. It covered yesterday, so your streak is safe.");
}

/* ---------- settings ---------- */
function openWelcome(me) {
  const w = $("welcome"); w.hidden = false; $("app").inert = true;
  createWelcome(w, {
    first: true, name: me.name && me.name !== S.username ? me.name : "", placeholder: nameOf(S.uid), color: colorOf(S.uid), subjects: me.subjects, targets: me.targets, goal: me.goal || S.goal || 45, fade: true,
    room: byDay() ? { off: "scene/desk-day-off.webp", on: "scene/desk-day-on.webp" } : { off: "scene/desk-off.webp", on: "scene/desk-on.webp" },
    friends: everyone().filter(u => u !== S.uid).map(u => ({ name: nameOf(u), color: colorOf(u) })),
    save: async data => { await D.saveProfile(data, true); S.goal = data.goal; store("sc_goal", data.goal); },
    land: () => { go("home"); render(); return $("clock"); },
    done: () => { w.hidden = true; w.replaceChildren(); lock(); startGuide(); }
  });
}
function openSettings(first) {
  const u = S.users[S.uid] || {};
  let picked = [...(u.subjects || [])];
  const all = [...PRESETS, ...picked.filter(x => !PRESETS.includes(x))];
  openModal(first ? "Welcome" : "Settings", box => {
    box.innerHTML = safe(html`<div class="setrow"><h2>${first ? "Welcome to Study Clash" : "Settings"}</h2><button class="btn" data-act="close">${first ? "Later" : "Close"}</button></div>
      <form id="profileForm"><label for="setName">Name your friends see</label><input id="setName" maxlength="24" required value="${u.name || S.username}">
      <div class="label">Your subjects</div><div class="chips left" id="setSubj" role="group" aria-label="Your subjects"></div>
      <div class="inline"><input id="setAdd" maxlength="24" placeholder="Another subject" aria-label="Another subject"><button type="button" class="btn" id="setAddBtn">Add</button></div>
      <p class="why" id="setErr" role="alert"></p><button class="btn pri wide" type="submit">${first ? "Save and start" : "Save"}</button></form>
      <div class="setrow ruled"><span>Hide my subject and live timer</span><button type="button" class="switch${u.hidden ? " on" : ""}" id="hideSw" role="switch" aria-checked="${!!u.hidden}" aria-label="Hide my subject and live timer"></button></div>
      <div class="setrow"><span>Sound effects</span><button type="button" class="switch${muted() ? "" : " on"}" id="sndSw" role="switch" aria-checked="${!muted()}" aria-label="Sound effects"></button></div>
      <div class="setrow"><span id="lookL">Look</span><div class="seg" id="segLook" role="group" aria-labelledby="lookL">${["dark", "light", "auto"].map(v => html`<button type="button" data-v="${v}">${v[0].toUpperCase() + v.slice(1)}</button>`)}</div></div>
      <form id="passForm" class="ruled"><h3>Change password</h3><input autocomplete="username" class="vh" tabindex="-1" aria-hidden="true" readonly value="${S.username}">
      <label for="curPass">Current password</label><input id="curPass" type="password" autocomplete="current-password" required>
      <label for="newPass">New password, 10 characters or more</label><input id="newPass" type="password" autocomplete="new-password" minlength="10" required>
      <p class="why" id="passErr" role="alert"></p><button class="btn" type="submit">Change password</button></form>`);
    const chips = () => paint($("setSubj"), all.map(x => chip("", x, x, picked.includes(x), false)));
    chips();
    $("setSubj").onclick = e => {
      const b = e.target.closest("button"); if (!b) return;
      e.stopPropagation();
      const x = b.dataset.id;
      if (picked.includes(x)) picked = picked.filter(y => y !== x); else if (picked.length < 12) picked.push(x); else $("setErr").textContent = "Up to 12 subjects.";
      chips();
    };
    const add = () => {
      const v = $("setAdd").value.trim().slice(0, 24); if (!v) return;
      if (picked.length >= 12) { $("setErr").textContent = "Up to 12 subjects."; return; }
      const same = all.find(x => x.toLowerCase() === v.toLowerCase()) || v;
      if (!all.includes(same)) all.push(same);
      if (!picked.includes(same)) picked.push(same);
      $("setAdd").value = ""; chips();
    };
    $("setAddBtn").onclick = add;
    $("setAdd").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); add(); } };
    $("profileForm").onsubmit = async e => {
      e.preventDefault(); $("setErr").textContent = "";
      const name = $("setName").value.trim().slice(0, 24);
      if (!name) return $("setErr").textContent = "Type a name.";
      if (!picked.length) return $("setErr").textContent = "Pick at least one subject.";
      // Weekly hour targets (set on the phone) stay for the subjects that stay.
      const targets = Object.fromEntries(picked.map(k => [k, (S.users[S.uid]?.targets || {})[k] || 0]));
      if (await act(D.saveProfile({ name, subjects: picked, targets }, first))) { closeModal(); toast("Saved"); if (first) startGuide(); }
    };
    $("sndSw").onclick = () => { setMuted(!muted()); $("sndSw").classList.toggle("on", !muted()); $("sndSw").setAttribute("aria-checked", !muted()); };
    const drawLook = () => $("segLook").querySelectorAll("button").forEach(b => { const on = b.dataset.v === Look.get(); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); drawLook();
    $("segLook").onclick = e => { const v = e.target.closest("button")?.dataset.v; if (v) { Look.set(v); drawLook(); play.pick(); } };
    $("hideSw").onclick = async () => {
      const on = !$("hideSw").classList.contains("on"), together = !!liveTogether();
      if (await act(D.setHidden(on, together))) { $("hideSw").classList.toggle("on", on); $("hideSw").setAttribute("aria-checked", on); toast(on ? together ? "Hidden. You're studying together, so your team can't see you now. “Show my timer to everyone” on the timer screen takes that back." : "Hidden. Friends see your points and hours, not your live timer or subjects." : "Friends can see your live timer and subjects again.", 4000); }
    };
    $("passForm").onsubmit = async e => {
      e.preventDefault(); $("passErr").textContent = "";
      try { await D.changePassword($("curPass").value, $("newPass").value); $("curPass").value = $("newPass").value = ""; toast("Password changed"); }
      catch (x) { $("passErr").textContent = x.message; }
    };
  }, false, "settings");
}

/* ---------- admin ---------- */
let drawCuts, drawSettings;
function renderAdmin() {
  if (!S.isAdmin) return;
  const put = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; }, cutN = R.corrections(S).filter(x => S.users[x.uid]).length, folk = Object.keys(S.users).length, teamN = Object.keys(S.teams).length;
  put("cutsNow", cutN ? `Used ${cutN === 1 ? "once" : cutN === 2 ? "twice" : `${cutN} times`}` : "Minutes and points"); put("koNow", `${R.koCounts(S, now()).need} points to get in`); put("questNow", `${questHours()} hours a week each`); put("peopleNow", `${folk} in the group`); put("teamsNow", `${teamN} team${teamN === 1 ? "" : "s"}`);
  if (!S.codeAsked) { S.codeAsked = true; D.getInvite().then(c => { $("inviteCode").value = c; }, e => { S.codeAsked = false; toast(e.message); }); }
  $("seasonNote").textContent = seasonStart() ? `Teams last reset ${when(seasonStart(), { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}. Team scores count from then.` : "Puts everyone into new pairs and starts team scores again from today.";
  if (document.activeElement !== $("questHours")) $("questHours").value = questHours();
  const ko = R.koCounts(S, now());
  $("koNote").textContent = `Points people need by ${when(ko.next, { weekday: "long" })} 6 PM. With ${ko.need}, ${ko.counts.find(x => x[0] === ko.need)?.[1] ?? 0} would be in so far. Up to 16 can play, and any number from 2 works.`;
  paint($("koPick"), ko.counts.map(([n, k]) => html`<button class="chip${n === ko.need ? " on" : ""}" aria-pressed="${n === ko.need}" data-act="koPoints" data-id="${n}" data-f="ko${n}">${n} points<small>${k} in</small></button>`));
  (drawCuts ||= createCuts({ box: $("cuts"), S, D, calc, now, nameOf, day: ms => when(ms, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }), ask, act, toast }))();
  (drawSettings ||= createSettings({ top: $("ruleTop"), box: $("ruleCards"), S, D, now, act, toast }))();
  const auto = now() >= R.WEEK_FROM, ids = Object.keys(S.teams); $("teamForm").hidden = $("shuffleCard").hidden = auto;
  paint($("adminTeams"), auto ? html`<p class="muted small">New teams of two ${R.restarts(S, now())}, by themselves. Someone who joins in between is paired with the next one who does.</p>${ids.map(id => html`<div class="invite"><span class="grow"><b>${S.teams[id].name}</b></span></div>`)}` : ids.length ? ids.map(id => { const t = S.teams[id]; return html`<div class="invite"><span class="grow"><b>${t.name}</b><small>${(t.members || []).map(nameOf).join(", ") || "No players"}</small></span><button class="btn" data-act="rename" data-id="${id}" data-f="ren:${id}">Rename</button><button class="btn" data-act="delTeam" data-id="${id}" data-f="del:${id}">Delete</button></div>`; }) : html`<p class="muted">No teams yet.</p>`);
  paint($("adminUsers"), everyone().map(u => html`<div class="invite">${av(u, 32)}<span class="grow"><b>${nameOf(u)}</b><small>@${S.users[u].username}</small></span>
    ${auto ? "" : html`<select data-assign="${u}" data-f="as:${u}" aria-label="Team of ${nameOf(u)}"><option value="">No team</option>${ids.map(id => html`<option value="${id}" ${teamOf(u)?.[0] === id ? raw("selected") : ""}>${S.teams[id].name}</option>`)}</select>`}
    ${S.active[u] ? html`<button class="btn" data-act="endTimer" data-id="${u}" data-f="end:${u}">End timer</button>` : ""}${u !== S.uid ? html`<button class="btn" data-act="remove" data-id="${u}" data-f="rm:${u}">Remove</button>` : ""}</div>`));
}
document.addEventListener("change", e => {
  const uid = e.target.dataset?.assign; if (!uid) return;
  act(D.saveTeams(Object.fromEntries(Object.entries(S.teams).map(([id, t]) => {
    const members = (t.members || []).filter(m => m !== uid);
    if (id === e.target.value) members.push(uid);
    return [id, { name: t.name, members }];
  }))));
});
$("codeForm").onsubmit = async e => {
  e.preventDefault();
  try { await D.setInvite($("inviteCode").value); toast("Invite code saved. The old one stops working."); } catch (x) { toast(x.message); }
};
$("questForm").onsubmit = async e => {
  e.preventDefault();
  const h = Math.round(Number($("questHours").value));
  if (!(h >= 1 && h <= 60)) return toast("Pick between 1 and 60 hours.");
  if (await act(D.setQuestHours(h))) toast(`Quest set to ${h} h each`);
};

$("teamForm").onsubmit = async e => {
  e.preventDefault();
  const n = $("newTeam").value.trim().slice(0, 24);
  if (n && await act(D.addTeam(n))) $("newTeam").value = "";
};
async function shuffle() {
  if (!(await ask("Make new random pairs? Team scores will count from today."))) return;
  const players = Object.keys(S.users);
  for (let i = players.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [players[i], players[j]] = [players[j], players[i]]; }
  const groups = [];
  for (let i = 0; i < players.length; i += 2) groups.push(players.slice(i, i + 2));
  if (groups.length > 1 && groups[groups.length - 1].length === 1) groups[groups.length - 2].push(groups.pop()[0]);
  const ids = Object.keys(S.oldTeams || {}), next = {};
  for (let i = 0; i < Math.max(groups.length, ids.length); i++) next[ids[i] || "new" + i] = { name: `Team ${i + 1}`, members: groups[i] || [] };
  if (await act(D.saveTeams(next, true))) toast("New teams are set");
}

/* ---------- good news ---------- */
const SPOT = { koin: "#koBanner", duel: "#duelCard", loss: "#duelCard", bet: "#betCard", quest: "#questCard", together: "#togetherCard", streak: "#meStats", medal: "#mySub", week: "#coll" };
const engaged = () => !S.ready || !!S.entering || !!G || !$("welcome").hidden || !!ritualT || LAYERS.some(id => $(id).classList.contains("on")); // something else is open
const Rewards = createRewards({ behind: $("app"), closed: why => { lock(); if (why) glow(document.querySelector(SPOT[why] || "#koLive")); }, busy: engaged });
// Every win gets its own moment, once, on the tab it belongs to and only when you open that tab.
const News = createNews({ busy: () => engaged() || Rewards.showing, here: () => S.view, place: t => t === "knockout" && document.querySelector(".dk[data-go=knockout]").hidden ? "challenges" : t,
  mark: (t, on) => { const b = document.querySelector(`.dk[data-go=${t}]`); if (!b) return; b.classList.toggle("news", on); on ? b.setAttribute("aria-description", "Something new to see") : b.removeAttribute("aria-description"); },
  play: (kind, data, shown) => { if (kind === "flight") return shown(); /* Travel opens the passport and stamps it there */ if (kind === "lead") { data.ahead ? play.ahead() : play.behind(); return swing(document.querySelector("#duelCard .bar i")); } if (kind === "lamp") { light($("meStats")); return shown(); } if (kind === "join") { join($("togetherCard")); return shown(); } Rewards.win(kind, data, shown); } });
const TOLD = new Set();
function celebrate() {
  const c = calc(); achieve({ uid: S.uid, list: c.ach ||= R.achievements(S, c, S.uid), store, add: (why, a, shown) => News.add(why, () => ({ ...a, city: cityAt(), me: face(nameOf(S.uid), colorOf(S.uid)) }), shown) });
  const news = c.news ||= R.koNews(S, S.uid, now(), c.masters).map(n => ({ ...n, pts: 0, key: n.id }));
  const wins = (c.per[S.uid]?.bonus || []).filter(b => (b.pts > 0 && b.why !== "kowin") || (b.why === "loss" && S.duels[b.id] && calc().duelResults[b.id]?.final > now() - 3 * DAY && calc().duelResults[b.id].from >= R.FAIR_FROM)).map(b => ({ ...b, key: [b.why, b.id, b.pts].join(":") })).concat(news);
  const seen = () => { try { return JSON.parse(store("sc_seen") || "null"); } catch { return null; } }, old = seen();
  if (!Array.isArray(old)) { store("sc_seen", JSON.stringify(wins.map(w => w.key))); return; } // first visit: no party for old wins
  const team = ids => ids.map(u => face(nameOf(u), colorOf(u)));
  for (const w of wins) {
    if (old.includes(w.key) || TOLD.has(w.key)) continue;
    TOLD.add(w.key); const shown = () => store("sc_seen", JSON.stringify([...(seen() || []), w.key]));
    if (w.why === "surprise" || w.why === "long") { shown(); continue; } // the finished session shows it
    const pts = Math.round(w.pts * 10) / 10, members = id => S.teams[id]?.members || [S.uid], mine_ = nameOf(S.uid), names = ids => ids.map(u => nameOf(u));
    // a match you played: who it was against, the points, and the wall it hangs on
    const match = (k, r) => { const m = k.rounds[r].find(m => m.a === S.uid || m.b === S.uid), a = m.a === S.uid, u = a ? m.b : m.a; return { ...R.koBoard(k, S.uid, nameOf), at: r, mine_, me: team([S.uid])[0], name: nameOf(u), face: face(nameOf(u), colorOf(u)), mine: Math.round(a ? m.pa : m.pb), theirs: Math.round(a ? m.pb : m.pa), players: k.people.length }; };
    const final = m => { const a = m.a === S.uid, u = a ? m.b : m.a, x = Math.round(a ? m.pa : m.pb), y = Math.round(a ? m.pb : m.pa); return { pts, mine_, name: nameOf(u), face: face(nameOf(u), colorOf(u)), me: team([S.uid])[0], mine: x, theirs: y, board: [[{ a: mine_, b: nameOf(u), pa: x, pb: y, win: m.champ === S.uid ? "a" : "b" }]], path: [0], at: 0 }; };
    const show = {
      loss: () => { const d = S.duels[w.id] || {}, u = d.from === S.uid ? d.to : d.from; return { pts: -pts, mine_, stake: d.stake, name: nameOf(u), face: face(nameOf(u), colorOf(u)), me: team([S.uid])[0] }; },
      master: () => { const m = calc().masters[w.id.slice(6)]; return { ...final(m), month: when(Date.parse(m.key + "-15T12:00:00Z"), { month: "long" }) }; },
      masterlost: () => { const m = w.m; return { ...final(m), month: when(Date.parse(m.key + "-15T12:00:00Z"), { month: "long" }) }; },
      koin: () => ({ ...R.koEntryBoard(w.people, S.uid, nameOf), at: 0, mine_, me: team([S.uid])[0], day: "Sunday" }),
      koround: () => ({ ...match(w.k, w.at), pts: rule(w.k.start).koRound, next: roundName(w.at + 1, w.k.rounds.length).toLowerCase() }),
      koout: () => match(w.k, w.at),
      kofinal: () => match(w.k, w.at),
      duel: () => { const d = S.duels[w.id] || {}, u = d.from === S.uid ? d.to : d.from; return { pts, mine_, stake: d.stake || pts, name: nameOf(u), face: face(nameOf(u), colorOf(u)), me: team([S.uid])[0] }; },
      bet: () => ({ pts, mine_, hours: S.bets[w.id]?.hours || "" }),
      quest: () => ({ pts, sub: "Every one of you reached the hours.", faces: team((calc().quests[w.id]?.rows || [{ uid: S.uid }]).map(r => r.uid)), names: names((calc().quests[w.id]?.rows || [{ uid: S.uid }]).map(r => r.uid)) }),
      together: () => ({ pts, sub: `${S.together[w.id]?.minutes || ""} minutes, and nobody stopped early.`, faces: team(members(S.together[w.id]?.team)), names: names(members(S.together[w.id]?.team)) }),
      knockout: () => { const k = calc().knockouts?.[w.id.slice(2)]; return { pts, mine_, me: team([S.uid])[0], players: k?.people?.length || "Everyone", ...(k ? { ...R.koBoard(k, S.uid, nameOf), at: 0 } : {}) }; },
      flight: () => { const f = calc().trips?.[S.uid]?.flights?.find(x => x.id === w.id), c = R.ROUTE[f?.city ?? 1]; return { pts, city: c[0], code: c[1], date: new Date(f?.from || now()).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Cairo" }) }; }
    }[w.why];
    if (show) News.add(w.why, show, shown); else shown();
  }
}

/* ---------- buttons ---------- */
const ACT = {
  subject: v => { if (v === S.subject) return; S.subject = v; store("sc_subject", v); render(); freshText($("sub")); },
  mode: setMode,
  goal: v => { if (Number(v) === S.goal) return; S.goal = Number(v); store("sc_goal", S.goal); if (!S.brk) turn(fmtClock(S.goal * 60000)); render(); freshText($("sub")); },
  winSw: () => { S.window = !S.window; store("sc_window", S.window ? "1" : "0"); drawPop(); tick(); },
  scene: v => {
    if (locked(v)) return toast(`${been(v) ? "Fly back to" : "Land in"} ${Scenes.list.find(x => x[0] === v)[1]} to open this room`);
    store("sc_scene", v); openRoom(); setTimeout(drawPop, 400);
  },
  clockAt: v => { S.clock = v; store("sc_clock", v); drawPop(); tick(); },
  envSw: () => { S.env = !S.env; store("sc_env", S.env ? "1" : "0"); drawPop(); tick(); },
  rainSw: () => { S.rain = !S.rain; store("sc_video", S.rain ? "1" : "0"); drawPop(); tick(); },
  dimSw: () => { S.dim = !S.dim; store("sc_dim", S.dim ? "1" : "0"); drawPop(); tick(); },
  per: v => { S.per = v; renderRanks(); },
  who: v => { S.who = v; renderRanks(); },
  room: v => Rooms.pick(v),
  ...Travel.acts,
  person: openPerson,
  duel: openDuel,
  close: closeModal,
  closeDone: () => closeLayer("doneSheet"),
  settings: () => { closePops(); openSettings(false); },
  logout: () => D.signOut(),
  rules: openRules,
  koPoints: async v => { if (await act(D.setKoPoints(Number(v)))) toast(`Knockout: ${v} points to get in`); },
  opening: () => { closeModal(); openEntrance(() => {}); },
  guide: () => { closeModal(); closePops(); startGuide(); },
  shop: openShop,
  buy,
  shuffle,
  acceptDuel: id => {
    const d = S.duels[id]; if (!d) return;
    const [ok, why] = R.canDuel(S, S.uid, d.from, d.stake, now(), id);
    ok ? act(D.answerDuel(id, true)) : toast(why);
  },
  declineDuel: id => act(D.answerDuel(id, false)),
  withdrawDuel: id => act(D.withdrawDuel(id)),
  step: v => {
    const [k, dir] = v.split(":"), [min, max, by] = [15, 180, 15];
    const was = S[k]; S[k] = clamp(S[k] + by * Number(dir), min, max); if (S[k] === was) return; play.notch(); render();
    const card = document.querySelector(`[data-f="${k}+"]`)?.closest(".card"); card?.querySelectorAll(".stepper b,.stakes b,.btn.pri").forEach(freshText);
  },
  inviteTeam: async () => {
    const stake = togetherStake(S.tgMin), [ok, why] = togetherOk({ minutes: S.tgMin, stake });
    if (!ok) return toast(why);
    if (await act(D.sendTogether(teamOf(S.uid)[0], S.tgMin, stake))) toast("Invite sent");
  },
  acceptTogether: joinTogether,
  declineTogether: id => act(D.answerTogether(id, false)),
  withdrawTogether: id => act(D.withdrawTogether(id)),
  startTogether: id => { D.agreeTogether(id); go("home"); startClick(); },
  joinTg: () => { const t = liveTogether(); if (t) { D.agreeTogether(t.id); act(D.showTimer()); } },
  newCode: () => { $("inviteCode").value = D.newCode(); toast("Press Save to start using it."); },
  rename: async id => { const n = await ask("Team name", S.teams[id]?.name || ""); if (n) act(D.renameTeam(id, n.slice(0, 24))); },
  delTeam: async id => { if (await ask(`Delete ${S.teams[id]?.name}?`)) act(D.deleteTeam(id)); },
  endTimer: async id => { if (await ask(`End ${nameOf(id)}'s timer without saving?`)) act(D.endTimer(id)); },
  remove: async id => {
    if (!(await ask(`Remove ${nameOf(id)}? They're signed out and can't come back with this login. Their name and points leave the board.`))) return;
    if (await act(D.removeMember(id))) toast("Removed. Change the invite code too, or they could join again under a new name.", 5000);
  }
};
document.addEventListener("click", e => {
  if (!e.target.closest("#profMenu,#profBtn,#scenePop,#sceneBtn") && e.target.isConnected) closePops();
  const g = e.target.closest("[data-go]");
  if (g) { go(g.dataset.go); return; }
  const b = e.target.closest("[data-act]");
  if (b && !b.disabled && S.ready) ACT[b.dataset.act]?.(b.dataset.id);
});
// A click on the dark around a box closes it.
$("modal").onclick = e => { if (e.target === $("modal")) closeModal(); };
$("doneSheet").onclick = e => { if (e.target === $("doneSheet")) closeLayer("doneSheet"); };
$("confirm").onclick = e => { if (e.target === $("confirm")) answerConfirm?.(null); };

addEventListener("keydown", e => {
  const open = id => $(id).classList.contains("on");
  if (e.key === "Escape") {
    if (open("ritual")) cancelRitual(); else if (open("confirm")) answerConfirm?.(null); else if (open("modal")) closeModal();
    else if (open("doneSheet")) closeLayer("doneSheet"); else if (open("storySheet")) closeStory(); else if (open("landSheet")) Travel.stopFilm();
    else if (document.body.classList.contains("immersive")) immersive(false);
    else if (open("scenePop")) { closePops(); $("sceneBtn").focus(); } else if (open("profMenu")) { closePops(); $("profBtn").focus(); }
    return;
  }
  if (open("storySheet")) return film?.key(e);
  if (!S.ready || $("app").inert || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.closest("input,textarea,select")) return;
  if (inFull() && !document.body.classList.contains("controls") && !/^[fF]$/.test(e.key)) { e.preventDefault(); return controls(true); } // the first key only shows the button
  if (e.code === "Space") {
    // only on Focus (elsewhere it scrolls the page), and on a button it presses that button
    if (S.view !== "home" || e.target.closest("button,a")) return;
    e.preventDefault(); S.active[S.uid] ? stopClick() : startClick();
  } else if (e.key === "f" || e.key === "F") immersive(!document.body.classList.contains("immersive"));
  else if (/^[1-9]$/.test(e.key) && tabsNow()[e.key - 1]) go(tabsNow()[e.key - 1].dataset.go);
});

addEventListener("resize", () => { if (S.ready) render(); });
Scenes.mount($("scene"), CITY_ROOM[store("sc_scene")] ? "desk" : store("sc_scene")); Cabin.mount($("cabin"));
addEventListener("look", e => { Travel.look(e.detail === "light"); if (S.ready) { render(); drawPop(); } });
drawPop();
