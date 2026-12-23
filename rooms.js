// Study rooms on the laptop. First you see everyone: a night reading room (.pm/redesign/looks/blender/readingroom.py)
// where each friend who is studying lights a lamp at a desk. When you sit down, the camera moves in to your own desk
// and becomes the night desk of the Focus page, so from there on you only have your own view.
// It reads the live timers the app already has: no extra database reads, nothing stored.

// Where each lamp is in the picture, as a part of its width and height (printed by readingroom.py).
const SEATS = [[.1854, .4556], [.3688, .4556], [.5521, .4556], [.7354, .4556], [.1271, .537], [.3354, .537], [.5438, .537], [.7521, .537]];
// Names: above the lamp in the back row; in the front row on the back of the chair, so they hide nobody's lamp or desk.
const NAMES = [...SEATS.slice(0, 4).map(([x, y]) => [x, y, ""]), [.114, .745, " plate"], [.375, .745, " plate"], [.642, .745, " plate"], [.881, .745, " plate"]];
const MINE = 5, SHAPE = 16 / 9, ALL = "Everyone";
const DESK = [.386, .63]; // the middle of my desk, where the camera ends
const HOLD = 1300, ZOOM = 2200, LOOK = 6000;

export function createRooms({ $, S, D, html, paint, av, nameOf, crown, isLive, mySubjects, still, sit, toDesk }) {
  const scene = $("roomScene"), cam = document.createElement("div"), lamps = [];
  cam.className = "cam"; scene.append(cam);
  let room = ALL, loaded = false, timers = [], moving = false, sitting = false, going = false;

  // The pictures are fetched the first time someone opens the tab.
  function load() {
    if (loaded) return; loaded = true;
    const pic = (name, cls) => { const i = new Image(); i.alt = ""; i.className = cls; i.decoding = "async"; i.src = `scene/${name}.webp`; cam.append(i); return i; };
    pic("room", "base");
    SEATS.forEach((_, k) => lamps.push(pic(`room-${k + 1}`, "light")));
  }
  // The picture covers the window. On a tall screen it is shown whole instead, with the names under it.
  function place() {
    const w = innerWidth, h = innerHeight, tall = w < h, pw = tall ? w : Math.max(w, h * SHAPE), ph = pw / SHAPE;
    const x = (w - pw) / 2, y = tall ? 232 : (h - ph) / 2;
    Object.assign(cam.style, { left: x + "px", top: y + "px", width: pw + "px", height: ph + "px", transformOrigin: `${DESK[0] * 100}% ${DESK[1] * 100}%` });
    cam.style.setProperty("--dx", w / 2 - (x + DESK[0] * pw) + "px"); cam.style.setProperty("--dy", h * .56 - (y + DESK[1] * ph) + "px");
    return { x, y, pw, ph };
  }

  const others = () => Object.keys(S.active).filter(u => u !== S.uid && S.users[u] && (room === ALL || S.active[u].subject === room)).sort((a, b) => S.active[a].startMs - S.active[b].startMs || (a < b ? -1 : 1));
  const here = () => !!S.active[S.uid] && (room === ALL || S.active[S.uid].subject === room);
  // Everyone keeps their own desk: it comes from the person, not from the order, so nobody jumps when a friend leaves.
  function seated() {
    const at = Array(SEATS.length).fill(null); if (here()) at[MINE] = S.uid;
    const rest = [];
    for (const u of others()) {
      let k = [...u].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % SEATS.length, n = 0;
      while ((at[k] || k === MINE) && n++ < SEATS.length) k = (k + 3) % SEATS.length;
      at[k] || k === MINE ? rest.push(u) : at[k] = u;
    }
    return { at, rest };
  }
  function roomList() {
    const set = new Set(mySubjects());
    for (const u in S.active) if (S.users[u] && S.active[u].subject !== D.PRIVATE) set.add(S.active[u].subject);
    return [ALL, ...set];
  }

  function render() {
    load();
    const list = roomList(); if (!list.includes(room)) room = ALL;
    const box = place(), { at, rest } = seated(), me = S.active[S.uid], n = at.filter(Boolean).length + rest.length;
    const count = r => Object.keys(S.active).filter(u => S.users[u] && (r === ALL || S.active[u].subject === r)).length;
    paint($("roomList"), list.map(r => { const c = count(r); return html`<button class="chip${r === room ? " on" : ""}" data-act="room" data-id="${r}" data-f="room:${r}" aria-pressed="${r === room}">${r}${c ? html`<i class="num">${c}</i>` : ""}</button>`; }));
    $("roomTitle").textContent = room === ALL ? "Study room" : `${room} room`;
    $("roomCount").textContent = n ? `${n} studying${rest.length ? `, ${rest.length} more at other desks` : ""}` : "Nobody is here yet. Turn on the first lamp.";
    at.forEach((u, k) => lamps[k].classList.toggle("on", !!u && isLive(u)));
    paint($("roomSeats"), at.map((u, k) => u ? html`<button class="seat${NAMES[k][2]}${u === S.uid ? " me" : ""}" data-act="person" data-id="${u}" data-f="seat:${u}" style="left:clamp(80px,${Math.round(box.x + NAMES[k][0] * box.pw)}px,100vw - 80px);top:${Math.round(box.y + NAMES[k][1] * box.ph)}px"><b>${u === S.uid ? "You" : nameOf(u)}${crown(u)}</b><small>${room === ALL ? html`<span class="what">${S.active[u].subject}</span> ` : ""}<span class="num" data-live="${u}"></span></small></button>` : ""));
    const go = $("roomGo"); go.disabled = moving;
    go.textContent = me ? "Back to my desk" : "Take a seat";
    $("roomNote").textContent = me ? "" : `Starts your timer for ${room === ALL ? S.subject || mySubjects()[0] : room}.`;
    $("roomNote").hidden = !!me;
    if (sitting && me) { sitting = false; going = true; after(HOLD, zoom); }
  }

  const after = (ms, f) => timers.push(setTimeout(f, ms));
  const clear = () => { timers.forEach(clearTimeout); timers = []; going = false; };
  // In to my own desk, then the night desk takes over.
  function zoom() {
    clear();
    if (S.view !== "rooms" || moving) return;
    if (still.matches) return toDesk();
    moving = true; document.body.classList.add("sitting");
    after(ZOOM, () => { toDesk(); });
  }
  return {
    render,
    pick(r) { room = r; if (r !== ALL && !S.active[S.uid]) S.subject = r; clear(); render(); },
    async press() {
      if (moving || sitting) return;
      if (S.active[S.uid]) return zoom();
      sitting = true; $("roomGo").disabled = true;
      if (!(await sit())) { sitting = false; render(); }
    },
    // Coming in while your timer runs: a look at everyone, then back to your desk, unless you're using the mouse or keys.
    enter() { clear(); moving = false; sitting = false; document.body.classList.remove("sitting"); if (S.active[S.uid] && !still.matches) after(LOOK, zoom); },
    leave() { clear(); sitting = false; setTimeout(() => { moving = false; document.body.classList.remove("sitting"); }, 700); },
    // Right after "Take a seat" the view always goes on to your desk, even if the mouse moves.
    stay() { if (!moving && !sitting && !going && timers.length) clear(); }
  };
}
