// Study Clash points engine. Pure functions on plain data: no database and no page code,
// so it runs the same in the phone page, the desktop page and the tests.
//
// data = {
//   users:    { uid: { name, username } },
//   teams:    { id: { name, members: [uid] } },
//   sessions: [{ id, uid, startMs, endMs?, minutes, mode?, subject? }],   // minutes = study time, breaks left out
//   active:   { uid: { startMs, pausedMs? } },
//   duels:    { id: { from, to, stake, status, createdAtMs, acceptedAtMs } },
//   bets:     { id: { uid, hours, stake, createdAtMs } },
//   together: { id: { team, from, minutes, stake, status, createdAtMs, acceptedAtMs } },
//   buys:     { id: { uid, item, cost, atMs } },
//   flights:  { id: { uid, city, seat, day, createdAtMs, hidden? } },    // city = place on the ROUTE; hidden = only the flyer's own device has it
//   oldTeams?: the teams the admin made, from before every week got its own pairs
//   meta:     { seasonStartMs?, questHours?,
//               past?: [{ until, teams: { id: [uid] }, quest, season }],   // how the teams and the quest were before each change
//               cuts?, gives?, fixes?, times?: the admin's corrections (cutsOf, givesOf, fixesOf, timesOf),
//               gone?: { uid: ms }, came?: { uid: ms } }                  // people who were removed, when, and when they had joined
// }
// Anything may be left out.

export const MAX_MIN = 180, DAY = 86400000, HOUR = 3600000;
export const QUEST_HOURS = 10, PTS_PER_HOUR = 10;
export const DUEL_STAKES = [5, 10, 15, 20, 25, 30], DUEL_SAVE_MS = 3600000;
export const START_WIN = 10 * 60000, GRACE = 5 * 60000;
export const COIN_MIN = 30, BOOST_X = 1.25, BOOST_MAX = 60;
export const COMEBACK_GAP = 20;
export const KO_QUALIFY = 150, KO_ENTRY = [150, 125, 100, 75, 50, 25], KO_HOUR = 18, KO_SIZE = 16;
export const SURPRISE_MIN = 45, RIVAL_DAYS = 7;
export const MEDALS = [["Bronze", 0], ["Silver", 20], ["Gold", 50], ["Platinum", 100], ["Diamond", 200]];
// Travel: the further a city is from the one before, the more study its ticket takes (ticketHours); the first one starts with 2 hours in it.
// Then study as long as the real flight takes, and win a duel to land. Going back to a city you have been to needs only the flight.
export const ROUTE = [["Cairo", "CAI", 30.04, 31.24], ["Alexandria", "ALX", 31.2, 29.92], ["Istanbul", "IST", 41.01, 28.98], ["Lisbon", "LIS", 38.72, -9.14], ["Kyoto", "KIX", 35.01, 135.77], ["New York", "JFK", 40.71, -74.01]];
export const WELCOME_MIN = 120, FLIGHT_WAIT_MS = 3 * 3600000, KO_WAIT_MS = 7 * 3600000, BET_WAIT_MS = 3600000; // flights: only for duels from before DUEL_FREE_FROM; the other two end at 1 AM, after 6 PM and midnight
// What a flight between two cities really takes: half an hour for take-off and landing, the rest at 850 km an hour.
export const flightMin = (a, b) => 5 * Math.round((30 + km(ROUTE[a], ROUTE[b]) / 850 * 60) / 5);
// Studying together: the length as it is saved (10 an hour, fixed in the database rules). What it is worth is togetherPay. Before the fair rules it was a bonus on top of a stake you picked.
export const togetherStake = min => Math.floor((min + 3) / 6), togetherBonus = min => Math.round(5 + min / 6);

/* ---------- Cairo time (every day and week boundary) ---------- */
const CAIRO = new Intl.DateTimeFormat("en-US", {
  timeZone: "Africa/Cairo", hourCycle: "h23",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit"
});
export function cairoParts(ms) {
  const p = {};
  for (const x of CAIRO.formatToParts(ms)) if (x.type !== "literal") p[x.type] = Number(x.value);
  return p;
}
const offsetAt = ms => {
  const p = cairoParts(ms);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
};
// The moment when a Cairo clock shows this date and hour. Days and months may overflow (day 0, day 32).
export function cairoMs(year, month, day, hour = 0, minute = 0) {
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  const a = wall - offsetAt(wall - 3 * HOUR);
  const b = wall - offsetAt(a);
  // When the clocks jump forward the wanted time does not exist: take the later moment.
  return offsetAt(b) === wall - b ? b : Math.max(a, b);
}
const pad = n => String(n).padStart(2, "0");
export const dayKey = ms => { const p = cairoParts(ms); return `${p.year}-${pad(p.month)}-${pad(p.day)}`; };
export const atHour = (ms, hour) => { const p = cairoParts(ms); return cairoMs(p.year, p.month, p.day, hour); };
export const startOfDay = ms => atHour(ms, 0);
export function addDays(ms, n) {
  const p = cairoParts(ms);
  return cairoMs(p.year, p.month, p.day + n, p.hour, p.minute) + p.second * 1000;
}
export function startOfWeek(ms) { // Sunday 00:00
  const p = cairoParts(ms);
  return cairoMs(p.year, p.month, p.day - new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay());
}
export function range(period, base) {
  if (period === "today") return [startOfDay(base), startOfDay(addDays(startOfDay(base), 1))];
  if (period === "week") return [startOfWeek(base), startOfWeek(addDays(startOfWeek(base), 7))];
  if (period === "month") { const p = cairoParts(base); return [cairoMs(p.year, p.month, 1), cairoMs(p.year, p.month + 1, 1)]; }
  return [null, null];
}
const nextDayKey = k => new Date(Date.parse(k + "T00:00:00Z") + DAY).toISOString().slice(0, 10);

