// The only file that talks to Firebase. Pages call these functions and get plain data back,
// in the shape described at the top of rules.js. Every error thrown here has a friendly message.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, connectAuthEmulator, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut as fbSignOut, deleteUser, EmailAuthProvider, reauthenticateWithCredential, updatePassword
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, connectFirestoreEmulator, doc, collection, query, where, onSnapshot, getDoc, getDocsFromServer,
  setDoc, addDoc, updateDoc, deleteDoc, deleteField, writeBatch, waitForPendingWrites, serverTimestamp, Timestamp, orderBy, limit } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { firebaseConfig, LOGIN_DOMAIN } from "../config.js";
import { MAX_MIN, HOUR, DAY, START_WIN, GRACE, addDays, atHour, dayKey, startOfWeek, teamsAt, remember, compute, duelId, minAt, withFixes } from "./rules.js";

// On this computer the app always uses the offline practice database, never the real one.
const LOCAL = ["localhost", "127.0.0.1"].includes(globalThis.location?.hostname);
const fb = initializeApp(LOCAL ? { ...firebaseConfig, projectId: "demo-study-clash" } : firebaseConfig);
// No pop-up sign-in, so the library never loads extra Google scripts.
const auth = initializeAuth(fb, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] }), db = getFirestore(fb);
if (LOCAL) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}

export const PRIVATE = "Private", MIN_PASSWORD = 10;
const fail = (message, code) => Object.assign(new Error(message), { code });
const denied = e => e?.code === "permission-denied";
const offline = "Check your internet and try again.";
const ref = (...p) => doc(db, ...p);
const uid = () => auth.currentUser?.uid;

function store(k, v) {
  try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, String(v)); } catch { return null; }
}

/* ---------- the server's clock ---------- */
let offset = Number(store("sc_offset")) || 0;
export const now = () => Date.now() + offset;
function setOffset(ms) { offset = ms; store("sc_offset", ms); }
// Phones can be minutes off. The page's own Date header corrects anything bigger than a few seconds.
// Don't add the Age header: GitHub Pages already puts the current time in Date (checked 2026-12-22),
// and Age is how long its cache has held the file, up to 10 minutes.
async function checkClock() {
  try {
    const r = await fetch(globalThis.location.href, { method: "HEAD", cache: "no-store" });
    const server = Date.parse(r.headers.get("date"));
    if (server && Math.abs(server - now()) > 5000) setOffset(server - Date.now());
  } catch {}
}

/* ---------- accounts ---------- */
const clean = name => String(name).trim().toLowerCase();
const address = name => `${clean(name)}@${LOGIN_DOMAIN}`;
export const usernameOk = name => /^[a-z0-9_]{3,20}$/.test(clean(name));
export const usernameNow = () => auth.currentUser?.email?.split("@")[0] || "";

export function checkNew(username, password) {
  if (!usernameOk(username)) throw fail("Usernames are 3 to 20 letters, numbers or _.", "username");
  checkPassword(password);
  if (clean(password) === clean(username)) throw fail("Pick a password that isn't your username.", "password");
}
function checkPassword(p) {
  if (String(p).length < MIN_PASSWORD) throw fail(`Use at least ${MIN_PASSWORD} characters for your password.`, "password");
}

// Makes the login, then joins with the code. A wrong code removes the login again.
let joining = false;
export async function join(code, username, password) {
  checkNew(username, password);
  joining = true;
  try {
    try { await createUserWithEmailAndPassword(auth, address(username), password); }
    catch (e) {
      if (e.code === "auth/email-already-in-use") throw fail("That username is taken. Try another one.", "username");
      if (e.code === "auth/weak-password") throw fail("That password is too easy to guess. Make it longer.", "password");
      if (e.code === "auth/too-many-requests") throw fail("Too many tries. Wait a few minutes.");
      throw fail(`Couldn't make your login. ${offline}`);
    }
    try { await enterCode(code); }
    catch (e) {
      if (e.code === "code") await deleteUser(auth.currentUser).catch(() => fbSignOut(auth));
      throw e;
    }
  } finally { joining = false; }
}
// For a login that exists but hasn't joined yet (the internet dropped halfway).
export async function enterCode(code) {
  try { await setDoc(ref("members", uid()), { code: String(code).trim(), joined: serverTimestamp() }); }
  catch (e) { throw denied(e) ? fail("That invite code isn't right. Check it with Pola.", "code") : fail(`Couldn't join. ${offline}`); }
  await makeProfile();
}
const makeProfile = () => setDoc(ref("users", uid()), { username: usernameNow(), name: usernameNow(), createdAt: serverTimestamp() });

