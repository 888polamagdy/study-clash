// The phone app: screens only. Points come from core/rules.js, the database from core/data.js.
import { createCuts, createSettings } from "./core/admin.js";
import * as D from "./core/data.js";
import {
  MAX_MIN, DAY, PTS_PER_HOUR, QUEST_HOURS, START_WIN, 
  togetherStake, ptsFor, dayKey, startOfDay, startOfWeek, addDays, knockout, koStart, koPoints, koEntry, compute, journey, canDuel, canJoinTogether
} from "./core/rules.js";
import * as R from "./core/rules.js";
import { COLORS, lamp } from "./core/look.js"; // the same avatars and lamp as the laptop
import { guide } from "./core/guide.js";
import { createWelcome } from "./core/welcome.js";
import { createRewards, createNews, glow, swing, face, leadChange, overtaken, achieve, light, join, chain } from "./core/reward.js";
import { alarm, muted, play, setCity, setMuted } from "./core/sound.js";
import { lamps } from "./core/lamps.js";
import { glassBar } from "./core/glass.js";

const TZ = "Africa/Cairo";
const SUBJECTS = ["Biology", "Chemistry", "Physics", "Maths", "Computer Science", "English", "Arabic", "History", "Other"];
const RULER_MIN = 15, RULER_MAX = 180, RULER_STEP = 5, RTK = 14; // focus goal ruler: minutes, tick width in px
const fmtStake = p => `${p} pts`;

const S = {
  together: {}, tgMin: 45,
  uid: null, username: "", isAdmin: false, ready: false,
  users: {}, teams: {}, sessions: [], active: {}, duels: {}, bets: {}, buys: {}, meta: {},
  period: "week", view: "players", metric: "points", tab: "focus",
  goal: Number(store("sc_goal")) || 45, stake: 10, duelH: Math.min(24, Math.max(1, Math.round(Number(localStorage.getItem("sc_duel_h"))) || 8)),
  stopping: false, calc: null
};