// The fairer rules (D-68) count for everything that starts from this day on. What was finished before keeps its points.
export const FAIR_FROM = cairoMs(2026, 12, 23);
// From this Sunday on points start again at zero, with new teams of two: every week, or every 2 to 4 weeks if the admin says so.
export const WEEK_FROM = cairoMs(2026, 12, 27);
// From the same Sunday the balanced points count (D-104): the knockout pays most; bets, team study, long timers, streaks and the comeback pay less.
export const BALANCE_FROM = WEEK_FROM;
const balanced = ms => !(ms < BALANCE_FROM);
export const comebackX = ms => balanced(ms) ? 1.25 : 1.5;
// How many hours of study the ticket to a city takes: its distance from the city before, at so many kilometres for each hour (D-106).
export const ticketHours = (data, city, ms) => { const r = ruleAt(data, ms); return balanced(ms) ? Math.max(1, Math.round(km(ROUTE[city - 1], ROUTE[city]) / r.kmHour)) : r["t" + city]; };
// What a study together of so many minutes puts up and wins at that moment.
export const togetherPay = (data, min, ms) => balanced(ms) ? Math.max(1, Math.round(min * ruleAt(data, ms).togetherPts / 60)) : togetherStake(min);
// The stretch between two restarts: { from, to, weeks, n }, always from a Sunday to a Sunday. How long one lasts is what the admin's number said
// when it began, so a change waits for the next restart and never touches points people already have. Before WEEK_FROM it is simply the week.
const ROUNDS = new WeakMap(), PLAIN = {};
export function round(data, ms) {
  if (ms < WEEK_FROM) { const from = startOfWeek(ms); return { from, to: addDays(from, 7), weeks: 1, n: -1 }; }
  const src = data?.meta?.rules, key = src && typeof src === "object" ? src : PLAIN; let all = ROUNDS.get(key); if (!all) ROUNDS.set(key, all = []);
  while (!all.length || all[all.length - 1].to <= ms) { const from = all.length ? all[all.length - 1].to : WEEK_FROM, weeks = ruleAt(data, from).resetWeeks; all.push({ from, to: addDays(from, 7 * weeks), weeks, n: all.length }); }
  let i = all.length - 1; while (all[i].from > ms) i--;
  return all[i];
}
// "every Sunday", "every 2 weeks": what the admin's number says now.
export const restarts = (data, ms) => { const n = ruleAt(data, Math.max(ms, WEEK_FROM)).resetWeeks; return n === 1 ? "every Sunday" : `every ${n} weeks, on a Sunday`; };
// When the next pairs come: "on Sunday", or the date when that is further away.
export const nextTeams = (data, ms) => { const r = round(data, ms); return r.weeks === 1 ? "on Sunday" : "on " + new Date(r.to).toLocaleDateString("en-GB", { timeZone: "Africa/Cairo", weekday: "long", day: "numeric", month: "long" }); };
export const roundName = weeks => weeks === 1 ? "this week" : `these ${weeks} weeks`;
// Where the points of now begin; before WEEK_FROM everything counts together.
const freshFrom = (data, ms) => ms >= WEEK_FROM ? round(data, ms).from : 0;
// A duel begins the moment it is accepted. At any hour, for as long as whoever sent it chose (duelHours). It never runs past a restart (round): points and teams change then, so
// it ends on that Saturday at midnight at the latest, and none begins in that last hour. The result is final an hour after the end: a timer still
// running can be saved, anything saved later no longer counts. Duels accepted before DUEL_FREE_FROM keep the old times: 10 PM, final at 1 AM.
export const DUEL_FREE_FROM = cairoMs(2026, 12, 24, 12);
// Numbers the admin can change on the Admin page: [normal, lowest, highest, step]. meta/settings.rules holds one line per change:
// { from, and what changed }. Everything goes by the numbers of the moment it began, so a change never touches what is past or running.
// kmHour: how far one hour of study takes you. t1 to t5 were the hours for each ticket before BALANCE_FROM. Flight times aren't here: they are the real ones.
// longDay: study this many hours in one day and what you study after that pays double, for longMax hours at most.
export const SETTINGS = {
  duelOpen: [0, 0, 23, 1], duelClose: [0, 0, 23, 1], duelHours: [24, 1, 48, 1], // no longer on the Admin page (D-105), kept for duels from before
  duelMin: [30, 5, 180, 5],
  kmHour: [50, 5, 500, 5], longDay: [7, 4, 16, 1], longMax: [4, 1, 10, 1],
  t1: [50, 1, 500, 1], t2: [100, 1, 500, 1], t3: [100, 1, 500, 1], t4: [100, 1, 500, 1], t5: [100, 1, 500, 1],
  flightPts: [15, 0, 200, 1], resetWeeks: [2, 1, 4, 1],
  koPrize: [100, 0, 500, 1], koRound: [15, 0, 200, 1], masterPrize: [150, 0, 500, 1], questPts: [30, 0, 200, 1], togetherPts: [5, 1, 10, 1], streakMin: [30, 5, 180, 5], togetherMax: [2, 1, 10, 1],
  shield: [30, 1, 500, 1], booster: [50, 1, 500, 1], filmDays: [1, 1, 7, 1]
};
export const NORMAL = Object.freeze(Object.fromEntries(Object.entries(SETTINGS).map(([k, x]) => [k, x[0]])));
// The normal numbers from before BALANCE_FROM: what began then keeps them.
const OLD_NORMAL = Object.freeze({ ...NORMAL, resetWeeks: 1, koPrize: 20, koRound: 0, masterPrize: 50, togetherPts: 10 });
export const settingOk = (k, v) => { const x = SETTINGS[k]; return !!x && Number.isInteger(v) && v >= x[1] && v <= x[2] && v % x[3] === 0; };
const RULE_LINES = new WeakMap();
export function ruleAt(data, ms) {
  const src = data?.meta?.rules, now = balanced(ms), base = now ? NORMAL : OLD_NORMAL; if (!src || typeof src !== "object") return base;
  let lines = RULE_LINES.get(src);
  if (!lines) {
    let r = {}; lines = Object.values(src).filter(x => x && x.from > 0).sort((a, b) => a.from - b.from)
      .map(x => { r = { ...r, ...Object.fromEntries(Object.entries(x).filter(([k, v]) => settingOk(k, v))) }; return { from: x.from, old: { ...OLD_NORMAL, ...r }, now: { ...NORMAL, ...r } }; });
    RULE_LINES.set(src, lines);
  }
  for (let i = lines.length - 1; i >= 0; i--) if (lines[i].from <= ms) return now ? lines[i].now : lines[i].old;
  return base;
}
export const times = n => n === 1 ? "Once" : n === 2 ? "Twice" : `${n} times`;
export const hourName = h => h === 0 ? "midnight" : h === 12 ? "noon" : `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
// Whoever sends a duel chooses how long it lasts, 1 to 24 hours (D-105). The choice is in the duel's own ID, "h8_...": it can't change afterwards,
// and the database rules didn't have to. A duel without it lasts as long as before.
export const DUEL_HOURS = [1, 24], DUEL_PICK_FROM = cairoMs(2026, 12, 25);
export const duelId = (hours, rest) => `h${hours}_${rest}`;
export const duelHours = (data, id, ms) => { const h = Number(/^h(\d{1,2})_/.exec(id || "")?.[1]); return h >= DUEL_HOURS[0] && h <= DUEL_HOURS[1] ? h : ruleAt(data, ms).duelHours; };
export const hoursText = h => `${h} hour${h === 1 ? "" : "s"}`;
// When a duel ends if it begins at that moment.
export const duelEnd = (data, id, from) => duelTimes(data, from, id).to;
// Why no duel can begin right now, or "".
export function duelsClosed(data, ms) {
  if (ms >= round(data, ms).to - HOUR) return "Points start again at midnight. You can start a new duel after that.";
  if (ms >= DUEL_PICK_FROM) return ""; // at any hour, whatever the admin had set before
  const { duelOpen: open, duelClose: close } = ruleAt(data, ms), h = cairoParts(ms).hour;
  return open === close || (open < close ? h >= open && h < close : h >= open || h < close) ? "" : `Duels open at ${hourName(open)}.`;
}
const duelTimes = (data, from, id) => {
  if (from >= DUEL_FREE_FROM) { const to = Math.min(from + duelHours(data, id, from) * HOUR, round(data, from).to); return { to, final: to + DUEL_SAVE_MS }; }
  const to = atHour(from, 22); return { to, final: from >= FAIR_FROM ? to + FLIGHT_WAIT_MS : to };
};
// An invite can be answered for a day.
export const duelInvited = (data, d, nowMs) => d.status === "pending" && !!d.createdAtMs && nowMs < d.createdAtMs + DAY && !duelsClosed(data, nowMs);

/* ---------- the weekly film ---------- */
// The film of the week that ended opens on Sunday at 1 AM, when the last duels and bets are final, and closes again when Sunday is over
// (or later, if the admin says so). Returns when that week began, or 0 while it is closed.
export function filmOpen(data, ms) { const ws = startOfWeek(ms); return ms >= atHour(ws, 1) && ms < addDays(ws, ruleAt(data, ms).filmDays) ? addDays(ws, -7) : 0; }

/* ---------- one session ---------- */
// Pomodoro: flat 10 an hour. Straight session: 10 an hour to 45 min, 11 to 90 min, 12 after that. A session from before BALANCE_FROM: 10, 12.5 and 15.
// So whoever shows points for a session has to pass its startMs.
export function ptsFor(s) {
  const m = s.minutes;
  if (s.mode === "pomo") return m / 6;
  const [mid, long] = balanced(s.startMs) ? [11, 12] : [12.5, 15];
  return Math.min(m, 45) / 6 + Math.max(0, Math.min(m, 90) - 45) * mid / 60 + Math.max(0, m - 90) * long / 60;
}
// +1 to 5 points on about 1 session in 5, worked out from the session's ID so every device agrees.
export function surpriseBonus(id) {
  let h = 2166136261;
  for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h = (h ^ (h >>> 16)) >>> 0;
  return h % 5 ? 0 : 1 + Math.floor(h / 5) % 5;
}

// What a session really gets: only a session of 45 minutes or more can bring a surprise.
export const surpriseFor = s => s.given ? 0 : s.startMs >= FAIR_FROM && s.minutes < SURPRISE_MIN ? 0 : surpriseBonus(s.id);

/* ---------- small helpers ---------- */
const endOf = s => s.endMs ?? s.startMs + s.minutes * 60000;
const teamOf = (data, uid, ms) => Object.entries((ms ? teamsAt(data, ms) : data.teams) || {}).find(([, t]) => (t.members || []).includes(uid));
const nameOf = (data, uid) => data.users?.[uid]?.name || data.users?.[uid]?.username || "Someone";
// The minutes of a session as they were known at a moment. The admin can correct them later (withFixes); what was final before that keeps the old number.
export const minAt = (s, ms) => s.was?.find(w => w.until > ms)?.minutes ?? s.minutes;
// Study minutes of a session between two moments. Minutes the admin added have no clock time of their own: they count with the session if it ended in time.
const counted = (s, from, to, asOf) => {
  const real = Math.floor((Math.min(endOf(s), to) - Math.max(s.startMs, from)) / 60000), m = minAt(s, asOf);
  return real <= 0 ? 0 : Math.min(m, real + (s.was && endOf(s) <= to ? Math.max(0, m - s.was[0].minutes) : 0));
};
const timed = data => ({ ...data, sessions: (data.sessions || []).filter(s => !s.given) });
const sessionsOf = (data, uid) => (data.sessions || []).filter(s => s.uid === uid);
const list = obj => Object.entries(obj || {}).map(([id, x]) => ({ ...x, id }));
// The teams, quest target and season as they were at a moment, so a shuffle or a new target never rewrites points already earned.
function setup(data, ms) {
  const p = (data.meta?.past || []).find(x => x.until > ms);
  if (ms >= WEEK_FROM) return { teams: pairs(data, ms), quest: (p ? p.quest : data.meta?.questHours) || QUEST_HOURS, season: 0, ko: (p ? p.ko : data.meta?.koPoints) || KO_QUALIFY };
  if (!p) return { teams: data.oldTeams || data.teams || {}, quest: data.meta?.questHours || QUEST_HOURS, season: data.meta?.seasonStartMs || 0, ko: data.meta?.koPoints || KO_QUALIFY };
  return { teams: Object.fromEntries(Object.entries(p.teams || {}).map(([id, members]) => [id, { members }])), quest: p.quest || QUEST_HOURS, season: p.season || 0, ko: p.ko || KO_QUALIFY };
}
/* The teams of two, from one restart to the next. Every device works out the same ones from the people and the date, so nobody has to press
   anything on Sunday. Everyone sits around a table and moves one place each time: a new teammate every time until you have had them all. With an odd number
   one team has three. Someone who joins in between is paired with the next one who does, so no finished pair is ever broken up. */
const hash = t => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const PAIRS = new WeakMap();
function pairs(data, ms) {
  const { from: ws, to: we, n: turn } = round(data, ms), gone = data.meta?.gone || {}, came = data.meta?.came || {}, users = data.users || {};
  const mark = ws + ":" + we + ":" + turn + ":" + Object.keys(users).length + ":" + Object.keys(gone).length; let keep = PAIRS.get(users); if (!keep) PAIRS.set(users, keep = {});
  const groups = keep[mark] ||= (() => {
    const all = [...Object.entries(users).map(([u, x]) => [u, x.createdAtMs || 0]), ...Object.entries(gone).filter(([u, at]) => at > ws && !users[u]).map(([u]) => [u, came[u] || 0])];
    const old = all.filter(x => x[1] < ws).map(x => x[0]).sort((a, b) => hash(a) - hash(b) || (a < b ? -1 : 1)), late = all.filter(x => x[1] >= ws && x[1] < we + HOUR).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)), out = [];
    if (old.length > 1) {
      const ring = old.length % 2 ? [...old, null] : old, n = ring.length - 1, r = turn % n; let single = null;
      for (let i = 0; i <= (n - 1) / 2; i++) { const two = i ? [ring[(r + i) % n], ring[(r - i + n) % n]] : [ring[n], ring[r]]; two.includes(null) ? single = two.find(x => x) : out.push(two); }
      if (single) out[r % out.length].push(single);
    } else if (old.length) late.unshift([old[0], 0]);
    for (let i = 0; i < late.length; i += 2) out.push(late.slice(i, i + 2).map(x => x[0]));
    const came0 = Object.fromEntries(all); return out.map(g => ({ id: [...g].sort().join("_"), who: g.map(u => [u, came0[u]]) }));
  })();
  return Object.fromEntries(groups.map(g => { const members = g.who.filter(([u, c]) => c <= ms && !(gone[u] <= ms)).map(x => x[0]), names = members.map(u => nameOf(data, u)); return [g.id, { name: names.length > 2 ? `${names[0]}, ${names[1]} and ${names[2]}` : names.join(" and "), members }]; }).filter(([, t]) => t.members.length));
}
export const teamsAt = (data, ms) => setup(data, ms).teams;
// Points needed for the knockout that starts at this moment. The admin can lower it until then.
export const koEntry = (data, ms) => setup(data, ms).ko;
// What to write down before the teams, quest or season change. Changes within ten minutes are one change, unless a session ended in between.
export function remember(data, nowMs) {
  const m = data.meta || {}, past = m.past || [], last = past[past.length - 1]?.until || 0, until = Math.round(nowMs);
  if (last && until - last < 10 * 60000 && startOfWeek(last) === startOfWeek(until) && koStart(last) === koStart(until) && !(data.sessions || []).some(s => endOf(s) > last)) return {};
  return { past: [...past, { until, teams: Object.fromEntries(Object.entries(data.oldTeams || data.teams || {}).map(([id, t]) => [id, t.members || []])), quest: m.questHours || QUEST_HOURS, season: m.seasonStartMs || 0, ko: m.koPoints || KO_QUALIFY }] };
}
// Team scores run from the last restart, or from the shuffle if there was one since.
const scoreFrom = (data, ms) => { const ws = round(data, ms).from, s = setup(data, ms).season; return s > ws && s <= ms ? s : ws; };
// Study minutes that fall between two moments. by: sessions saved after it don't count, so a flight's result can't change later.
// A duel or a flight counts only sessions started after it began: with a session that was already running, a break could carry earlier study into it.
const before = (s, from) => from >= FAIR_FROM && (s.given ? s.endMs : s.startMs) < from;
// asOf: corrections made after it don't count either. Hours the admin gave count for a flight, never for a duel (timed).
export const minutesIn = (data, uid, from, to, by = Infinity, asOf = by) => sessionsOf(data, uid).reduce((a, s) =>
  a + ((s.savedMs ?? endOf(s)) > by || before(s, from) ? 0 : counted(s, from, to, asOf)), 0);

/* ---------- knockout: Sunday 6 PM, up to 16 people with enough base points, 24-hour rounds ----------
   Any number from 2 to 16 works: the bracket is the next of 2, 4, 8 or 16, and the empty places go to the people with the most
   points, who skip the first round (never more than one). */
export function koStart(ms) {
  const sunday = startOfWeek(ms), t = atHour(sunday, KO_HOUR);
  return t <= ms ? t : atHour(addDays(sunday, -7), KO_HOUR);
}
// Base points only (no boosts or bonuses). Only the study before the round ends counts, and only when it is saved by 1 AM.
export function koPoints(data, uid, from, to, nowMs) {
  let p = 0; const fair = to >= FAIR_FROM, by = fair ? to + KO_WAIT_MS : to;
  for (const s of sessionsOf(data, uid)) if (s.startMs >= from && s.startMs < to && s.startMs <= nowMs && !(fair && (s.savedMs ?? endOf(s)) > by))
    p += ptsFor({ ...s, minutes: fair ? Math.min(minAt(s, by), Math.floor((to - s.startMs) / 60000)) : minAt(s, by) });
  // Points given or taken off after the round was final change nothing in it.
  for (const x of givesOf(data)) if (x.uid === uid && x.at >= from && x.at < to && x.made <= Math.min(nowMs, by)) p += x.pts;
  for (const x of cutsOf(data)) if (x.uid === uid && x.at >= from && x.at < to && x.made <= Math.min(nowMs, by)) p = Math.max(0, p - x.pts);
  const a = data.active?.[uid];
  if (a && a.startMs >= from && a.startMs < to && nowMs < by)
    p += ptsFor({ startMs: a.startMs, mode: a.mode, minutes: Math.min(MAX_MIN, Math.max(0, (Math.min(nowMs, to) - a.startMs - (a.pausedMs || 0)) / 60000)) });
  return p;
}
function seedOrder(size) {
  let o = [0];
  while (o.length < size) { const n = o.length * 2; o = o.flatMap(x => [x, n - 1 - x]); }
  return o;
}
export function knockout(data, start, nowMs) {
  const qFrom = atHour(addDays(start, -7), KO_HOUR), fair = start >= FAIR_FROM, need = koEntry(data, start);
  const people = [...Object.keys(data.users || {}), ...Object.entries(data.meta?.gone || {}).filter(([u, at]) => at > start && !data.users?.[u]).map(([u]) => u)].map(uid => ({ uid, q: koPoints(data, uid, qFrom, start, nowMs) }))
    .filter(p => p.q >= need - 1e-9)
    .sort((a, b) => b.q - a.q || (a.uid < b.uid ? -1 : 1))
    .slice(0, fair ? KO_SIZE : 8);
  const seed = Object.fromEntries(people.map((p, i) => [p.uid, i]));
  const T = { start, qFrom, people, seed, rounds: [], champ: null, end: start, need, final: start };
  if (people.length < 2) return T;
  let size = 1; while (size < people.length) size *= 2;
  // null is a bye, undefined is a player not decided yet
  let slots = seedOrder(size).map(i => people[i] ? people[i].uid : null);
  for (let r = 0; slots.length > 1; r++) {
    const from = start + r * DAY, to = from + DAY, matches = [], next = [];
    for (let i = 0; i < slots.length; i += 2) {
      const a = slots[i], b = slots[i + 1], m = { a, b, from, to, pa: 0, pb: 0, win: undefined, bye: false, live: false };
      if (a === null || b === null) { m.bye = true; m.win = a === null ? b : a; }
      else if (a !== undefined && b !== undefined && nowMs >= from) {
        m.pa = koPoints(data, a, from, to, nowMs); m.pb = koPoints(data, b, from, to, nowMs); m.live = nowMs < to;
        if (nowMs >= to) m.win = m.pa > m.pb ? a : m.pb > m.pa ? b : seed[a] < seed[b] ? a : b;
      }
      matches.push(m); next.push(m.win);
    }
    T.rounds.push(matches); slots = next; T.end = to;
  }
  // The champion is final at 1 AM, 7 hours after the last round.
  T.final = fair ? T.end + KO_WAIT_MS : T.end;
  T.champ = nowMs >= T.final ? slots[0] : null; T.leader = nowMs >= T.end ? slots[0] : null;
  return T;
}
/* The Master final: the two people with the most knockout wins of a calendar month meet once, on the Friday after its last knockout,
   6 PM to 6 PM. With equal wins, more finals reached goes first, then more plain study points in that month. */
export function masterFinal(data, knockouts, year, month, nowMs) {
  const from = cairoMs(year, month, 1), to = cairoMs(year, month + 1, 1);
  const starts = []; for (let t = koStart(to - 1); t >= from; t = atHour(addDays(t, -7), KO_HOUR)) starts.unshift(t);
  const last = starts[starts.length - 1]; if (!last || last < FAIR_FROM) return null;
  const wins = {}, finals = {};
  for (const t of starts) { const k = knockouts[t]; if (!k?.champ) continue; wins[k.champ] = (wins[k.champ] || 0) + 1; for (const m of k.rounds[k.rounds.length - 1]) for (const u of [m.a, m.b]) if (u) finals[u] = (finals[u] || 0) + 1; }
  const study = u => koPoints(data, u, from, to, nowMs);
  const board = Object.keys(finals).map(uid => ({ uid, wins: wins[uid] || 0, finals: finals[uid], study: study(uid) })).sort((a, b) => b.wins - a.wins || b.finals - a.finals || b.study - a.study || (a.uid < b.uid ? -1 : 1));
  const begin = atHour(addDays(last, 5), KO_HOUR), end = atHour(addDays(last, 6), KO_HOUR), M = { key: `${year}-${pad(month)}`, board, from: begin, to: end, final: end + 7 * HOUR, a: null, b: null, pa: 0, pb: 0, champ: null };
  if (nowMs < begin || board.length < 2) return M;
  M.a = board[0].uid; M.b = board[1].uid; M.pa = koPoints(data, M.a, begin, end, nowMs); M.pb = koPoints(data, M.b, begin, end, nowMs);
  if (nowMs >= M.final) M.champ = M.pb > M.pa ? M.b : M.a; // a tie goes to the one with more wins
  return M;
}
// How many people would be in the next knockout, for each number of points the admin can choose.
export function koCounts(data, nowMs) {
  const next = atHour(addDays(koStart(nowMs), 7), KO_HOUR), q = Object.keys(data.users || {}).map(u => koPoints(data, u, addDays(next, -7), next, nowMs));
  return { next, need: koEntry(data, nowMs), counts: KO_ENTRY.map(n => [n, q.filter(x => x >= n - 1e-9).length]), most: Math.max(0, ...q) };
}
// The Master final to show now: last month's until a day after its result, then this month's.
export function masterNow(c) {
  const all = Object.values(c.masters).sort((a, b) => a.from - b.from), open = all.find(m => m.from <= c.nowMs + 7 * DAY && c.nowMs < m.final + DAY && m.board.length > 1);
  return open || all[all.length - 1] || null;
}
// The knockout has its own tab only while there is one to follow: from the draw on Sunday until a day after its result, and the same for the Master final.
export function koOpen(c) {
  const k = c.knockouts?.[koStart(c.nowMs)], m = masterNow(c), t = c.nowMs;
  return !!(k?.rounds.length && t < k.final + DAY) || !!(m?.a && t >= m.from && t < m.final + DAY);
}
export const lastMaster = c => Object.values(c.masters).filter(m => m.champ).sort((a, b) => b.from - a.from)[0] || null;
/* What the knockout has to tell you now, for the moments on both pages (core/reward.js). At most: you got enough points for the next one, and the
   last thing that happened to you in this one. A round counts from 1 AM after it, when nothing can change it any more; winning the final is the
   "knockout" bonus, not here. Only saved study counts for getting in. masters: compute().masters, for a lost Master final. */
export function koNews(data, uid, nowMs, masters = {}) {
  const out = [], start = koStart(nowMs), next = atHour(addDays(start, 7), KO_HOUR), need = koEntry(data, nowMs), saved = { ...data, active: {} };
  if (next >= FAIR_FROM && koPoints(saved, uid, start, next, nowMs) >= need - 1e-9) {
    const people = Object.keys(data.users || {}).map(u => [u, koPoints(saved, u, start, next, nowMs)]).filter(x => x[1] >= need - 1e-9).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, KO_SIZE).map(x => x[0]);
    if (people.includes(uid)) out.push({ why: "koin", id: "koin" + next, start: next, people });
  }
  const k = knockout(data, start, nowMs); let last = null;
  if (start >= FAIR_FROM) for (let r = 0; r < k.rounds.length; r++) {
    const m = k.rounds[r].find(m => m.a === uid || m.b === uid); if (!m || (!m.bye && (m.win === undefined || nowMs < m.to + 7 * HOUR))) break;
    const end = r === k.rounds.length - 1; if (m.bye) continue;
    if (m.win !== uid) { last = { why: end ? "kofinal" : "koout", id: `${end ? "kofinal" : "koout"}${start}`, k, at: r }; break; }
    last = end ? null : { why: "koround", id: `koround${start}.${r}`, k, at: r };
  }
  if (last) out.push(last);
  for (const m of Object.values(masters)) if (m.champ && m.champ !== uid && (m.a === uid || m.b === uid) && nowMs < m.final + 5 * DAY) out.push({ why: "masterlost", id: "masterlost" + m.key, m });
  return out;
}
// The bracket as names, for the wall in site/arena: rounds of { a, b, pa, pb, win: "a" | "b" }, and your place in each round you reached.
export function koBoard(k, uid, name) {
  const who = u => u ? name(u) : u, path = []; k.rounds.forEach((ms, r) => ms.forEach((m, j) => { if (m.a === uid) path[r] = j * 2; if (m.b === uid) path[r] = j * 2 + 1; }));
  return { board: k.rounds.map(ms => ms.map(m => ({ a: who(m.a), b: who(m.b), pa: Math.round(m.pa), pb: Math.round(m.pb), win: m.win === undefined || m.win === null ? null : m.win === m.a ? "a" : "b" }))), path };
}
// The same wall before the draw: everyone who has the points so far, side by side, best first. The real places come with the draw on Sunday.
export function koEntryBoard(people, uid, name) {
  let size = 8; while (size < people.length) size *= 2; const slots = Array.from({ length: size }, (_, i) => people[i]), board = []; for (let n = size / 2; n >= 1; n /= 2) board.push(Array.from({ length: n }, (_, j) => n === size / 2 ? { a: slots[j * 2] && name(slots[j * 2]), b: slots[j * 2 + 1] && name(slots[j * 2 + 1]) } : {}));
  return { board, path: [slots.indexOf(uid)] };
}
// Still playing in this week's knockout: those people don't duel, everyone else can.
export function inKnockout(data, uid, nowMs) {
  const k = knockout(data, koStart(nowMs), nowMs);
  return k.rounds.length > 0 && nowMs < k.end && uid in k.seed && !k.rounds.some(ms => ms.some(m => (m.a === uid || m.b === uid) && m.win !== undefined && m.win !== uid));
}

/* ---------- flights ---------- */
// A rival has to be someone who studies: at least one session in the 7 days before the booking.
export const studiedLately = (data, uid, ms) => sessionsOf(data, uid).some(s => endOf(s) <= ms && endOf(s) > ms - RIVAL_DAYS * DAY);
// The moment the flight's hours were full: the end of a session, or a correction by the admin. 0 while it is still in the air.
function arrival(data, f) {
  let m = 0; const steps = [];
  for (const s of sessionsOf(data, f.uid)) if (!before(s, f.from)) {
    let n = 0;
    for (const at of [endOf(s), ...(s.was || []).map(w => w.until)]) { const x = counted(s, f.from, Infinity, at); steps.push([at, x - n]); n = x; }
  }
  for (const [at, n] of steps.sort((a, b) => a[0] - b[0])) { m += n; if (m >= f.need) return at; }
  return 0;
}
// Minutes still missing for the ticket to the next new city. Hours beyond a ticket carry over to the one after it.
function ticket(data, t, uid, at) {
  const city = t.stamps.length + 1; if (city >= ROUTE.length) return { left: Infinity, need: 0, done: true };
  const need = ticketHours(data, city, at) * 60; return { left: Math.max(0, need - (minutesIn(data, uid, 0, at, Infinity, at) + WELCOME_MIN - t.spent)), need };
}
// Where someone is, what they are flying, and how far the next ticket is. seen: the furthest city on the route they have been to.
export function journey(data, c, uid) {
  const t = c.trips[uid] || { at: 0, spent: 0, stamps: [], flights: [], current: null }, k = ticket(data, t, uid, c.nowMs), seen = t.stamps.length;
  return { ...t, seen, city: ROUTE[t.at], next: ROUTE[seen + 1] || null, left: k.left, need: k.need, done: !!k.done, ready: !t.current && k.left <= 0 };
}
// Kilometres between two stops, over the ground.
export function km(a, b) {
  const r = Math.PI / 180, h = Math.sin((b[2] - a[2]) * r / 2) ** 2 + Math.cos(a[2] * r) * Math.cos(b[2] * r) * Math.sin((b[3] - a[3]) * r / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(h)));
}

// { uid, pts, at: the moment of the study it is about, made: when the admin did it }
export const cutsOf = data => list(data.meta?.cuts).filter(x => x.uid && x.pts > 0 && x.pts <= 1000 && x.at > 0 && x.made > 0);
// Points the admin gave, in the same shape. Kept apart from the cuts, so a page that was opened before this existed ignores them.
export const givesOf = data => list(data.meta?.gives).filter(x => x.uid && x.pts > 0 && x.pts <= GIVE_MAX && x.at > 0 && x.made > 0);
// Minutes the admin added to a session or took off it: { uid, at: the start of the session, min: -179 to 60, made }
export const fixesOf = data => list(data.meta?.fixes).filter(x => x.uid && Number.isInteger(x.min) && x.min && x.min <= FIX_MAX && x.min > -MAX_MIN && x.at > 0 && x.made > 0);
// Hours the admin gave for a day, or took off it (min below zero), with or without a session: { uid, at: a moment of that day, min, made }
export const timesOf = data => list(data.meta?.times).filter(x => x.uid && Number.isInteger(x.min) && x.min && Math.abs(x.min) <= TIME_MAX && x.at > 0 && x.made > 0);
export const GIVE_MAX = 100, FIX_MAX = 60, TIME_MAX = 600;
// The sessions with those corrections in them. What is saved never changes: "was" keeps the earlier minutes and until when they held.
// Given hours are a session of their own, marked "given", at the plain 10 points an hour. Hours taken off a day leave its last session first.
export function withFixes(sessions, meta) {
  const all = [...fixesOf({ meta }), ...timesOf({ meta }).map(x => ({ ...x, day: true }))].sort((a, b) => a.made - b.made || (a.id < b.id ? -1 : 1));
  if (!all.length) return sessions;
  const out = [...sessions], set = (i, minutes, made) => { const s = out[i]; if (s.minutes !== minutes || s.was) out[i] = { ...s, minutes, was: [...(s.was || []), { until: made, minutes: s.minutes }] }; };
  for (const x of all) {
    if (!x.day) { out.forEach((s, i) => { if (s.uid === x.uid && s.startMs === x.at && !s.given) set(i, Math.min(MAX_MIN, Math.max(1, s.minutes + x.min)), x.made); }); continue; }
    if (x.min > 0) { out.push({ id: "given_" + x.id, uid: x.uid, given: true, startMs: Math.max(startOfDay(x.at), x.at - x.min * 60000), endMs: x.at, savedMs: x.at, minutes: x.min, mode: "pomo", subject: "Given by the admin", was: [{ until: x.made, minutes: 0 }] }); continue; }
    let left = -x.min; const k = dayKey(x.at);
    for (const [i] of out.map((s, i) => [i, s]).filter(([, s]) => s.uid === x.uid && dayKey(s.startMs) === k).sort((a, b) => b[1].startMs - a[1].startMs)) {
      const n = Math.min(left, out[i].minutes); if (n > 0) { set(i, out[i].minutes - n, x.made); left -= n; }
    }
  }
  return out;
}
// Everything the admin corrected for someone (or for all), newest first: { id, kind: "cuts" | "gives" | "fixes" | "times", uid, n: with its sign, unit, at, made }
export const corrections = (data, uid, since = 0) => [
  ...timesOf(data).map(x => ({ ...x, kind: "times", n: x.min, unit: "minute" })), ...cutsOf(data).map(x => ({ ...x, kind: "cuts", n: -x.pts, unit: "point" })), ...givesOf(data).map(x => ({ ...x, kind: "gives", n: x.pts, unit: "point" })), ...fixesOf(data).map(x => ({ ...x, kind: "fixes", n: x.min, unit: "minute" }))
].filter(x => (!uid || x.uid === uid) && x.at >= since).sort((a, b) => b.made - a.made);

/* ---------- everything ---------- */
export function compute(data, nowMs) {
  const per = {}, ledger = {};
  const P = uid => per[uid] || (per[uid] = { days: {}, bonus: [] });
  // Every point gained or lost with the moment it happened, to answer "did they have it then?"
  const add = (uid, at, pts, k) => (ledger[uid] || (ledger[uid] = [])).push({ at, pts, k });
  const bonus = (uid, at, k, pts, why, id) => { P(uid).bonus.push({ k, pts, why, id }); add(uid, at, pts, k); };
  const asc = [...(data.sessions || [])].sort((a, b) => a.startMs - b.startMs), ran = timed(data);
  // Points the admin took off for a mistake, like a timer left on. They leave the day of that study, but only count as gone from the moment
  // they were taken: a bet or duel from before that keeps its stake.
  for (const x of cutsOf(data)) if (x.made <= nowMs) bonus(x.uid, x.made, dayKey(x.at), -x.pts, "cut", x.id);
  for (const x of givesOf(data)) if (x.made <= nowMs) bonus(x.uid, x.made, dayKey(x.at), x.pts, "gift", x.id);

  /* sessions, shop, comeback */
  const buys = list(data.buys).filter(b => b.atMs).sort((a, b) => a.atMs - b.atMs);
  const wallet = {}, buyOk = {}, teamWeek = {}, boosted = {};
  const W = u => wallet[u] || (wallet[u] = { min: 0, spent: 0, shields: [], boosters: [], fixed: [] });
  // A buy only counts if the coins were there when it was made, so a forged buy does nothing.
  const applyBuy = b => {
    const w = W(b.uid), c = Math.floor((w.min + w.fixed.reduce((a, s) => a + minAt(s, b.atMs) - s.minutes, 0)) / COIN_MIN) - w.spent, cost = ruleAt(data, b.atMs);
    if (b.item === "shield" && b.cost === cost.shield && c >= b.cost && !w.shields.some(x => !x.used)) { w.spent += b.cost; w.shields.push({ atMs: b.atMs, used: null }); buyOk[b.id] = true; }
    if (b.item === "booster" && b.cost === cost.booster && c >= b.cost && !w.boosters.some(x => !x.used || startOfWeek(x.atMs) === startOfWeek(b.atMs))) { w.spent += b.cost; w.boosters.push({ atMs: b.atMs, used: null }); buyOk[b.id] = true; }
  };
  // Comeback: the last team gets 1.25x (1.5x before BALANCE_FROM) while it is more than 20 points behind the team above it.
  const lastBehind = (ms, tid) => {
    const teams = teamsAt(data, ms), ids = Object.keys(teams).filter(t => (teams[t].members || []).length);
    if (ids.length < 2 || !ids.includes(tid)) return false;
    const tw = teamWeek[scoreFrom(data, ms)] || {}, each = t => ms >= FAIR_FROM ? teams[t].members.length : 1, pts = ids.map(t => [t, (tw[t] || 0) / each(t)]).sort((a, b) => a[1] - b[1]);
    return pts[0][0] === tid && pts[1][1] - pts[0][1] > COMEBACK_GAP;
  };
  let bi = 0;
  for (const s of asc) {
    while (bi < buys.length && buys[bi].atMs <= s.startMs) applyBuy(buys[bi++]);
    const w = W(s.uid), base = ptsFor(s), ws = scoreFrom(data, s.startMs), tm = teamOf({ teams: teamsAt(data, s.startMs) }, s.uid), tid = tm && tm[0];
    let extra = 0, kind = "";
    if (s.given) ; // plain hours: no booster is used up and no comeback bonus
    else if (tid && lastBehind(s.startMs, tid)) { extra = base * (comebackX(s.startMs) - 1); kind = "comeback"; }
    else {
      const bo = w.boosters.find(x => !x.used && x.atMs <= s.startMs);
      if (bo) { bo.used = s.id; extra = ptsFor({ ...s, minutes: Math.min(s.minutes, BOOST_MAX) }) * (BOOST_X - 1); kind = "booster"; }
    }
    if (kind) boosted[s.id] = { kind, extra };
    const d = P(s.uid).days, k = dayKey(s.startMs);
    const x = d[k] || (d[k] = { min: 0, pts: 0, streak: 0, boost: 0, longAt: 0, goal: ruleAt(data, startOfDay(s.startMs)).streakMin });
    x.min += s.minutes; x.pts += base + extra;
    if (x.min >= x.goal && !x.longAt) x.longAt = endOf(s);
    if (kind === "booster") x.boost += extra;
    w.min += s.minutes; if (s.was) w.fixed.push(s);
    add(s.uid, endOf(s), base + extra, k);
    const surprise = surpriseFor(s);
    if (surprise) bonus(s.uid, endOf(s), k, surprise, "surprise", s.id);
    // A long day (D-106): the part of this session past the day's first 7 hours counts double. It never counts for the knockout.
    if (balanced(s.startMs)) {
      const r = ruleAt(data, startOfDay(s.startMs)), lo = r.longDay * 60, over = Math.min(x.min, lo + r.longMax * 60) - Math.max(x.min - s.minutes, lo);
      if (over > 0) bonus(s.uid, endOf(s), k, base * over / s.minutes, "long", s.id);
    }
    if (tid) { const tw = teamWeek[ws] || (teamWeek[ws] = {}); tw[tid] = (tw[tid] || 0) + (s.was ? ptsFor({ ...s, minutes: s.was[0].minutes }) : base) + extra; } // without corrections, so nobody's comeback bonus changes afterwards
  }
  while (bi < buys.length) applyBuy(buys[bi++]);

  /* streaks: 30+ min a day. A shield bridges one missed day, used up the first time it is needed. */
  for (const uid in per) {
    let streak = 0, prev = null;
    const w = W(uid);
    for (const k of Object.keys(per[uid].days).sort()) {
      const x = per[uid].days[k];
      if (x.min < x.goal) continue;
      let cont = prev && nextDayKey(prev) === k;
      if (!cont && prev && nextDayKey(nextDayKey(prev)) === k) {
        const sh = w.shields.find(y => !y.used && dayKey(y.atMs) <= k);
        if (sh) { sh.used = nextDayKey(prev); cont = true; }
      }
      streak = cont ? streak + 1 : 1;
      prev = k; x.streak = streak;
      const extra = Math.min(streak - 1, 5) * (k >= dayKey(BALANCE_FROM) ? 1 : 2);
      if (extra) { x.pts += extra; add(uid, x.longAt, extra, k); }
    }
  }

  /* weekly team quest: every member reaches the target in the week, or nobody gets it */
  const quests = {}, first = asc.length ? asc[0].startMs : nowMs;
  for (let ws = startOfWeek(first); ws <= nowMs; ws = addDays(ws, 7)) {
    // Teams that changed during the week are looked at as they were until then: a quest they had finished stays paid, once a person a week.
    const we = addDays(ws, 7), given = new Set();
    for (const cut of [...(data.meta?.past || []).map(p => p.until).filter(u => u > ws && u < we && u <= nowMs), null]) {
      const { teams, quest, season } = setup(data, cut ? cut - 1 : Math.max(ws, Math.min(we - 1, nowMs)));
      const target = quest * 60, from = season > ws && season < we ? season : ws;
      for (const [tid, t] of Object.entries(teams)) {
        const members = t.members || [];
        if (members.length < 2) continue;
        let doneAt = 0, doneEnd = 0, all = true;
        const rows = members.map(m => {
          let sum = 0, hit = 0;
          for (const s of asc) if (s.uid === m && s.startMs >= from && s.startMs < we && (!cut || endOf(s) <= cut)) { sum += s.minutes; if (!hit && sum >= target) { hit = s.startMs; doneEnd = Math.max(doneEnd, endOf(s)); } }
          if (!hit) all = false; else doneAt = Math.max(doneAt, hit);
          return { uid: m, min: sum, hit };
        });
        const id = tid + "@" + ws + (cut ? "@" + cut : "");
        if (!cut || all) quests[id] = { rows, done: all, failed: !all && nowMs >= we, ws, we };
        if (all) for (const m of members) if (!given.has(m)) { given.add(m); bonus(m, doneEnd, dayKey(doneAt), ruleAt(data, doneEnd).questPts, "quest", id); }
      }
    }
  }

  /* knockout prize for the champion of each finished week */
  const knockouts = {};
  if (asc.length) for (let t = koStart(first); t <= nowMs; t = atHour(addDays(t, 7), KO_HOUR)) {
    const k = knockout(data, t, nowMs);
    knockouts[t] = k;
    // Every round won pays when it is final at 1 AM; the last one pays the prize. Skipping a round pays nothing.
    const each = ruleAt(data, t).koRound;
    if (each) k.rounds.slice(0, -1).forEach((ms, r) => { for (const m of ms) if (!m.bye && m.win && nowMs >= m.to + KO_WAIT_MS) bonus(m.win, m.to + KO_WAIT_MS, dayKey(m.to - 1), each, "kowin", "ko" + t + "." + r); });
    if (k.champ) bonus(k.champ, k.final, dayKey(k.end - 1), ruleAt(data, t).koPrize, "knockout", "ko" + t);
  }
  const masters = {};
  if (nowMs >= FAIR_FROM) for (let { year, month } = cairoParts(Math.max(first, FAIR_FROM)); cairoMs(year, month, 1) <= nowMs; month === 12 ? (year++, month = 1) : month++) {
    const m = masterFinal(data, knockouts, year, month, nowMs); if (!m) continue;
    masters[m.key] = m;
    if (m.champ) bonus(m.champ, m.final, dayKey(m.to - 1), ruleAt(data, m.from).masterPrize, "master", "master" + m.key);
  }

  /* flights: a booking only says who, where to and when. Ticket, flown hours, the landing duel and the stamp are worked out here, so none
     can be forged. Points come only from flights everybody can see, so they are the same on every device. */
  let trips = {};
  const booked = list(data.flights).filter(f => f.createdAtMs && f.createdAtMs <= nowMs && Number.isInteger(f.city)).sort((a, b) => a.createdAtMs - b.createdAtMs || (a.hidden ? 1 : 0) - (b.hidden ? 1 : 0) || a.id.localeCompare(b.id));
  const paid = new Set(), secret = new Set(booked.filter(f => f.hidden).map(f => f.uid));
  const down = (t, r, at) => { r.over = true; r.landedAt = at; t.at = r.city; t.current = null; t.free = at; };
  // Back to a city you know: you're there as soon as the hours are flown.
  const arrive = (t, uid, ms) => { const r = t?.current; if (!r) return; r.there = arrival(data, r); r.a = minutesIn(data, uid, r.from, ms); if (!r.fresh && r.there && r.there <= ms) down(t, r, r.there); };
  const takeOff = (T, f) => {
    const t = T[f.uid] ||= { at: 0, spent: 0, free: 0, stamps: [], flights: [], current: null }, at = f.createdAtMs, fresh = f.city === t.stamps.length + 1;
    arrive(t, f.uid, at);
    if (t.current || at < t.free || f.city === t.at || f.city < 0 || f.city > t.stamps.length + 1 || f.city >= ROUTE.length) return;
    if (fresh) { if (ticket(data, t, f.uid, at).left > 0) return; t.spent += ticketHours(data, f.city, at) * 60; }
    t.current = { ...f, from: at, start: t.at, need: flightMin(t.at, f.city), fresh, a: 0, there: 0, over: false, pts: 0, duel: "" }; t.flights.push(t.current);
  };
  // A new city: fly the hours, stop the timer, then win a duel that begins after that. Losing one costs only the duel.
  const landing = (T, uid, id, pay) => {
    const t = T[uid], r = t?.current, d = duelResults[id]; if (!r?.fresh || !d || d.from < r.from) return; arrive(t, uid, nowMs);
    const other = d.fromUid === uid ? d.toUid : d.fromUid; if (!r.there || r.there > d.from || !studiedLately(data, other, d.from)) return;
    const pts = ruleAt(data, r.from).flightPts; r.duel = d.over ? "" : id; if (!d.win || (d.win === "A") !== (d.fromUid === uid)) return;
    if (pay) { paid.add(r.id); bonus(uid, d.final, dayKey(d.from), pts, "flight", r.id); }
    r.pts = paid.has(r.id) ? pts : 0; r.rival = other; t.stamps.push({ city: ROUTE[r.city][0], at: d.to, id: r.id }); down(t, r, d.final);
  };

  /* duels, study together and bets, in the order their stakes were put up */
  const duelResults = {}, togetherResults = {}, betResults = {}, holds = [];
  const balanceAt = (uid, at) =>
    pointsAt(data, ledger[uid], at) - riding(data, holds, uid, at);
  // One challenge at a time (D-104): a duel and a study together never count the same study twice.
  const busy = (uid, at) => at >= BALANCE_FROM && Object.values(duelResults).some(r => at < r.to && (r.fromUid === uid || r.toUid === uid));
  // Minutes taken off later, from them or a teammate (the quest), must not undo a stake they could cover when they put it up.
  const lowered = asc.filter(s => s.was && s.minutes < Math.max(...s.was.map(w => w.minutes)));
  const later = (uid, at) => lowered.some(s => endOf(s) <= at && s.was.at(-1).until > at && (s.uid === uid || (teamOf(data, uid, at)?.[1].members || []).includes(s.uid)));
  const covers = (uid, stake, at) => balanceAt(uid, at) >= stake - 1e-9 || later(uid, at);
  const staked = [
    ...list(data.duels).filter(d => d.status === "accepted" && d.acceptedAtMs && d.kind !== "team").map(x => ({ type: "duel", at: x.acceptedAtMs, x })),
    ...list(data.together).filter(t => t.status === "accepted" && t.acceptedAtMs).map(x => ({ type: "together", at: x.acceptedAtMs, x })),
    ...list(data.bets).filter(b => b.createdAtMs && !balanced(b.createdAtMs)).map(x => ({ type: "bet", at: x.createdAtMs, x })),
    ...booked.filter(f => !f.hidden).map(x => ({ type: "flight", at: x.createdAtMs, x }))
  ].sort((a, b) => a.at - b.at || a.x.id.localeCompare(b.x.id));

  for (const { type, at, x } of staked) {
    if (at > nowMs) continue;
    if (type === "duel") {
      // One at a time.
      const from = at, { to, final } = duelTimes(data, from, x.id);
      if (from >= DUEL_FREE_FROM ? duelsClosed(data, from) && duelsClosed(data, from - 60000) : from >= atHour(from, 21) || (x.createdAtMs && dayKey(x.createdAtMs) !== dayKey(from))) continue;
      if (!DUEL_STAKES.includes(x.stake) || x.from === x.to) continue;
      if (Object.values(duelResults).some(r => from < r.to && [r.fromUid, r.toUid].some(u => u === x.from || u === x.to))) continue;
      if (busy(x.from, from) || busy(x.to, from) || !covers(x.from, x.stake, from) || !covers(x.to, x.stake, from)) continue;
      const by = final > to ? final : Infinity, a = minutesIn(ran, x.from, from, to, by), b = minutesIn(ran, x.to, from, to, by);
      const over = nowMs >= final, win = over && (from < FAIR_FROM || Math.max(a, b) >= ruleAt(data, from).duelMin) ? (a > b ? "A" : b > a ? "B" : null) : null;
      duelResults[x.id] = { a, b, from, to, final, wait: nowMs >= to && !over, over, win, fromUid: x.from, toUid: x.to, stake: x.stake };
      for (const u of [x.from, x.to]) holds.push({ uid: u, from, to: final, stake: x.stake });
      if (win) {
        const winner = win === "A" ? x.from : x.to, loser = win === "A" ? x.to : x.from;
        bonus(winner, final, dayKey(from), x.stake, "duel", x.id);
        bonus(loser, final, dayKey(from), -x.stake, "loss", x.id);
      }
      landing(trips, x.from, x.id, true); landing(trips, x.to, x.id, true);
    } else if (type === "flight") {
      takeOff(trips, x);
    } else if (type === "together") {
      // Teammates start within 10 minutes of the accept and each study the full length.
      // The stake is the time you agree on, and only the first two you finish in a day pay.
      const fair = at >= FAIR_FROM; if (fair ? x.stake !== togetherStake(x.minutes) : ![5, 10, 20].includes(x.stake)) continue;
      const from = at, need = x.minutes, end = from + START_WIN + need * 60000 + GRACE;
      const members = teamsAt(data, from)[x.team]?.members || [];
      if (fair && members.some(u => togetherWon(togetherResults, u, from) >= ruleAt(data, from).togetherMax)) continue;
      if (members.some(u => busy(u, from))) continue;
      const stake = fair ? togetherPay(data, need, from) : x.stake, win = fair ? stake : togetherBonus(need) + stake;
      const paid = new Set(members.filter(u => covers(u, stake, from)));
      const inWin = st => st >= from - MAX_MIN * 60000 && st <= from + START_WIN;
      const after = s => s.startMs + minAt(s, end) * 60000 - Math.max(s.startMs, from);
      const rows = members.map(u => {
        const mine = asc.filter(s => s.uid === u && !s.given && inWin(s.startMs) && s.startMs <= nowMs);
        const done = mine.find(s => after(s) >= need * 60000 - 60000);
        const early = mine.find(s => s.startMs + minAt(s, end) * 60000 > from && after(s) < need * 60000 - 60000);
        const a = data.active?.[u], live = a && inWin(a.startMs);
        const state = done ? "done" : live ? "live" : early ? "quit" : nowMs > from + START_WIN ? "missed" : "waiting";
        return { uid: u, state, startMs: live ? Math.max(a.startMs, from) : 0, doneAt: done ? Math.max(done.startMs, from) + need * 60000 : 0 };
      });
      const failed = rows.some(r => r.state === "quit" || r.state === "missed") || (nowMs > end && !rows.every(r => r.state === "done"));
      const won = !failed && rows.length > 1 && rows.every(r => r.state === "done");
      const settled = won ? Math.max(...rows.map(r => r.doneAt)) : Math.min(end, nowMs);
      togetherResults[x.id] = { ...x, stake, rows, from, end, won, failed, win, over: won || failed };
      for (const u of paid) holds.push({ uid: u, from, to: won || failed ? settled : Infinity, stake });
      const k = dayKey(from);
      if (won) for (const u of members) bonus(u, settled, k, fair ? stake : togetherBonus(need) + (paid.has(u) ? stake : 0), "together", x.id);
      if (failed) for (const u of paid) bonus(u, settled, k, -stake, "loss", x.id);
    } else {
      // Bet on yourself, until BALANCE_FROM: only study after the bet on the same day counts. Later ones do nothing (D-106).
      const stake = x.stake;
      if (!(x.hours > 0) || x.stake !== x.hours * PTS_PER_HOUR || !covers(x.uid, stake, at)) continue;
      // Study ends at midnight, the result is final at 1 AM, so a session that runs past midnight can still be saved.
      const end = startOfDay(addDays(startOfDay(at), 1)), fair = at >= FAIR_FROM, final = fair ? end + BET_WAIT_MS : end;
      let m = 0, wonAt = 0;
      for (const s of asc) if (s.uid === x.uid && s.startMs >= at && s.startMs < end && s.startMs <= nowMs) {
        if (fair && (s.savedMs ?? endOf(s)) > final) continue;
        m += fair ? Math.min(minAt(s, final), Math.floor((end - s.startMs) / 60000)) : minAt(s, final);
        if (!wonAt && m >= x.hours * 60) wonAt = endOf(s);
      }
      const won = !!wonAt, over = nowMs >= final;
      const win = fair ? stake : stake * 2; // as much as you put up, no more
      betResults[x.id] = { ...x, stake, m, won, wonAt, over, end, final, wait: !won && !over && nowMs >= end, win };
      holds.push({ uid: x.uid, from: at, to: won ? wonAt : final, stake });
      if (won) bonus(x.uid, wonAt, dayKey(at), win, "bet", x.id);
      else if (over) bonus(x.uid, final, dayKey(at), -stake, "loss", x.id);
    }
  }
  // Your own page once more with your hidden flights in it: the same duels, stamps but no points.
  for (const u of secret) {
    const own = { ...trips }; delete own[u];
    const steps = [...booked.filter(f => f.uid === u).map(f => [f.createdAtMs, () => takeOff(own, f)]), ...Object.entries(duelResults).filter(([, r]) => r.fromUid === u || r.toUid === u).map(([id, r]) => [r.from, () => landing(own, u, id, false)])].sort((a, b) => a[0] - b[0]);
    for (const [, step] of steps) step();
    trips = own;
  }
  for (const u in trips) arrive(trips[u], u, nowMs);
  return { nowMs, per, ledger, holds, duelResults, betResults, togetherResults, quests, knockouts, masters, trips, wallet, buyOk, teamWeek, boosted, lastBehind };
}

/* ---------- reading a result ---------- */
export function totals(c, uid, fromMs, toMs) {
  const p = c.per[uid];
  if (!p) return { min: 0, pts: 0 };
  const from = fromMs == null ? "0000" : dayKey(fromMs);
  const to = toMs == null ? "9999" : dayKey(toMs - 1);
  let min = 0, pts = 0;
  for (const [k, d] of Object.entries(p.days)) if (k >= from && k <= to) { min += d.min; pts += d.pts; }
  for (const b of p.bonus) if (b.k >= from && b.k <= to) pts += b.pts;
  return { min, pts };
}
// A team's score, the average of its people: each day belongs to the team someone was on that day, so moving or removing them later takes nothing away.
export function teamTotals(data, c, tid, fromMs, toMs) {
  let min = 0, pts = 0; const seen = {}, who = new Set(teamsAt(data, Math.min(c.nowMs, toMs == null ? Infinity : toMs - 1))[tid]?.members || []);
  const on = (uid, k) => {
    const day = seen[k] ||= (() => { const noon = Date.parse(k + "T12:00:00Z"), at = ms => { const t = teamsAt(data, ms); return u => teamOf({ teams: t }, u)?.[0]; }; return [at(Math.min(c.nowMs, atHour(addDays(noon, 1), 0) - 1)), at(atHour(noon, 0))]; })();
    return (day[0](uid) || day[1](uid)) === tid;
  };
  const from = fromMs == null ? "0000" : dayKey(fromMs), to = toMs == null ? "9999" : dayKey(toMs - 1);
  for (const [uid, p] of Object.entries(c.per)) {
    for (const [k, d] of Object.entries(p.days)) if (k >= from && k <= to && on(uid, k)) { who.add(uid); min += d.min; pts += d.pts; }
    for (const b of p.bonus) if (b.k >= from && b.k <= to && on(uid, b.k)) pts += b.pts;
  }
  // Per person, so a team of three has no head start.
  const n = who.size || 1;
  return { min: min / n, pts: pts / n };
}
export function shop(c, uid) {
  const w = c.wallet[uid] || { min: 0, spent: 0, shields: [], boosters: [] };
  const ws = startOfWeek(c.nowMs);
  return {
    coins: Math.max(0, Math.floor(w.min / COIN_MIN) - w.spent),
    shield: w.shields.filter(x => !x.used).length,
    booster: w.boosters.filter(x => !x.used).length,
    boughtBoosterThisWeek: w.boosters.some(x => startOfWeek(x.atMs) === ws)
  };
}
export function currentStreak(c, uid) {
  const p = c.per[uid];
  if (!p) return 0;
  const [t, y, y2] = [0, -1, -2].map(n => p.days[dayKey(addDays(c.nowMs, n))]);
  // Missed yesterday but holding a shield: the streak is still alive until today ends.
  if (!t?.streak && !y?.streak && y2?.streak && shop(c, uid).shield) return y2.streak;
  return t?.streak || y?.streak || 0;
}
export function comebackNow(data, c, uid) {
  const tm = teamOf(data, uid, c.nowMs);
  return !!tm && c.lastBehind(c.nowMs, tm[0]);
}
// The points someone has at a moment: since the last restart only, and yesterday's duel still belongs to the day it began.
function pointsAt(data, entries, at) { const f = freshFrom(data, at), k = f && dayKey(f); return (entries || []).reduce((a, e) => a + (e.at <= at && (!f || e.k >= k) ? e.pts : 0), 0); }
function riding(data, holds, uid, at) { const f = freshFrom(data, at); return holds.reduce((a, h) => a + (h.uid === uid && h.from >= f && h.from <= at && h.to > at ? h.stake : 0), 0); }
// How many study-togethers someone has already won that day.
const togetherWon = (results, uid, ms) => Object.values(results).filter(r => r.won && dayKey(r.from) === dayKey(ms) && r.rows.some(x => x.uid === uid)).length;
// Points free to stake right now: what you have, less what is riding on open and sent challenges.
// ignoreId leaves out the invite being answered.
export function available(data, uid, nowMs, ignoreId, c = compute(data, nowMs)) {
  const have = pointsAt(data, c.ledger[uid], nowMs), held = riding(data, c.holds, uid, nowMs);
  const sent = [...list(data.duels).filter(d => duelInvited(data, d, nowMs)), ...list(data.together).filter(t => t.status === "pending" && t.createdAtMs && dayKey(t.createdAtMs) === dayKey(nowMs))]
    .filter(x => x.id !== ignoreId && x.from === uid)
    .reduce((a, x) => a + ("team" in x ? togetherPay(data, x.minutes, nowMs) : x.stake), 0);
  return have - held - sent;
}

/* ---------- may they? Each returns [ok, reason] ---------- */
const no = reason => [false, reason];
const YES = [true, ""];
// Is this duel waiting for an answer or running?
const openDuel = (data, c, d, nowMs) => d.kind !== "team" && (duelInvited(data, d, nowMs)
  || (c.duelResults[d.id] && !c.duelResults[d.id].over));

// Sending: canDuel(data, me, them, stake, now). Accepting: pass the invite's id too.
// Nobody is in a duel and in a study-together at the same time: the same study would count twice.
export const inTogether = (c, uid) => Object.values(c.togetherResults).some(t => !t.over && t.rows.some(r => r.uid === uid));
export const inDuel = (c, uid, nowMs) => Object.values(c.duelResults).some(r => !r.over && nowMs < r.to && (r.fromUid === uid || r.toUid === uid));
export function canDuel(data, me, other, stake, nowMs, acceptingId) {
  const c = compute(data, nowMs), them = nameOf(data, other);
  const invite = acceptingId ? data.duels?.[acceptingId] : null;
  const closed = duelsClosed(data, nowMs); if (closed) return no(closed);
  if (acceptingId && !(invite && duelInvited(data, invite, nowMs))) return no("That invite has expired.");
  if (me === other) return no("You can't duel yourself.");
  const mine = teamOf(data, me, nowMs), theirs = teamOf(data, other, nowMs);
  if (mine && theirs && mine[0] === theirs[0]) return no(`${them} is your teammate.`);
  if (!DUEL_STAKES.includes(stake)) return no("Pick a stake from 5 to 30 points.");
  // A duel begins with a new session on both sides, so study from before it never counts. A hidden timer is not given away here.
  if (data.active?.[me]) return no(`Stop your timer first. Then you can ${acceptingId ? "accept" : "start a duel"}.`);
  if (acceptingId && data.active?.[other] && !data.active[other].hidden) return no(`${them} is in a study session. You can accept when it's over.`);
  if (inKnockout(data, me, nowMs)) return no("You're still in the knockout. You can duel again when you're out or it ends.");
  if (inKnockout(data, other, nowMs)) return no(`${them} is still in the knockout. Pick someone else.`);
  if (inTogether(c, me)) return no("You're studying together with your team. You can duel when that's over.");
  if (inTogether(c, other)) return no(`${them} is studying together with their team. Try again when that's over.`);
  const others = list(data.duels).filter(d => d.id !== acceptingId && openDuel(data, c, d, nowMs));
  if (others.some(d => d.from === me || d.to === me)) return no("You've already got a duel going. One at a time.");
  // The person invited may hold several invites, but can only run one.
  if (others.some(d => d.status === "accepted" ? d.from === other || d.to === other : d.from === other)) return no(`${them} already has a duel going.`);
  const last = uid => list(data.duels).filter(d => c.duelResults[d.id] && (d.from === uid || d.to === uid)).sort((a, b) => b.acceptedAtMs - a.acceptedAtMs)[0];
  const between = d => d && ((d.from === me && d.to === other) || (d.from === other && d.to === me));
  if (between(last(me)) || between(last(other))) return no(`You duelled ${them} last time. Pick someone else.`);
  if (available(data, me, nowMs, acceptingId, c) < stake - 1e-9) return no(`You need ${stake} points for that stake.`);
  if (acceptingId && available(data, other, nowMs, acceptingId, c) < stake - 1e-9) return no(`${them} can't cover that stake any more.`);
  return YES;
}

