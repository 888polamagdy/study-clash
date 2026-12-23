import * as D from "./core/data.js";
const $ = id => document.getElementById(id);
const open = () => location.replace("index.html"); // picks the laptop or the phone page

// A login that never finished joining only needs the code.
let half = false;
D.onAccount(a => {
  if (a?.member) return open();
  half = !!a;
  $("newLogin").hidden = half; $("user").disabled = $("pass").disabled = half;
  if (half) { $("err").textContent = `You're signed in as ${a.username}. Enter the invite code to finish.`; $("back").textContent = "Sign out"; }
});
$("back").onclick = async e => { if (half) { e.preventDefault(); await D.signOut(); open(); } };
$("show").onclick = () => {
  const on = $("pass").type === "password";
  $("pass").type = on ? "text" : "password"; $("show").textContent = on ? "Hide" : "Show"; $("show").setAttribute("aria-pressed", on);
};
$("joinForm").addEventListener("submit", async e => {
  e.preventDefault();
  $("err").textContent = ""; $("go").disabled = true; $("go").textContent = "Joining…";
  try { await (half ? D.enterCode($("code").value) : D.join($("code").value, $("user").value, $("pass").value)); open(); }
  catch (x) {
    $("err").textContent = x.message; $("go").disabled = false; $("go").textContent = "Join";
    ({ code: $("code"), username: $("user"), password: $("pass") })[x.code]?.focus();
  }
});