/* ---------- helpers ---------- */
function store(k, v) {
  try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, String(v)); } catch { return null; }
}
const $ = id => document.getElementById(id);
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
// Haptics: Android vibrates; on iPhone (iOS 18+) tapping a hidden switch gives a light tick.
// iPhone web pages cannot vibrate; Android phones do.
function haptic(pattern = 6) {
  if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(pattern);
}
// Clock digits roll in one at a time when they change, like the iPhone timer.
function setClock(str) {
  const c = $("clock"); if (c._s === str) return;
  const old = c._s; c._s = str; c.dataset.len = str.length;
  c.replaceChildren(...[...str].map((ch, i) => el("span", (old && old[i] !== ch ? "dg roll" : "dg") + (ch === ":" ? " sep" : ""), ch)));
}
// Count a figure up or down to its new value, so a change reads as a change.
function tween(node, to) {
  const from = node._v ?? to; node._v = to;
  if (from === to || typeof requestAnimationFrame !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { node.textContent = fmtPts(to); return; }
  const t0 = performance.now(), d = 600, whole = Number.isInteger(from) && Number.isInteger(to); // coins are never a fraction
  const step = t => { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3);
    const v = from + (to - from) * e; node.textContent = fmtPts(whole ? Math.round(v) : v); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
// Leave the way you came: play the exit, then hide. Falls back to a timer if no animation runs.
function leave(node, cls, ms) {
  node.classList.add(cls);
  const end = () => { clearTimeout(node._lt); node.classList.remove(cls); node.classList.add("hidden"); };
  clearTimeout(node._lt); node._lt = setTimeout(end, ms);
}
function toast(msg) {
  const t = $("toast"); clearTimeout(t._lt); t.classList.remove("out", "hidden"); t.textContent = msg;
  clearTimeout(toast.t); toast.t = setTimeout(() => leave(t, "out", 260), 2800);
}
// Sheet drag: follows the finger, rubber-bands upward, and dismisses on where a flick would land.
const rubber = (x, d) => (1 - 1 / (x * 0.55 / d + 1)) * d;
function dragSheet(box, onDismiss) {
  let y0 = 0, y = 0, t0 = 0, v = 0, live = false;
  box.onpointerdown = e => {
    if (e.target.closest?.("button,input")) return;
    live = true; y0 = e.clientY; y = 0; t0 = e.timeStamp; v = 0;
    box.style.transition = "none"; box.setPointerCapture?.(e.pointerId);
  };
  box.onpointermove = e => {
    if (!live) return;
    const dy = e.clientY - y0, dt = Math.max(1, e.timeStamp - t0);
    v = (dy - y) / dt; y = dy; t0 = e.timeStamp;
    box.style.transform = `translateY(${dy >= 0 ? dy : -rubber(-dy, 80)}px)`;
  };
  box.onpointerup = box.onpointercancel = () => {
    if (!live) return; live = false;
    // Project where the flick would come to rest (deceleration rate .998 per ms).
    const rest = y + (v * 0.998) / (1 - 0.998);
    box.style.transition = ""; box.style.transform = "";
    if (rest > box.offsetHeight / 3) onDismiss();
  };
}
// In-app dialog (works everywhere, unlike confirm/prompt).
function ask(text, withInput, yesTxt = "OK", noTxt = "Cancel") { // closing it without a choice: false, or null when the buttons have their own words
  $("sheetYes").textContent = yesTxt; $("sheetNo").textContent = noTxt;
  return new Promise(res => {
    $("sheetText").textContent = text;
    const inp = $("sheetInput");
    inp.classList.toggle("hidden", withInput === undefined);
    inp.value = withInput || "";
    const sh = $("sheet"), box = sh.querySelector?.(".sheetbox");
    clearTimeout(sh._lt); sh.classList.remove("out", "hidden");
    const no = () => done(withInput === undefined ? false : ""), shut = () => noTxt === "Cancel" ? no() : done(null);
    let over = false;
    const done = v => { if (over) return; over = true; document.removeEventListener?.("keydown", key); leave(sh, "out", 320); res(v); };
    const key = e => { if (e.key === "Escape") shut(); };
    document.addEventListener?.("keydown", key);
    sh.onclick = e => { if (e.target === sh) shut(); };
    if (box) dragSheet(box, shut);
    $("sheetYes").onclick = () => done(withInput === undefined ? true : inp.value.trim());
    $("sheetNo").onclick = no;
  });
}
const now = D.now;
const rule = (ms = now()) => R.ruleAt(S, ms); // the admin's numbers
const pad = n => String(n).padStart(2, "0");
const nameOf = uid => (S.users[uid] && (S.users[uid].name || S.users[uid].username)) || "Someone";
const colorOf = uid => COLORS[[...uid].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
function avatar(uid) { const a = el("div", "av", nameOf(uid).slice(0, 1).toUpperCase()); a.style.background = colorOf(uid); return a; }
const hrs = min => (min / 60).toFixed(1);
const fmtPts = p => (Math.round(p * 10) / 10).toLocaleString();
// Always minutes and seconds, so 95 minutes reads 95:00, not 1:35:00.
function fmtClock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return pad(Math.floor(s / 60)) + ":" + pad(s % 60);
}
function fmtLeft(ms) {
  if (ms <= 0) return "ended";
  const h = Math.floor(ms / 3600000);
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h left` : h ? `${h}h left` : `${Math.ceil(ms / 60000)}m left`;
}
const teamOf = uid => Object.entries(S.teams).find(([, t]) => (t.members || []).includes(uid));
const seasonStart = () => S.meta.seasonStartMs || 0;
const questHours = () => S.meta.questHours || QUEST_HOURS;
// Shows the friendly message if something didn't work. Resolves to true when it did.
const act = p => Promise.resolve(p).then(() => true, e => { toast(e.message); return false; });

/* ---------- points: worked out in core/rules.js ---------- */
function calc() {
  if (!S.calc || Math.abs(now() - S.calc.nowMs) > 20000) S.calc = compute(S, now());
  return S.calc;
}
const totals = (uid, from, to) => R.totals(calc(), uid, from, to);
const currentStreak = uid => R.currentStreak(calc(), uid);
const shop = uid => R.shop(calc(), uid);
const comebackNow = uid => R.comebackNow(S, calc(), uid);
const range = (period, base = now()) => R.range(period, base);
const round = () => R.round(S, now()), big = s => s[0].toUpperCase() + s.slice(1); // points count from one restart to the next (rules.js, round)
const playerRows = (from, to) => Object.keys(S.users).map(uid => ({ id: uid, name: nameOf(uid), ...totals(uid, from, to) }));
function teamRows(from, to) {
  const f = Math.max(from || 0, seasonStart()) || null;
  return Object.entries(S.teams).map(([id, t]) => {
    const { min, pts } = R.teamTotals(S, calc(), id, f, to);
    return { id, name: t.name, min, pts, members: t.members || [] };
  });
}
const sortBy = (rows, metric) => rows.sort((a, b) => (metric === "hours" ? 0 : b.pts - a.pts) || b.min - a.min || a.name.localeCompare(b.name));

/* ---------- signing in ---------- */
const SCREENS = ["boot", "login", "newpass", "welcome", "main"];
function screen(id) {
  SCREENS.forEach(x => $(x).classList.toggle("hidden", x !== id));
  if (id === "main") setRuler(); // a hidden ruler can't scroll
}
$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  $("loginErr").textContent = ""; $("loginGo").disabled = true;
  try { await D.signIn($("lu").value, $("lp").value); }
  catch (x) { $("loginErr").textContent = x.message; }
  finally { $("loginGo").disabled = false; }
});
document.querySelectorAll("[data-show]").forEach(b => b.onclick = () => {
  const i = $(b.dataset.show), on = i.type === "password";
  i.type = on ? "text" : "password"; b.textContent = on ? "Hide" : "Show"; b.setAttribute("aria-pressed", on);
});
$("logout").onclick = () => D.signOut();

function openPassword(forced) {
  $("npLead").textContent = forced ? "Pola reset your password. Type the one you were given, then pick your own." : "Don't reuse a password from another site.";
  $("npUser").value = S.username; $("npNow").value = $("npNew").value = ""; $("npErr").textContent = "";
  $("npCancel").classList.toggle("hidden", !!forced);
  screen("newpass"); scrollTo(0, 0);
}
$("npForm").addEventListener("submit", async e => {
  e.preventDefault();
  $("npErr").textContent = ""; $("npGo").disabled = true;
  try { await D.changePassword($("npNow").value, $("npNew").value); toast("Password changed"); S.ready ? closeWelcome() : enter(); }
  catch (x) { $("npErr").textContent = x.message; }
  finally { $("npGo").disabled = false; }
});
$("npCancel").onclick = () => closeWelcome();
$("passBtn").onclick = () => openPassword(false);

D.onAccount(a => {
  if (!a) {
    if (S.uid) { location.reload(); return; } // start clean for the next person
    const why = store("sc_out"); if (why) { $("loginErr").textContent = why; store("sc_out", ""); }
    return screen("login");
  }
  if (!a.member) { location.replace("join.html"); return; }
  S.uid = a.uid; S.username = a.username; S.isAdmin = a.isAdmin;
  $("adminTabBtn").classList.toggle("hidden", !S.isAdmin);
  a.mustChange ? openPassword(true) : enter();
}, e => { $("boot").textContent = e.message; });

/* ---------- live data ---------- */
function enter() {
  screen("boot");
  D.watch(data => {
    const first = !S.ready && data.ready;
    if (!data.ready) return; // wait until everything has arrived
    Object.assign(S, data, { ready: true, calc: null });
    const a = S.active[S.uid], me = S.users[S.uid] || {};
    if (a && a.mode !== S.mode) { S.mode = a.mode; drawMode(); }
    if (first) {
      if (me.goal && !store("sc_goal")) { S.goal = me.goal; setRuler(); }
      screen("main");
      if (!me.onboardedAtMs) openWelcome(me, true);
    }
    // A hidden timer has to be visible to teammates while you study together.
    if (a?.hidden && !a.pending && !a.switchedOff && liveTogether()) showForTogether(liveTogether().id);
    render();
  }, why => {
    if (why !== "removed") { toast("Lost the connection. Close the app and open it again."); return; }
    store("sc_out", "You're not in this group any more. Ask Pola."); D.signOut();
  });
}

// Never without the person's yes (D-32).
async function showForTogether(id) {
  if (D.agreedTogether(id)) return act(D.showTimer());
  if (S.askedTogether === id || !$("sheet").classList.contains("hidden")) return; // asked already, or another question is open
  S.askedTogether = id;
  if (!(await ask("Your team is studying together. Press OK to join: everyone sees your live timer while it runs, and your subject stays private."))) return;
  D.agreeTogether(id); act(D.showTimer());
}

/* ---------- focus timer ---------- */
// Each person studies their own subjects, picked on the welcome page.
const mySubjects = () => { const l = S.users[S.uid]?.subjects; return l && l.length ? l : SUBJECTS; };
S.subject = store("sc_subject") || "";
function renderSubjectTags() {
  const list = mySubjects();
  if (!list.includes(S.subject)) S.subject = list[0];
  const key = list.join("|") + "#" + S.subject;
  if ($("subjectTags")._k === key) return; $("subjectTags")._k = key;
  chipRow($("subjectTags"), list.map(x => [x, x]), v => v === S.subject, v => { S.subject = v; store("sc_subject", v); haptic(4); $("subjectTags")._k = list.join("|") + "#" + v; });
}
function chipRow(box, items, isOn, onPick) {
  box.replaceChildren(...items.map(([v, label]) => {
    const b = el("button", isOn(v) ? "on" : "", label);
    b.onclick = () => { onPick(v); chipRow(box, items, isOn, onPick); };
    return b;
  }));
}
// Goal ruler: scroll the minutes under the pointer, like a tuning dial.
(function buildRuler() {
  const r = $("ruler"), pos = m => (m - RULER_MIN) / RULER_STEP * RTK + RTK / 2, ticks = [];
  const lab = m => m < 60 ? m + "m" : m % 60 ? `${Math.floor(m / 60)}h${m % 60}` : m / 60 + "h";
  for (let m = RULER_MIN; m <= RULER_MAX; m += RULER_STEP) {
    const t = el("div", "rtk" + (m % 15 ? "" : " major"));
    if (m % 15 === 0) t.append(el("span", "", lab(m)));
    t.onclick = () => r.scrollTo && r.scrollTo({ left: pos(m), behavior: "smooth" });
    ticks.push(t);
  }
  r.replaceChildren(...ticks);
  let wait, shown = S.goal;
  const at = () => Math.min(RULER_MAX, Math.max(RULER_MIN, RULER_MIN + Math.round((r.scrollLeft - RTK / 2) / RTK) * RULER_STEP));
  r.onscroll = () => {
    if (!r.offsetWidth) return;
    // Every minute mark that passes the pointer ticks and rolls the clock.
    const m = at();
    if (m !== shown && !S.active[S.uid]) { shown = m; haptic(4); setClock(fmtClock(m * 60000)); }
    clearTimeout(wait); wait = setTimeout(() => {
      const v = at();
      if (v !== S.goal) { S.goal = v; store("sc_goal", v); tick(); }
    }, 120);
  };
})();
function setRuler() { $("ruler").scrollLeft = (S.goal - RULER_MIN) / RULER_STEP * RTK + RTK / 2; }
// Duels: 1 to 24 hours from the moment they accept, 5 to 30 points.
const duelEnds = id => { const t = now(), to = R.duelEnd(S, id, t), k = dayKey(to), o = { timeZone: TZ }; return `${k === dayKey(t) ? "today" : k === dayKey(addDays(t, 1)) ? "tomorrow" : new Date(to).toLocaleDateString("en-US", { ...o, weekday: "long" })} at ${new Date(to).toLocaleTimeString("en-US", { ...o, hour: "numeric", minute: "2-digit" })}`; };
$("duelH").value = S.duelH; $("duelH").oninput = () => { S.duelH = Number($("duelH").value); store("sc_duel_h", S.duelH); haptic(4); duelHint(); };
$("duelStake").className = "dsm";
$("duelStake").replaceChildren(dial(S.stake, "each side puts up", v => { S.stake = v; duelHint(); }, 5, 30, 5, fmtStake));
function duelHint() {
  const who = $("duelWho").value, [ok, why] = S.uid && who ? canDuel(S, S.uid, who, S.stake, now()) : [false, "Nobody to duel yet."];
  $("duelHint").textContent = `The result comes an hour after the end. Winner gets +${S.stake}, loser loses ${S.stake}.` + (S.uid ? ` You have ${available()} pts.` : "")
    + (teamOf(S.uid) ? " Teammates aren't on the list, since you're on the same side." : "");
  $("duelHv").textContent = R.hoursText(S.duelH); $("duelH").setAttribute("aria-valuetext", R.hoursText(S.duelH)); $("duelEnd").textContent = S.ready === false ? "" : `If they accept now, it ends ${duelEnds(R.duelId(S.duelH, ""))}.`;
  $("duelSend").disabled = !ok; $("duelSend").textContent = ok ? "Send challenge" : why;
}
$("duelWho").onchange = duelHint;

$("startBtn").onclick = async () => {
  if (S.active[S.uid]) return;
  haptic(12); play.start();
  return act(D.start(S.subject || mySubjects()[0], S.mode === "pomo" ? "pomo" : "timer"));
};
$("stopBtn").onclick = async () => {
  const a = S.active[S.uid], t = a && liveTogether();
  if (t) { const left = t.minutes - Math.floor((now() - Math.max(a.startMs, t.from)) / 60000);
    if (left > 0 && !(await ask(`You're studying together. Stopping now, ${left} min early, means everyone on your team loses ${t.stake}.`))) return; }
  haptic([8, 40, 8]); stopTimer(false);
};
$("joinTgBtn").onclick = () => { const t = liveTogether(); if (t) { D.agreeTogether(t.id); act(D.showTimer()); } };
$("cancelBtn").onclick = async () => { if (await ask("Cancel this session without saving it?")) act(D.cancel()); };

async function stopTimer(auto, max) {
  const a = S.active[S.uid];
  if (!a || S.stopping) return;
  S.stopping = true;
  const paused = a.pausedMs, { mode, subject, startMs } = a, [dayFrom, dayTo] = range("day"), pts = Object.fromEntries(Object.keys(S.users).map(u => [u, totals(u, dayFrom, dayTo).pts])), longest = Math.max(0, ...S.sessions.filter(s => s.uid === S.uid).map(s => s.minutes)), streak = currentStreak(S.uid);
  const slow = setTimeout(() => toast("No internet yet. Keep the app open and it saves by itself."), 6000);
  try {
    const minutes = await D.stop(max);
    if (minutes === null) return;
    if (!minutes) { toast("Under a minute, so it wasn't saved."); return; }
    S.calc = null; const id = `${S.uid}_${startMs}`, base = ptsFor({ startMs, minutes, mode }), surprise = R.surpriseFor({ id, startMs, minutes }), boost = calc().boosted[id], long = R.longFor(calc(), S.uid, id), total = base + (boost?.extra || 0) + surprise + long, p = overtaken(pts, S.uid, total), days = currentStreak(S.uid);
    // A Pomodoro goes straight on to its break, and one that stopped by itself has nobody watching.
    if (mode !== "pomo" && !auto && !document.hidden) Rewards.session({ title: `${minutes} min of ${subject}`, sub: paused >= 60000 ? `${Math.round(paused / 60000)} min of breaks left out.` : "", minutes, goal: S.goal, total, surprise,
      rows: [["Session points", "+" + base.toFixed(1)], ...(boost ? [[boost.kind === "booster" ? "Booster 1.25×" : `Comeback ${R.comebackX(startMs)}×`, "+" + boost.extra.toFixed(1)]] : []), ...(long ? [["Long day, double points", "+" + long.toFixed(1)]] : []), ...(longest && minutes > longest ? [["New best", `old one ${longest} min`]] : []), ...(days > streak ? [["Streak", `${days} days`]] : [])],
      passed: p && { name: nameOf(p.uid), now: p.now.toFixed(1), theirs: p.theirs.toFixed(1), rank: p.rank, more: p.more, face: face(nameOf(p.uid), colorOf(p.uid)), myFace: face(nameOf(S.uid), colorOf(S.uid)) } });
    else toast(`${auto ? "Stopped at 3 hours. " : ""}Saved ${minutes} min, +${fmtPts(ptsFor({ startMs, minutes, mode }))} pts` + (paused >= 60000 ? `. ${Math.round(paused / 60000)} min of breaks left out.` : ""));
    return true;
  } catch (e) { S.retryAt = Date.now() + 15000; toast(e.message); }
  finally { clearTimeout(slow); S.stopping = false; }
}
// A timer someone forgot shouldn't earn 3 hours. After 90 minutes it asks once; without an answer it waits, and nothing is lost.
const ASK_MIN = 90; let askedFor = 0;
const sure = a => a.mode === "pomo" || Number(store("sc_sure")) === a.startMs || !!liveTogether();
async function stillStudying(a) {
  if (askedFor === a.startMs || !$("sheet").classList.contains("hidden")) return; askedFor = a.startMs; calling = false; alarm.start("Still studying?");
  const over = now() - a.startMs >= MAX_MIN * 60000;
  const yes = await ask(over ? "Your timer reached 3 hours. Did you study the whole time?" : "Still studying? Your timer has been running for an hour and a half.", undefined, over ? "Yes, all of it" : "Yes, still going", "No, save 90 min");
  alarm.stop();
  if (S.active[S.uid]?.startMs !== a.startMs) return;
  if (yes === null) return void setTimeout(() => { askedFor = 0; }, 60000); // closed without an answer
  if (yes === false) stopTimer(false, ASK_MIN); else store("sc_sure", a.startMs);
}
// The clock tries again by itself, but not every second.
// The break's end and the last two minutes of a long one ring as well; any press or key on the page stops those.
let calling = false, warned = 0; const BREAK_WARN = 2 * 60000;
function call(words, sec) { calling = true; alarm.start(words, sec); }
for (const t of ["pointerdown", "keydown"]) addEventListener(t, () => { if (calling) { calling = false; alarm.stop(); } }, true);
function breakEnds(a) {
  if (warned === a.pausedAtMs) return; warned = a.pausedAtMs;
  call("Your break is ending", 20); toast("Your break ends in 2 minutes, then the session is saved. Press Resume to go on.", 8000);
}
const autoStop = auto => Date.now() < (S.retryAt || 0) ? Promise.resolve(false) : stopTimer(auto);

/* ---------- Pomodoro: focus, then a break, a long break after every 4 ---------- */
const POMO_FOCUS = 25, POMO_SET = 4;
// A break is a fifth of the focus; after every 4 focuses it's three times as long.
const breakMin = () => Math.max(1, Math.round(S.goal / 5));
const longBreakMin = () => breakMin() * 3;
S.mode = store("sc_mode") || "timer";
S.brk = JSON.parse(store("sc_brk") || "null");
const pomoDay = () => dayKey(now());
S.pomoN = store("sc_pomo_day") === pomoDay() ? Number(store("sc_pomo_n")) || 0 : 0;
function setMode(m) {
  if (S.active[S.uid]) { toast("Stop your timer first."); return; }
  S.mode = m; store("sc_mode", m);
  if (m === "pomo") { store("sc_goal_timer", S.goal); S.goal = POMO_FOCUS; }
  else { S.goal = Number(store("sc_goal_timer")) || S.goal; S.brk = null; store("sc_brk", "null"); }
  setRuler();
  haptic(4); drawMode(); tick(); render();
}
function drawMode() {
  [...$("segMode").children].forEach(b => b.classList.toggle("on", b.dataset.v === S.mode));
  $("pomoInfo").classList.toggle("hidden", S.mode !== "pomo");
  if (S.mode === "pomo") {
    const inSet = S.pomoN % POMO_SET, dots = el("div", "dots");
    for (let i = 0; i < POMO_SET; i++) dots.append(el("i", i < inSet || (inSet === 0 && S.pomoN > 0 && S.brk) ? "on" : ""));
    const next = (S.brk ? 0 : inSet) + 1;
    $("pomoInfo").replaceChildren(dots, el("span", "", S.brk ? (S.brk.long ? "Long break. You finished a set." : "Short break. Stand up and stretch.")
      : `Focus ${next} of ${POMO_SET}, then a ${next === POMO_SET ? longBreakMin() : breakMin()} min break`));
  }
}
$("segMode").onclick = e => { const b = e.target.closest?.("button") || e.target; if (b.dataset?.v && b.dataset.v !== S.mode) setMode(b.dataset.v); };
function startBreak() {
  chime(true);
  S.pomoN++; store("sc_pomo_n", S.pomoN); store("sc_pomo_day", pomoDay());
  const long = S.pomoN % POMO_SET === 0;
  S.brk = { end: now() + (long ? longBreakMin() : breakMin()) * 60000, len: (long ? longBreakMin() : breakMin()) * 60000, long };
  store("sc_brk", JSON.stringify(S.brk));
  haptic([10, 60, 10]); toast(long ? `Set done. Take ${longBreakMin()} minutes.` : `Nice. Take ${breakMin()} minutes.`);
  drawMode(); render();
}
function endBreak(skipped) {
  S.brk = null; store("sc_brk", "null");
  if (!skipped) { haptic([14, 80, 14, 80, 14]); call("Break's over", 60); toast("Break's over. Ready for the next focus?"); }
  drawMode(); render();
}
$("skipBreak").onclick = () => endBreak(true);

/* ---------- pause: a stopwatch break in Timer mode; the server's clock takes it off the session ---------- */
const isPaused = a => !!a?.pausedAtMs;
const MAX_BREAK = 20 * 60000;
$("pauseBtn").onclick = () => { if (S.active[S.uid]) { haptic([6, 30, 6]); act(D.pause()); } };
$("resumeBtn").onclick = () => { if (isPaused(S.active[S.uid])) { haptic(10); act(D.resume()); } };
// The study-together session you're in right now, if any.
const liveTogether = () => Object.values(calc().togetherResults).find(x => !x.over && x.rows.some(y => y.uid === S.uid && y.state === "live"));
// Don't cut a study-together session short with a Pomodoro stop.
const togetherNeeds = () => liveTogether()?.minutes || 0;

const RING_R = 104, RING_C = 2 * Math.PI * RING_R;
$("ringProg").style.strokeDasharray = RING_C;
// 60 ticks around the dial, longer every 5.
$("ticks").innerHTML = Array.from({ length: 60 }, (_, i) => {
  const a = i * 6 * Math.PI / 180, r1 = 122, r2 = i % 5 ? 117 : 112;
  const p = r => `${(130 + r * Math.sin(a)).toFixed(1)} ${(130 - r * Math.cos(a)).toFixed(1)}`;
  return `<path d="M${p(r1)} L${p(r2)}" class="${i % 5 ? "tk" : "tk major"}"/>`;
}).join("");
drawMode();
setInterval(tick, 1000);
window.Fresh.busy = () => !!S.active[S.uid] || !!S.brk || !!S.stopping || !$("sheet").classList.contains("hidden"); // no update by itself now (core/fresh.js)
// A result that comes while nobody touches the phone (a duel or a landing at 1 AM) shows within a minute.
setInterval(() => { if (S.uid && !document.hidden && (S.sessions.length || Object.keys(S.duels).length)) { S.calc = null; render(); celebrate(); } }, 60000);
function tick() {
  const a = S.uid && S.active[S.uid];
  // Focus mode: while your timer or break runs, the Focus tab hides everything but the ring and its buttons.
  document.body.classList.toggle("focusing", !!(a || S.brk) && S.tab === "focus" && !document.body.classList.contains("guiding"));
  document.body.classList.toggle("lampon", !!a && !isPaused(a));
  // The Me tab counts a running timer live, so refresh it once a minute.
  if (S.tab === "challenges" && Object.values(S.together).some(t => t.status === "accepted")) { const sec = Math.floor(now() / 1000); if (sec !== S.tgSec) { S.tgSec = sec; S.calc = null; renderChallenges(); } }
  if (a && S.tab === "focus") { const m = Math.floor((now() - a.startMs) / 60000); if (m !== S.fMin) { S.fMin = m; renderFocus(); } }
  if (a && S.tab === "me") { const m = Math.floor((now() - a.startMs) / 60000); if (m !== S.meMin) { S.meMin = m; renderMe(); } }
  const ring = document.querySelector(".ring");
  let frac = 0, brk = false, sub = "";
  if (calling && a && !a.pausedAtMs) { calling = false; alarm.stop(); } // someone went on, here or on another device
  if (!a && alarm.on && !calling) alarm.stop(); // the timer was stopped on another device
  if (a && S.brk) endBreak(true);
  $("joinTgBtn").classList.toggle("hidden", !(a?.hidden && !a.pending && liveTogether()));
  if (a && S.mode === "pomo" && !S.pomoStop && now() - a.startMs - a.pausedMs >= S.goal * 60000 && !togetherNeeds()) {
    S.pomoStop = true;
    autoStop(false).then(ok => { S.pomoStop = false; if (ok) startBreak(); });
  }
  if (!a && S.brk) {
    const left = S.brk.end - now();
    if (left <= 0) endBreak(false);
    else { brk = true; frac = left / S.brk.len; setClock(fmtClock(left)); $("clockNote").textContent = S.brk.long ? "Long break" : "Break"; }
  }
  const pz = a && isPaused(a);
  if (pz) {
    brk = true; frac = 1;
    setClock(fmtClock(now() - a.pausedAtMs));
    $("clockNote").textContent = "Break, not counted";
    if (now() - a.pausedAtMs >= MAX_BREAK - BREAK_WARN && now() - a.pausedAtMs < MAX_BREAK) breakEnds(a);
    // A break can't run past 20 minutes: the session saves without it.
    if (now() - a.pausedAtMs >= MAX_BREAK && !S.pzStop) {
      S.pzStop = true;
      autoStop(false).then(ok => { S.pzStop = false; if (ok) { chime(false); toast("Your break passed 20 minutes, so the session was saved."); } });
    }
    sub = `Session ${fmtClock(Math.min(now() - a.startMs - a.pausedMs, MAX_MIN * 60000))}`;
    if (now() - a.startMs >= MAX_MIN * 60000) autoStop(true);
  } else if (brk) {} else if (a) {
    const ms = Math.min(now() - a.startMs - a.pausedMs, MAX_MIN * 60000);
    frac = Math.min(1, ms / (S.goal * 60000));
    setClock(fmtClock(ms));
    watchGoal(Math.ceil(S.goal * 60 - ms / 1000), $("clock")); watchDuel();
    $("clockNote").textContent = frac >= 1 ? `Goal reached, ${a.subject}` : `${a.subject}, goal ${S.goal} min`;
    if (!sure(a) && ms >= ASK_MIN * 60000) stillStudying(a);
    else if (now() - a.startMs >= MAX_MIN * 60000) autoStop(true);
  } else {
    setClock(fmtClock(S.goal * 60000));
    $("clockNote").textContent = "Ready when you are";
  }
  if (a && !pz && a.pausedMs >= 60000) sub = `${Math.round(a.pausedMs / 60000)} min of breaks left out`;
  // Orange ring while your team is on the comeback (or a booster is waiting for this session).
  const boost = brk ? "" : S.uid && comebackNow(S.uid) ? "comeback" : S.uid && shop(S.uid).booster ? "booster" : "";
  if (boost && !sub) sub = boost === "comeback" ? `Comeback ${R.comebackX(now())}×, your team is last` : a ? "Booster 1.25× on this session" : "Booster 1.25× on your next session";
  ring.classList.toggle("boost", !!boost);
  $("clockSub").textContent = sub;
  // Crossing the goal while you watch gets the finish moment.
  if (a && S.mode !== "pomo" && frac >= 1 && S.prevFrac > 0 && S.prevFrac < 1) reached();
  S.prevFrac = a ? frac : 0;
  ring.classList.toggle("done", frac >= 1 && !brk);
  ring.classList.toggle("brk", brk);
  ring.classList.toggle("on", !!a);
  $("ringProg").style.strokeDashoffset = RING_C * (1 - frac);
  const ang = frac * 2 * Math.PI;
  $("ringHead").setAttribute("cx", (130 + RING_R * Math.sin(ang)).toFixed(1));
  $("ringHead").setAttribute("cy", (130 - RING_R * Math.cos(ang)).toFixed(1));
  document.querySelectorAll("[data-live]").forEach(n => {
    const x = S.active[n.dataset.live];
    if (!x) return;
    const onBreak = isPaused(x);
    n.classList.toggle("livebrk", onBreak);
    n.textContent = onBreak ? "On a break" : fmtClock(Math.min(now() - x.startMs - x.pausedMs, MAX_MIN * 60000));
  });
}

/* ---------- finish moment: the ring springs and a soft bloom of light rises ---------- */
const chime = (up = true) => up ? play.goal() : play.pause();
// Reaching your goal: the ring itself gives a small jump and closes. The clock keeps going.
function reached() {
  haptic([10, 60, 14]); chime(true);
  const w = document.querySelector(".ringwrap"); w.classList.remove("win"); void w.offsetWidth; w.classList.add("win");
}
// The last minute before your goal: a quiet watch, and in the last ten seconds the clock beats once a second.
let watched = -1;
function watchGoal(left, clock) {
  if (left === watched) return; watched = left; if (left < 1 || left > 60) return;
  if (S.tab === "focus") play.watch(left); // the tick belongs to the clock you see
  if (left <= 10 && !matchMedia("(prefers-reduced-motion:reduce)").matches) clock.animate([{ transform: "none" }, { transform: `scale(${1.012 + .002 * (10 - left)})`, offset: .2 }, { transform: "none" }], { duration: 480, easing: "ease-out" });
}
function watchDuel() {
  const x = leadChange(S, calc(), S.uid, now()); if (!x) return;
  News.add("lead", x); // quiet while you study: Challenges gets its light, and shows and sounds it when you open it
}
const engaged = () => !!G || $("main").classList.contains("hidden") || !$("sheet").classList.contains("hidden") || !!document.querySelector(".wstory:not(.hidden)"); // something else is open
const Rewards = createRewards({ behind: $("main"), buzz: haptic, closed: why => { if (why) glow(document.querySelector({ koin: "#koRemind", quest: "#quest", flight: "#trip", duel: "#recentWrap", loss: "#recentWrap", bet: "#recentWrap", together: "#recentWrap", streak: "#streakRow", week: "#meStats", medal: "#mySessions" }[why] || "#koBody")); }, busy: engaged });
// Every win gets its own moment, once, on the tab it belongs to and only when you open that tab.
const News = createNews({ busy: () => engaged() || Rewards.showing, here: () => S.tab, place: t => t === "travel" ? "me" : t === "knockout" && $("koTabBtn").classList.contains("hidden") ? "challenges" : t,
  mark: (t, on) => { const b = document.querySelector(`#nav [data-tab=${t}]`); if (!b) return; b.classList.toggle("news", on); on ? b.setAttribute("aria-description", "Something new to see") : b.removeAttribute("aria-description"); movePill(); },
  play: (kind, data, shown) => { if (kind === "lead") { data.ahead ? play.ahead() : play.behind(); return swing(document.querySelector("#current .bar i")); } if (kind === "lamp") { light($("streakRow")); return shown(); } if (kind === "join") { join($("together")); return shown(); } Rewards.win(kind, data, shown); } });
const TOLD = new Set(), cityAt = () => calc().trips[S.uid]?.at || 0;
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
      master: () => { const m = calc().masters[w.id.slice(6)]; return { ...final(m), month: new Date(m.key + "-15T12:00:00Z").toLocaleDateString(undefined, { month: "long" }) }; },
      masterlost: () => { const m = w.m; return { ...final(m), month: new Date(m.key + "-15T12:00:00Z").toLocaleDateString(undefined, { month: "long" }) }; },
      koin: () => ({ ...R.koEntryBoard(w.people, S.uid, nameOf), at: 0, mine_, me: team([S.uid])[0], day: "Sunday" }),
      koround: () => ({ ...match(w.k, w.at), pts: rule(w.k.start).koRound, next: koRoundName(w.at + 1, w.k.rounds.length).toLowerCase() }),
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

/* ---------- nav ---------- */
// The glass pill slides under the chosen tab; the page slides in from the side you moved toward.
function movePill() {
  (movePill.bar ||= $("navPill") && glassBar($("nav"), $("navPill")))?.place();
}
window.addEventListener?.("resize", movePill);
window.addEventListener?.("scroll", () => document.body.classList.toggle("scrolled", scrollY > 40), { passive: true });
const TABS = ["focus", "challenges", "knockout", "ranks", "me", "admin"];
// Scroll reveals. What is already on screen stays put; what is below rises in when scrolled to.
const SR_ROOT = ":scope > :not(.fmain):not(.fside):not(#meMain):not(#howPage):not(#shopPage), :scope .fside > *, :scope #meMain > *, :scope #howPage > *, :scope #shopPage > *";
let srIO = null;
function scrollReveal(root) {
  if (!root || typeof IntersectionObserver !== "function" || !root.querySelectorAll) return;
  srIO = srIO || new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const n = e.target; srIO.unobserve(n);
    n.classList.remove("sr"); n.classList.add("sr-in");
    const list = n.matches(".rows,.list,.stats") ? n : n.querySelector(".rows,.list");
    if (list) {
      [...list.children].slice(0, 10).forEach((k, i) => k.style.setProperty?.("--i", i));
      list.classList.add("sr-kids"); setTimeout(() => list.classList.remove("sr-kids"), 1100);
    }
  }), { rootMargin: "0px 0px -8% 0px" });
  root.querySelectorAll(SR_ROOT).forEach(n => {
    n.classList.remove("sr", "sr-in");
    const r = n.getBoundingClientRect();
    if (r.height && r.top > innerHeight * 0.92) { n.classList.add("sr"); srIO.observe(n); }
  });
}
// Bars grow in only when a page opens, not every time the numbers refresh.
let growT = 0;
function growBars() { document.body.classList.add("growbars"); clearTimeout(growT); growT = setTimeout(() => document.body.classList.remove("growbars"), 900); }
const revealTab = () => { growBars(); requestAnimationFrame?.(() => scrollReveal($("tab-" + S.tab))); };
document.querySelectorAll("#nav button").forEach(b => b.onclick = () => {
  if (b.dataset.tab === S.tab) return;
  const dir = TABS.indexOf(b.dataset.tab) > TABS.indexOf(S.tab) ? "inR" : "inL";
  S.tab = b.dataset.tab;
  $("howPage").classList.add("hidden"); $("shopPage").classList.add("hidden"); $("meMain").classList.remove("hidden");
  document.querySelectorAll("#nav button").forEach(x => x.classList.toggle("on", x === b));
  movePill();
  document.querySelectorAll(".tab").forEach(t => {
    const show = t.id === "tab-" + S.tab;
    t.classList.toggle("hidden", !show);
    t.classList.remove("enter", "inR", "inL");
    if (show) { void t.offsetWidth; t.classList.add(dir); }
  });
  play.tab(dir === "inR" ? 1 : -1); scrollTo(0, 0); render(); revealTab(); News.sign(); News.hold(450); // first the page, then its news
});
function seg(id, key) {
  $(id).querySelectorAll("button").forEach(b => b.onclick = () => {
    S[key] = b.dataset.v;
    $(id).querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
    renderRanks();
  });
}
seg("segView", "view"); seg("segPeriod", "period");