export async function signIn(username, password) {
  try { await signInWithEmailAndPassword(auth, address(username), password); }
  catch (e) {
    if (e.code === "auth/network-request-failed") throw fail(`Couldn't sign in. ${offline}`);
    if (e.code === "auth/too-many-requests") throw fail("Too many tries. Wait a few minutes.");
    throw fail("Wrong username or password.");
  }
}
export async function signOut() { stopWatching(); await cache.clear(); await fbSignOut(auth); }

export async function changePassword(current, next) {
  checkPassword(next);
  if (current === next) throw fail("Pick a password that's different from the old one.", "password");
  try { await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, current)); }
  catch (e) { throw fail(e.code === "auth/network-request-failed" ? offline : e.code === "auth/too-many-requests" ? "Too many tries. Wait a few minutes." : "Your current password isn't right.", "current"); }
  try { await updatePassword(auth.currentUser, next); }
  catch (e) { throw fail(e.code === "auth/weak-password" ? "That password is too easy to guess. Make it longer." : `Couldn't change it. ${offline}`, "password"); }
  if (account?.mustChange) { await updateDoc(ref("members", uid()), { mustChange: false }); account.mustChange = false; }
}

// Calls back with null (signed out), or { uid, username, member, isAdmin, mustChange }.
let account = null;
export function onAccount(cb, onError = () => {}) {
  return onAuthStateChanged(auth, async user => {
    stopWatching(); account = null;
    if (!user) return cb(null);
    if (joining) return; // join() reports for itself
    await loadAccount(cb, onError);
  });
}
export async function loadAccount(cb, onError = () => {}) {
  const id = uid();
  try {
    const m = await getDoc(ref("members", id));
    const a = { uid: id, username: usernameNow(), member: m.exists(), isAdmin: false, mustChange: !!m.data()?.mustChange };
    if (a.member) {
      a.isAdmin = await getDoc(ref("private", "admins")).then(d => d.exists(), () => false);
      if (!(await getDoc(ref("users", id))).exists()) await makeProfile();
      await checkClock();
    }
    if (uid() !== id) return;
    account = a; cb(a);
  } catch { onError(fail(`Couldn't load Study Clash. ${offline} Your saved study is safe.`)); }
}

