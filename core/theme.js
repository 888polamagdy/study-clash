// Dark or light, for the phone app, the laptop and the join page. Kept on this device only: nothing goes to the database.
// Dark is what everyone starts with. "auto" follows the device. It runs before the page is drawn, so a light page never flashes black.
(function () {
  var KEY = "sc_look", root = document.documentElement, day = matchMedia("(prefers-color-scheme:light)");
  function get() { try { var v = localStorage.getItem(KEY); return v === "light" || v === "auto" ? v : "dark"; } catch (e) { return "dark"; } }
  function draw(v) {
    var light = v === "light" || (v === "auto" && day.matches), bar = document.querySelector("meta[name=theme-color]");
    light ? root.setAttribute("data-look", "light") : root.removeAttribute("data-look");
    if (bar) bar.content = light ? "#efeeea" : "#000000";
    dispatchEvent(new CustomEvent("look", { detail: light ? "light" : "dark" })); // the rooms, the Earth and the city change with it
  }
  var now = get();
  window.Look = { get: function () { return now; }, set: function (v) { now = v; try { localStorage.setItem(KEY, v); } catch (e) { /* private mode: until the page closes */ } draw(v); } };
  day.addEventListener("change", function () { draw(now); });
  addEventListener("storage", function (e) { if (e.key === KEY) draw(now = get()); });
  draw(now);
})();