/* ---------- render ---------- */
function render() {
  if (!render.sr) { render.sr = 1; setTimeout(() => revealTab(), 0); }
  if (!S.ready) return;
  const h = new Date(now()).getHours();
  $("hello").textContent = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  $("meName").textContent = nameOf(S.uid);
  const rd = round(), per = R.roundName(rd.weeks);
  tween($("balance"), totals(S.uid, rd.from, rd.to).pts); $("balance").nextElementSibling.textContent = per; $("balance").parentElement.title = `Your points ${per}`;
  const running = !!S.active[S.uid];
  $("startBtn").classList.toggle("hidden", running);
  $("stopBtn").classList.toggle("hidden", !running);
  $("cancelBtn").classList.toggle("hidden", !running);
  $("skipBreak").classList.toggle("hidden", running || !S.brk);
  const paused = running && isPaused(S.active[S.uid]);
  $("pauseBtn").classList.toggle("hidden", !running || paused || S.mode === "pomo" || !!togetherNeeds());
  $("resumeBtn").classList.toggle("hidden", !paused);
  $("stopBtn").classList.toggle("primary", !paused);
  $("startBtn").textContent = S.mode === "pomo" ? (S.brk ? "Start next focus now" : `Start focus ${S.pomoN % POMO_SET + 1} of ${POMO_SET}`) : "Start focus";
  renderSubjectTags();
  $("rulerBox").classList.toggle("off", running);
  $("subjectTags").classList.toggle("off", running);
  // the knockout has its tab only while there is one
  const ko = R.koOpen(calc()); $("koTabBtn").classList.toggle("hidden", !ko);
  if (!ko && S.tab === "knockout") return goTab("challenges");
  ({ focus: renderFocus, challenges: renderChallenges, knockout: renderKnockout, ranks: renderRanks, me: renderMe, admin: renderAdmin })[S.tab]();
  if (S.tab === "me" && !$("shopPage").classList.contains("hidden")) renderShop();
  $("shopBtnSub").textContent = `${shop(S.uid).coins} coins`;
  if (S.tab === "challenges") $("koRemind").replaceChildren(koQualifyCard(koNow()));
  setCity(cityAt()); celebrate();
  maybeWrapped();
  movePill();
  tick();
}
function stat(label, value) { const s = el("div", "stat"); s.append(el("b", "", value), el("span", "", label)); return s; }
function item(uid, title, sub, val, mine) {
  const it = el("div", "item" + (mine ? " me" : ""));
  if (uid) it.append(avatar(uid));
  const g = el("div", "grow"); g.append(el("div", "", title));
  if (sub) g.append(el("div", "sub", sub));
  it.append(g);
  if (val !== undefined) it.append(typeof val === "string" ? el("div", "val", val) : val);
  return it;
}

function renderFocus() {
  const [ds, de] = range("today");
  const t = totals(S.uid, ds, de);
  $("todayStats").replaceChildren(stat("points today", fmtPts(t.pts)), stat("day streak", String(currentStreak(S.uid))), stat("hours this week", hrs(totals(S.uid, ...range("week")).min)));
  // Today's share of the weekly target: a seventh of it, with the running timer counted live.
  const u = S.users[S.uid] || {}, weekly = Object.values(u.targets || {}).reduce((x, y) => x + (Number(y) || 0), 0);
  const a = S.active[S.uid], liveMin = a ? Math.max(0, (now() - a.startMs - a.pausedMs) / 60000) : 0;
  const doneMin = t.min + liveMin, goalMin = Math.round(weekly * 60 / 7);
  const hm = m => { m = Math.floor(m); const h = Math.floor(m / 60); return h ? `${h}h ${pad(m % 60)}m` : `${m}m`; };
  const g = $("todayGoal");
  if (!goalMin) g.replaceChildren();
  else {
    const row = el("div", "row"); row.append(el("span", "", "Today"), el("b", "", `${hm(doneMin)} of ${hm(goalMin)}`));
    g.replaceChildren(row, bar(doneMin / goalMin, doneMin >= goalMin),
      el("div", "note", doneMin >= goalMin ? "Today's share is done." : `${hm(goalMin - doneMin)} to go. That's a seventh of your ${weekly} h a week.`));
  }
  renderRoom();
}

