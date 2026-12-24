// Travel on the laptop: earn a ticket by studying, tear the boarding pass, fly over the globe for as many study hours as the real
// flight takes, win a duel to land, and get the city's stamp. Back to a city you know: only the flight. All results come from core/rules.js.
import { stamp, INK, GUILL } from "./stamps.js";
import { play } from "./core/sound.js";

export function createTravel({ $, S, D, R, html, raw, safe, paint, av, chip, nameOf, everyone, mySubjects, teamOf, calc, now, hm, clockTime, dayDate, act, ask, toast, openModal, closeModal, openLayer, closeLayer, store, still, chime }) {
  const { ROUTE } = R, host = $("globe");
  let globe = null, starting = null, open = false, arrive = 0;
  const pick = { city: 1, seat: "" };
  const trip = (u = S.uid) => R.journey(S, calc(), u);
  const hours = m => { const x = Math.ceil(m); return x < 60 ? `${x} min` : `${Math.floor(x / 60)} h${x % 60 ? ` ${x % 60} min` : ""}`; };
  const sameDay = f => f.day === R.dayKey(now());
  const seen = () => { try { return JSON.parse(store("sc_landed") || "[]"); } catch { return []; } };
  const live = f => { const a = S.active[S.uid]; return a && a.startMs >= f.from ? Math.max(0, Math.min(R.MAX_MIN, (now() - Math.max(a.startMs, f.from) - a.pausedMs) / 60000)) : 0; };
  const along = f => f.there ? 1 : Math.min(1, (f.a + live(f)) / f.need);
  const code = f => `SC ${100 + f.city * 7 + Number(f.day.slice(-2))}`;
  const cityName = i => ROUTE[i][0];

  async function startGlobe() {
    try { const m = await import("./globe/globe.js"); globe = await m.createGlobe(host, ROUTE, still); globe.day(document.documentElement.dataset.look === "light"); globe.onframe = labels; host.classList.add("ready"); window.GLOBE = globe; render(); }
    catch (e) { console.warn("The globe can't be drawn here:", e.message || e); host.classList.add("flat"); }
  }
  function labels() {
    const j = trip(), show = new Set([j.at, j.current ? j.current.city : j.seen + 1]);
    for (const e of $("spots").children) { const i = Number(e.dataset.i), p = show.has(i) && globe.spot(i); e.style.visibility = p ? "inherit" : "hidden"; // never "visible": that would show through on the other tabs
       if (p) e.style.transform = `translate(${Math.round(p[0] + 16)}px,${Math.round(p[1] + (i === j.at ? 8 : -32))}px)`; }
  }

  function render() {
    if (!open) return;
    const j = trip(), f = j.current, next = j.next?.[0];
    if (!$("spots").children.length) paint($("spots"), ROUTE.map((c, i) => html`<span data-i="${i}">${c[0]}</span>`));
    if (!globe) starting ||= startGlobe(); else { globe.show(!S.landing); globe.set(j.at, f ? Math.min(.97, along(f)) : null, f ? f.city : Math.min(j.seen + 1, ROUTE.length - 1), j.seen); }
    let body;
    if (f) {
      const to = cityName(f.city), left = f.need - f.a - live(f), d = f.duel && S.duels[f.duel];
      const [top, head, more] = d ? ["Landing duel", `You against ${nameOf(d.from === S.uid ? d.to : d.from)}`, `Win it and you land in ${to}. The result comes an hour after the duel ends.`]
        : f.there ? [`Above ${to}`, "Win a duel to land", "You've flown the whole way. The next duel you win brings you down. If you lose one, you stay up here and can try again."]
        : left <= 0 ? [`Above ${to}`, "Save your session", f.fresh ? "You've flown the whole way. Stop and save, then win a duel to land." : `Stop and save, and you're in ${to}.`]
        : ["In the air", `Flying to ${to}`, `${hours(left)} of study to go. It can take as many days as you need.${f.fresh ? " Then win a duel to land." : ""}`];
      body = html`<p class="muted">${top}</p><h1>${head}</h1><div class="bar"><i style="width:${Math.max(2, Math.round(along(f) * 100))}%"></i></div>
        <p class="small">${more} ${f.hidden && f.fresh ? "Your studying is hidden, so only you see this flight. You get the stamp, not the points." : ""}</p>
        <div class="tripbtns">${f.there && !d ? html`<button class="go" data-act="go" data-id="challenges" data-f="flDuel">Find a rival</button>` : ""}<button class="btn" data-act="showPass" data-f="showPass">Boarding pass</button>${sameDay(f) && !f.there ? html`<button class="btn" data-act="cancelFlight" data-id="${f.id}" data-f="cancelFlight">Turn back</button>` : ""}</div>`;
    } else if (j.done) body = html`<p class="muted">The whole route</p><h1>You've been everywhere</h1><p>${R.ROUTE.length} cities, all by studying.</p>`;
    else if (j.ready) body = html`<p class="muted">Next stop</p><h1>${next}</h1><p>${R.km(j.city, j.next).toLocaleString("en-US")} km from ${j.city[0]}. Your ticket is ready. The flight takes ${hours(R.flightMin(j.at, j.seen + 1))} of study, then a duel.</p><div class="tripbtns"><button class="go" data-act="bookFlight" data-id="${j.seen + 1}" data-f="bookFlight">Book flight</button></div>`;
    else {
      const part = Math.min(1, 1 - j.left / j.need);
      body = html`<p class="muted">Next stop</p><h1>${next}</h1><p>${hours(j.left)} of study to your ticket.</p><div class="bar"><i style="width:${Math.max(2, Math.round(part * 100))}%"></i></div><p class="muted small">The ticket takes ${j.need / 60} hours. Study in any subject counts.</p>`;
    }
    paint($("trip"), html`${body}<button class="link" data-act="passport" data-f="passport">Your passport, ${j.stamps.length} of ${ROUTE.length - 1} stamps</button>`);

    const at = {}; for (const u of everyone()) if (u !== S.uid && !S.users[u].hidden) (at[trip(u).at] ||= []).push(u);
    paint($("stops"), html`<h2 class="fl-h">The route</h2>${ROUTE.map((c, i) => { const s = j.stamps[i - 1], who = at[i] || [];
      return html`<div class="leg${(i === j.at ? " here" : "") + (i > j.seen ? " ahead" : "")}"><i></i><span><b>${c[0]}</b><small>${i === j.at ? "You're here" : i === 0 ? "Home" : s ? `Landed ${dayDate(s.at)}` : `${R.km(ROUTE[i - 1], c).toLocaleString("en-US")} km`}${!f && i !== j.at && i <= j.seen ? html` <button class="link" data-act="bookFlight" data-id="${i}" data-f="back${i}" aria-label="Fly back to ${c[0]}">Fly back</button>` : ""}</small></span><span class="avs">${who.slice(0, 3).map(u => html`<button data-act="person" data-id="${u}" data-f="at:${u}" title="${nameOf(u)}" aria-label="${nameOf(u)} is in ${c[0]}">${av(u, 24)}</button>`)}${who.length > 3 ? html`<small>+${who.length - 3}</small>` : ""}</span></div>`; })}`);
    const wait = arrive - performance.now(); if (wait > 0) setTimeout(() => { if (open) land(trip()); }, wait); else land(j); // the page first, then its stamp
  }

  /* booking */
  function book(to) {
    const j = trip(); pick.city = Number(to ?? j.seen + 1); pick.seat = mySubjects().includes(S.subject) ? S.subject : mySubjects()[0];
    openModal(`Flight to ${cityName(pick.city)}`, box => {
      const fresh = pick.city > j.seen, [ok, why] = R.canFly(S, S.uid, pick.city, now()), time = hours(R.flightMin(j.at, pick.city));
      paint(box, html`<h2>${fresh ? "Flight" : "Back"} to ${cityName(pick.city)}</h2><p class="muted">${fresh ? `${time} of study, like the real flight, over as many days as you need. Then win a duel, and you land: the stamp, the room and +${R.ruleAt(S, now()).flightPts} points.` : `${time} of study, like the real flight, and no duel. Then its room is yours again.`}</p>
        <h4>Seat</h4><div class="chips left">${mySubjects().map(x => chip("flSeat", x, x, x === pick.seat))}</div>
        <p class="muted small" style="margin-top:16px">You leave now. Until you land, your room shows the plane window.</p><p class="why" role="status">${why}</p>
        <div class="btns"><button class="btn" data-act="close" data-f="close">Not now</button><button class="btn pri" data-act="flGo" data-f="flGo" ${ok ? "" : raw("disabled")}>Print boarding pass</button></div>`);
    }, true);
  }
  async function confirm() {
    if (!R.canFly(S, S.uid, pick.city, now())[0]) return;
    if (await act(D.bookFlight(pick.city, pick.seat, R.dayKey(now())))) { closeModal(); const t0 = Date.now(), wait = setInterval(() => { S.calc = null; if (trip().current) { clearInterval(wait); render(); pass(); } else if (Date.now() - t0 > 8000) clearInterval(wait); }, 150); }
  }

  /* the boarding pass: paper, with a stub you tear off yourself */
  function bars(text, w, h) {
    let s = 7, x = 0, out = ""; for (const c of text) s = (s * 31 + c.charCodeAt(0)) >>> 0;
    const next = () => (s = (s * 1103515245 + 12345) >>> 0) / 4294967296;
    while (x < w) { const b = 1 + Math.floor(next() * 3); out += `<rect x="${x}" width="${b}" height="${h}"/>`; x += b + 1 + Math.floor(next() * 2.6); }
    return raw(`<svg class="bars2" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${out}</svg>`);
  }
  const plain = id => id.replace(/^my_/, ""); // a flight that moved into hiding is still the same flight
  function pass() {
    const f = trip().current; if (!f) return;
    const [a, b] = [ROUTE[f.start], ROUTE[f.city]], torn = store("sc_torn") === plain(f.id) + f.from, seat = `${[...f.seat].reduce((x, c) => x + c.charCodeAt(0), 0) % 30 + 1}A`;
    openModal("Boarding pass", box => {
      box.innerHTML = safe(html`<div class="bp${torn ? " torn" : ""}" id="bp"><div class="bp-main"><div class="bp-top"><b>Study Clash Air</b><span>Boarding pass</span></div>
        <div class="bp-route"><div><b>${a[1]}</b><small>${a[0]}</small></div><svg viewBox="0 0 160 40" aria-hidden="true"><path d="M6 34Q80-10 154 34" fill="none" stroke="currentColor" stroke-dasharray="3 4"/><path d="M80 5l3 6 12 5v3l-12-2-1 6 4 3v2l-6-1-6 1v-2l4-3-1-6-12 2v-3l12-5z" transform="rotate(90 80 14)" fill="currentColor"/></svg><div><b>${b[1]}</b><small>${b[0]}</small></div></div>
        <dl><div><dt>Passenger</dt><dd>${nameOf(S.uid)}</dd></div><div><dt>Flight</dt><dd>${code(f)}</dd></div><div><dt>Date</dt><dd>${dayDate(f.from)}</dd></div><div><dt>Seat</dt><dd>${seat}, ${f.seat}</dd></div><div><dt>To land</dt><dd>${f.fresh ? "Win a duel" : "Just arrive"}</dd></div><div><dt>Flight time</dt><dd>${hours(f.need)} of study</dd></div></dl>${bars(f.id, 300, 28)}</div>
        <button class="bp-stub" id="bpStub" ${torn ? raw("hidden") : ""}><b>${a[1]} ${b[1]}</b><span>${code(f)}</span><span>${seat}</span>${bars(f.day + f.id, 90, 28)}<small>Tear here</small></button></div>
        <div class="btns"><button class="btn" data-act="close" data-f="close">${torn ? "Close" : "Later"}</button></div>`);
      const st = $("bpStub"); let x0 = null, done = false;
      const tear = () => {
        if (done) return; done = true; store("sc_torn", plain(f.id) + f.from); rip();
        const edge = Array.from({ length: 33 }, (_, i) => `${(Math.random() * 6).toFixed(1)}px ${(i / 32 * 100).toFixed(1)}%`); st.style.clipPath = `polygon(${edge.join(",")},100% 100%,100% 0)`; $("bp").classList.add("torn"); st.classList.add("off"); st.style.transform = "";
        setTimeout(() => { closeModal(); toast("You're in the air. Every minute you study moves the plane.", 4000); render(); }, still.matches ? 0 : 1000);
      };
      st.onpointerdown = e => { x0 = e.clientX; st.setPointerCapture(e.pointerId); };
      st.onpointermove = e => { if (x0 === null || done) return; const p = Math.max(0, Math.min(1, (e.clientX - x0) / 90)); st.style.transform = `translateX(${p * 32}px) rotate(${p * 5}deg)`; if (p >= 1) tear(); };
      st.onpointerup = st.onpointercancel = () => { x0 = null; if (!done) st.style.transform = ""; };
      st.onclick = tear; // a click, a tap or Enter tears it too
    }, false, "passbox");
  }
  function rip() {
    if (!navigator.userActivation?.hasBeenActive) return;
    try { const c = rip.c ||= new AudioContext(), n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * .4, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) { const k = i / d.length; d[i] = (Math.random() * 2 - 1) * (1 - k) * (Math.random() < .35 ? 1 : .3); }
      n.buffer = b; const f = c.createBiquadFilter(), g = c.createGain(); f.type = "bandpass"; f.frequency.value = 1900; g.gain.value = .25; n.connect(f).connect(g).connect(c.destination); n.start(); } catch {}
  }

  /* the passport */
  function passport(fresh) {
    const j = trip(), no = "SC" + ([...S.uid].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 900000 + 100000), first = j.flights[0];
    openModal("Your passport", box => {
      box.innerHTML = safe(html`<div class="pp"><div class="pp-page">${raw(GUILL)}<div class="pp-h">Passport</div><div class="pp-id">${av(S.uid, 64)}<dl><div><dt>Name</dt><dd>${nameOf(S.uid)}</dd></div><div><dt>Team</dt><dd>${teamOf(S.uid)?.[1].name || "None"}</dd></div><div><dt>Home</dt><dd>Cairo</dd></div><div><dt>Number</dt><dd class="num">${no}</dd></div><div><dt>First flight</dt><dd>${first ? dayDate(first.from) : "Not yet"}</dd></div></dl></div>
        <p class="pp-mrz" aria-hidden="true">${"P<SCL" + nameOf(S.uid).toUpperCase().replace(/[^A-Z]/g, "") + "<".repeat(30)}</p></div>
        <div class="pp-page">${raw(GUILL)}<div class="pp-h">Arrivals<span>${j.stamps.length} of ${ROUTE.length - 1}</span></div><div class="pp-grid">${ROUTE.slice(1).map((c, i) => { const s = j.stamps[i]; return html`<div>${s ? html`<button class="pp-film" data-act="landingFilm" data-id="${s.id}" data-f="film${i}" aria-label="Watch the landing in ${c[0]} again" title="Watch the landing again">${raw(stamp(c[0], c[1], dayDate(s.at), { cls: fresh === s.id ? "fresh" : "", rot: ((i * 53) % 19) - 9 }))}</button>` : html`<span>${c[0]}</span>`}</div>`; })}</div></div></div>
        <div class="btns"><button class="btn" data-act="close" data-f="close">Close</button>${j.stamps.length ? html`<button class="btn" data-act="landingFilm" data-id="${j.stamps[j.stamps.length - 1].id}" data-f="again">Watch the landing</button>` : ""}</div>`);
      if (fresh) { setTimeout(() => play.stamp(), still.matches ? 0 : 730); setTimeout(() => play.land(), still.matches ? 400 : 1300); };
    }, false, "ppbox"); $("modalBox").querySelector("[data-act=close]").focus({ preventScroll: true }); // not the first stamp: Enter closes
  }

  /* the landing film (landing/player.js): your name, and the hours you had studied when you landed. false: it couldn't be shown */
  async function film(f) {
    const root = $("landSheet"); let P; if (!f?.city || root.classList.contains("on")) return false;
    try { P = await import("./landing/player.js"); } catch { return false; }
    if (!P.hasFilm(f.city)) return false; S.landing = true; openLayer("landSheet", root.querySelector("button")); globe?.show(false);
    const ok = await P.play({ root, city: f.city, name: nameOf(S.uid), hours: R.minutesIn(S, S.uid, 0, f.landedAt) / 60, still: still.matches });
    S.landing = false; closeLayer("landSheet"); if (open) globe?.show(true); return ok;
  }
  const stopFilm = () => import("./landing/player.js").then(P => P.stop());

  /* landing: told once per flight, when you open Travel */
  function land(j) {
    const f = j.flights[j.flights.length - 1]; if (!f?.over || document.querySelector(".sheet.on")) return;
    const old = seen(); if (old.includes(plain(f.id))) return; store("sc_landed", JSON.stringify([...old, plain(f.id)].slice(-20)));
    if (now() - f.landedAt > 8 * R.DAY) return;
    if (f.fresh) film(f).then(() => { passport(f.id); toast(`Landed in ${cityName(f.city)}${f.pts ? `, +${f.pts} points` : ""}`, 5000); });
    else { if (f.city) play.land(); toast(`Welcome back to ${cityName(f.city)}. Its room is open again.`, 5000); }
    if (!f.city) play.cairo();
  }

  return {
    // while a flight is in the air: how much of it is flown and what is left, for the Focus page
    flying() { const f = trip().current; if (!f || f.there) return null; const left = f.need - f.a - live(f); return { prog: along(f), left, leftTxt: hours(Math.max(0, left)), to: cityName(f.city), fresh: f.fresh }; },
    at: () => trip().at,
    stopFilm, render, look(light) { globe?.day(light); if (open) render(); }, enter() { open = true; arrive = performance.now() + (still.matches ? 0 : 700); }, leave() { open = false; globe?.show(false); },
    acts: {
      bookFlight: book, flGo: confirm, showPass: pass, passport: () => passport(), landingFilm: async id => { const f = trip().flights.find(x => x.id === id); closeModal(); if (!await film(f)) toast("The film couldn't play here. A slow connection or an older computer can cause that."); passport(); },
      flSeat: v => { pick.seat = v; redraw(); },
      cancelFlight: async id => { if (await ask("Turn back? You lose the minutes you've flown and keep the ticket.")) { if (await act(D.cancelFlight(id))) toast(`Back in ${trip().city[0]}`); } }
    }
  };
  function redraw() { S.redrawModal(); }
}