/* ---------- finished weeks are read once per device and kept (IndexedDB) ---------- */
const memory = new Map();
const cache = {
  async open(mode, f) {
    if (!globalThis.indexedDB) return f(null);
    const d = await new Promise((ok, no) => { const r = indexedDB.open("study-clash", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    try { return await new Promise((ok, no) => { const q = f(d.transaction("kv", mode).objectStore("kv")); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); }
    finally { d.close(); }
  },
  async get(k) { try { return await this.open("readonly", s => s ? s.get(k) : memory.get(k)); } catch { return memory.get(k); } },
  async set(k, v) { memory.set(k, v); try { await this.open("readwrite", s => s ? s.put(v, k) : null); } catch {} },
  async clear() { memory.clear(); try { await this.open("readwrite", s => s ? s.clear() : null); } catch {} }
};

/* ---------- live data ---------- */
const ms = t => t?.toMillis ? t.toMillis() : 0;
const est = d => d.data({ serverTimestamps: "estimate" });
export const weekKey = at => dayKey(startOfWeek(at));
const challenge = x => { const { createdAt, acceptedAt, ...r } = x; return { ...r, createdAtMs: ms(createdAt), ...(acceptedAt ? { acceptedAtMs: ms(acceptedAt) } : {}) }; };
const plainWeek = x => {
  const w = { uid: x.uid, week: x.week, s: {}, bets: {}, buys: {} };
  for (const [k, s] of Object.entries(x.s || {})) w.s[k] = { startMs: ms(s.start), endMs: ms(s.end), minutes: s.minutes, subject: s.subject, mode: s.mode };
  for (const [k, b] of Object.entries(x.bets || {})) w.bets[k] = { hours: b.hours, stake: b.stake, createdAtMs: ms(b.at) };
  for (const [k, b] of Object.entries(x.buys || {})) w.buys[k] = { item: b.item, cost: b.cost, atMs: ms(b.at) };
  return w;
};

// Live for this many days, then kept on the device. An invite can only be answered within a day, so it is final after two;
// a flight can still move out of sight for 7 days (hidesFlight in firestore.rules).
const LIVE_DAYS = { duels: 2, together: 2, flights: 8 }, KEPT = Object.keys(LIVE_DAYS);
// Weeks before this one can't change any more. The database takes entries until early Sunday; Monday 6 AM leaves room for a wrong clock.
const doneBefore = at => weekKey(at - startOfWeek(at) > 30 * HOUR ? at : addDays(startOfWeek(at), -7));
let unsubs = [], watching = 0, latest = null, startedAt = 0;
export function stopWatching() { watching++; unsubs.forEach(f => f()); unsubs = []; latest = null; }

// Calls cb(data) after every change. data.ready is true once everything has arrived.
export async function watch(cb, onLost = () => {}, loaded) {
  const before = latest;
  stopWatching();
  latest = before; // until the new data is complete, so a hidden person never looks visible
  // Left open past Saturday midnight: follow the new week, once the finished one is safely read. Offline, try again in a minute.
  let switching = false;
  const nextWeek = setInterval(async () => {
    const t = now(); if (switching || weekKey(t) === thisWeek) return;
    switching = true;
    const h = await history(id, doneBefore(t), t).catch(() => null);
    switching = false;
    if (h && run === watching) watch(cb, onLost, h);
  }, 60000);
  unsubs.push(() => clearInterval(nextWeek));
  const run = watching, id = uid(), at = now(), thisWeek = weekKey(at), lastWeek = weekKey(addDays(startOfWeek(at), -7));
  const done = loaded ? loaded.before : doneBefore(at), open = [thisWeek, lastWeek].filter(w => w >= done);
  const raw = { users: {}, teams: {}, meta: {}, duels: {}, together: {}, flights: {}, myflights: {}, weeks: {}, mine: {}, others: {}, own: null };
  const waiting = new Set(["users", "teams", "meta", "duels", "together", "flights", "myflights", "weeks", ...open.map(w => "mine" + w), "others", "own", "old"]);
  let old = { weeks: {}, mine: {}, duels: {}, together: {}, flights: {} };
  const send = part => { waiting.delete(part); if (run === watching) { const data = build(raw, old, id, !waiting.size); keepHidden(raw, id); cb(data); } };
  const lost = e => { if (run !== watching) return; if (denied(e)) { stopWatching(); cache.clear(); } onLost(denied(e) ? "removed" : "offline"); };
  const live = (part, q, take, opts = {}) => unsubs.push(onSnapshot(q, opts, s => { take(s); send(part); }, lost));
  const all = (name, f) => s => { raw[name] = {}; s.forEach(d => raw[name][d.id] = f(d)); };

  const users = all("users", d => {
    const { createdAt, onboardedAt, ...u } = est(d);
    return { ...u, createdAtMs: ms(createdAt), onboardedAtMs: ms(onboardedAt) };
  });
  live("users", collection(db, "users"), s => { users(s); noticeSwitch(raw.users[id]); });
  live("teams", collection(db, "teams"), all("teams", d => d.data()));
  live("meta", ref("meta", "settings"), s => { const m = s.exists() ? est(s) : {}; raw.meta = { questHours: m.questHours, koPoints: m.koPoints, seasonStartMs: ms(m.seasonStart), past: m.past || [], gone: m.gone || {}, came: m.came || {}, cuts: m.cuts || {}, gives: m.gives || {}, times: m.times || {}, fixes: m.fixes || {}, rules: m.rules || {} }; });
  for (const name of KEPT) live(name, query(collection(db, name), where("createdAt", ">=", Timestamp.fromMillis(at - LIVE_DAYS[name] * DAY))), all(name, d => challenge(est(d))));
  live("myflights", query(collection(db, "myflights"), where("uid", "==", id)), all("myflights", d => ({ ...challenge(est(d)), hidden: true })));
  live("weeks", query(collection(db, "weeks"), where("week", "in", open)), all("weeks", d => plainWeek(est(d))));
  open.forEach(w => live("mine" + w, ref("mine", `${id}_${w}`), s => { raw.mine[w] = s.data()?.subjects || {}; }));
  live("others", query(collection(db, "active"), where("hidden", "==", false)), all("others", est));
  live("own", ref("active", id), s => {
    const x = s.exists() ? est(s) : null, pending = s.metadata.hasPendingWrites;
    raw.own = x && { ...x, pending };
    if (x && !pending && startedAt) {
      // Only a quick answer says anything about the clock; a slow one is just slow internet.
      const trip = Date.now() - startedAt;
      if (trip < 3000) setOffset(Math.round(ms(x.start) - startedAt - trip / 2));
      startedAt = 0;
    }
  }, { includeMetadataChanges: true });

  (loaded ? Promise.resolve(loaded) : history(id, done, at)).then(h => { if (run !== watching) return; old = h; send("old"); if (account?.isAdmin) pack(id, at).catch(() => {}); }, lost);
}

// Everything that is finished. Only what this device has never seen is read from the database.
// Always from the server: offline, the normal call answers "nothing" and that would be kept for good.
const between = (name, from, to) => getDocsFromServer(query(collection(db, name), where("createdAt", ">=", Timestamp.fromMillis(from)), where("createdAt", "<", Timestamp.fromMillis(to))));
const moved = (name, d) => name === "flights" || d.data().status === "accepted"; // only accepted invites can have moved points
async function history(id, done, at) {
  const key = "history_" + id, h = await cache.get(key) || { weeks: {}, mine: {}, duels: {}, together: {}, before: "" };
  h.flights ||= {}; h.til ||= Object.fromEntries(KEPT.map(n => [n, h.until || 0]));
  let dirty = false;
  if (h.before < done) {
    // Packed weeks first (one read each), then the separate records of any week that isn't packed yet.
    const packs = [];
    (await getDocsFromServer(query(collection(db, "archive"), where("week", ">=", h.before), where("week", "<", done))).catch(e => { if (denied(e)) return []; throw e; })).forEach(d => packs.push(d.data()));
    packs.sort((a, b) => a.from - b.from);
    let packed = "";
    for (const p of packs) {
      let x; try { x = JSON.parse(p.data); } catch { break; } // a damaged copy: from there on the separate records are read, which are always there
      if (!x?.weeks || KEPT.some(n => !x[n])) break;
      packed = p.week;
      Object.assign(h.weeks, x.weeks);
      for (const n of KEPT) { Object.assign(h[n], x[n]); if (p.from <= h.til[n]) h.til[n] = Math.max(h.til[n], p.until); }
    }
    const rest = packed ? where("week", ">", packed) : where("week", ">=", h.before);
    const [w, m] = await Promise.all([getDocsFromServer(query(collection(db, "weeks"), where("week", "<", done), rest)), getDocsFromServer(query(collection(db, "mine"), where("uid", "==", id)))]);
    w.forEach(d => h.weeks[d.id] = plainWeek(d.data()));
    m.forEach(d => { if (d.data().week < done) h.mine[d.data().week] = d.data().subjects || {}; });
    h.before = done; dirty = true;
  }
  // What the kept copy is still missing up to the live days: more than a day of it is kept, less is only filled in.
  const out = { ...h };
  await Promise.all(KEPT.map(async n => {
    const until = at - LIVE_DAYS[n] * DAY, from = h.til[n], keep = until - from > DAY;
    if (from >= until) return;
    const got = {};
    (await between(n, from, until)).forEach(d => { if (moved(n, d)) got[d.id] = challenge(d.data()); });
    out[n] = { ...h[n], ...got };
    if (keep) { h[n] = out[n]; h.til[n] = until; dirty = true; }
  }));
  if (dirty) await cache.set(key, h);
  return out;
}

// Pola's device packs each finished week into one record, so a new phone reads one record a week instead of over a hundred.
// It is a copy, read fresh from the server: the separate records stay where they are, and nothing is ever removed.
const weekStart = key => startOfWeek(Date.parse(key + "T12:00:00Z")), PACK_MAX = 900000; // a record can hold 1 MB
let packing = false;
async function pack(id, at) {
  const h = await cache.get("history_" + id), ready = w => at > addDays(weekStart(w), 7) + 9 * DAY; // flights are final by then
  if (packing || !h) return;
  const todo = [...new Set(Object.values(h.weeks).map(w => w.week))].filter(w => ready(w) && w > (h.packed || "")).sort();
  if (!todo.length) return;
  packing = true;
  try {
    let last = null;
    (await getDocsFromServer(query(collection(db, "archive"), orderBy("week", "desc"), limit(1)))).forEach(d => last = d.data());
    for (const week of todo.filter(w => !last || w > last.week).slice(0, 10)) {
      const from = last ? last.until : 0, until = addDays(weekStart(week), 7), x = { weeks: {} };
      (await getDocsFromServer(query(collection(db, "weeks"), where("week", "==", week)))).forEach(d => x.weeks[d.id] = plainWeek(d.data()));
      for (const n of KEPT) { x[n] = {}; (await between(n, from, until)).forEach(d => { if (moved(n, d)) x[n][d.id] = challenge(d.data()); }); }
      const p = { week, from, until, data: JSON.stringify(x) };
      if (new Blob([p.data]).size > PACK_MAX) return; // the separate records go on being used
      await setDoc(ref("archive", week), p); last = p;
    }
    h.packed = last?.week || ""; await cache.set("history_" + id, h);
  } finally { packing = false; }
}

// One stretch of studying pays for one study-together. Without this, a team could accept many at once
// and be paid for all of them. "Used" means the timer ran during that study-together. An earlier one only
// blocks the next if the whole team finished it (same test as rules.js), so a retry after a failed try counts.
const usedFor = (startMs, endMs, t) => startMs <= t.acceptedAtMs + START_WIN && endMs > t.acceptedAtMs;
const finishedBy = (s, t) => !s.given && s.startMs >= t.acceptedAtMs - MAX_MIN * 60000 && s.startMs <= t.acceptedAtMs + START_WIN
  && s.startMs + minAt(s, t.acceptedAtMs + START_WIN + t.minutes * 60000 + GRACE) * 60000 - Math.max(s.startMs, t.acceptedAtMs) >= t.minutes * 60000 - 60000;
function fairTogether(data) {
  const out = {}, finished = {};
  const list = Object.entries(data.together).sort(([a, x], [b, y]) => (x.acceptedAtMs || 0) - (y.acceptedAtMs || 0) || (a < b ? -1 : 1));
  for (const [id, t] of list) {
    if (t.status === "accepted" && t.acceptedAtMs) {
      const members = teamsAt(data, t.acceptedAtMs)[t.team]?.members || [], done = finished[t.team] ||= [];
      const studied = data.sessions.filter(s => !s.given && members.includes(s.uid));
      if (studied.some(s => usedFor(s.startMs, s.endMs, t) && done.some(x => usedFor(s.startMs, s.endMs, x)))) continue;
      if (members.every(u => studied.some(s => s.uid === u && finishedBy(s, t)))) done.push(t);
    }
    out[id] = t;
  }
  return out;
}
// False while a teammate's timer still belongs to the last study-together: a new one wouldn't count.
export function canStartTogether(team) {
  if (!latest) return false;
  const running = (latest.teams[team]?.members || []).map(u => latest.active[u]).filter(Boolean);
  return !Object.values(latest.together).some(t => t.team === team && t.status === "accepted" && running.some(a => usedFor(a.startMs, Infinity, t)));
}

function timer(x) {
  const pausedAtMs = ms(x.pausedAt), base = x.pausedMs || 0;
  return { startMs: ms(x.start), subject: x.subject, mode: x.mode, hidden: !!x.hidden, switchedOff: !!x.hidden && x.subject === PRIVATE, pending: !!x.pending, pausedAtMs, pausedBase: base,
    get pausedMs() { return base + (pausedAtMs ? Math.max(0, now() - pausedAtMs) : 0); } };
}
function build(raw, old, id, ready) {
  const data = { ready, users: raw.users, teams: raw.teams, oldTeams: raw.teams, meta: raw.meta, duels: { ...old.duels, ...raw.duels }, together: { ...old.together, ...raw.together }, flights: { ...old.flights, ...raw.flights }, sessions: [], bets: {}, buys: {}, active: {} };
  for (const [k, f] of Object.entries(raw.myflights)) data.flights["my_" + k] = f;
  const mine = { ...old.mine, ...raw.mine };
  for (const w of Object.values({ ...old.weeks, ...raw.weeks })) {
    // The ID must never change: the surprise bonus is worked out from it.
    // Cairo's clock decides the week, so an entry filed under the wrong one is ignored and never counts twice.
    for (const [k, s] of Object.entries(w.s)) if (weekKey(s.startMs) === w.week) data.sessions.push({ ...s, id: `${w.uid}_${k}`, uid: w.uid, savedMs: s.endMs, endMs: Math.min(s.endMs, s.startMs + MAX_MIN * 60000), subject: (w.uid === id && mine[w.week]?.[k]) || s.subject });
    for (const [k, b] of Object.entries(w.bets)) if (dayKey(b.createdAtMs) === k && weekKey(b.createdAtMs) === w.week) data.bets[`${w.uid}_${k}`] = { ...b, uid: w.uid };
    for (const [k, b] of Object.entries(w.buys)) data.buys[`${w.uid}_${k}`] = { ...b, uid: w.uid };
  }
  data.sessions = withFixes(data.sessions, raw.meta).sort((a, b) => b.startMs - a.startMs);
  data.teams = teamsAt(data, now()); // this week's; oldTeams are the ones the admin made
  for (const [u, x] of Object.entries(raw.others)) if (u !== id && x.start) data.active[u] = timer(x);
  if (raw.own?.start) {
    data.active[id] = timer(raw.own);
    if (raw.own.subject === PRIVATE) data.active[id].subject = realSubject(data.active[id].startMs) || PRIVATE;
  }
  data.together = fairTogether(data);
  if (ready || !latest?.ready) latest = data;
  return data;
}

/* ---------- the timer ---------- */
const realSubject = startMs => { const [k, ...s] = (store("sc_real") || "").split("|"); return Number(k) === startMs ? s.join("|") : ""; };
const own = () => latest?.active[uid()];
const hiding = () => !!latest?.users[uid()]?.hidden;

export async function start(subject, mode) {
  startedAt = Date.now();
  try { await setDoc(ref("active", uid()), { start: serverTimestamp(), subject, mode, pausedAt: null, pausedMs: 0, hidden: hiding() }); }
  catch { startedAt = 0; throw fail("Couldn't start. Check your internet."); }
}
export async function pause() {
  try { await updateDoc(ref("active", uid()), { pausedAt: serverTimestamp() }); } catch { throw fail(`Couldn't start your break. ${offline}`); }
}
export async function resume() {
  const a = own(); if (!a?.pausedAtMs) return;
  // The server refuses a break shorter than the real one, so add a moment for the trip there.
  for (const extra of [1000, 5000, 30000]) {
    try { return await updateDoc(ref("active", uid()), { pausedAt: null, pausedMs: Math.max(0, Math.round(a.pausedMs)) + extra }); }
    catch (e) { if (!denied(e)) break; }
  }
  throw fail(`Couldn't end your break. ${offline}`);
}
export const cancel = () => deleteDoc(ref("active", uid())).catch(() => { throw fail(`Couldn't cancel. ${offline}`); });

// Saves the session, never more than max minutes. Resolves to the minutes saved, or 0 if it was too short to keep, or null if it was already stopped.
export async function stop(max = MAX_MIN) {
  const id = uid();
  await waitForPendingWrites(db); // a tap right after Start or Resume: let that arrive first
  const a = own(); if (!a) return null;
  const snap = await getDoc(ref("active", id)).catch(() => { throw fail(`Couldn't save. ${offline}`); }), x = snap.data();
  if (!x) return null; // already stopped on another device
  const wk = weekKey(a.startMs), key = String(a.startMs), hide = hiding() || x.hidden || x.subject === PRIVATE;
  if (now() > addDays(startOfWeek(a.startMs), 7) + 4 * HOUR) { await cancel(); throw fail("That timer was from last week, so it couldn't be saved."); }
  const studied = () => Math.min(max, Math.floor((now() - a.startMs - a.pausedMs) / 60000));
  let minutes = studied();
  // If this phone's clock is a little ahead of the server, save a minute less. If it's far ahead, set it right.
  for (let tries = 0; tries < 8 && minutes >= 1; tries++, minutes--) {
    if (tries === 4) { await checkClock(); minutes = studied(); if (minutes < 1) break; }
    const b = writeBatch(db);
    b.set(ref("weeks", `${id}_${wk}`), { uid: id, week: wk, last: key, s: { [key]: { start: x.start, end: serverTimestamp(), minutes, subject: hide ? PRIVATE : x.subject, mode: x.mode } } }, { merge: true });
    if (hide && a.subject !== PRIVATE) b.set(ref("mine", `${id}_${wk}`), { uid: id, week: wk, subjects: { [key]: a.subject } }, { merge: true });
    b.delete(ref("active", id));
    try { await b.commit(); return minutes; } catch (e) { if (!denied(e)) break; }
  }
  if (minutes < 1) { await cancel(); return 0; }
  throw fail("Couldn't save. Check your internet and press Stop again.");
}

/* ---------- challenges and shop ---------- */
async function addToWeek(part, key, value) {
  const id = uid(), wk = weekKey(now());
  await setDoc(ref("weeks", `${id}_${wk}`), { uid: id, week: wk, last: key, [part]: { [key]: value } }, { merge: true });
}
const answer = (name, id, yes) => updateDoc(ref(name, id), yes ? { status: "accepted", acceptedAt: serverTimestamp() } : { status: "declined" })
  .catch(() => { throw fail(`Couldn't ${yes ? "accept" : "decline"}. ${offline}`); });
const invite = (name, x) => addDoc(collection(db, name), { ...x, from: uid(), status: "pending", createdAt: serverTimestamp() })
  .catch(() => { throw fail(`Couldn't send the challenge. ${offline}`); });
const withdraw = (name, id) => deleteDoc(ref(name, id)).catch(() => { throw fail(`Couldn't take it back. ${offline}`); });

export const buyItem = (item, cost) => addToWeek("buys", "b" + Math.round(now()), { item, cost, at: serverTimestamp() })
  .catch(() => { throw fail("That didn't go through. Try again."); });
// Someone who hides their studying books where only they can read it.
export async function bookFlight(city, seat, day) {
  try { await setDoc(ref(hiding() ? "myflights" : "flights", `${uid()}_${day}`), { uid: uid(), city, seat, day, createdAt: serverTimestamp() }); }
  catch (e) { throw fail(denied(e) ? "That flight can't be booked now." : `Couldn't book. ${offline}`); }
}
export async function cancelFlight(id) {
  try { await deleteDoc(id.startsWith("my_") ? ref("myflights", id.slice(3)) : ref("flights", id)); }
  catch (e) { throw fail(denied(e) ? "Too late to turn back: that only works on the day you took off." : `Couldn't cancel. ${offline}`); }
}
// hours: how long it lasts, kept in its ID (core/rules.js, duelId).
export const sendDuel = (to, stake, hours) => setDoc(ref("duels", duelId(hours, doc(collection(db, "duels")).id)), { to, stake, from: uid(), status: "pending", createdAt: serverTimestamp() })
  .catch(() => { throw fail(`Couldn't send the challenge. ${offline}`); });
export const answerDuel = (id, yes) => answer("duels", id, yes);
export const withdrawDuel = id => withdraw("duels", id);
// A sender whose switch is already on saw the warning on the form, so sending is their yes.
export function sendTogether(team, minutes, stake) {
  const r = doc(collection(db, "together"));
  if (hiding()) agreeTogether(r.id);
  return setDoc(r, { team, minutes, stake, from: uid(), status: "pending", createdAt: serverTimestamp() })
    .catch(() => { throw fail(`Couldn't send the challenge. ${offline}`); });
}
export const withdrawTogether = id => withdraw("together", id);
export const answerTogether = (id, yes) => answer("together", id, yes);
// Teammates have to see each other's timers in a study-together session, so a hidden timer
// becomes visible for it. The subject stays private. Only call this once its owner has agreed (D-32) on this
// device: sent the invite with the switch already on, accepted it, or said yes when asked. In a team of three,
// two others can start one without them. Turning the switch on ends an earlier yes (forgetAgreement).
export const agreeTogether = id => store("sc_together", `${uid()}|${id}`);
export const agreedTogether = id => store("sc_together") === `${uid()}|${id}`;
const forgetAgreement = () => store("sc_together", "");
// Also when the switch was turned on from another device.
function noticeSwitch(me) {
  if (!me) return;
  const now = `${uid()}|${!!me.hidden}`;
  if (me.hidden && store("sc_switch") === `${uid()}|false`) forgetAgreement();
  store("sc_switch", now);
}
export async function showTimer() {
  const a = own(); if (!a?.hidden || a.pending) return;
  store("sc_real", `${a.startMs}|${a.subject}`);
  await updateDoc(ref("active", uid()), { hidden: false, subject: PRIVATE });
}

/* ---------- profile ---------- */
export async function saveProfile(x, first) {
  try { await updateDoc(ref("users", uid()), first ? { ...x, onboardedAt: serverTimestamp() } : x); }
  catch { throw fail(`Couldn't save. ${offline}`); }
}
// The switch is on but my running timer can be seen, and nobody agreed to that: a device that hadn't heard
// about the switch started it (it was offline or behind). Hide it. Every agreed showing writes "Private"
// into the timer (showTimer), so this never undoes a yes.
let switching = false;
function keepHidden(raw, id) {
  const a = raw.own;
  if (!switching && raw.users[id]?.hidden) hideFlights(raw.flights, id);
  if (switching || !raw.users[id]?.hidden || !a || a.pending || a.hidden || a.subject === PRIVATE) return;
  updateDoc(ref("active", id), { hidden: true }).catch(() => {});
}
// A flight that hasn't landed goes with its owner into "myflights", which only they can read. The database allows
// this only for the very same booking. A device that hadn't heard about the switch does it as soon as it has.
// After a week it stays where it is: friends' devices have kept it by then.
const openFlights = (flights, id) => { const f = Object.values(flights || {}).filter(f => f.uid === id && !f.hidden && now() < f.createdAtMs + 7 * DAY); return f.length && latest?.ready ? f.filter(f => compute(latest, now()).trips[id]?.current?.createdAtMs === f.createdAtMs) : []; };
async function openBookings(flights, id) {
  const docs = await Promise.all(openFlights(flights, id).map(f => getDoc(ref("flights", `${id}_${f.day}`))));
  return docs.filter(d => d.exists() && !d.metadata.hasPendingWrites);
}
const move = (b, docs) => docs.forEach(d => { b.set(ref("myflights", d.id), d.data()); b.delete(ref("flights", d.id)); });
let moving = false;
async function hideFlights(flights, id) {
  if (moving || !openFlights(flights, id).length) return;
  moving = true;
  try { const docs = await openBookings(flights, id); if (docs.length) { const b = writeBatch(db); move(b, docs); await b.commit(); } moving = false; }
  catch { setTimeout(() => { moving = false; }, 30000); } // offline or cancelled meanwhile: a later change tries again
}
// inTogether = a study-together is running. Switching on then must hide for real, on every device, until a new yes:
// "Private" in a hidden running timer marks that, so no page shows it again by itself (switchedOff).
export async function setHidden(hidden, inTogether) {
  if (hidden) forgetAgreement();
  const a = own(), id = uid(), docs = hidden ? await openBookings(latest?.flights, id).catch(() => []) : [];
  if (!a && !docs.length) return saveProfile({ hidden });
  const off = hidden && inTogether;
  if (a && off && a.subject !== PRIVATE) store("sc_real", `${a.startMs}|${a.subject}`);
  // The switch, the running timer and an open flight change in one write, so none is ever seen without the others.
  const b = writeBatch(db);
  b.update(ref("users", id), { hidden });
  if (a) b.update(ref("active", id), off ? { hidden, subject: PRIVATE } : { hidden });
  move(b, docs);
  switching = true; // half-updated local copies must not set off keepHidden
  try { await b.commit(); }
  catch { // the timer was stopped, or the flight cancelled, on another device meanwhile
    await saveProfile({ hidden });
    if (a && docs.length) await updateDoc(ref("active", id), off ? { hidden, subject: PRIVATE } : { hidden }).catch(() => {});
  }
  finally { switching = false; }
  if (hidden) hideFlights(latest?.flights, id);
}

/* ---------- admin ---------- */
const adminDo = p => p.catch(() => { throw fail(`That didn't save. ${offline}`); });
export const getInvite = async () => (await adminDo(getDoc(ref("private", "invite")))).data()?.code || "";
export const setInvite = code => {
  code = String(code).trim();
  if (code.length < 8 || code.length > 40) throw fail("Use 8 to 40 characters for the code.");
  return adminDo(setDoc(ref("private", "invite"), { code }));
};
// No letters or numbers that look alike.
export function newCode() {
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", r = crypto.getRandomValues(new Uint32Array(12));
  return [...r].map((x, i) => (i && i % 4 === 0 ? "-" : "") + abc[x % abc.length]).join("");
}
// Before the teams or the quest change, how they were is written down: finished weeks are worked out from that.
const before = () => latest ? remember(latest, now()) : {};
export function removeMember(id) {
  const b = writeBatch(db), teams = latest?.oldTeams || {};
  b.set(ref("meta", "settings"), { ...before(), gone: { [id]: Math.round(now()) }, came: { [id]: latest?.users[id]?.createdAtMs || 0 } }, { merge: true });
  b.set(ref("banned", id), { at: serverTimestamp() });
  b.delete(ref("members", id)); b.delete(ref("users", id)); b.delete(ref("active", id));
  for (const [t, x] of Object.entries(teams)) if ((x.members || []).includes(id)) b.update(ref("teams", t), { members: x.members.filter(m => m !== id) });
  return adminDo(b.commit());
}
export const addTeam = name => adminDo(addDoc(collection(db, "teams"), { name, members: [] }));
export const renameTeam = (id, name) => adminDo(updateDoc(ref("teams", id), { name }));
export const deleteTeam = id => {
  const b = writeBatch(db); b.set(ref("meta", "settings"), before(), { merge: true }); b.delete(ref("teams", id));
  return adminDo(b.commit());
};
export const endTimer = id => adminDo(deleteDoc(ref("active", id)));
export const setKoPoints = koPoints => adminDo(setDoc(ref("meta", "settings"), { ...before(), koPoints }, { merge: true }));
// Takes points off someone for one session (rules.js, cutsOf). It adds a line of its own: the session itself is never changed.
export const cutPoints = (id, pts, at) => adminDo(setDoc(ref("meta", "settings"), { cuts: { ["c" + Math.round(now())]: { uid: id, pts, at, made: Math.round(now()) } } }, { merge: true }));
// Adds a line with what changed, so everything from before keeps the numbers it began with (rules.js, ruleAt).
export const setRules = x => { const from = Math.round(now()); return adminDo(setDoc(ref("meta", "settings"), { rules: { ["r" + from]: { ...x, from } } }, { merge: true })); };
// The other corrections work the same way: points given for a day, and minutes added to a session or taken off it (rules.js, givesOf and fixesOf).
export const givePoints = (id, pts, at) => adminDo(setDoc(ref("meta", "settings"), { gives: { ["g" + Math.round(now())]: { uid: id, pts, at, made: Math.round(now()) } } }, { merge: true }));
export const fixMinutes = (id, min, at) => adminDo(setDoc(ref("meta", "settings"), { fixes: { ["f" + Math.round(now())]: { uid: id, min, at, made: Math.round(now()) } } }, { merge: true }));
// Hours for a day: given, or taken off (min below zero), also when there is no session that day (timesOf).
export const giveTime = (id, min, at) => adminDo(setDoc(ref("meta", "settings"), { times: { ["t" + Math.round(now())]: { uid: id, min, at, made: Math.round(now()) } } }, { merge: true }));
export const undoCorrection = (kind, id) => adminDo(updateDoc(ref("meta", "settings"), { [`${kind}.${id}`]: deleteField() })); // kind: cuts, gives, fixes or times
export const setQuestHours = questHours => adminDo(setDoc(ref("meta", "settings"), { ...before(), questHours }, { merge: true }));
// groups = { teamId or "new…": { name, members } }. reset also restarts team scores from now.
export function saveTeams(groups, reset) {
  const b = writeBatch(db);
  for (const [id, t] of Object.entries(groups)) id.startsWith("new") ? b.set(doc(collection(db, "teams")), t) : b.update(ref("teams", id), { members: t.members });
  b.set(ref("meta", "settings"), { ...before(), ...(reset ? { seasonStart: serverTimestamp() } : {}) }, { merge: true });
  return adminDo(b.commit());
}