// The long day (D-106): null until someone has studied enough today, then { min, from, to, pts }. live = minutes on a timer that is still running.
export function longDay(data, c, uid, ms, live = 0) {
  if (!balanced(ms)) return null;
  const r = ruleAt(data, startOfDay(ms)), k = dayKey(ms), min = (c.per[uid]?.days[k]?.min || 0) + live, from = r.longDay * 60, to = from + r.longMax * 60;
  return min < from ? null : { min, from, to, pts: (c.per[uid]?.bonus || []).filter(b => b.why === "long" && b.k === k).reduce((a, b) => a + b.pts, 0) };
}
// What one session earned on top because the day was long.
export const longFor = (c, uid, id) => (c.per[uid]?.bonus || []).find(b => b.why === "long" && b.id === id)?.pts || 0;

// invite = { minutes, stake } to send one, or { id, minutes, stake } to accept one.
export function canJoinTogether(data, me, invite, nowMs) {
  const c = compute(data, nowMs), team = teamOf(data, me, nowMs);
  if (!team || (team[1].members || []).length < 2) return no("You need a teammate for this.");
  if (invite.id) {
    const t = data.together?.[invite.id];
    if (!(t && t.status === "pending" && t.team === team[0] && dayKey(t.createdAtMs) === dayKey(nowMs))) return no("That invite has expired.");
    if (t.from === me) return no("A teammate has to accept it.");
  }
  if (!(invite.minutes >= 15 && invite.minutes <= MAX_MIN && invite.minutes % 15 === 0)) return no("Pick 15 to 180 minutes.");
  if (invite.stake !== togetherStake(invite.minutes)) return no("That invite has expired.");
  const dueller = team[1].members.find(u => inDuel(c, u, nowMs));
  if (dueller) return no(`${dueller === me ? "You're" : `${nameOf(data, dueller)} is`} in a duel. You can study together when it's over.`);
  const max = ruleAt(data, nowMs).togetherMax; if (team[1].members.some(u => togetherWon(c.togetherResults, u, nowMs) >= max)) return no(`${times(max)} a day is the most. You can study together again tomorrow.`);
  const busy = list(data.together).some(t => t.id !== invite.id && t.team === team[0]
    && ((t.status === "pending" && dayKey(t.createdAtMs) === dayKey(nowMs)) || (c.togetherResults[t.id] && !c.togetherResults[t.id].over)));
  if (busy) return no("Your team already has a session going.");
  const pay = togetherPay(data, invite.minutes, nowMs);
  if (available(data, me, nowMs, invite.id, c) < pay - 1e-9) return no(`You need ${pay} points for that. Study first, or pick a shorter time.`);
  return YES;
}

