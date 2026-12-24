// Parts of the Admin page, the same on the laptop and the phone.

// Take points off someone, for one session, by typing the number. For a timer that was left on by accident.
// The session itself is never changed, so hours, streak and coins stay; the points come back with "Give back".
import { SETTINGS, NORMAL, ROUTE, settingOk, ruleAt, duelLength, hourName, round, cutsOf, ptsFor, totals, startOfDay, addDays, startOfWeek } from "./rules.js";

const el = (tag, cls = "", text = "") => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
const field = (label, x, id) => { const l = el("label", "cutf"); x.id = id; l.append(el("span", "", label), x); return l; };
const pts = n => String(Math.round(n * 10) / 10), one = n => `${pts(n)} point${Math.round(n * 10) === 10 ? "" : "s"}`;
export function createCuts({ box, S, D, calc, now, nameOf, day, ask, act, toast, main = "btn pri", plain = "btn" }) {
  const who = el("select"), which = el("select"), num = el("input"), go = el("button", main, "Take points off"), note = el("p", "muted small"), form = el("form", "cutform"), list = el("div", "cutlist");
  Object.assign(num, { type: "text", inputMode: "decimal", autocomplete: "off", maxLength: 6, placeholder: "0" }); go.type = "submit"; note.setAttribute("role", "status");
  form.append(field("Who", who, "cutWho"), field("Which session", which, "cutWhich"), field("Points to take off", num, "cutPts"), go);
  box.replaceChildren(el("p", "muted small", "For a timer that was left on by mistake. Pick the person and the session, then type how many points to remove."), form, note, list);

  const from = () => addDays(startOfWeek(now()), -7); // this week and last week
  const theirs = () => S.sessions.filter(s => s.uid === who.value && s.startMs >= from()).sort((a, b) => b.startMs - a.startMs).slice(0, 20);
  // Never more than the person has on that day, so nobody goes below zero.
  const most = s => { const d = startOfDay(s.startMs); return Math.max(0, Math.floor(totals(calc(), s.uid, d, addDays(d, 1)).pts * 10) / 10); };
  const options = (sel, rows) => { const key = JSON.stringify(rows); if (sel._key === key) return; const v = sel.value; sel._key = key; sel.replaceChildren(...rows.map(([k, t]) => { const o = el("option", "", t); o.value = k; return o; })); if (rows.some(r => r[0] === v)) sel.value = v; };
  function draw() {
    options(who, Object.keys(S.users).sort((a, b) => nameOf(a).localeCompare(nameOf(b))).map(u => [u, nameOf(u)]));
    const all = theirs(); options(which, all.map(s => [s.id, `${day(s.startMs)}, ${s.minutes} min`]));
    const s = all.find(x => x.id === which.value);
    which.disabled = num.disabled = go.disabled = !s;
    note.textContent = s ? `That session gave ${one(ptsFor(s))}. ${nameOf(s.uid)} has ${pts(most(s))} on that day. Only points go down: hours, streak and coins stay.` : "No sessions this week or last week.";
    const cuts = cutsOf(S).filter(x => S.users[x.uid]).sort((a, b) => b.made - a.made).slice(0, 8);
    list.replaceChildren(...cuts.map(x => {
      const row = el("div", "cutrow"), back = el("button", plain, "Give back"), t = el("div", "grow"); t.append(el("b", "", `${nameOf(x.uid)}, ${one(x.pts)} off`), el("small", "", `For ${day(x.at)}`)); back.type = "button";
      back.onclick = async () => { if (await ask(`Give ${one(x.pts)} back to ${nameOf(x.uid)}?`) && await act(D.undoCut(x.id))) toast("Points given back"); };
      row.append(t, back); return row;
    }));
  }
  who.onchange = which.onchange = draw;
  form.onsubmit = async e => {
    e.preventDefault();
    const s = theirs().find(x => x.id === which.value), n = Math.round(Number(num.value.trim().replace(",", ".")) * 10) / 10; if (!s) return;
    if (!(n > 0)) return toast("Type how many points to take off.");
    if (n > most(s)) return toast(`${nameOf(s.uid)} has ${one(most(s))} on that day. Type ${pts(most(s))} or less.`);
    if (!(await ask(`Take ${one(n)} off ${nameOf(s.uid)}?`)) || n > most(s)) return;
    go.disabled = true;
    if (await act(D.cutPoints(s.uid, n, s.startMs))) { num.value = ""; toast(`${one(n)} taken off ${nameOf(s.uid)}`); }
    draw();
  };
  return draw;
}

