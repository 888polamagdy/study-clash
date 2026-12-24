// Parts of the Admin page, the same on the laptop and the phone.

// Hours and points: give either for a day or take them off, with or without a session that day, or fix the minutes of one session. Every fix is a line of its own
// next to the study record, which is never changed, so "Undo" always brings back what was there.
import { SETTINGS, NORMAL, ROUTE, km, settingOk, ruleAt, BALANCE_FROM, round, corrections, GIVE_MAX, FIX_MAX, TIME_MAX, MAX_MIN, ptsFor, totals, startOfDay, addDays, startOfWeek } from "./rules.js";

const el = (tag, cls = "", text = "") => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
const field = (label, x, id) => { const l = el("label", "cutf"); x.id = id; l.append(el("span", "", label), x); return l; };
const pts = n => String(Math.round(n * 10) / 10), one = n => `${pts(n)} point${Math.round(n * 10) === 10 ? "" : "s"}`;
const hm = m => [m >= 60 ? `${Math.floor(m / 60)} h` : "", m % 60 || !m ? `${m % 60} min` : ""].filter(Boolean).join(" ");
const mins = n => `${n} minute${n === 1 ? "" : "s"}`;
const FIX = { // [in the list, the number's label, the button, done]
  time: ["Give hours", "Time to give", "Give hours"], untime: ["Take hours off", "Time to take off", "Take hours off"],
  give: ["Give points", "Points to give", "Give points"], cut: ["Take points off", "Points to take off", "Take points off"],
  add: ["Add minutes to one session", "Minutes to add", "Add minutes"], less: ["Take minutes off one session", "Minutes to take off", "Take minutes off"]
};
const HOURS = ["time", "untime"], ONE = ["add", "less"]; // the rest are points
export function createCuts({ box, S, D, calc, now, nameOf, day, ask, act, toast, main = "btn pri", plain = "btn" }) {
  const who = el("select"), what = el("select"), which = el("select"), num = el("input"), hrs = el("input"), go = el("button", main), note = el("p", "muted small"), form = el("form", "cutform"), list = el("div", "cutlist");
  for (const x of [num, hrs]) Object.assign(x, { type: "text", autocomplete: "off", maxLength: 6, placeholder: "0" }); hrs.inputMode = "numeric"; hrs.id = "cutHrs"; hrs.setAttribute("aria-label", "Hours"); go.type = "submit"; note.setAttribute("role", "status");
  const whichF = field("Which session", which, "cutWhich"), numF = field("", num, "cutPts"), two = el("div", "cuttime"), hU = el("span", "muted", "h"), mU = el("span", "muted", "min"); two.append(hrs, hU, num, mU); numF.append(two);
  form.append(field("Who", who, "cutWho"), field("What to do", what, "cutWhat"), whichF, numF, go);
  box.replaceChildren(el("p", "muted small", "Give someone hours or points, or take them off, for any day of this week or last week. Everything here can be undone."), form, note, list);

  const from = () => addDays(startOfWeek(now()), -7); // this week and last week
  const theirs = () => S.sessions.filter(s => s.uid === who.value && !s.given && s.startMs >= from()).sort((a, b) => b.startMs - a.startMs).slice(0, 20);
  // Hours and points are for a day: today counts from this moment, an earlier day from its noon.
  const dates = () => { const out = []; for (let d = startOfDay(now()); d >= from(); d = addDays(d, -1)) out.push(d); return out; };
  const date = d => day(d).split(",").slice(0, 2).join(","), noon = d => d === startOfDay(now()) ? Math.round(now()) : (d + addDays(d, 1)) / 2;
  // Never more than the person has on that day, so nobody goes below zero.
  const sum = d => totals(calc(), who.value, d, addDays(d, 1)), has = d => Math.max(0, Math.floor(sum(d).pts * 10) / 10);
  const most = (k, s, d) => k === "time" ? TIME_MAX : k === "untime" ? Math.min(TIME_MAX, sum(d).min) : k === "give" ? GIVE_MAX : k === "cut" ? has(d) : k === "add" ? Math.min(FIX_MAX, MAX_MIN - s.minutes) : s.minutes - 1;
  const typed = k => { const n = Number(num.value.trim().replace(",", ".")); return HOURS.includes(k) ? Number(hrs.value.trim()) * 60 + n : ONE.includes(k) ? n : Math.round(n * 10) / 10; };
  const options = (sel, rows) => { const key = JSON.stringify(rows); if (sel._key === key) return; const v = sel.value; sel._key = key; sel.replaceChildren(...rows.map(([k, t]) => { const o = el("option", "", t); o.value = k; return o; })); if (rows.some(r => r[0] === v)) sel.value = v; };
  const say = x => x.unit === "minute" ? hm(Math.abs(x.n)) : one(Math.abs(x.n));
  // What would change now: { k, d: the day, at } or { k, s: the session, at }, or null when there is nothing to pick. Points come off at that
  // day's last session, so they leave the knockout round it was in.
  const pick = () => { const k = what.value, d = Number(which.value); if (!ONE.includes(k)) return who.value && d ? { k, d, at: k === "cut" ? theirs().find(s => startOfDay(s.startMs) === d)?.startMs ?? noon(d) : noon(d) } : null; const s = theirs().find(x => x.id === which.value); return s ? { k, s, at: s.startMs } : null; };
  function tell() {
    const p = pick(), n = p ? typed(p.k) : 0, name = nameOf(who.value);
    if (!p) return note.textContent = `${name} has no sessions this week or last week. You can still give hours or points for a day.`;
    const now0 = p.d ? sum(p.d) : null;
    if (HOURS.includes(p.k)) {
      const top = most(p.k, null, p.d), ok = Number.isInteger(n) && n > 0 && n <= top, up = p.k === "time";
      return note.textContent = !ok ? (up ? `${name} has ${hm(now0.min)} on that day. Up to ${TIME_MAX / 60} hours at once.` : `${name} has ${hm(now0.min)} on that day${top ? ". That is the most you can take off" : ", so there is nothing to take off"}.`)
        : `${name} goes from ${hm(now0.min)} to ${hm(now0.min + (up ? n : -n))} on that day${up ? `, ${one(n / 6)} more` : ". The points for that time go too"}. Streak, coins, travel and the team follow. Duels don't change${up ? "" : " once they are over"}.`;
    }
    if (p.k === "give") return note.textContent = `Up to ${GIVE_MAX} points at once. They count for that day, for the team and for the knockout. Hours don't change.`;
    if (p.k === "cut") return note.textContent = `${name} has ${one(has(p.d))} on that day. Only points go down: hours, streak and coins stay.`;
    const top = most(p.k, p.s), to = p.s.minutes + (p.k === "add" ? n : -n);
    note.textContent = Number.isInteger(n) && n > 0 && n <= top
      ? `The session goes from ${p.s.minutes} to ${mins(to)}, about ${one(Math.abs(ptsFor({ ...p.s, minutes: to }) - ptsFor(p.s)))} ${p.k === "add" ? "more" : "less"}. Hours, streak, coins and travel follow. Duels and knockout rounds that are over stay as they are.`
      : top > 0 ? `That session is ${mins(p.s.minutes)}. You can ${p.k === "add" ? "add" : "take off"} up to ${top}.` : p.k === "add" ? `That session already has ${MAX_MIN} minutes, the most there can be.` : "That session is only 1 minute long.";
  }
  function draw() {
    options(who, Object.keys(S.users).sort((a, b) => nameOf(a).localeCompare(nameOf(b))).map(u => [u, nameOf(u)]));
    options(what, Object.entries(FIX).map(([k, x]) => [k, x[0]]));
    const k = what.value;
    options(which, !ONE.includes(k) ? dates().map((d, i) => [String(d), i ? date(d) : "Today"]) : theirs().map(s => [s.id, `${day(s.startMs)}, ${s.minutes} min`]));
    whichF.firstChild.textContent = ONE.includes(k) ? "Which session" : "Which day"; hrs.hidden = hU.hidden = mU.hidden = !HOURS.includes(k); if (hrs.hidden) num.removeAttribute("aria-label"); else num.setAttribute("aria-label", "Minutes"); numF.firstChild.textContent = FIX[k][1]; go.textContent = FIX[k][2]; num.inputMode = HOURS.includes(k) || ONE.includes(k) ? "numeric" : "decimal";
    const p = pick(); which.disabled = !which.options.length; num.disabled = hrs.disabled = go.disabled = !p || most(k, p.s, p.d) <= 0; tell();
    list.replaceChildren(...corrections(S).filter(x => S.users[x.uid]).slice(0, 8).map(x => {
      const row = el("div", "cutrow"), back = el("button", plain, "Undo"), t = el("div", "grow"), title = `${nameOf(x.uid)}, ${say(x)} ${x.n > 0 ? x.unit === "minute" ? "added" : "given" : "off"}`;
      t.append(el("b", "", title), el("small", "", `For ${x.kind === "fixes" ? day(x.at) : date(x.at)}`)); back.type = "button"; back.setAttribute("aria-label", `Undo: ${title}`);
      back.onclick = async () => { if (await ask(`Undo this? ${title}.`) && await act(D.undoCorrection(x.kind, x.id))) toast("Undone"); };
      row.append(t, back); return row;
    }));
  }
  who.onchange = which.onchange = draw; num.oninput = hrs.oninput = tell; what.onchange = () => { num.value = hrs.value = ""; draw(); };
  form.onsubmit = async e => {
    e.preventDefault();
    const p = pick(); if (!p) return;
    const { k, s, d, at } = p, uid = who.value, name = nameOf(uid), n = typed(k), long = HOURS.includes(k), time = long || ONE.includes(k), unit = long ? hm : time ? mins : one, top = most(k, s, d), on = d === startOfDay(now()) ? "today" : date(d || at);
    if (!(n > 0) || (time && !Number.isInteger(n))) return toast(long ? "Type whole hours and minutes." : time ? "Type a whole number of minutes." : "Type how many points.");
    if (n > top) return toast(long ? `${k === "time" ? "" : `${name} has ${hm(top)} on that day. `}Type ${hm(top)} or less.` : k === "cut" ? `${name} has ${one(top)} on that day. Type ${pts(top)} or less.` : `Type ${top} or less.`);
    const [q, did, run] = {
      add: [`Add ${unit(n)} to this session of ${name}?`, `${unit(n)} added for ${name}`, () => D.fixMinutes(uid, n, at)], less: [`Take ${unit(n)} off this session of ${name}?`, `${unit(n)} taken off ${name}`, () => D.fixMinutes(uid, -n, at)],
      time: [`Give ${unit(n)} of study to ${name} for ${on}?`, `${unit(n)} given to ${name}`, () => D.giveTime(uid, n, at)], untime: [`Take ${unit(n)} of study off ${name} for ${on}?`, `${unit(n)} taken off ${name}`, () => D.giveTime(uid, -n, at)],
      give: [`Give ${unit(n)} to ${name} for ${on}?`, `${unit(n)} given to ${name}`, () => D.givePoints(uid, n, at)], cut: [`Take ${unit(n)} off ${name} for ${on}?`, `${unit(n)} taken off ${name}`, () => D.cutPoints(uid, n, at)]
    }[k];
    if (!(await ask(q))) return;
    const fresh = s && S.sessions.find(x => x.id === s.id); if (s ? !fresh || n > most(k, fresh) : n > most(k, null, d)) return toast("Something changed in between. Look at it again."); // the data can move while the question is open
    go.disabled = true;
    if (await act(run())) { num.value = hrs.value = ""; toast(did); }
    draw();
  };
  return draw;
}