export function canFly(data, me, city, nowMs) {
  const c = compute(data, nowMs), j = journey(data, c, me);
  if (j.current) return no("You're already flying. One flight at a time.");
  if (city === j.at) return no("You're already there.");
  if (city > j.seen + 1 || !ROUTE[city]) return no("The cities open one after the other.");
  if (city > j.seen && !j.ready) return no("Your ticket isn't ready yet.");
  if (data.active?.[me]) return no("Finish the session you're in first. Then you can take off.");
  if (list(data.flights).some(f => f.uid === me && f.day === dayKey(nowMs))) return no("You already took off once today. Fly again tomorrow.");
  return YES;
}

/* ---------- desktop My stats ---------- */
// All-time hours per subject and the medal reached.
export function medals(data, uid) {
  const min = {};
  for (const s of sessionsOf(data, uid)) min[s.subject || "Other"] = (min[s.subject || "Other"] || 0) + s.minutes;
  return Object.entries(min).map(([subject, m]) => {
    const hours = m / 60, i = MEDALS.filter(t => hours >= t[1]).length - 1, next = MEDALS[i + 1];
    return { subject, hours, tier: MEDALS[i][0], next: next ? next[0] : null, toNext: next ? next[1] - hours : 0 };
  }).sort((a, b) => b.hours - a.hours);
}

