// The streak: seven lamps, one for each day, in the shape people hang out in the city you are in. Same order as ROUTE in rules.js.
// g: the glass that lights up. f: the frame. y: where the light is.
const LAMPS = [
  { y: 23, g: "M11 16h10l3 7-3 8H11l-3-8z", f: "M17.800 1.200a2.600 2.600 0 1 0 1.200 4 2.100 2.100 0 0 1-1.200-4zM16.500 6.500V8M16 8c-.5 3.500-5 4-5 8h10c0-4-4.500-4.500-5-8M11 16l-3 7 3 8h10l3-8-3-7M16 16v15M9.500 36h13l-1.500-5h-10z" }, // Cairo, a fanous
  { y: 11, g: "M12.500 8h7v6h-7z", f: "M16 2v2M12 8c0-5 8-5 8 0M12.500 8v6M19.500 8v6M10.500 14h11M12 14l-2.500 22h13L20 14M7.500 36h17M11 23l9.800-4M10.200 30l11.500-4.500M14.500 36v-3.500h3V36" }, // Alexandria, the lighthouse
  { y: 23, g: "M9 21c0-5 14-5 14 0 0 6-4 9-7 11-3-2-7-5-7-11z", f: "M16 2v3M16 5l-6 14M16 5l6 14M9 21c0-5 14-5 14 0 0 6-4 9-7 11-3-2-7-5-7-11zM9 21h14M16 32v4M12.500 18.500l3.500 9 3.500-9" }, // Istanbul, a glass lamp on chains
  { y: 21, g: "M9.500 14h13l-3 15h-7z", f: "M16 3v4M8 14l8-7 8 7zM9.500 14l3 15h7l3-15M16 14v15M11.500 29h9M16 29v7M12 36h8" }, // Lisbon, a street lantern
  { y: 20, g: "M16 9c8 0 9 6 9 11s-1 11-9 11-9-6-9-11 1-11 9-11z", f: "M16 2v5M12 7h8v2h-8zM16 9c8 0 9 6 9 11s-1 11-9 11-9-6-9-11 1-11 9-11zM8 14.500h16M7 20h18M8 25.500h16M12 31h8v2h-8zM16 33v4" }, // Kyoto, a paper lantern
  { y: 12, g: "M16 5a7 7 0 0 1 4.500 12.400h-9A7 7 0 0 1 16 5z", f: "M16 3v2M16 5a7 7 0 0 1 4.500 12.400h-9A7 7 0 0 1 16 5zM11.500 17.400l2 3h5l2-3M16 20.500V33M13 33h6M11 36h10M13.500 24h5" } // New York, a park lamp
];
// days: how long the streak is. The last lit lamp is the newest day; the next one waits.
export const lamps = (city, days, cls = "") => {
  const n = Math.min(7, days), L = LAMPS[city] || LAMPS[0];
  return `<span class="lamps ${cls}" aria-hidden="true">${[0, 1, 2, 3, 4, 5, 6].map(i => `<svg viewBox="0 0 32 40" class="${i < n ? "lit" : ""}${i === n - 1 ? " new" : ""}" style="--i:${i}"><circle class="lh" cx="16" cy="${L.y}" r="15"/><path class="lg" d="${L.g}"/><path class="lf" d="${L.f}"/></svg>`).join("")}</span>`;
};