function bar(frac, ok) { const b = el("div", "bar" + (ok ? " ok" : "")); const i = el("i"); i.style.width = Math.min(100, frac * 100) + "%"; b.append(i); return b; }
/* ---------- challenges: one at a time ---------- */
// Your one running challenge: today's open bet, a duel you're in or sent, or a team session you're in or sent.
// Your running challenges: today's open bet, a duel you're in or sent, a team session you're in or sent.
// A duel invite can be answered for a day, a team invite until midnight.
const openInvite = x => "team" in x ? x.status === "pending" && dayKey(x.createdAtMs) === dayKey(now()) : R.duelInvited(S, x, now());
function curChallenges() {
  const c = calc(), mine = teamOf(S.uid), tid = mine ? mine[0] : null, out = [];
  for (const [id, b] of Object.entries(c.betResults)) if (b.uid === S.uid && !b.won && !b.over) out.push({ kind: "bet", id });
  for (const [id, d] of Object.entries(S.duels)) {
    if (![d.from, d.to].includes(S.uid)) continue;
    const r = c.duelResults[id];
    if ((openInvite(d) && d.from === S.uid) || (d.status === "accepted" && r && !r.over)) { out.push({ kind: "duel", id }); break; }
  }
  for (const [id, t] of Object.entries(S.together)) {
    if (!tid || t.team !== tid) continue;
    const r = c.togetherResults[id];
    if ((openInvite(t) && t.from === S.uid) || (r && !r.over)) { out.push({ kind: "together", id }); break; }
  }
  return out;
}
const curChallenge = () => curChallenges()[0] || null;
// One challenge at a time: nobody is in a duel and in a study-together at once.
function blockedFor(kind) {
  const cur = curChallenges();
  if (!cur.length) return "";
  if (cur.some(x => x.kind === kind)) return kind === "bet" ? "You've got a bet running." : kind === "duel" ? "You've got a duel running." : "Your team has a session running.";
  return "Finish your current challenge first.";
}
function busy(kind) {
  const why = blockedFor(kind);
  if (why) toast(why);
  return !!why;
}
// Says why something can't be done. True when it can't.
const refuse = ([ok, why]) => { if (!ok) toast(why); return !ok; };
const togetherOk = invite => { const r = canJoinTogether(S, S.uid, invite, now()); return !r[0] || D.canStartTogether(myTid()) ? r : [false, "Everyone on your team has to stop their last timer first."]; };
const myTid = () => { const m = teamOf(S.uid); return m ? m[0] : null; };
const iAmB = d => d.to === S.uid;
const otherOf = d => nameOf(iAmB(d) ? d.from : d.to);
const duelTag = (d, to, id) => `${to ? `Until ${new Date(to).toLocaleString("en-US", { timeZone: TZ, weekday: "short", hour: "numeric", minute: "2-digit" })}` : `For ${R.hoursText(R.duelHours(S, id, now()))}`}, ${fmtStake(d.stake)} stake`;

function duelBox(id, d) {
  const c = calc(), other = otherOf(d), box = el("div", "duel");
  if (d.status === "pending") {
    box.append(el("div", "kick", "Waiting for them to accept"), el("div", "big", `You vs ${other}`), el("p", "lead", duelTag(d, 0, id)));
    if (d.from === S.uid) { const b = el("button", "ghost", "Withdraw"); b.onclick = () => act(D.withdrawDuel(id)); box.append(b); }
    return box;
  }
  const r = c.duelResults[id], meA = !iAmB(d);
  const myMin = meA ? r.a : r.b, theirMin = meA ? r.b : r.a, won = r.win && (r.win === "A") === meA;
  box.append(el("div", "kick", `Duel, ${fmtLeft(r.to - now())}`), el("div", "big", `You vs ${other}`));
  const vs = el("div", "vs");
  const side = (n, m) => { const x = el("div"); x.append(el("b", "", hrs(m) + " h"), el("span", "muted small", n)); return x; };
  vs.append(side("You", myMin), el("div", "muted small", duelTag(d, r.to)), side(other, theirMin));
  const tot = myMin + theirMin;
  box.append(vs, bar(tot ? myMin / tot : 0.5, won));
  if (!r.wait && S.active[S.uid]?.startMs < r.from) box.append(el("p", "hint", "Your timer started before this duel, so it doesn't count. Stop it and start a new one."));
  return box;
}

function renderChallenges() {
  const curs = curChallenges(), hero = $("current"), hold = $("chHold");
  for (const k of ["bet", "together", "duelForm"]) hold.append($(k));
  const c = calc();
  if (curs.length && !S.chStep) {
    hero.replaceChildren();
    curs.forEach((cur, i) => {
      const part = el("div", "curpart");
      if (cur.kind === "duel") part.append(duelBox(cur.id, S.duels[cur.id]));
      else {
        part.append(el("div", "kick", cur.kind === "bet" ? "Bet on yourself" : "Study together"));
        cur.kind === "bet" ? renderBet() : renderTogether();
        part.append($(cur.kind));
      }
      hero.append(part);
    });
  } else if (!S.chStep) {
    const go = el("button", "primary", "New challenge");
    go.onclick = () => { S.chStep = "pick"; haptic(4); renderChallenges(); };
    hero.replaceChildren(el("div", "kick", "Challenges"), el("div", "big", "No challenge running"),
      el("p", "lead", `Duel a friend, or study with your team. You have ${available()} pts.`), go);
  } else {
    const head = el("div", "stephead"), back = el("button", "back", "‹ Back");
    back.onclick = () => { S.chStep = S.chStep === "pick" || curs.length ? "" : "pick"; renderChallenges(); };
    const titles = { pick: "New challenge", duel: "Duel", together: "Study together" };
    head.append(back);
    hero.replaceChildren(head, el("div", "big", titles[S.chStep]));
    if (S.chStep === "pick") {
      const team = teamOf(S.uid), mates = team ? (team[1].members || []).length : 0;
      const opt = (k, t, sub, off) => {
        const b = el("button", "pick"), g = el("div", "grow"); g.append(el("b", "", t), el("span", "", sub));
        b.append(g, el("span", "chev", "›")); b.disabled = !!off;
        b.onclick = () => { S.chStep = k; haptic(4); renderChallenges(); }; return b;
      };
      hero.append(
        opt("duel", "Duel", blockedFor("duel") || R.duelsClosed(S, now()) || `Starts when they accept. Most study wins, and you choose how long it lasts.`, blockedFor("duel") || R.duelsClosed(S, now())),
        opt("together", "Study together", mates < 2 ? "You need a teammate for this." : blockedFor("together") || "You and your teammates study now. Everyone finishes or everyone loses.", mates < 2 || blockedFor("together")));
    } else if (S.chStep === "together") { renderTogether(); hero.append($("together")); }
    else { renderDuelForm(); hero.append($("duelForm")); }
  }

  renderLong(c);
  // Invites: duels sent to you, and teammates asking to study now
  const inv = [];
  for (const [id, d] of Object.entries(S.duels)) {
    if (!openInvite(d) || !iAmB(d)) continue;
    const row = el("div", "irow"), g = el("div", "grow");
    g.append(el("b", "", `${otherOf(d)} challenged you`), el("span", "", `${R.hoursText(R.duelHours(S, id, now()))}, ${fmtStake(d.stake)} stake. Accept now and it ends ${duelEnds(id)}.`));
    const no = el("button", "", "Decline"), yes = el("button", "ok", "Accept");
    if (S.active[S.uid]) { yes.disabled = true; g.append(el("span", "", "Stop your timer first. Then you can accept.")); }
    else if (!canAfford(d.stake)) { yes.disabled = true; yes.textContent = `Need ${d.stake} pts`; }
    yes.onclick = () => { if (busy("duel") || refuse(canDuel(S, S.uid, d.from, d.stake, now(), id))) return; haptic(8); act(D.answerDuel(id, true)); };
    no.onclick = () => act(D.answerDuel(id, false));
    row.append(g, no, yes); inv.push(row);
  }
  for (const [id, t] of Object.entries(S.together)) {
    if (!openInvite(t) || t.team !== myTid() || t.from === S.uid) continue;
    const row = el("div", "irow"), g = el("div", "grow");
    g.append(el("b", "", `${nameOf(t.from)} wants to study together`), el("span", "", `${t.minutes} min now, ${fmtStake(R.togetherPay(S, t.minutes, now()))} stake`));
    const no = el("button", "", "Decline"), yes = el("button", "ok", "Join");
    if (S.users[S.uid]?.hidden) g.append(el("span", "", "Joining shows your live timer to everyone while it runs. Your subject stays private."));
    const pay = R.togetherPay(S, t.minutes, now()); if (!canAfford(pay)) { yes.disabled = true; yes.textContent = `Need ${pay} pts`; }
    no.onclick = () => act(D.answerTogether(id, false));
    yes.onclick = () => joinTogether(id, t);
    row.append(g, no, yes); inv.push(row);
  }
  $("invites").replaceChildren(...inv);
  $("invitesWrap").classList.toggle("hidden", !inv.length);

  // Team quest
  const q = $("quest"), mine = teamOf(S.uid), target = questHours();
  if (!mine) q.replaceChildren(el("div", "muted", `You're not on a team yet. New teams come ${R.nextTeams(S, now())}.`));
  else {
    const [tid, team] = mine, n = (team.members || []).length;
    const info = c.quests[tid + "@" + startOfWeek(now())];
    const head = el("div", "row"); head.style.justifyContent = "space-between";
    head.append(el("div", "", `Each of you: ${target} h. All hit it, +${rule().questPts} each.`),
      el("span", "pill " + (info && info.done ? "ok" : ""), info && info.done ? "Done" : fmtLeft(addDays(startOfWeek(now()), 7) - now())));
    const rows = (info ? info.rows : (team.members || []).map(m => ({ uid: m, min: 0, hit: 0 }))).map(r => {
      const w = el("div", "qrow"), top = el("div", "row");
      top.append(el("div", "", nameOf(r.uid) + (r.uid === S.uid ? " (you)" : "")), el("div", "val", `${hrs(r.min)} / ${target} h`));
      w.append(top, bar(r.min / (target * 60), r.hit));
      return w;
    });
    q.replaceChildren(head, ...(n < 2 ? [el("div", "muted small", "Quests need at least 2 teammates.")] : rows));
  }

  // Recent: finished challenges
  const rec = [];
  for (const [id, d] of Object.entries(S.duels)) {
    const r = c.duelResults[id];
    if (![d.from, d.to].includes(S.uid) || !r || !r.over) continue;
    const meA = !iAmB(d), won = r.win && (r.win === "A") === meA;
    rec.push([r.to, `Duel vs ${otherOf(d)}`, `${fmtStake(d.stake)} stake`, won ? ["ok", `+${r.stake}`] : r.win ? ["bad", `−${r.stake}`] : ["", "Tie"]]);
  }
  for (const [id, b] of Object.entries(c.betResults)) if (b.uid === S.uid && (b.won || b.over))
    rec.push([b.end, `Bet: ${b.hours} h in a day`, new Date(b.createdAtMs).toLocaleDateString(undefined, { timeZone: TZ, weekday: "short", day: "numeric", month: "short" }), b.won ? ["ok", `+${b.win}`] : ["bad", `−${b.stake}`]]);
  for (const [id, r] of Object.entries(c.togetherResults)) if (r.over && r.rows.some(x => x.uid === S.uid))
    rec.push([r.from + r.minutes * 60000, `Studied together, ${r.minutes} min`, r.won ? "Everyone finished" : "Someone stopped early", r.won ? ["ok", `+${r.win}`] : ["bad", `−${r.stake}`]]);
  rec.sort((a, b) => b[0] - a[0]);
  $("recent").replaceChildren(...rec.slice(0, 5).map(([, t, sub, [cls, v]]) => {
    const row = el("div", "irow"), g = el("div", "grow"); g.append(el("b", "", t), el("span", "", sub));
    row.append(g, el("span", "res " + cls, v)); return row;
  }));
  $("recentWrap").classList.toggle("hidden", !rec.length);
}

function renderDuelForm() {
  const mine = teamOf(S.uid), who = $("duelWho"), keep = who.value;
  const opts = Object.keys(S.users).filter(u => u !== S.uid && !(mine && (mine[1].members || []).includes(u))).sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  who.replaceChildren(...opts.map(u => { const o = el("option", "", nameOf(u)); o.value = u; return o; }));
  if (opts.includes(keep)) who.value = keep;
  duelHint();
}
$("duelSend").onclick = async () => {
  const target = $("duelWho").value;
  if (!target || busy("duel") || refuse(canDuel(S, S.uid, target, S.stake, now()))) return;
  $("duelSend").disabled = true;
  if (await act(D.sendDuel(target, S.stake, S.duelH))) { S.chStep = ""; toast(`Challenge sent to ${nameOf(target)}`); }
  render();
};

// Hidden until the day has been long enough (D-106).
function renderLong(c) {
  const run = S.active[S.uid], live = run && dayKey(run.startMs) === dayKey(now()) ? Math.floor(Math.max(0, Math.min(MAX_MIN, ((run.pausedAtMs || now()) - run.startMs - (run.pausedMs || 0)) / 60000))) : 0, l = R.longDay(S, c, S.uid, now(), live), box = $("long");
  box.classList.toggle("hidden", !l); if (!l) return;
  const full = l.min >= l.to, got = l.pts >= .05 ? ` You have ${l.pts.toFixed(1)} extra points so far.` : "", head = el("div", "row"); head.style.justifyContent = "space-between";
  head.append(el("b", "", "Double points"), el("span", "pill " + (full ? "" : "ok"), full ? "Done for today" : "Open today"));
  box.replaceChildren(head, el("div", "big", `${hm2(l.min)} today`), bar(Math.max(0, l.min - l.from) / (l.to - l.from)), el("p", "muted small", full ? `That was the most that counts double in one day.${got}` : `You passed ${l.from / 60} hours, so every hour now counts double, up to ${l.to / 60} hours.${got}`));
}
function renderBet() {
  const box = $("bet"), c = calc();
  const today = Object.entries(c.betResults).find(([, b]) => b.uid === S.uid && (b.wait || dayKey(b.createdAtMs) === dayKey(now())));
  if (today) {
    const b = today[1];
    const head = el("div", "row"); head.style.justifyContent = "space-between";
    head.append(el("div", "label", `${b.hours} h today for ${b.stake} pts`),
      el("span", "pill " + (b.won ? "ok" : b.over ? "bad" : "live"), b.won ? `Won, +${b.win}` : b.over ? `Lost, -${b.stake}` : b.wait ? "Final at 1 AM" : fmtLeft(b.end - now())));
    const top = el("div", "row"); top.style.justifyContent = "space-between";
    top.append(el("div", "muted small", "Since you placed the bet"), el("div", "val", `${hrs(b.m)} / ${b.hours} h`));
    box.replaceChildren(head, top, bar(b.m / (b.hours * 60), b.won));
    return;
  }
  box.replaceChildren();
}