// What you reached that is worth a moment: today's lamp in the streak, a round number of days, a new medal, last week won, everyone in a study together.
// The app remembers which ids it has shown.
export const STREAK_MARKS = [3, 7, 14, 30, 50, 100, 150, 200, 300, 365];
export function achievements(data, c, uid) {
  const out = [], today = dayKey(c.nowMs), days = c.per[uid]?.days[today]?.streak || 0;
  if (days) { const big = STREAK_MARKS.includes(days); out.push({ why: big ? "streak" : "lamp", id: `${big ? "streak" : "lamp"}:${today}`, days, need: ruleAt(data, c.nowMs).streakMin }); }
  for (const m of medals(data, uid)) if (m.tier !== "Bronze") { const i = MEDALS.findIndex(x => x[0] === m.tier); out.push({ why: "medal", id: `medal:${m.subject}:${m.tier}`, subject: m.subject, tier: m.tier, from: MEDALS[i - 1][0], hours: MEDALS[i][1], next: m.next, nextAt: MEDALS[i + 1]?.[1] }); }
  const we = startOfWeek(c.nowMs), ws = addDays(we, -7), mine = totals(c, uid, ws, we).pts;
  if (mine > 0 && Object.keys(c.per).length > 1 && Object.keys(c.per).every(u => totals(c, u, ws, we).pts <= mine)) out.push({ why: "week", id: `week:${dayKey(ws)}`, pts: Math.round(mine) });
  for (const id in c.togetherResults) { const r = c.togetherResults[id]; if (r && !r.over && r.rows.length > 1 && r.rows.some(x => x.uid === uid) && r.rows.every(x => x.state === "live")) out.push({ why: "join", id: `join:${id}` }); }
  return out;
}

