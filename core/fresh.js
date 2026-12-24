// Keeps an open page up to date. Without it a tab that stays open for days goes on with old rules, and two people see different ends for the same duel.
// Every few minutes, and when you come back to the tab, it reads version.json (made by tools/stamp.mjs, together with the data-v on this script).
// A newer version: a tab nobody looks at, with no timer running, loads it by itself; otherwise a small button waits. The timer lives in the database, so nothing is lost.
// First it gets every file fresh and checks it, because browsers keep old files for ten minutes and half old, half new breaks a page.
(function () {
  var mine = document.currentScript.getAttribute("data-v"), KEY = "sc_v", phone = /phone\.html$/.test(location.pathname), next = "", working = false, bar;
  var F = window.Fresh = { busy: function () { return true; }, check: check }; // the page says when it is busy, once it runs
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return mine; } }
  function used() { try { for (var i = 0; i < localStorage.length; i++) if (localStorage.key(i).indexOf("sc_") === 0) return true; } catch (e) { /* private mode */ } return false; }
  function put(v) { try { localStorage.setItem(KEY, v); return localStorage.getItem(KEY) === v; } catch (e) { return false; } }
  function sum(text) { // the same as in tools/stamp.mjs
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(text.replace(/\r\n/g, "\n").replace(/ data-v="[^"]*"/, ""))).then(function (b) { return Array.from(new Uint8Array(b)).slice(0, 8).map(function (x) { return x.toString(16).padStart(2, "0"); }).join(""); });
  }
  function read() { return fetch("version.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { if (!r.ok) throw 0; return r.json(); }); }
  // Every file of that version, straight from the server. False when one isn't there yet. A phone never uses the landing films.
  function collect(x) {
    return Promise.all(Object.keys(x.files).filter(function (f) { return !phone || f.indexOf("landing/") !== 0; }).map(function (f) { return fetch(f, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(sum).then(function (s) { return s === x.files[f]; }); })).then(function (all) { return all.every(Boolean); });
  }
  function load(asked) {
    if (working) return; working = true;
    read().then(function (x) { return collect(x).then(function (ok) { if (!ok) throw 0; if (!asked && !quiet()) return; put(x.v); location.reload(); }); }).catch(function () { if (asked) say("Couldn't update"); }).then(function () { working = false; });
  }
  function quiet() { return document.hidden && !F.busy(); }
  // One small button in a corner (above the tabs on a phone), in the colours of the page. It never moves, blinks or covers the timer.
  function say(text) {
    if (!bar) {
      var css = document.createElement("style"); css.textContent = "#fresh{position:fixed;z-index:9000;left:24px;bottom:24px;display:flex;align-items:center;gap:8px;width:auto;margin:0;min-height:32px;padding:0 14px;border:1px solid rgba(255,255,255,.14);border-radius:16px;background:#1c1c1e;color:#a1a1a8;font-family:inherit;font-size:13px;font-weight:500;line-height:16px;cursor:pointer;box-shadow:none}#fresh b{color:#fff;font-weight:500}:root[data-look=light] #fresh{background:#fff;color:#66635a;border-color:rgba(30,26,14,.16)}:root[data-look=light] #fresh b{color:#15140f}#fresh:hover b{text-decoration:underline}@media(max-width:600px){#fresh{left:50%;bottom:calc(100px + env(safe-area-inset-bottom));transform:translateX(-50%)}#fresh::before{content:'';position:absolute;inset:-8px}}";
      bar = document.createElement("button"); bar.id = "fresh"; bar.type = "button"; bar.append(document.createElement("span"), document.createElement("b")); bar.lastChild.textContent = "Update"; bar.onclick = function () { load(true); };
      document.head.append(css); document.body.append(bar);
    }
    bar.firstChild.textContent = text;
  }
  function step() { if (!next || next === mine) return; if (quiet()) load(false); else say("New version"); }
  function check() { return read().then(function (x) { next = x.v; step(); }).catch(function () { /* offline: next time */ }); }
  // The first time with this version: were all the files new too? If this device may still have old ones, load once more.
  if (get() !== mine) {
    if (!used()) put(mine);
    else read().then(function (x) { if (x.v === mine) return collect(x).then(function (ok) { if (ok && put(mine)) location.reload(); }); }).catch(function () { /* next time */ });
  }
  setTimeout(check, 20000); setInterval(check, 5 * 60000);
  document.addEventListener("visibilitychange", function () { if (document.hidden) step(); else check(); });
})();
