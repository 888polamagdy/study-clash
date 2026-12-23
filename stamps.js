// Passport stamps: each city's landmark in its own ink. From the design in designs/desktop-v2/passport.js.
export const INK={Cairo:"#b3342b",Alexandria:"#1f5fa8",Istanbul:"#6b3fa0",Lisbon:"#2f7d4f",Kyoto:"#c2410c",["New York"]:"#1d3b66"};
// landmark outlines, drawn inside a 100x100 box
const ART={
 Cairo:`<path d="M14 70 L34 38 L54 70 Z M40 70 L58 44 L76 70 Z M64 70 L76 52 L88 70 Z" fill="none" stroke-width="2.4" stroke-linejoin="round"/><path d="M34 38 L40 70 M58 44 L62 70" stroke-width="1.2" opacity=".7"/><circle cx="76" cy="28" r="6" fill="none" stroke-width="2"/><path d="M8 72 H92" stroke-width="2"/>`,
 Alexandria:`<path d="M44 74 L46 40 H54 L56 74 Z" fill="none" stroke-width="2.4"/><path d="M42 40 H58 L56 32 H44 Z" fill="none" stroke-width="2"/><path d="M47 32 V24 H53 V32" fill="none" stroke-width="2"/><path d="M50 24 V18" stroke-width="2"/><path d="M53 28 L84 20 M53 30 L84 34" stroke-width="1.4" opacity=".7"/><path d="M12 80 Q24 74 36 80 T60 80 T84 80" fill="none" stroke-width="2"/><path d="M46 52 H54 M46 62 H54" stroke-width="1.2"/>`,
 Istanbul:`<path d="M30 70 V54 Q50 26 70 54 V70" fill="none" stroke-width="2.4"/><path d="M22 70 V60 Q30 50 38 60" fill="none" stroke-width="2"/><path d="M62 60 Q70 50 78 60 V70" fill="none" stroke-width="2"/><path d="M50 36 V28" stroke-width="2"/><path d="M14 72 V30 M86 72 V30" stroke-width="2.2"/><path d="M12 32 L14 24 L16 32 M84 32 L86 24 L88 32" fill="none" stroke-width="1.6"/><path d="M8 72 H92" stroke-width="2"/>`,
 Lisbon:`<rect x="20" y="40" width="60" height="28" rx="5" fill="none" stroke-width="2.4"/><path d="M26 46 H38 V56 H26 Z M44 46 H56 V56 H44 Z M62 46 H74 V56 H62 Z" fill="none" stroke-width="1.6"/><circle cx="32" cy="72" r="4" fill="none" stroke-width="2"/><circle cx="68" cy="72" r="4" fill="none" stroke-width="2"/><path d="M50 40 V26 L40 18 M50 26 L60 18" fill="none" stroke-width="1.6"/><path d="M8 78 L92 70" stroke-width="2"/>`,
 Kyoto:`<path d="M16 30 Q50 22 84 30" fill="none" stroke-width="3"/><path d="M22 40 H78" stroke-width="2.6"/><path d="M30 30 V76 M70 30 V76" stroke-width="3.2"/><path d="M50 32 V40" stroke-width="2"/><circle cx="50" cy="62" r="10" fill="none" stroke-width="1.6" opacity=".6"/><path d="M10 78 H90" stroke-width="2"/>`,
 ["New York"]:`<path d="M10 76 V54 H18 V44 H26 V76 M30 76 V36 L36 30 L42 36 V76 M46 76 V48 H56 V76 M60 76 V22 H64 V14 H66 V22 H70 V76 M74 76 V50 H86 V76" fill="none" stroke-width="2" stroke-linejoin="round"/><path d="M8 78 H92" stroke-width="2"/>`};
const SHAPE={Cairo:"rect",Alexandria:"circle",Istanbul:"oct",Lisbon:"round",Kyoto:"circle",["New York"]:"shield"};
function frame(shape){switch(shape){
 case "rect":return `<rect x="4" y="4" width="112" height="112" rx="6" fill="none" stroke-width="3"/><rect x="10" y="10" width="100" height="100" rx="3" fill="none" stroke-width="1.2"/>`;
 case "circle":return `<circle cx="60" cy="60" r="56" fill="none" stroke-width="3"/><circle cx="60" cy="60" r="49" fill="none" stroke-width="1.2" stroke-dasharray="2 3"/>`;
 case "oct":return `<path d="M36 4 H84 L116 36 V84 L84 116 H36 L4 84 V36 Z" fill="none" stroke-width="3"/><path d="M39 11 H81 L109 39 V81 L81 109 H39 L11 81 V39 Z" fill="none" stroke-width="1.2"/>`;
 case "round":return `<rect x="4" y="4" width="112" height="112" rx="26" fill="none" stroke-width="3"/><rect x="11" y="11" width="98" height="98" rx="20" fill="none" stroke-width="1.2" stroke-dasharray="4 3"/>`;
 default:return `<path d="M8 8 H112 V60 Q112 100 60 116 Q8 100 8 60 Z" fill="none" stroke-width="3"/><path d="M15 15 H105 V60 Q105 94 60 108 Q15 94 15 60 Z" fill="none" stroke-width="1.2"/>`}}
let uid=0;
export function stamp(city,code,date,opts={}){const ink=INK[city],id="ink"+(uid++);const rot=opts.rot??((city.length*37)%21-10);
 return `<svg class="ps-stamp${opts.cls?" "+opts.cls:""}" viewBox="0 0 120 120" style="--rot:${rot}deg;color:${ink}">
 <defs><filter id="${id}"><feTurbulence type="fractalNoise" baseFrequency="${.7+((city.length%3)*.15)}" numOctaves="2" seed="${city.length*7}"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 2.1"/><feComposite in="SourceGraphic" operator="in"/></filter></defs>
 <g filter="url(#${id})" stroke="currentColor" fill="currentColor" opacity=".9">
  ${frame(SHAPE[city])}
  <text x="60" y="${SHAPE[city]==="shield"?28:26}" text-anchor="middle" font-size="9" font-weight="800" letter-spacing="1.6" stroke="none">ARRIVED</text>
  <g transform="translate(25 22) scale(.7)" stroke-linecap="round">${ART[city]}</g>
  <text x="60" y="${SHAPE[city]==="shield"?88:SHAPE[city]==="oct"?86:90}" text-anchor="middle" font-size="12" font-weight="900" letter-spacing="1" stroke="none">${city.toUpperCase()}</text>
  <text x="60" y="${SHAPE[city]==="shield"?99:SHAPE[city]==="oct"?97:102}" text-anchor="middle" font-size="8" font-weight="700" letter-spacing="1.2" stroke="none">${code} · ${date.toUpperCase()}</text>
 </g></svg>`}
// the fine line pattern printed on passport paper
export const GUILL=`<svg class="pp-guill" viewBox="0 0 400 400" preserveAspectRatio="none">${Array.from({length:18},(_,i)=>`<ellipse cx="200" cy="200" rx="${190-i*4}" ry="${70+i*7}" transform="rotate(${i*10} 200 200)" fill="none" stroke="currentColor" stroke-width=".6"/>`).join("")}</svg>`;