function renderRanks() {
  const { from: ws, to: we, weeks } = round(), name = R.roundName(weeks); $("segPeriod").firstElementChild.textContent = big(name);
  const week = sortBy(teamRows(ws, we), "points"), lead = week[0];
  const left = Math.ceil((we - now()) / DAY);
  // Gold card: where your team stands this round and what it takes to climb.
  const mt = teamOf(S.uid), mi = mt ? week.findIndex(r => r.id === mt[0]) : -1, card = $("myCard");
  if (mi < 0) card.classList.add("hidden");
  else {
    const me = week[mi], ahead = week[mi - 1], pct = Math.round(100 * Math.max(0, me.pts) / Math.max(1, lead.pts));
    const bar = el("div", "gbar"), fill = el("i"); fill.style.width = (ahead ? pct : 100) + "%"; bar.append(fill);
    const a = el("div"), b = el("div");
    a.append(el("b", "", fmtPts(me.pts)), el("span", "", `points ${name}`));
    if (ahead && ahead.pts - me.pts < .05) b.append(el("b", "", "Level"), el("span", "", "with " + ahead.name));
    else if (ahead) b.append(el("b", "", fmtPts(ahead.pts - me.pts)), el("span", "", "to pass " + ahead.name));
    else b.append(el("b", "", `${left} day${left === 1 ? "" : "s"}`), el("span", "", "left, you lead"));
    const nums = el("div", "gnums"); nums.append(a, b);
    card.replaceChildren(el("div", "gk", `Your team, #${mi + 1} of ${week.length}`), el("div", "gn", me.name), bar, nums);
    card.classList.remove("hidden");
  }
  $("roundBanner").textContent = mi >= 0 ? "" : lead && lead.pts > 0
    ? `${lead.name} leads ${name} with ${fmtPts(lead.pts)} pts. ${left} day${left === 1 ? "" : "s"} left.`
    : `This round ends in ${left} day${left === 1 ? "" : "s"}. No points yet.`;
  $("roundBanner").classList.toggle("hidden", mi >= 0);
  // Points and teams start again within a month, so a month is ranked by hours, and people only.
  const month = S.period === "month", teams = S.view === "teams" && !month, [from, to] = month ? range("month") : [ws, we]; $("segView").classList.toggle("hidden", month);
  const rows = sortBy(teams ? teamRows(from, to) : playerRows(from, to), month ? "hours" : "points");
  const per = S.period === "month" ? "this month" : name;
  const myTeam = teamOf(S.uid);
  $("board").replaceChildren(...(rows.length ? rows.map((r, i) => {
    const mine = teams ? !!myTeam && myTeam[0] === r.id : r.id === S.uid;
    const sub = teams ? `${hrs(r.min)} h each, ${r.members.map(nameOf).join(" + ") || "no players"}` : `${hrs(r.min)} h ${per}`;
    const it = item(teams ? null : r.id, r.name, month ? "" : sub, month ? `${hrs(r.min)} h` : `${fmtPts(r.pts)} pts`, mine);
    it.prepend(el("div", "rank" + (i < 3 ? " r" + (i + 1) : ""), String(i + 1)));
    return it;
  }) : [el("div", "empty", "Nothing here yet.")]));
}

function renderHistory() {
  const hist = [];
  for (let w = 1, rd = round(); w <= 8; w++) {
    rd = R.round(S, rd.from - 1); const { from: s, to: e, weeks } = rd;
    if (e <= seasonStart()) break;
    const t = sortBy(teamRows(s, e), "points")[0];
    if (!t || t.pts <= 0) continue;
    const p = sortBy(playerRows(s, e), "points")[0];
    hist.push(item(null, `${t.name} won`, `${weeks === 1 ? "Week" : `${weeks} weeks`} from ${new Date(s).toLocaleDateString(undefined, { timeZone: TZ, day: "numeric", month: "short" })}, top player ${p.name}`, `${fmtPts(t.pts)} pts`));
  }
  $("history").replaceChildren(...(hist.length ? hist : [el("div", "empty", "No finished rounds yet.")]));
}
const drawHow = () => $("howList").replaceChildren(...guide(S, now()).RULES.flatMap(([h, l]) => { const u = el("ul", "howlist"); u.append(...l.map(([b, t]) => { const i = el("li"); i.append(el("b", "", b + ": "), t); return i; })); return [el("div", "sec", h), u]; }));
$("howBtn").onclick = () => { drawHow(); renderHistory(); $("meMain").classList.add("hidden"); $("howPage").classList.remove("hidden"); scrollTo?.(0, 0); revealTab(); };
$("howBack").onclick = () => { $("howPage").classList.add("hidden"); $("meMain").classList.remove("hidden"); };
$("shopBtn").onclick = () => { renderShop(); $("meMain").classList.add("hidden"); $("shopPage").classList.remove("hidden"); scrollTo?.(0, 0); revealTab(); };
$("shopBack").onclick = () => { $("shopPage").classList.add("hidden"); $("meMain").classList.remove("hidden"); };
$("wrapBtn").onclick = () => openWrapped();

/* ---------- shop ---------- */
function renderShop() {
  const me = shop(S.uid);
  tween($("coinBig"), me.coins);
  const row = (icon, name, what, cost, block, item) => {
    const it = el("div", "item shopitem");
    it.append(el("div", "shopicon", icon));
    const g = el("div", "grow"); g.append(el("div", "", name), el("div", "sub", what));
    if (block) g.append(el("div", "why", block));
    const b = el("button", "buy", `${cost}`); b.disabled = !!block;
    b.onclick = async () => {
      if (!(await ask(`Buy ${name.toLowerCase()} for ${cost} coins? You'll have ${me.coins - cost} left.`))) return;
      if (!(await act(D.buyItem(item, cost)))) return;
      haptic([8, 40, 8]); S.calc = null; play.buy();
      toast(item === "booster" ? "Booster ready. It works on your next session." : shop(S.uid).shield ? "Shield ready. It saves your next missed day." : "Shield used. It covered yesterday, so your streak is safe.");
    };
    it.append(g, b); return it;
  };
  const need = c => me.coins < c ? `Need ${c - me.coins} more coins` : "";
  $("shopItems").replaceChildren(
    row("🛡️", "Shield", "Saves your streak for one missed day.", rule().shield, me.shield ? "You already hold one" : need(rule().shield), "shield"),
    row("🚀", "Booster", "1.25× points on your next session, up to 60 minutes.", rule().booster, me.booster ? "Waiting for your next session" : me.boughtBoosterThisWeek ? "One a week, back on Sunday" : need(rule().booster), "booster"));
}

// Travel, the outline: where you are, what's left, today's flight and your stamps. The globe and booking are on the laptop.
function renderTrip() {
  const j = journey(S, calc(), S.uid), f = j.current, rows = [], hm = m => { m = Math.ceil(m); const h = Math.floor(m / 60); return h ? `${h}h ${pad(m % 60)}m` : `${m}m`; };
  const row = (a, b, c) => { const r = el("div", "item"), g = el("div", "grow"); g.append(el("div", "", a), el("div", "sub", b)); r.append(g); if (c) r.append(el("div", "val", c)); rows.push(r); return g; };
  const at = S.active[S.uid], live = f && at && at.startMs >= f.from ? Math.max(0, Math.min(MAX_MIN, (now() - Math.max(at.startMs, f.from) - at.pausedMs) / 60000)) : 0, to = f && R.ROUTE[f.city][0], left = f ? f.need - f.a - live : 0;
  if (f?.duel) row(`Landing duel for ${to}`, "Win it and you land. The result comes an hour after it ends.");
  else if (f?.there) row(`Above ${to}`, "You've flown the whole way. Win a duel to land.");
  else if (f && left <= 0) row(`Above ${to}`, f.fresh ? "Stop and save, then win a duel to land." : "Stop and save, and you're there.");
  else if (f) row(`Flying to ${to}`, f.fresh ? "Study left, then a duel to land" : "Study left", hm(left));
  else if (j.done) row("You've been everywhere", "Every city on the route, all by studying.");
  else if (j.ready) row(`Next stop: ${j.next[0]}`, `Ticket ready, ${hm(R.flightMin(j.at, j.seen + 1))} of study. Book it on a laptop.`);
  else {
    const g = row(`Next stop: ${j.next[0]}`, "Study left to your ticket", hm(j.left)), bar = el("div", "bar"), fill = el("i");
    fill.style.width = Math.max(2, (1 - j.left / j.need) * 100) + "%"; bar.append(fill); g.append(bar);
  }
  for (const s of [...j.stamps].reverse()) row(s.city, "Stamped " + new Date(s.at).toLocaleDateString("en-US", { timeZone: TZ, month: "short", day: "numeric" }));
  $("trip").replaceChildren(...rows);
}
function renderMe() {
  $("wrapBtn").firstElementChild.textContent = R.filmOpen(S, now()) ? "Last week's wrapped, open now" : "Your week, wrapped: opens on Sunday";
  renderTrip();
  if (document.activeElement !== $("nameInput")) $("nameInput").value = nameOf(S.uid);
  const u = S.users[S.uid] || {}, j = u.onboardedAtMs || u.createdAtMs;
  $("meBig").textContent = nameOf(S.uid);
  const av = avatar(S.uid); $("meAv").textContent = av.textContent; $("meAv").style.background = av.style.background;
  $("joined").textContent = j ? "Joined " + new Date(j).toLocaleDateString(undefined, { timeZone: TZ, day: "numeric", month: "long", year: "numeric" }) : "";
  const all = totals(S.uid, null, null);
  const wins = Object.values(calc().duelResults).filter(r => r.win && (r.win === "A" ? r.fromUid : r.toUid) === S.uid).length;
  $("meStats").replaceChildren(stat("total hours", hrs(all.min)), stat("total points", fmtPts(all.pts)), stat("duels won", String(wins)));
  const sk = currentStreak(S.uid), row = `<span><b>${sk} day${sk === 1 ? "" : "s"}</b> in a row</span>${lamps(cityAt(), sk)}`; if ($("streakRow")._s !== row) { $("streakRow")._s = row; $("streakRow").innerHTML = row; } // numbers and our own drawings only
  // This week's real time per subject (a running timer counts live) against the weekly target.
  const [ws, we] = range("week"), done = {}, mine = S.sessions.filter(s => s.uid === S.uid);
  for (const s of mine) if (s.startMs >= ws && s.startMs < we) done[s.subject] = (done[s.subject] || 0) + s.minutes;
  const run = S.active[S.uid];
  if (run) done[run.subject] = (done[run.subject] || 0) + Math.max(0, (now() - run.startMs - run.pausedMs) / 60000);
  const targets = u.targets || {}, list = [...mySubjects()];
  for (const k of [...Object.keys(done), ...mine.map(s => s.subject)]) if (!list.includes(k)) list.push(k);
  const hm = m => { m = Math.floor(m); const h = Math.floor(m / 60); return h ? `${h}h ${pad(m % 60)}m` : `${m}m`; };
  const head = (name, min, tgt, cls, live) => {
    const r = el("div", "srow" + (cls ? " " + cls : "")), top = el("div", "stop");
    const left = el("span", "", name); if (live) left.append(el("i", "livedot"));
    top.append(left, el("small", "", tgt ? `${hm(min)} of ${tgt}h` : hm(min)));
    const bar = el("div", "bar" + (tgt && min >= tgt * 60 ? " ok" : "")), fill = el("i");
    fill.style.width = (tgt ? Math.min(100, min / (tgt * 60) * 100) : (min ? 100 : 0)) + "%";
    bar.append(fill); r.append(top, bar);
    if (tgt) r.append(el("div", "left", min >= tgt * 60 ? "Target done" : `${hm(tgt * 60 - min)} left this week`));
    return r;
  };
  const totMin = Object.values(done).reduce((a, b) => a + b, 0);
  const totTgt = list.reduce((a, k) => a + (Number(targets[k]) || 0), 0);
  $("subjWeek").replaceChildren(head("Total this week", totMin, totTgt, "total", !!run));
  $("subjWeek").append(...R.corrections(S, S.uid, addDays(startOfWeek(now()), -7)).map(x => el("p", "muted small", `The admin ${x.n > 0 ? x.unit === "minute" ? "added" : "gave you" : "took"} ${x.unit === "minute" && Math.abs(x.n) >= 60 ? hm(Math.abs(x.n)) : `${Math.abs(x.n)} ${x.unit}${Math.abs(x.n) === 1 ? "" : "s"}`}${x.n > 0 ? "" : " off"} for ${new Date(x.at).toLocaleDateString("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric" })}.`)));
  // One group per subject: its week against target, then its sessions.
  const open = $("mySessions")._open || ($("mySessions")._open = new Set());
  const groups = list.map(k => {
    const ss = mine.filter(s => s.subject === k), g = el("details", "sgroup");
    if (open.has(k)) g.open = true;
    g.ontoggle = () => { g.open ? open.add(k) : open.delete(k); };
    const sm = el("summary"); sm.append(head(k, done[k] || 0, Number(targets[k]) || 0, "", run && run.subject === k));
    g.append(sm);
    const body = el("div", "slist");
    body.append(...(ss.length ? ss.slice(0, 30).map(s => item(null,
      new Date(s.startMs).toLocaleDateString(undefined, { timeZone: TZ, weekday: "short", day: "numeric", month: "short" }),
      new Date(s.startMs).toLocaleTimeString(undefined, { timeZone: TZ, hour: "numeric", minute: "2-digit" }),
      `${s.minutes} min`)) : [el("div", "empty", "No sessions yet.")]));
    g.append(body); return g;
  });
  const hid = !!u.hidden; $("hideBtn").setAttribute("aria-checked", hid);
  $("mySessions").className = "groups";
  $("mySessions").replaceChildren(...groups);
}
/* ---------- points you can spend ---------- */
const available = () => Math.max(0, Math.floor(R.available(S, S.uid, now(), undefined, calc())));
function canAfford(p) { return p <= available(); }