export function records(data, c, uid) {
  const days = Object.entries(c.per[uid]?.days || {}), week = {};
  for (const [k, d] of days) {
    const sunday = new Date(Date.parse(k + "T00:00:00Z"));
    const w = sunday.getTime() - sunday.getUTCDay() * DAY;
    week[w] = (week[w] || 0) + d.min;
  }
  // A crown for every finished week won on points.
  let crowns = 0;
  const firstAt = Math.min(c.nowMs, ...(data.sessions || []).map(s => s.startMs));
  for (let ws = startOfWeek(firstAt); ws < startOfWeek(c.nowMs); ws = addDays(ws, 7)) {
    const we = addDays(ws, 7), mine = totals(c, uid, ws, we).pts;
    if (mine > 0 && Object.keys(c.per).every(u => totals(c, u, ws, we).pts <= mine)) crowns++;
  }
  return {
    longestSession: Math.max(0, ...sessionsOf(timed(data), uid).map(s => s.minutes)),
    biggestDay: Math.max(0, ...days.map(([, d]) => d.min)),   // minutes
    bestWeek: Math.max(0, ...Object.values(week)),            // minutes
    longestStreak: Math.max(0, ...days.map(([, d]) => d.streak)),
    crowns
  };
}

// The numbers in "Your week as a story", for the week that starts at weekStartMs.
export function weeklyStory(data, c, uid, weekStartMs) {
  const ws = startOfWeek(weekStartMs), we = addDays(ws, 7), lws = addDays(ws, -7);
  const dayStarts = [0, 1, 2, 3, 4, 5, 6].map(n => addDays(ws, n));
  const people = Object.keys(data.users || {}).map(id => {
    const now = totals(c, id, ws, we);
    return {
      uid: id, min: now.min, pts: now.pts, lastMin: totals(c, id, lws, ws).min,
      days: dayStarts.map(d => c.per[id]?.days[dayKey(d)]?.min || 0)
    };
  }).sort((a, b) => b.pts - a.pts);
  const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
  const groupDays = dayStarts.map((_, i) => sum(people, p => p.days[i]));
  const best = arr => arr.indexOf(Math.max(...arr));
  const me = people.find(p => p.uid === uid);
  const improved = [...people].sort((a, b) => (b.min - b.lastMin) - (a.min - a.lastMin))[0];
  const single = [...people].sort((a, b) => Math.max(...b.days) - Math.max(...a.days))[0];
  return {
    weekStart: ws,
    group: { min: sum(people, p => p.min), lastMin: sum(people, p => p.lastMin), days: groupDays, bestDay: best(groupDays) },
    mostImproved: improved && improved.min > improved.lastMin ? { uid: improved.uid, min: improved.min - improved.lastMin } : null,
    biggestSingleDay: single && single.min ? { uid: single.uid, min: Math.max(...single.days), day: best(single.days) } : null,
    me: me ? { min: me.min, pts: me.pts, bestDay: best(me.days), bestDayMin: Math.max(...me.days), rank: people.indexOf(me) + 1, of: people.length } : null,
    topThree: people.slice(0, 3).map(p => ({ uid: p.uid, pts: p.pts, min: p.min }))
  };
}
