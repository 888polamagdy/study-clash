// What the phone page and the laptop page draw the same way: people's colours, the tab icons, the little desk lamp.
export const COLORS = ["#ffd60a", "#ff9f0a", "#30d158", "#64d2ff", "#bf5af2", "#ff6961", "#8f8dff", "#ac8e68"];
export const ICONS = {
  focus: "M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l3 2M9 2h6",
  rooms: "M3 20h18M12 20v-6M6 14h12L15 5H9z",
  travel: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3.500 6 3.500 9s-.5 6-3.500 9c-3-3-3.500-6-3.500-9s.5-6 3.500-9z",
  challenges: "M4 21V4h12l-2 4 2 4H4",
  knockout: "M3 4h5v6H3M3 14h5v6H3M8 7h5v10H8M13 12h8",
  ranks: "M7 4h10v5a5 5 0 0 1-10 0zM12 14v4M8 21h8M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3",
  me: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  admin: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"
};
export const CROWN = `<svg viewBox="0 0 24 16" aria-hidden="true"><path d="M2 15 1 4l6 4 5-7 5 7 6-4-1 11z"/></svg>`;
export const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k]}"/></svg>`;
export const lamp = lit => `<svg class="lampi${lit ? " lit" : ""}" viewBox="0 0 32 32" aria-hidden="true"><path class="beam" d="M11.5 14.5 21 16l8.5 12.5H8.5z"/><path d="M3 28.5h10M8 28.5 4.500 17l7-8.5"/><path class="head" d="M11.5 5.5l5-1.5 5 11.5-10.5-1.5z"/></svg>`;
// One fade shared by every lamp on the page
const defs = document.createElementNS("http://www.w3.org/2000/svg", "svg");
defs.setAttribute("width", "0"); defs.setAttribute("height", "0"); defs.setAttribute("aria-hidden", "true"); defs.style.position = "absolute";
defs.innerHTML = `<linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd60a" stop-opacity=".6"/><stop offset="1" stop-color="#ffd60a" stop-opacity=".12"/></linearGradient>`;
document.body.append(defs);