/* ---------- study together ---------- */
async function joinTogether(id, t) {
  if (busy("together") || refuse(togetherOk({ ...t, id }))) return;
  haptic(12);
  D.agreeTogether(id);
  if (await act(D.answerTogether(id, true)) && !S.active[S.uid]) $("startBtn").onclick();
}
function renderTogether() {
  const box = $("together"), mine = teamOf(S.uid);
  if (!mine) { box.replaceChildren(el("div", "muted", `You're not on a team yet. New teams come ${R.nextTeams(S, now())}.`)); return; }
  const [tid, team] = mine, members = team.members || [];
  if (members.length < 2) { box.replaceChildren(el("div", "muted", "You need a teammate for this.")); return; }
  const res = calc().togetherResults;
  const list = Object.entries(S.together).filter(([, t]) => t.team === tid).sort((a, b) => b[1].createdAtMs - a[1].createdAtMs);
  const pending = list.find(([, t]) => openInvite(t));
  const live = list.map(([id]) => res[id]).find(r => r && !r.over);
  const last = list.map(([id]) => res[id]).find(r => r && r.over);
  const parts = [];
  if (live) {
    const head = el("div", "thead"); head.append(el("div", "label", `${live.minutes} min together`), el("span", "pill live", "Live"));
    parts.push(head);
    const tl = live.from + START_WIN - now();
    parts.push(chain(live.rows.map(r => avatar(r.uid)), live.rows.every(r => r.state === "live") ? "" : "apart"));
    parts.push(el("p", "muted small", tl > 0 ? `Everyone starts within ${Math.ceil(tl / 60000)} min. Nobody stops before ${live.minutes} min.` : `Nobody stops before ${live.minutes} min, or you all lose ${live.stake}.`));
    for (const r of live.rows) {
      const row = el("div", "trow2"), st = { live: "Studying", done: "Done", waiting: "Not started", quit: "Stopped early", missed: "Missed" }[r.state];
      const right = el("span", "tstate " + r.state, r.state === "live" ? `${st} ${fmtClock(now() - r.startMs)}` : st);
      row.append(avatar(r.uid), el("span", "grow", nameOf(r.uid) + (r.uid === S.uid ? " (you)" : "")), right); parts.push(row);
    }
    const meRow = live.rows.find(r => r.uid === S.uid);
    if (meRow && meRow.state === "waiting") { const b = el("button", "primary", "Start my timer"); b.onclick = () => { D.agreeTogether(live.id); $("startBtn").onclick(); }; parts.push(b); }
    parts.push(el("p", "muted small", `All finish: +${live.win} each. One fails: everyone loses ${live.stake}.`));
  } else if (pending) {
    const [id, t] = pending, pay = R.togetherPay(S, t.minutes, now());
    const head = el("div", "thead"); head.append(el("div", "label", `${t.minutes} min together, ${fmtStake(pay)} stake`), el("span", "pill", "Waiting"));
    parts.push(head);
    if (t.from === S.uid) {
      parts.push(el("p", "muted small", "Waiting for your teammate to accept. The timer starts for everyone when they do."));
      const c = el("button", "ghost", "Cancel invite"); c.onclick = () => act(D.withdrawTogether(id)); parts.push(c);
    } else {
      parts.push(el("p", "muted small", `${nameOf(t.from)} wants to study together now. Accepting starts your timer. Start within 10 min and study ${t.minutes} min, all of you, or everyone loses ${pay}.`));
      const row = el("div", "row"), no = el("button", "", "Decline"), yes = el("button", "ok", "Accept and start");
      no.style.flex = "1"; yes.style.flex = "2";
      no.onclick = () => act(D.answerTogether(id, false));
      if (!canAfford(pay)) { yes.disabled = true; yes.textContent = `You need ${pay} pts`; }
      yes.onclick = () => joinTogether(id, t);
      row.append(no, yes); parts.push(row);
    }
  } else {
    parts.push(el("p", "lead", "Your team starts now and studies the full length. If one person stops early, you all lose the points."));
    const lens = dial(S.tgMin, "minutes together", v => { S.tgMin = v; renderTogether(); }, 15, 180, 15);
    const stake = R.togetherPay(S, S.tgMin, now()); parts.push(lens);
    parts.push(el("p", "lead", `All finish: +${stake} each. One stops: −${stake} each.`), el("p", "muted small", `The points follow the time: ${R.togetherPay(S, 60, now())} an hour, on top of your normal points. ${R.times(rule().togetherMax)} a day at most.`));
    const go = el("button", "primary", "Invite my team");
    if (!canAfford(stake)) { go.disabled = true; go.textContent = `You need ${stake} pts`; }
    go.onclick = async () => {
      if (busy("together") || refuse(togetherOk({ minutes: S.tgMin, stake: togetherStake(S.tgMin) }))) return;
      if (await act(D.sendTogether(tid, S.tgMin, togetherStake(S.tgMin)))) { haptic(8); S.chStep = ""; toast("Invite sent"); render(); }
    };
    parts.push(go);
  }
  if (S.users[S.uid]?.hidden) parts.push(el("p", "muted small", "You hide your timer. " + "Joining shows your live timer to everyone while it runs. Your subject stays private."));
  if (last && !live && !pending) {
    parts.push(el("p", "tlast " + (last.won ? "ok" : "bad"), last.won ? `Last time: all of you finished, +${last.win} each.` : `Last time: someone stopped early, everyone lost ${last.stake}.`));
  }
  box.replaceChildren(...parts);
}

/* ---------- welcome: the same steps as on the laptop (core/welcome.js) ---------- */
function openWelcome(d, first) {
  const goal = S.goal; screen("welcome");
  createWelcome($("welcome"), {
    first, name: d.name && d.name !== S.username ? d.name : "", placeholder: nameOf(S.uid), color: colorOf(S.uid), subjects: d.subjects, targets: d.targets, goal: d.goal || goal || 45, buzz: haptic,
    friends: Object.keys(S.users).filter(u => u !== S.uid).map(u => ({ name: nameOf(u), color: colorOf(u) })),
    save: async data => { await D.saveProfile(data, first); S.goal = data.goal; store("sc_goal", data.goal); setRuler(); },
    cancel: closeWelcome,
    land: () => { $("main").classList.remove("hidden"); goTab("focus"); setRuler(); render(); return document.querySelector(".ringwrap"); },
    done: () => { closeWelcome(); if (first) startGuide(); else toast("Saved"); }
  });
}
function closeWelcome() { screen("main"); movePill(); }
function dial(value, unit, onChange, min, max, step = 1, fmt = String) {
  const box = el("div", "dial"), num = el("div", "num"), b = el("b", "", fmt(value));
  num.append(b, el("span", "", unit));
  const minus = el("button", "", "−"), plus = el("button", "", "+");
  minus.setAttribute("aria-label", "Less"); plus.setAttribute("aria-label", "More");
  const set = v => { v = Math.max(min, Math.min(max, Math.round(v * 100) / 100)); if (v === value) return; value = v; b.textContent = fmt(v);
    b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); haptic(4); onChange(v); };
  minus.onclick = () => set(value - step); plus.onclick = () => set(value + step);
  box.append(minus, num, plus); return box;
}
$("editSubjects").onclick = () => openWelcome(S.users[S.uid] || {}, false);

$("saveName").onclick = async () => {
  const n = $("nameInput").value.trim().slice(0, 24);
  if (!n) return;
  if (await act(D.saveProfile({ name: n }))) toast("Name saved");
};