// A part of the Admin page: its title and what is set now. The rest shows when it is opened.
export function fold(title, ...x) { const d = el("details", "card fold"), s = el("summary"), v = el("small", "foldv"); s.append(el("h3", "", title), v); d.append(s, ...x); d.now = t => { if (v.textContent !== t) v.textContent = t; }; return d; }

// When a duel can begin, and how long it lasts.

// Every other number the admin can change. One form for each group, saved as one dated line (rules.js, SETTINGS).
// now: what the closed row says. say: one example in words, written again with every key. Each number: [key, question, explanation, choices].
const n1 = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const CITIES = ROUTE.slice(1).map((c, i) => [c[0], i + 1]);
const FILM = [[1, "Sunday only"], [2, "Sunday and Monday"], [3, "Until Tuesday night"], [4, "Until Wednesday night"], [5, "Until Thursday night"], [6, "Until Friday night"], [7, "The whole week"]];
const sunday = ms => new Date(ms).toLocaleDateString("en-GB", { timeZone: "Africa/Cairo", weekday: "long", day: "numeric", month: "long" });
const GROUPS = [
  { title: "Travel", now: r => `${r.kmHour} km for each hour of study`,
    note: "Tickets go by distance: the further a city is from the one before, the more study it takes. Change how far one hour of study takes someone. A smaller number makes travel harder.",
    say: r => `So the tickets take: ${CITIES.map(([name, i]) => { const d = km(ROUTE[i - 1], ROUTE[i]); return `${name} ${n1(Math.max(1, Math.round(d / r.kmHour)), "hour")} (${d.toLocaleString("en-US")} km)`; }).join(", ")}.`,
    foot: "Everyone gets the first 2 hours free. The flight itself always takes as long as the real one. Someone who is already in the air isn't affected.",
    rows: [["kmHour", "Kilometres for each hour of study", "In steps of 5."], ["flightPts", "Points for landing", "Given once for each city, with the stamp."]] },
  { title: "Points restart", now: r => r.resetWeeks === 1 ? "Every week" : `Every ${r.resetWeeks} weeks`,
    note: "Points, rankings and teams start again from zero on a Sunday at midnight. Hours, streaks, coins, stamps and medals always stay.",
    say: (r, S, ms) => { const to = round(S, ms).to; return `The next restart is ${sunday(to)}. After that: ${sunday(addDays(to, 7 * r.resetWeeks))}, then ${sunday(addDays(to, 14 * r.resetWeeks))}.`; },
    foot: "A change waits for the next restart, so nobody loses points halfway. The team quest, the knockout and the film stay weekly.",
    rows: [["resetWeeks", "How often do points start again?", "Every week gives everyone a fresh chance most often. With more weeks, a good or a bad week counts for longer.", [[1, "Every week"], [2, "Every 2 weeks"], [3, "Every 3 weeks"], [4, "Every 4 weeks"]]]] },
  { title: "Points and prizes", now: r => `Knockout +${r.koPrize}, quest +${r.questPts}, double after ${r.longDay} hours`,
    note: "Extra points on top of the points for studying. The hardest things should pay the most.",
    say: r => `Example: whoever wins a knockout of 8 people gets ${r.koRound} + ${r.koRound} + ${r.koPrize} = ${2 * r.koRound + r.koPrize} points. Someone who studies ${r.longDay + 2} hours in a day gets double points for the last 2. An hour of studying together wins or loses ${r.togetherPts}.`,
    foot: "New numbers count from now on. Points people already have stay the same.",
    rows: [["koPrize", "Knockout winner", "Points for the person who wins the knockout that starts on Sunday."], ["koRound", "Knockout, each round won", "Points for every round someone wins before the final. Going straight through a round gives nothing."], ["masterPrize", "Master final winner", "Once a month the two best knockout players meet. Points for the winner."], ["questPts", "Team quest", "Points for each teammate when the whole team reaches the weekly hours."], ["longDay", "Double points after, hours in a day", "Hidden until someone gets there. Everything they study after that on the same day counts double. A change starts tomorrow."], ["longMax", "Double points, most hours a day", "After this many double hours, study counts as normal again. It keeps people from staying up all night."], ["togetherPts", "Study together, points an hour", "What each teammate wins or loses for each hour together."], ["duelMin", "Duels, least minutes to win", "If nobody studies this much in a duel, both get their points back. In steps of 5."], ["streakMin", "Minutes a day for a streak", "Study at least this long in a day and the streak goes on. A change starts tomorrow. In steps of 5."], ["togetherMax", "Study together, wins a day", "How many times a day one person can win points by studying together."]] },
  { title: "Shop prices", now: r => `Shield ${r.shield}, booster ${r.booster} coins`,
    note: "People earn 1 coin for every 30 minutes of study.",
    say: r => `So a shield takes ${n1(r.shield / 2, "hour")} of study, and a booster ${n1(r.booster / 2, "hour")}.`,
    rows: [["shield", "Shield, in coins", "Saves a streak when someone misses one day."], ["booster", "Booster, in coins", "Gives 1.25 times the points on the next session, for up to 60 minutes."]] },
  { title: "Weekly film", now: r => FILM[r.filmDays - 1][1], note: "Everyone's own film of the week that just ended. It opens on Sunday at 1 AM, when the last results are in.",
    rows: [["filmDays", "How long can people watch it?", "After that it closes, and next week's film opens on the next Sunday.", FILM]] }
];
export function createSettings({ top, box, S, D, now, act, toast, main = "btn pri", plain = "btn" }) {
  const soon = () => Math.max(now(), BALANCE_FROM); // until that Sunday the page shows the numbers that are about to begin
  const forms = GROUPS.map(g => {
    const form = el("form", "setform"), line = el("div", "setline"), inputs = {}, names = {}, save = el("button", main, "Save"), normal = el("button", plain, "Normal numbers"), foot = el("div", "setfoot"), say = el("p", "setsay"), f = { touched: false, shown: "" };
    for (const [key, label, help, kind] of g.rows) {
      const list = kind || null; let x;
      if (list) { x = el("select"); x.append(...list.map(([v, t]) => { const o = el("option", "", t); o.value = v; return o; })); }
      else { x = el("input"); Object.assign(x, { type: "text", inputMode: "numeric", autocomplete: "off", maxLength: 3 }); }
      inputs[key] = x; names[key] = label; const l = field(label, x, "set-" + key), h = el("small", "", help); h.id = "help-" + key; x.setAttribute("aria-describedby", h.id); l.append(h); line.append(l);
    }
    if (g.say) form.append(say); form.append(line); if (g.foot) form.append(el("p", "muted small", g.foot));
    save.type = "submit"; normal.type = "button"; foot.append(save, normal); form.append(foot);
    const card = fold(g.title, el("p", "muted small", g.note), form); card.open = !!g.top; (g.top ? top : box).append(card);
    const read = x => /^\d+$/.test(x.value.trim()) ? Number(x.value) : NaN;
    const tell = () => { if (!g.say) return; const r = Object.fromEntries(Object.entries(inputs).map(([k, x]) => [k, read(x)])); say.textContent = Object.entries(r).every(([k, v]) => settingOk(k, v)) ? g.say(r, S, now()) : ""; };
    const put = r => { for (const [k, x] of Object.entries(inputs)) x.value = r[k]; tell(); };
    form.oninput = () => { f.touched = true; tell(); };
    normal.onclick = () => { put(NORMAL); f.touched = true; toast("Press Save to use the normal numbers."); };
    form.onsubmit = async e => {
      e.preventDefault(); const r = ruleAt(S, soon()), out = {};
      for (const [k, x] of Object.entries(inputs)) {
        const v = read(x), [, lo, hi, step] = SETTINGS[k];
        if (!settingOk(k, v)) { x.focus(); return toast(`${names[k].replace(/\?$/, "")}: a whole number from ${lo} to ${hi}${step > 1 ? `, in steps of ${step}` : ""}.`); }
        if (v !== r[k]) out[k] = v;
      }
      if (!Object.keys(out).length) { f.touched = false; return toast("Nothing has changed."); }
      save.disabled = true; if (await act(D.setRules(out))) { f.touched = false; toast("Saved for everyone"); } save.disabled = false;
    };
    f.draw = () => { const r = ruleAt(S, soon()), key = JSON.stringify(Object.keys(inputs).map(k => r[k])); card.now(g.now(r)); if (f.touched || f.shown === key) { if (!f.touched) tell(); return; } f.shown = key; put(r); }; // never over what the admin is typing
    return f;
  });
  return () => forms.forEach(f => f.draw());
}