// A part of the Admin page: its title and what is set now. The rest shows when it is opened.
export function fold(title, ...x) { const d = el("details", "card fold"), s = el("summary"), v = el("small", "foldv"); s.append(el("h3", "", title), v); d.append(s, ...x); d.now = t => { if (v.textContent !== t) v.textContent = t; }; return d; }

// When a duel can begin, and how long it lasts.
export const duelTimesText = (data, ms) => { const { duelOpen: open, duelClose: close } = ruleAt(data, ms); return `Duels can start ${open === close ? "at any hour" : `from ${hourName(open)} to ${hourName(close)}`} and last ${duelLength(data, ms)}.`; };

// Every other number the admin can change. One form for each group, saved as one dated line (rules.js, SETTINGS).
// now: what the closed row says. say: one example in words, written again with every key. Each number: [key, question, explanation, choices].
const big = s => s[0].toUpperCase() + s.slice(1), n1 = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`, at = h => hourName(((h % 24) + 24) % 24);
const HOURS = Array.from({ length: 24 }, (_, h) => [h, big(hourName(h))]), CITIES = ROUTE.slice(1).map((c, i) => [c[0], i + 1]);
const FILM = [[1, "Sunday only"], [2, "Sunday and Monday"], [3, "Until Tuesday night"], [4, "Until Wednesday night"], [5, "Until Thursday night"], [6, "Until Friday night"], [7, "The whole week"]];
const later = (h, n) => { const d = Math.floor((h + n) / 24); return `${at(h + n)}${d === 0 ? " the same day" : d === 1 ? " the next day" : ` ${d} days later`}`; };
const sunday = ms => new Date(ms).toLocaleDateString("en-GB", { timeZone: "Africa/Cairo", weekday: "long", day: "numeric", month: "long" });
const GROUPS = [
  { title: "Duels", top: true, now: r => `${n1(r.duelHours, "hour")} each, ${r.duelOpen === r.duelClose ? "start any time" : `start ${at(r.duelOpen)} to ${at(r.duelClose)}`}`,
    note: "Two people each put up points. Whoever studies more before the duel ends takes both.",
    say: r => { const h = r.duelOpen === r.duelClose ? 17 : r.duelOpen; return `Example: a friend accepts at ${at(h)}. The duel runs until ${later(h, r.duelHours)}, and the result shows one hour after that. The winner needs at least ${n1(r.duelMin, "minute")} of study.${r.duelOpen === r.duelClose ? "" : ` Nobody can start a duel between ${at(r.duelClose)} and ${at(r.duelOpen)}.`}`; },
    foot: "When points start again on a Sunday, every duel ends by midnight the night before. Duels that are already running don't change.",
    rows: [["duelHours", "How many hours does a duel last?", "Counted from the moment the friend accepts. 24 means until the same time tomorrow."], ["duelMin", "How many minutes must the winner study?", "If nobody studies this much, both get their points back. In steps of 5."], ["duelOpen", "Duels can start from", "The earliest hour someone can start a duel."], ["duelClose", "Duels can start until", "After this hour nobody can start one, but a duel that is running goes on. For all day and night, pick the same hour in both."]] },
  { title: "Travel", now: r => `${CITIES.map(([, i]) => r["t" + i]).join(", ")} hours`,
    note: "How many hours of study earn the ticket to each city. People go in this order, and each ticket starts counting after the one before.",
    say: r => `Example: someone who studies 10 hours a week gets to fly to ${CITIES[0][0]} after about ${n1(Math.max(1, Math.round((r.t1 - 2) / 10)), "week")}.`,
    foot: "Everyone gets the first 2 hours free. The flight itself always takes as long as the real one. Someone who is already in the air isn't affected.",
    rows: [...CITIES.map(([name, i]) => ["t" + i, name, i === 1 ? "Hours of study, from Cairo." : `Hours of study, after ${CITIES[i - 2][0]}.`]), ["flightPts", "Points for landing", "Given once for each city, with the stamp."]] },
  { title: "Points restart", now: r => r.resetWeeks === 1 ? "Every week" : `Every ${r.resetWeeks} weeks`,
    note: "Points, rankings and teams start again from zero on a Sunday at midnight. Hours, streaks, coins, stamps and medals always stay.",
    say: (r, S, ms) => { const to = round(S, ms).to; return `The next restart is ${sunday(to)}. After that: ${sunday(addDays(to, 7 * r.resetWeeks))}, then ${sunday(addDays(to, 14 * r.resetWeeks))}.`; },
    foot: "A change waits for the next restart, so nobody loses points halfway. The team quest, the knockout and the film stay weekly.",
    rows: [["resetWeeks", "How often do points start again?", "Every week gives everyone a fresh chance most often. With more weeks, a good or a bad week counts for longer.", [[1, "Every week"], [2, "Every 2 weeks"], [3, "Every 3 weeks"], [4, "Every 4 weeks"]]]] },
  { title: "Points and prizes", now: r => `Quest +${r.questPts}, knockout +${r.koPrize}`,
    note: "Extra points on top of the points for studying.",
    foot: "New numbers count from now on. Points people already have stay the same.",
    rows: [["questPts", "Team quest", "Points for each teammate when the whole team reaches the weekly hours."], ["koPrize", "Knockout winner", "Points for the person who wins the knockout that starts on Sunday."], ["masterPrize", "Master final winner", "Once a month the two best knockout players meet. Points for the winner."], ["streakMin", "Minutes a day for a streak", "Study at least this long in a day and the streak goes on. A change starts tomorrow. In steps of 5."], ["togetherMax", "Study together, wins a day", "How many times a day one person can win points by studying together."]] },
  { title: "Shop prices", now: r => `Shield ${r.shield}, booster ${r.booster} coins`,
    note: "People earn 1 coin for every 30 minutes of study.",
    say: r => `So a shield takes ${n1(r.shield / 2, "hour")} of study, and a booster ${n1(r.booster / 2, "hour")}.`,
    rows: [["shield", "Shield, in coins", "Saves a streak when someone misses one day."], ["booster", "Booster, in coins", "Gives 1.25 times the points on the next session, for up to 60 minutes."]] },
  { title: "Weekly film", now: r => FILM[r.filmDays - 1][1], note: "Everyone's own film of the week that just ended. It opens on Sunday at 1 AM, when the last results are in.",
    rows: [["filmDays", "How long can people watch it?", "After that it closes, and next week's film opens on the next Sunday.", FILM]] }
];
export function createSettings({ top, box, S, D, now, act, toast, main = "btn pri", plain = "btn" }) {
  const forms = GROUPS.map(g => {
    const form = el("form", "setform"), line = el("div", "setline"), inputs = {}, names = {}, save = el("button", main, "Save"), normal = el("button", plain, "Normal numbers"), foot = el("div", "setfoot"), say = el("p", "setsay"), f = { touched: false, shown: "" };
    for (const [key, label, help, kind] of g.rows) {
      const list = kind || (key === "duelOpen" || key === "duelClose" ? HOURS : null); let x;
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
      e.preventDefault(); const r = ruleAt(S, now()), out = {};
      for (const [k, x] of Object.entries(inputs)) {
        const v = read(x), [, lo, hi, step] = SETTINGS[k];
        if (!settingOk(k, v)) { x.focus(); return toast(`${names[k].replace(/\?$/, "")}: a whole number from ${lo} to ${hi}${step > 1 ? `, in steps of ${step}` : ""}.`); }
        if (v !== r[k]) out[k] = v;
      }
      if (!Object.keys(out).length) { f.touched = false; return toast("Nothing has changed."); }
      save.disabled = true; if (await act(D.setRules(out))) { f.touched = false; toast("Saved for everyone"); } save.disabled = false;
    };
    f.draw = () => { const r = ruleAt(S, now()), key = JSON.stringify(Object.keys(inputs).map(k => r[k])); card.now(g.now(r)); if (f.touched || f.shown === key) { if (!f.touched) tell(); return; } f.shown = key; put(r); }; // never over what the admin is typing
    return f;
  });
  return () => forms.forEach(f => f.draw());
}