const drawSound = () => $("soundBtn").setAttribute("aria-checked", !muted()); drawSound();
const drawLook = () => document.querySelectorAll("#segLook button").forEach(b => { const on = b.dataset.v === Look.get(); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); drawLook(); addEventListener("look", () => { drawLook(); $("lookBtn").setAttribute("aria-label", document.documentElement.dataset.look === "light" ? "Dark look" : "Light look"); });
$("lookBtn").onclick = () => { Look.set(document.documentElement.dataset.look === "light" ? "dark" : "light"); haptic(6); };
$("segLook").onclick = e => { const v = e.target.closest("button")?.dataset.v; if (v) { Look.set(v); drawLook(); haptic(6); } };
$("soundBtn").onclick = () => { setMuted(!muted()); drawSound(); haptic(6); };
$("hideBtn").onclick = async () => {
  const on = !S.users[S.uid]?.hidden, together = !!liveTogether(); haptic(6);
  if (await act(D.setHidden(on, together))) toast(on ? together ? "Hidden. You're studying together, so your team can't see you now. “Show my timer to everyone” on the timer screen takes that back." : "Hidden. Friends see your points and hours, not your live timer or subjects." : "Friends can see your live timer and subjects again.");
};

/* ---------- admin ---------- */
let drawCuts, drawSettings;
function renderAdmin() {
  if (!S.isAdmin) return;
  const put = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; }, cutN = R.corrections(S).filter(x => S.users[x.uid]).length, folk = Object.keys(S.users).length, teamN = Object.keys(S.teams).length;
  put("cutsNow", cutN ? `Used ${cutN === 1 ? "once" : cutN === 2 ? "twice" : `${cutN} times`}` : "Minutes and points"); put("koNow", `${R.koCounts(S, now()).need} points to get in`); put("questNow", `${questHours()} hours a week each`); put("peopleNow", `${folk} in the group`); put("teamsNow", `${teamN} team${teamN === 1 ? "" : "s"}`);
  if (!S.codeAsked) { S.codeAsked = true; D.getInvite().then(c => { $("inviteCode").value = c; }, e => { S.codeAsked = false; toast(e.message); }); }
  $("seasonNote").textContent = seasonStart() ? `Teams last reset ${new Date(seasonStart()).toLocaleString(undefined, { timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}.` : "";
  if (document.activeElement !== $("questHours")) $("questHours").value = questHours();
  const ko = R.koCounts(S, now());
  $("koNote").textContent = `Points people need by Sunday 6 PM. With ${ko.need}, ${ko.counts.find(x => x[0] === ko.need)?.[1] ?? 0} would be in so far. Up to 16 can play, any number from 2 works.`;
  $("koPick").replaceChildren(...ko.counts.map(([n, k]) => { const b = el("button", "chip" + (n === ko.need ? " on" : ""), `${n} points, ${k} in`); b.setAttribute("aria-pressed", n === ko.need); b.onclick = async () => { if (await act(D.setKoPoints(n))) toast(`Knockout: ${n} points to get in`); }; return b; }));
  (drawCuts ||= createCuts({ box: $("cuts"), S, D, calc, now, nameOf, day: ms => new Date(ms).toLocaleString("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }), ask, act, toast, main: "primary", plain: "" }))();
  (drawSettings ||= createSettings({ top: $("ruleTop"), box: $("ruleCards"), S, D, now, act, toast, main: "primary", plain: "" }))();
  // New pairs come by themselves every Sunday from 27 December, so there is nothing to set up here any more.
  const auto = now() >= R.WEEK_FROM, teamIds = Object.keys(S.teams); $("resetBtn").parentElement.classList.toggle("hidden", auto); $("addTeam").parentElement.classList.toggle("hidden", auto);
  $("adminTeams").replaceChildren(...(auto ? [el("p", "muted small", `New teams of two ${R.restarts(S, now())}, by themselves.`), ...teamIds.map(id => item(null, S.teams[id].name, ""))] : [...(teamIds.length ? teamIds.map(id => {
    const t = S.teams[id];
    const ren = el("button", "", "Rename"), del = el("button", "", "Delete");
    ren.onclick = async () => { const n = await ask("Team name", t.name); if (n) act(D.renameTeam(id, n.slice(0, 24))); };
    del.onclick = async () => { if (await ask(`Delete ${t.name}?`)) act(D.deleteTeam(id)); };
    const it = item(null, t.name, (t.members || []).map(nameOf).join(" + ") || "No players");
    it.append(ren, del); return it;
  }) : [el("div", "empty", "No teams yet.")])]));
  const uids = Object.keys(S.users).sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  $("adminUsers").replaceChildren(...uids.map(uid => {
    const sel = el("select");
    const none = el("option", "", "No team"); none.value = ""; sel.append(none);
    teamIds.forEach(id => { const o = el("option", "", S.teams[id].name); o.value = id; sel.append(o); });
    const cur = teamOf(uid); sel.value = cur ? cur[0] : "";
    sel.onchange = () => assign(uid, sel.value);
    const it = item(uid, nameOf(uid), "@" + (S.users[uid].username || ""), auto ? undefined : sel);
    if (S.active[uid]) {
      const stop = el("button", "", "End timer");
      stop.onclick = async () => { if (await ask(`End ${nameOf(uid)}'s timer without saving?`)) act(D.endTimer(uid)); };
      it.append(stop);
    }
    if (uid !== S.uid) {
      const out = el("button", "", "Remove");
      out.onclick = async () => {
        if (!(await ask(`Remove ${nameOf(uid)}? They're signed out and can't come back with this login. Their name and points leave the board.`))) return;
        if (await act(D.removeMember(uid))) toast("Removed. Change the invite code too, or they could join again under a new name.");
      };
      it.append(out);
    }
    return it;
  }));
}
const assign = (uid, teamId) => act(D.saveTeams(Object.fromEntries(Object.entries(S.teams).map(([id, t]) => {
  const members = (t.members || []).filter(m => m !== uid);
  if (id === teamId) members.push(uid);
  return [id, { name: t.name, members }];
}))));
$("newCode").onclick = () => { $("inviteCode").value = D.newCode(); toast("Press Save to start using it."); };
$("saveCode").onclick = async () => {
  try { await D.setInvite($("inviteCode").value); toast("Invite code saved. The old one stops working."); } catch (e) { toast(e.message); }
};
$("addTeam").onclick = async () => {
  const n = $("newTeamName").value.trim().slice(0, 24);
  if (!n) return;
  if (await act(D.addTeam(n))) $("newTeamName").value = "";
};
$("saveQuest").onclick = async () => {
  const h = Math.round(Number($("questHours").value));
  if (!(h >= 1 && h <= 60)) { toast("Pick between 1 and 60 hours."); return; }
  if (await act(D.setQuestHours(h))) toast(`Quest set to ${h} h each`);
};
$("resetBtn").onclick = async () => {
  if (!(await ask("Make new random pairs? Team scores will count from today."))) return;
  const players = Object.keys(S.users);
  for (let i = players.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [players[i], players[j]] = [players[j], players[i]]; }
  const groups = [];
  for (let i = 0; i < players.length; i += 2) groups.push(players.slice(i, i + 2));
  if (groups.length > 1 && groups[groups.length - 1].length === 1) groups[groups.length - 2].push(groups.pop()[0]);
  const ids = Object.keys(S.oldTeams || {}), next = {};
  for (let i = 0; i < Math.max(groups.length, ids.length); i++) next[ids[i] || "new" + i] = { name: `Team ${i + 1}`, members: groups[i] || [] };
  if (await act(D.saveTeams(next, true))) toast("New teams are set");
};

/* ---------- weekly wrapped: a tap-through story about last week, for the whole group ---------- */
const rp = p => Math.round(p).toLocaleString();
const esc = t => String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const avH = (uid, size = 40, ring) => `<div class="wav" style="width:${size}px;height:${size}px;font-size:${Math.round(size * .42)}px;background:${colorOf(uid)};${ring ? `box-shadow:0 0 0 3px ${ring}` : ""}">${esc(nameOf(uid).slice(0, 1).toUpperCase())}</div>`;
const hm2 = m => { m = Math.round(m); const h = Math.floor(m / 60); return h ? (m % 60 ? `${h} h ${m % 60} m` : `${h} h`) : `${m} m`; };
const dayName = k => new Date(k + "T12:00").toLocaleDateString(undefined, { weekday: "long" });

function wrappedData(ws) {
  const we = addDays(ws, 7), pws = addDays(ws, -7), c = calc();
  const uids = Object.keys(S.users);
  const ss = S.sessions.filter(s => s.startMs >= ws && s.startMs < we);
  const people = uids.map(uid => {
    const mine = ss.filter(s => s.uid === uid), t = totals(uid, ws, we), days = {}, subj = {};
    for (const s of mine) { const k = dayKey(s.startMs); days[k] = (days[k] || 0) + s.minutes; subj[s.subject] = (subj[s.subject] || 0) + s.minutes; }
    const best = Object.entries(days).sort((a, b) => b[1] - a[1])[0] || null;
    const top = Object.entries(subj).sort((a, b) => b[1] - a[1])[0] || null;
    let streak = 0; const p = c.per[uid];
    if (p) for (const [k, d] of Object.entries(p.days)) if (k >= dayKey(ws) && k <= dayKey(we - 1)) streak = Math.max(streak, d.streak || 0);
    const duels = Object.values(c.duelResults).filter(r => r.win && r.to > ws && r.to <= we && (r.win === "A" ? r.fromUid : r.toUid) === uid).length;
    return { uid, min: t.min, pts: t.pts, n: mine.length, longest: Math.max(0, ...mine.map(s => s.minutes)), best, top, subj, streak, duels };
  });
  const ranked = [...people].sort((a, b) => b.pts - a.pts || b.min - a.min);
  const prev = uids.map(uid => ({ uid, pts: totals(uid, pws, ws).pts })).sort((a, b) => b.pts - a.pts);
  ranked.forEach((p, i) => { p.rank = i + 1; const j = prev.findIndex(x => x.uid === p.uid); p.move = j < 0 ? 0 : j - i; });
  const byHours = [...people].sort((a, b) => b.min - a.min);
  const teams = teamRows(ws, we).filter(t => t.members.length).sort((a, b) => b.pts - a.pts);
  const top = (key, min = 1) => { const p = [...people].sort((a, b) => (b[key] || 0) - (a[key] || 0))[0]; return p && (p[key] || 0) >= min ? p : null; };
  const awards = [];
  const add = (icon, title, p, val) => p && awards.push({ icon, title, uid: p.uid, val });
  add("⏱", "Most hours", top("min"), p => hm2(p.min));
  add("⭐", "Most points", top("pts"), p => `${rp(p.pts)} pts`);
  add("🏔", "Longest session", top("longest"), p => hm2(p.longest));
  add("🔁", "Most sessions", top("n", 2), p => `${p.n} sessions`);
  const bd = [...people].filter(p => p.best).sort((a, b) => b.best[1] - a.best[1])[0];
  add("📅", "Best single day", bd, p => `${hm2(p.best[1])} on ${dayName(p.best[0])}`);
  add("📈", "Biggest climb", top("move", 1), p => `Up ${p.move} place${p.move > 1 ? "s" : ""}`);
  add("🔥", "Longest streak", top("streak", 2), p => `${p.streak} days`);
  add("⚔️", "Most duels won", top("duels", 1), p => `${p.duels} won`);
  awards.forEach(a => { const p = people.find(x => x.uid === a.uid); a.val = a.val(p); });
  const subjects = [...new Set(ss.map(s => s.subject))].filter(x => x !== D.PRIVATE);
  const champs = subjects.map(sub => { const p = [...people].sort((a, b) => (b.subj[sub] || 0) - (a.subj[sub] || 0))[0]; return { sub, uid: p.uid, min: p.subj[sub] || 0 }; })
    .filter(x => x.min).sort((a, b) => b.min - a.min);
  const total = people.reduce((a, p) => a + p.min, 0);
  return { ws, we, people, ranked, byHours, teams, awards, champs, total, me: people.find(p => p.uid === S.uid) };
}

const W_COLORS = ["#5e2bff", "#ff375f", "#0a84ff", "#1c1c1e", "#ff9f0a", "#248a3d", "#bf5af2", "#0a7ea4", "#000"];
function wrappedSlides(D) {
  const a = (html, i, cls = "") => `<div class="wa ${cls}" style="--i:${i}">${html}</div>`;
  const range = `${new Date(D.ws).toLocaleDateString(undefined, { timeZone: TZ, day: "numeric", month: "short" })} to ${new Date(D.we - 1).toLocaleDateString(undefined, { timeZone: TZ, day: "numeric", month: "short" })}`;
  const me = D.me, myTeam = teamOf(S.uid), mate = myTeam ? (myTeam[1].members || []).find(u => u !== S.uid) : null;
  const mateP = mate && D.people.find(p => p.uid === mate);
  const myTeamRow = myTeam && D.teams.find(t => t.id === myTeam[0]);
  const active = D.people.filter(p => p.min > 0);
  const slides = [];
  slides.push(() => a(`<div class="wk">Last week on Study Clash</div>`, 0) + a(`<div class="wsmall">${range}</div>`, 1)
    + a(`<div class="wbig"><span data-to="${(D.total / 60).toFixed(1)}" data-dec="1">0</span> h</div>`, 2)
    + a(`<div class="wsub">studied by ${active.length} of you</div>`, 3)
    + `<div class="wcloud">${D.people.map((p, i) => `<div class="wpop" style="--i:${i + 4}">${avH(p.uid, 44)}</div>`).join("")}</div>`);
  const p3 = D.byHours.slice(0, 3).filter(p => p.min > 0);
  if (p3.length) slides.push(() => a(`<div class="wk">Top 3 by hours</div>`, 0) + `<div class="wpod">${[1, 0, 2].filter(i => p3[i]).map(i => {
    const p = p3[i], hh = [170, 120, 90][i];
    return `<div class="wcol" style="--i:${[2, 1, 3][i]}">${avH(p.uid, i ? 48 : 64, "rgba(255,255,255,.9)")}<b>${esc(nameOf(p.uid))}</b><span>${hm2(p.min)}</span><div class="wblk" style="--h:${hh}px">${i + 1}</div></div>`;
  }).join("")}</div>`);
  if (D.teams.length) slides.push(() => a(`<div class="wk">Team race</div>`, 0) + a(`<div class="wmid">${esc(D.teams[0].name)} won the week</div>`, 1)
    + D.teams.map((t, i) => a(`<div class="wteam"><b class="wn">${i + 1}</b><div class="wstack">${t.members.map(u => avH(u, 30, "rgba(0,0,0,.25)")).join("")}</div><div class="wgrow"><div class="wrow"><b>${esc(t.name)}</b><span>${rp(t.pts)} pts</span></div><div class="wbar"><i style="--w:${D.teams[0].pts ? Math.max(4, t.pts / D.teams[0].pts * 100) : 4}%"></i></div></div></div>`, i + 2)).join(""));
  slides.push(() => a(`<div class="wk">Everyone, by points</div>`, 0) + D.ranked.slice(0, 12).map((p, i) => a(`<div class="wlist${p.uid === S.uid ? " me" : ""}"><span class="wn">${i + 1}</span>${avH(p.uid, 28)}<span class="wgrow">${esc(nameOf(p.uid))}</span><span class="wnum">${rp(p.pts)}</span><span class="wmove ${p.move > 0 ? "up" : p.move < 0 ? "down" : ""}">${p.move > 0 ? "▲" + p.move : p.move < 0 ? "▼" + -p.move : "–"}</span></div>`, i + 1)).join(""));
  if (D.awards.length) slides.push(() => a(`<div class="wk">Awards</div>`, 0) + `<div class="wawards">${D.awards.map((w, i) => `<div class="waward wpop" style="--i:${i + 1}"><div class="wico">${w.icon}</div>${avH(w.uid, 40, "rgba(255,255,255,.85)")}<b>${w.title}</b><span>${esc(nameOf(w.uid))}<br>${w.val}</span></div>`).join("")}</div>`);
  if (D.champs.length) slides.push(() => a(`<div class="wk">Subject champions</div>`, 0) + D.champs.slice(0, 7).map((c, i) => a(`<div class="wlist"><span class="wgrow"><b>${esc(c.sub)}</b></span>${avH(c.uid, 30)}<span>${esc(nameOf(c.uid))}</span><span class="wnum">${hm2(c.min)}</span></div>`, i + 1)).join(""));
  if (me) slides.push(() => a(`<div class="wk">Your week</div>`, 0) + a(`<div class="wbig"><span data-to="${(me.min / 60).toFixed(1)}" data-dec="1">0</span> h</div>`, 1)
    + a(`<div class="wsub">${rp(me.pts)} points, #${me.rank} of ${D.people.length}${me.move > 0 ? `, up ${me.move}` : me.move < 0 ? `, down ${-me.move}` : ""}</div>`, 2)
    + `<div class="wgrid">${[["Best day", me.best ? `${dayName(me.best[0])}, ${hm2(me.best[1])}` : "None"], ["Top subject", me.top ? `${me.top[0]}, ${hm2(me.top[1])}` : "None"], ["Longest session", me.longest ? hm2(me.longest) : "None"], ["Sessions", String(me.n)]]
      .map(([k, v], i) => a(`<span>${k}</span><b>${esc(v)}</b>`, i + 3, "wcell")).join("")}</div>`);
  if (me) {
    const beat = D.ranked.filter(p => p.rank > me.rank && p.uid !== S.uid);
    slides.push(() => a(`<div class="wk">You finished above</div>`, 0)
      + (beat.length ? `<div class="wcloud">${beat.map((p, i) => `<div class="wpop wnamed" style="--i:${i + 1}">${avH(p.uid, 40)}<span>${esc(nameOf(p.uid))}</span></div>`).join("")}</div>` : a(`<div class="wmid">Nobody this time. Next week.</div>`, 1))
      + (mateP ? a(`<div class="wpair">${avH(S.uid, 52, "rgba(255,255,255,.9)")}${avH(mate, 52, "rgba(255,255,255,.9)")}</div><div class="wmid">You and ${esc(nameOf(mate))}</div><div class="wsub">${hm2(me.min)} and ${hm2(mateP.min)}${myTeamRow ? `, ${esc(myTeamRow.name)} finished #${D.teams.indexOf(myTeamRow) + 1} of ${D.teams.length}` : ""}</div>`, beat.length + 2) : ""));
  }
  slides.push(() => {
    const w = D.teams[0];
    return a(`<div class="wk">That's the week</div>`, 0) + (w ? a(`<div class="wbig">${esc(w.name)}</div>`, 1) + a(`<div class="wsub">win with ${rp(w.pts)} points</div>`, 2) + `<div class="wcloud">${w.members.map((u, i) => `<div class="wpop wnamed" style="--i:${i + 3}">${avH(u, 64, "var(--acc)")}<span>${esc(nameOf(u))}</span></div>`).join("")}</div>` : "")
      + a(`<div class="wbtns"><button id="wSave" class="primary">Save image</button><button id="wDone">Done</button></div>`, 6);
  });
  return slides;
}

const WRAP_MS = 6500;
let WR = null;
function openWrapped(auto) {
  const ws = R.filmOpen(S, now()); if (!ws) { if (!auto) toast("Your week opens as a film on Sunday."); return; } // Sundays only (rules.js, filmOpen)
  const D = wrappedData(ws);
  if (!D.total) { if (!auto) toast("Your first one opens on Sunday."); return; }
  store("sc_wrap", ws);
  WR = { D, slides: wrappedSlides(D), i: 0, t: null, left: WRAP_MS, startedAt: 0 };
  const w = $("wrap");
  w.innerHTML = `<div class="wbg"></div><div class="wbars">${WR.slides.map(() => "<i><b></b></i>").join("")}</div><button class="wx" aria-label="Close">✕</button><div class="wslide"></div>`;
  w.classList.remove("hidden", "out");
  document.body.classList.add("noscroll");
  w.querySelector(".wx").onclick = e => { e.stopPropagation(); closeWrapped(); };
  let downAt = 0;
  w.onpointerdown = () => { downAt = Date.now(); pauseWrapped(true); };
  w.onpointerup = e => {
    const held = Date.now() - downAt > 300; pauseWrapped(false);
    if (held || e.target.closest("button")) return;
    const r = w.getBoundingClientRect();
    goWrapped(e.clientX - r.left < r.width / 3 ? -1 : 1);
  };
  document.addEventListener?.("keydown", wrapKey);
  showWrapped(0);
}
function wrapKey(e) { if (!WR) return; if (e.key === "Escape") closeWrapped(); if (e.key === "ArrowRight") goWrapped(1); if (e.key === "ArrowLeft") goWrapped(-1); }
function closeWrapped() {
  if (!WR) return; clearTimeout(WR.t); WR = null;
  document.removeEventListener?.("keydown", wrapKey);
  document.body.classList.remove("noscroll");
  leave($("wrap"), "out", 400);
}
function goWrapped(d) {
  if (!WR) return;
  const n = WR.i + d;
  if (n >= WR.slides.length) return closeWrapped();
  showWrapped(Math.max(0, n));
}
function showWrapped(i) {
  const w = $("wrap"); WR.i = i; clearTimeout(WR.t);
  w.querySelector(".wbg").style.background = W_COLORS[i % W_COLORS.length];
  w.classList.toggle("dark", false);
  w.querySelectorAll(".wbars i").forEach((b, j) => { b.className = j < i ? "done" : j === i ? "now" : ""; const f = b.firstChild; f.style.animation = "none"; void f.offsetWidth; f.style.animation = ""; f.style.animationDuration = WRAP_MS + "ms"; });
  const sl = w.querySelector(".wslide");
  sl.innerHTML = WR.slides[i]();
  sl.classList.remove("win"); void sl.offsetWidth; sl.classList.add("win");
  countUp(sl);
  haptic(4);
  const save = $("wSave"), done = $("wDone");
  if (save) save.onclick = e => { e.stopPropagation(); saveWrapped(); };
  if (done) done.onclick = e => { e.stopPropagation(); closeWrapped(); };
  WR.left = WRAP_MS; WR.startedAt = Date.now();
  if (i < WR.slides.length - 1) WR.t = setTimeout(() => goWrapped(1), WRAP_MS);
}
function pauseWrapped(on) {
  if (!WR) return;
  const bar = $("wrap").querySelector(".wbars i.now b");
  if (on) { clearTimeout(WR.t); WR.left -= Date.now() - WR.startedAt; if (bar) bar.style.animationPlayState = "paused"; }
  else { WR.startedAt = Date.now(); if (bar) bar.style.animationPlayState = "running"; if (WR.i < WR.slides.length - 1) { clearTimeout(WR.t); WR.t = setTimeout(() => goWrapped(1), Math.max(300, WR.left)); } }
}
function countUp(root) {
  const reduce = matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  root.querySelectorAll("[data-to]").forEach(n => {
    const to = Number(n.dataset.to), dec = Number(n.dataset.dec || 0), t0 = performance.now(), dur = 1100;
    if (reduce || typeof requestAnimationFrame !== "function") { n.textContent = to.toFixed(dec); return; }
    const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); n.textContent = (to * e).toFixed(dec); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
// A 1080 x 1920 story image: your week, the podium and the winning team.
function saveWrapped() {
  const D = WR.D, cv = document.createElement("canvas"); cv.width = 1080; cv.height = 1920;
  const g = cv.getContext("2d"), F = '-apple-system, "SF Pro Display", system-ui, sans-serif';
  const grd = g.createLinearGradient(0, 0, 0, 1920); grd.addColorStop(0, "#2a1a66"); grd.addColorStop(.55, "#000"); g.fillStyle = grd; g.fillRect(0, 0, 1080, 1920);
  const txt = (t, x, y, size, color = "#fff", weight = 600, align = "left") => { g.font = `${weight} ${size}px ${F}`; g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y); };
  const dot = (uid, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = colorOf(uid); g.fill(); txt(nameOf(uid).slice(0, 1).toUpperCase(), x, y + r * .36, r, "#000", 700, "center"); };
  txt("STUDY CLASH, LAST WEEK", 96, 180, 38, "#ffd60a", 700);
  const me = D.me;
  if (me) { txt(`${(me.min / 60).toFixed(1)} h`, 96, 400, 200, "#fff", 800); txt(`${nameOf(S.uid)}, #${me.rank} of ${D.people.length}, ${rp(me.pts)} pts`, 96, 480, 44, "rgba(235,235,245,.7)", 500); }
  txt("Top 3", 96, 640, 40, "rgba(235,235,245,.7)", 600);
  D.byHours.slice(0, 3).forEach((p, i) => { const y = 740 + i * 140; txt(String(i + 1), 96, y + 20, 56, "#ffd60a", 800); dot(p.uid, 220, y, 48); txt(nameOf(p.uid), 300, y + 18, 52); txt(hm2(p.min), 984, y + 18, 48, "rgba(235,235,245,.8)", 500, "right"); });
  if (D.teams[0]) { txt("Winning team", 96, 1260, 40, "rgba(235,235,245,.7)"); txt(D.teams[0].name, 96, 1360, 96, "#fff", 800); D.teams[0].members.forEach((u, j) => dot(u, 150 + j * 130, 1480, 56)); }
  txt(`${(D.total / 60).toFixed(0)} hours studied by the group`, 96, 1760, 40, "rgba(235,235,245,.7)", 500);
  cv.toBlob(async blob => {
    const file = new File([blob], "study-clash-week.png", { type: "image/png" });
    try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch { return; }
    const u = URL.createObjectURL(blob), l = document.createElement("a"); l.href = u; l.download = file.name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 4000);
    toast("Image saved.");
  });
}
// Opens by itself once a week, from Sunday 6 AM, the first time you come in.
function maybeWrapped() {
  if (S.wrapChecked || !S.sessions.length || !Object.keys(S.users).length) return;
  S.wrapChecked = true;
  const ws = startOfWeek(now()), lws = addDays(ws, -7);
  if (now() - ws < 6 * 3600000 || store("sc_wrap") === String(lws) || $("welcome") && !$("welcome").classList.contains("hidden")) return;
  setTimeout(() => openWrapped(true), 600);
}


/* ---------- knockout ----------
   Starts every Sunday at 6 PM. Up to 16 people with enough points in the 7 days before get in, and duels pause.
   Each round lasts 24 hours and is won on points earned in it. Only plain session points count,
   so boosters and the comeback bonus don't help. A tie goes to the higher seed. */
const koPts = (uid, from, to) => koPoints(S, uid, from, to, now());
function koRoundName(i, n) { return i === n - 1 ? "Final" : i === n - 2 ? "Semi-final" : i === n - 3 ? "Quarter-final" : `Round ${i + 1}`; }
function koNow() {
  const cur = knockout(S, koStart(now()), now()), next = addDays(cur.start, 7);
  const running = cur.rounds.length > 0 && now() < cur.end;
  const r = running ? Math.floor((now() - cur.start) / DAY) : -1;
  const mine = q => cur.rounds[q] && cur.rounds[q].find(m => m.a === S.uid || m.b === S.uid);
  // the last round I was in, and whether I lost it
  let out = null;
  cur.rounds.forEach((ms, q) => { const m = mine(q); if (m && m.win !== undefined && m.win !== S.uid) out = { q, by: m.a === S.uid ? m.b : m.a }; });
  const qNext = koPts(S.uid, addDays(next, -7), next);
  return { cur, next, running, r, my: running ? mine(r) : null, out, inIt: S.uid in cur.seed, qNext, need: koEntry(S, now()), waits: cur.rounds.length > 0 && now() >= cur.end && now() < cur.final };
}
const fmtDay = ms => new Date(ms).toLocaleDateString(undefined, { timeZone: TZ, weekday: "long" });
const fmtTime = ms => new Date(ms).toLocaleTimeString(undefined, { timeZone: TZ, hour: "numeric", minute: "2-digit" });
function koPlayer(uid, pts, lead) {
  const p = el("div", "kp" + (lead ? " lead" : ""));
  p.append(avatar(uid), el("div", "kname", uid === S.uid ? "You" : nameOf(uid)), el("div", "kpts", String(Math.round(pts))));
  return p;
}
function koQualifyCard(K) {
  const c = el("div", "card kq");
  const done = K.qNext >= K.need;
  c.append(el("div", "kick", `Next knockout, ${fmtDay(K.next)} ${fmtTime(K.next)}`),
    el("div", "big", done ? "You've qualified" : `${Math.max(0, Math.ceil(K.need - K.qNext))} points to go`),
    el("div", "muted small", done ? "The 16 people with the most points play, so keep studying." : `Get ${K.need} points before then to get in. Boosted points don't count.`));
  const bar = el("div", "bar"), i = el("i"); i.style.width = Math.min(100, K.qNext / K.need * 100) + "%"; bar.append(i);
  c.append(bar, el("div", "muted small kqn", `${Math.round(K.qNext)} of ${K.need}`));
  return c;
}
function koMatchView(K) {
  const out = [];
  const T = K.cur;
  if (K.running && K.inIt && K.my && !K.out) {
    const m = K.my, c = el("div", "card hero kmatch");
    c.append(el("div", "kick", `${koRoundName(K.r, T.rounds.length)}, ends ${fmtDay(m.to)} ${fmtTime(m.to)}`));
    if (m.bye) {
      c.append(el("div", "big", "You go straight through"), el("p", "lead", "You came in with some of the most points, so you skip this round."));
    } else {
      const me = m.a === S.uid, my = me ? m.pa : m.pb, op = me ? m.b : m.a, their = me ? m.pb : m.pa;
      const vs = el("div", "kvs");
      vs.append(koPlayer(S.uid, my, my > their), el("div", "kv", "vs"), koPlayer(op, their, their > my));
      const bar = el("div", "kbar"), i = el("i"), b = el("b"), tot = my + their;
      i.style.width = (tot ? my / tot * 100 : 50) + "%"; b.style.width = (tot ? their / tot * 100 : 50) + "%"; bar.append(i, b);
      const gap = Math.abs(Math.round(my) - Math.round(their)) || "less than a point";
      c.append(vs, bar, el("div", "muted small kleft", my === their ? `Tied. ${fmtLeft(m.to - now())}.` : my > their ? `You lead by ${gap}. ${fmtLeft(m.to - now())}.` : `${nameOf(op)} leads by ${gap}. ${fmtLeft(m.to - now())}.`));
    }
    out.push(c);
  } else {
    const c = el("div", "card hero");
    if (T.rounds.length < 2 && T.people.length < 2) {
      c.append(el("div", "kick", `This week's knockout`), el("div", "big", "Not enough people qualified"), el("p", "lead", `It needs at least 2 people with ${T.need} points.`));
    } else if (K.running && K.out) {
      c.append(el("div", "kick", "This week's knockout"), el("div", "big", `${nameOf(K.out.by)} knocked you out`), el("p", "lead", `In the ${koRoundName(K.out.q, T.rounds.length).toLowerCase()}. Your points still count everywhere else.`));
    } else if (K.running) {
      c.append(el("div", "kick", "This week's knockout"), el("div", "big", "You didn't qualify this week"), el("p", "lead", "You can still follow the bracket."));
    } else if (K.waits) {
      c.append(el("div", "kick", "This week's knockout"), el("div", "big", `${T.leader === S.uid ? "You're" : nameOf(T.leader) + " is"} in front`), el("p", "lead", "The last round is over. The final result comes at 1 AM."));
    } else if (T.champ) {
      c.classList.add("kchamp");
      c.append(el("div", "kick", "Last knockout"), avatar(T.champ), el("div", "big", `${T.champ === S.uid ? "You" : nameOf(T.champ)} won`), el("p", "lead", `${T.champ === S.uid ? "You get" : "They got"} ${rule(T.start).koPrize} bonus points.`));
    }
    if (c.children.length) out.push(c);
  }
  const mc = masterCard(), M = mc && R.masterNow(calc()); if (mc) M.a && now() < M.final ? out.unshift(mc) : out.push(mc); // on its day it comes first
  return out;
}
// The month's two best knockout players meet once.
function masterCard() {
  const cc = calc(), m = R.masterNow(cc); if (!m) return null;
  const c = el("div", "card kq kmaster"), month = new Date(m.key + "-15T12:00:00Z").toLocaleDateString(undefined, { month: "long" }), you = u => u === S.uid ? "You" : nameOf(u), wins = u => { const n = m.board.find(b => b.uid === u).wins; return `${n} ${n === 1 ? "win" : "wins"}`; };
  c.append(el("div", "kick", m.champ ? `${month}'s Master champion` : `${month}'s Master final`), el("div", "big", m.champ ? you(m.champ) : m.a ? `${you(m.a)} against ${you(m.b)}` : `${fmtDay(m.from)}, ${new Date(m.from).toLocaleDateString(undefined, { timeZone: TZ, day: "numeric", month: "long" })}`),
    el("p", "lead", m.champ ? `+${rule(m.from).masterPrize} points.` : m.a ? now() < m.to ? `${Math.round(m.pa)} to ${Math.round(m.pb)} points. ${fmtLeft(m.to - now())}.` : `${Math.round(m.pa)} to ${Math.round(m.pb)} points. The final result comes at 1 AM.` : `The two people with the most knockout wins this month play one day for +${rule(m.from).masterPrize}.`));
  if (!m.a) c.append(el("div", "muted small", m.board.length ? "In front now: " + m.board.slice(0, 2).map(b => `${you(b.uid)}, ${wins(b.uid)}`).join("; ") + "." : "Nobody has won one yet this month."));
  return c;
}
function koBracketView(K) {
  const T = K.cur;
  if (T.rounds.length === 0) return [el("p", "muted", "The bracket appears when the knockout starts.")];
  const wrap = el("div", "bracket");
  T.rounds.forEach((ms, q) => {
    const col = el("div", "bcol");
    col.append(el("h4", "", koRoundName(q, T.rounds.length)));
    ms.forEach(m => {
      const box = el("div", "bm" + (m.live ? " live" : "") + (m.a === S.uid || m.b === S.uid ? " mine" : ""));
      const row = (u, p) => {
        const r = el("div", "br" + (m.win !== undefined && m.win === u && u ? " win" : ""));
        r.append(el("span", "", u === null ? "Straight through" : u === undefined ? "To be decided" : u === S.uid ? "You" : nameOf(u)),
          el("span", "", u && !m.bye && now() >= m.from ? String(Math.round(p)) : ""));
        return r;
      };
      box.append(row(m.a, m.pa), row(m.b, m.pb));
      col.append(box);
    });
    wrap.append(col);
  });
  const champ = el("div", "bcol");
  champ.append(el("h4", "", "Winner"));
  const cb = el("div", "bm champ"); cb.append(el("div", "br win", T.champ ? (T.champ === S.uid ? "You" : nameOf(T.champ)) : "To be decided"));
  champ.append(cb); wrap.append(champ);
  return [wrap, el("p", "muted small", `Started ${fmtDay(T.start)} ${fmtTime(T.start)}. Each round lasts 24 hours.`)];
}
function renderKnockout() {
  const K = koNow();
  $("koBody").replaceChildren(...(S.koView === "bracket" ? koBracketView(K) : koMatchView(K)));
}
$("segKo").querySelectorAll("button").forEach(b => b.onclick = () => {
  S.koView = b.dataset.v;
  $("segKo").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
  renderKnockout(); revealTab();
});
setInterval(() => { if (S.uid && S.tab === "knockout") renderKnockout(); }, 30000);


/* ---------- study rooms ----------
   Only the outline: which rooms have people in them, and who. The room itself is on the laptop. */
function renderRoom() {
  const rooms = {};
  for (const [u, a] of Object.entries(S.active)) if (S.users[u] && a.subject) (rooms[a.subject] ||= []).push(u);
  const live = Object.values(rooms).flat().length;
  $("roomCount").textContent = live ? `${live} studying` : "";
  const rows = Object.entries(rooms).sort(([a, x], [b, y]) => y.length - x.length || a.localeCompare(b)).map(([name, who]) => {
    who.sort((a, b) => (a === S.uid ? -1 : b === S.uid ? 1 : S.active[a].startMs - S.active[b].startMs));
    const r = el("div", "item"), g = el("div", "grow");
    g.append(el("div", "", name), el("div", "sub", who.map(u => (u === S.uid ? "You" : nameOf(u)) + (S.active[u].pausedAtMs ? " (break)" : "")).join(", ")));
    r.append(g, el("div", "val", String(who.length)));
    return r;
  });
  $("roomRows").replaceChildren(...(rows.length ? rows : [el("p", "muted", "Every room is empty right now.")]));
}

/* ---------- first-time guide ----------
   A few spotlights on where things are. Skippable, and it can be replayed from Me. */
let GUIDE = guide(S, now()).TOURS.phone;
let G = null;
function startGuide() {
  if (!$("guide")) return;
  GUIDE = guide(S, now()).TOURS.phone; G = { i: 0 };
  document.body.classList.add("guiding"); document.body.classList.remove("focusing");
  $("guide").classList.remove("hidden");
  showGuide();
}
function goTab(t) { const b = document.querySelector(`#nav [data-tab=${t}]`); if (b && S.tab !== t) b.click(); }
function showGuide() {
  const step = GUIDE[G.i];
  goTab(step.go);
  setTimeout(() => {
    const n = document.querySelector(step.sel), g = $("guide"), hole = g.querySelector(".ghole"), card = g.querySelector(".gcard");
    if (!n || !n.getBoundingClientRect().height) { G.back ? backGuide() : nextGuide(); return; } // not on screen just now, such as the goal while a timer runs
    n.scrollIntoView?.({ block: "center", behavior: "instant" });
    if (n.getBoundingClientRect().height > innerHeight * .6) scrollBy({ top: n.getBoundingClientRect().top - 72, behavior: "instant" }); // a long list starts at its first line
    // a long smooth scroll would still be moving when the light is placed
    const at = G.i, place = again => {
      if (!G || G.i !== at) return;
      const q = n.getBoundingClientRect(), p = 8, top = Math.max(q.top, 16), bottom = Math.min(q.bottom, top + innerHeight * .5), r = { left: q.left, right: q.right, width: q.width, top, bottom, height: bottom - top };
      Object.assign(hole.style, { left: r.left - p + "px", top: r.top - p + "px", width: r.width + p * 2 + "px", height: r.height + p * 2 + "px" });
      card.querySelector(".gstep").textContent = `${G.i + 1} of ${GUIDE.length}`;
      card.querySelector("b").textContent = step.title;
      card.querySelector("p").textContent = step.text;
      card.querySelector(".gback").hidden = !G.i;
      card.querySelector(".gnext").textContent = G.i === GUIDE.length - 1 ? "Done" : "Next";
      const below = r.top + r.height / 2 < innerHeight / 2;
      card.classList.toggle("below", below);
      card.style.top = below ? Math.min(innerHeight - 200, r.bottom + p + 14) + "px" : "";
      card.style.bottom = below ? "" : Math.max(16, innerHeight - r.top + p + 14) + "px";
      if (!again) { card.classList.remove("gin"); void card.offsetWidth; card.classList.add("gin"); }
    };
    setTimeout(place, 320, false); setTimeout(place, 760, true); // the page may still be easing in the first time
  }, 60);
}
function backGuide() { haptic(4); if (!G.i) { G.back = false; return showGuide(); } G.back = true; G.i--; showGuide(); }
function nextGuide() { haptic(6); G.back = false; if (++G.i >= GUIDE.length) endGuide(); else showGuide(); }
function endGuide() {
  store("sc_guide", "1"); G = null;
  document.body.classList.remove("guiding");
  leave($("guide"), "out", 300);
  goTab("focus");
  toast("You're all set. Start your first focus.");
}
$("guide").querySelector(".gnext").onclick = nextGuide;
$("guide").querySelector(".gback").onclick = backGuide;
$("guide").querySelector(".gskip").onclick = endGuide;
$("guideBtn").onclick = startGuide;
window.addEventListener?.("resize", () => G && showGuide());
