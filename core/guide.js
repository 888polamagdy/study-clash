// The guide, for the phone and the desktop page: RULES is "How it works", TOURS are the first steps on each page.
// Both pages read the same rules, so they can never say different things. {names} are the admin's numbers (rules.js, SETTINGS); the others must match core/rules.js.
import { ROUTE, BALANCE_FROM, ruleAt, flightMin, times, restarts, round, roundName } from "./rules.js";
const RULES = [
  ["Points", [
    ["Timer", "10 points an hour for the first 45 minutes of a session, 11 up to 90 minutes, 12 after that. So 45 minutes is 7.5 points, 90 minutes about 16, and 3 hours about 34."],
    ["Pomodoro", "short rounds that save by themselves, for a flat 10 points an hour. In 3 hours of study that is 30 points, and one long timer gives 34. Each break is a fifth of your focus, and after 4 rounds it is three times as long."],
    ["Breaks", "press Take a break and a stopwatch runs. That time isn't counted. A break can last 20 minutes."],
    ["Streak", "study {streakMin} minutes or more a day. Day 2 gives +1, day 3 gives +2, up to +5 a day."],
    ["Surprise", "about 1 session in 5 of 45 minutes or more gives 1 to 5 extra points."],
    ["Good to know", "a timer stops by itself at 3 hours, and asks after 90 minutes if you're still there. Hours can't be typed in. Days and weeks follow Cairo time, and a session counts for the day it started."],
    ["Starting again", "{restarts} at midnight, points, rankings and teams start again from zero. The next time is {nextRestart}. Your hours, streak, coins, stamps, medals and knockout wins stay."]]],
  ["Duels", [
    ["How", "pick a friend and a stake from 5 to 30 points. It starts by itself the moment they accept, at any hour, and lasts as long as you chose when you sent it: 1 to 24 hours. Most study wins, and it has to be at least {duelMin} minutes. The result comes an hour after the end, so save your last session before then."],
    ["Winning", "you both put the stake in and the winner takes both. A tie, or nobody at {duelMin} minutes, gives both back."],
    ["Limits", "one at a time, and an invite waits a day for an answer. When points start again, every duel ends at that midnight at the latest, and none starts in the last hour before it. Not a teammate, and not the same person twice in a row. Finish the session you're in before you send or accept one. You need the points to cover the stake. Not while you study together or have a bet running."]]],
  ["Other challenges", [
    ["Bet on yourself", "once a day. Pick half an hour to 6 hours and put up {betPts} points an hour. Only sessions you start after the bet count, and only until midnight. The result is final at 1 AM. Hit it and win as much as you put up, miss it and lose it. Not during a duel or while you study together."],
    ["Study together", "invite your team. Everyone starts within 10 minutes and studies the full length. The points follow the time, {togetherPts} an hour. All finish: everyone wins them. One stops early, or doesn't start in time: everyone loses them. {together} a day at most, and not while one of you is in a duel or has a bet running."],
    ["Team quest", "every week, Sunday to Saturday. Every teammate reaches the hours target and each gets +{questPts}, or nobody does."],
    ["Knockout", "from Sunday 6 PM, for everyone with enough session points since the Sunday before (150, unless Pola lowers it), up to 16 people. Any number works: the people with the most points skip the first round. Bonuses, duels and boosters don't count. Rounds last 24 hours, and only study before the end of the round counts. A tie goes to the one who came in higher. You can't duel while you're still in it. This is where the most points are: +{koRound} for every round you win before the final, and +{koPrize} for the winner. Going straight through a round gives nothing."],
    ["Master final", "the two people with the most knockout wins in a month meet once, on the Friday after its last knockout, 6 PM to 6 PM. Most session points wins +{masterPrize}. With equal wins, more finals reached goes first, then more study."]]],
  ["Travel", [
    ["Ticket", "{tickets} The first starts with 2 hours already in it, and extra hours count for the next."],
    ["Flying", "book on a laptop or iPad. A flight takes as much study as the real one takes hours: {flights}. It can take as many days as you need. Finish the session you're in before you take off."],
    ["Landing", "when the hours are flown, save your session and win a duel that starts after that. You land when the duel is final. Lose it and you only lose its stake: you stay in the air and can try again."],
    ["What you get", "a stamp, +{flightPts} points, and that city as the room behind your timer on a laptop or iPad for as long as you're there."],
    ["Going back", "to a city you've already been to, home to Cairo too, takes only the flight. No ticket and no duel. You can turn back on the day you took off, and leave once a day."]]],
  ["Teams and shop", [
    ["Teams", "new ones {restarts}, two people each, and one of three when the number is odd. Teams are ranked by the average of their people. The last team earns 1.25× while its average is more than 20 points behind the team above it."],
    ["Coins", "1 for every 30 minutes you study. They are separate from points."],
    ["Shield, {shield} coins", "saves your streak for one missed day. Hold one at a time."],
    ["Booster, {booster} coins", "1.25× on your next session, up to 60 minutes. One a week. It doesn't count for the knockout."]]],
  ["Privacy", [
    ["Friends see", "your name, hours, points, subjects, and when you're studying. People outside the group see nothing."],
    ["Hide", "in Settings you can hide your live timer and subjects. Friends still see your points and hours. A flight that is open while you're hidden is only yours, even if you booked it before: it gives the stamp, not the points, and showing yourself again doesn't bring them back."]]]
];
const TOURS = {
  phone: [
    { go: "focus", sel: ".ringwrap", title: "Your timer", text: "It counts down to your goal and keeps going after it. The longer one session is, the more each hour is worth." },
    { go: "focus", sel: "#segMode", title: "Timer or Pomodoro", text: "Timer is one long stretch and earns more. Pomodoro gives you short rounds with breaks, and saves by itself at your goal." },
    { go: "focus", sel: "#rulerBox", title: "Set a goal", text: "Slide to pick how many minutes you're aiming for. With Timer you can pass it, and you can always stop before." },
    { go: "focus", sel: "#subjectTags", title: "Pick a subject", text: "Your hours are added up for each subject. You can change the list in Me." },
    { go: "focus", sel: "#startBtn", title: "Start, then put the phone down", text: "The timer keeps counting when the screen is locked. Come back and press Stop and save to get your points." },
    { go: "focus", sel: "#roomBox", title: "Study rooms", text: "See who's studying each subject right now. On a laptop you can sit down in the room with them." },
    { go: "challenges", sel: "#current", title: "Challenge someone", text: "Duel a friend, bet on your own hours, or study together with your team. You put up points and can win more." },
    { go: "challenges", sel: "#quest", title: "Team quest", text: "Every teammate reaches the weekly hours and each of you gets +{questPts}. If one person misses it, nobody does." },
    { go: "challenges", sel: "#koRemind", title: "Sunday knockout", text: "Earn enough points from studying in a week to get in. It starts on Sunday at 6 PM in its own tab, one round a day. Every round pays, the winner gets +{koPrize}, and the month's best two play a Master final." },
    { go: "ranks", sel: "#board", title: "Ranks", text: "Who's ahead {roundName}. Points and teams start again {restarts}. A month is ranked by hours." },
    { go: "me", sel: "#trip", title: "Travel", text: "{t1} hours earn your first ticket. You book on a laptop or iPad, study as long as the flight takes, then win a duel to land." },
    { go: "me", sel: "#shopBtn", title: "Shop", text: "Every 30 minutes earns a coin. A shield saves your streak, a booster gives extra points on one session." },
    { go: "me", sel: "#hideBtn", title: "Want some privacy?", text: "This hides your live timer and subjects. Friends still see your points and hours." },
    { go: "me", sel: "#howBtn", title: "All the rules are here", text: "How every point, duel and flight works. You can also replay this guide from here." }
  ],
  desktop: [
    { go: "home", sel: "#ringbox", title: "Your timer", text: "It counts down to your goal, then keeps going. The longer one session is, the more each hour is worth: 10 points at first, 12 after 90 minutes." },
    { go: "home", sel: "#subj", title: "Pick a subject", text: "Your hours are added up for each subject. Change the list in Settings." },
    { go: "home", sel: ".lengths", title: "Timer or Pomodoro", text: "Timer is one long stretch and earns more. The minutes are your goal, and you can pass it. Pomodoro gives you rounds with breaks and saves by itself at the goal." },
    { go: "home", sel: "#go", title: "Start focus", text: "Click it or press Space. You can close the laptop: the timer keeps counting, on your phone too. Press Stop and save to get your points." },
    { go: "home", sel: "#friends", title: "Who's studying", text: "Friends who are studying right now, their subject and their time." },
    { go: "home", sel: ".side", title: "Today's list", text: "Who has the most points today. Click a name to see their week or challenge them." },
    { go: "home", sel: "#sceneBtn", title: "Your room", text: "Choose the place behind the timer, move the clock down or hide it, or switch the room off. A city is open while you're in it." },
    { go: "home", sel: "#immBtn", title: "Full screen", text: "Only the room and your timer. Press F to go in, Esc to come out." },
    { go: "rooms", sel: "#roomList", title: "Study rooms", text: "One room for each subject. Pick one, see who's at the table, and take a seat to start your timer there." },
    { go: "travel", sel: "#trip", title: "Travel", text: "{t1} hours earn your first ticket. Study as long as the flight takes, then win a duel to land." },
    { go: "travel", sel: "#stops", title: "Six cities", text: "From Cairo to New York. Each landing gives a stamp in your passport, +{flightPts} points, and that city as your room while you're there. You can fly back any time." },
    { go: "ranks", sel: "#podium", title: "Rankings", text: "Today and {roundName} by points, for people and teams. They start again {restarts}. A month is ranked by hours." },
    { go: "challenges", sel: "#duelCard", title: "Duels", text: "Pick a friend, how long it lasts and a stake. It starts when they accept. Whoever studies more by the end, at least {duelMin} minutes, takes both stakes." },
    { go: "challenges", sel: "#togetherCard", title: "Study together", text: "Your team starts within 10 minutes and everyone finishes. The points follow the time: all win them, or all lose them. {together} a day." },
    { go: "challenges", sel: "#questCard", title: "Team quest", text: "Every teammate reaches the weekly hours and each of you gets +{questPts}. If one person misses it, nobody does." },
    { go: "challenges", sel: "#betCard", title: "Bet on yourself", text: "Once a day, say how long you'll study. Hit it and win as much as you put up." },
    { go: "challenges", sel: "#koBanner", title: "Sunday knockout", text: "Earn enough points from studying in a week to get in. It starts on Sunday at 6 PM in its own tab, one round a day. Every round pays, the winner gets +{koPrize}, and the month's best two play a Master final." },
    { go: "me", sel: "#shopCard", title: "Shop", text: "Every 30 minutes earns a coin. A shield saves your streak, a booster gives extra points on one session." },
    { go: "me", sel: "#profBtn", title: "Your menu", text: "Settings, the switch that hides your live timer, all the rules, and this guide again." }
  ]
};
const hm = m => [Math.floor(m / 60) ? `${Math.floor(m / 60)} h` : "", m % 60 ? `${m % 60} min` : ""].filter(Boolean).join(" ");
// The guide with today's numbers in it.
export function guide(data, ms) {
  const r = ruleAt(data, Math.max(ms, BALANCE_FROM)), city = ROUTE.slice(1).map(x => x[0]), hours = city.map((_, i) => r["t" + (i + 1)]), abroad = hours.slice(1), v = {
    ...r, restarts: restarts(data, ms), roundName: roundName(round(data, ms).weeks), nextRestart: new Date(round(data, ms).to).toLocaleDateString("en-GB", { timeZone: "Africa/Cairo", weekday: "long", day: "numeric", month: "long" }), together: times(r.togetherMax),
    tickets: abroad.every(h => h === abroad[0]) ? `${hours[0]} hours of study for ${city[0]}, then ${abroad[0]} for each city abroad.` : `Hours of study: ${city.map((c, i) => `${c} ${hours[i]}`).join(", ")}.`,
    flights: city.map((c, i) => `${c} ${hm(flightMin(i, i + 1))}`).join(", ")
  };
  const soon = ms < BALANCE_FROM ? [["Points", [["From Sunday 27 December", "the point values on this page begin at midnight that day. What starts before then still counts by the old ones."], ...RULES[0][1]]], ...RULES.slice(1)] : RULES;
  return JSON.parse(JSON.stringify({ RULES: soon, TOURS }).replace(/\{(\w+)\}/g, (_, k) => v[k]));
}
