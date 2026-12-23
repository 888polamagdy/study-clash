// One link for everyone: a phone gets the phone page, a laptop or a tablet gets the big one, whichever address was opened or shared.
// It looks at what the device is, not at how wide the window is, so a small window on a laptop is still a laptop.
// If it is ever wrong: add ?view=phone or ?view=desktop to the link once. ?view=auto forgets that.
(function () {
  var n = navigator, ua = n.userAgent, small = Math.min(screen.width, screen.height);
  var finger = n.maxTouchPoints > 1 && matchMedia("(pointer:coarse)").matches && !matchMedia("(any-pointer:fine)").matches;
  // iPads and Android tablets say they are a Mac or leave out "Mobile". A phone that asks for the "desktop site" does too,
  // but its screen is small: the smallest tablets are 600 across, the largest phone about 480.
  var phone = /iPhone|iPod|Windows Phone/.test(ua) || (/Android/.test(ua) && /Mobile/.test(ua)) || (finger && small < 600);
  var kind = phone ? "phone" : "desktop", asked = (location.search.match(/[?&]view=(phone|desktop|auto)\b/) || [])[1];
  try { if (asked) asked === "auto" ? localStorage.removeItem("sc_view") : localStorage.setItem("sc_view", asked); asked = localStorage.getItem("sc_view"); } catch (e) { /* private mode: go by the device */ }
  if (asked === "phone" || asked === "desktop") kind = asked;
  if (!new RegExp("/" + kind + "\\.html$").test(location.pathname)) location.replace(kind + ".html" + location.hash);
})();
