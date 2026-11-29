// Hand-drawn Thanksgiving dishes (SVG, three-quarter view), one per tool. Drawn for Keepr in a warm,
// cosy illustrated style. Each dish is centred on 0,0 and sits on a plate about 120 x 64.

const plate = (rim = "#f3ede4") => `
  <ellipse cx="0" cy="8" rx="62" ry="32" fill="#3b2412" opacity=".22"/>
  <ellipse cx="0" cy="0" rx="60" ry="31" fill="#fffaf2" stroke="#e7dccb" stroke-width="2"/>
  <ellipse cx="0" cy="0" rx="50" ry="25" fill="${rim}"/>
  <ellipse cx="0" cy="0" rx="55" ry="28" fill="none" stroke="#d9b98a" stroke-width="1.6" stroke-dasharray="3 5"/>`;

export const DEFS = `
  <radialGradient id="pieFill" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#f0a04b"/><stop offset="1" stop-color="#c8662a"/></radialGradient>
  <linearGradient id="crust" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3c47c"/><stop offset="1" stop-color="#c98d45"/></linearGradient>
  <radialGradient id="roast" cx=".4" cy=".3" r=".75"><stop offset="0" stop-color="#f2b25c"/><stop offset=".6" stop-color="#c9772e"/><stop offset="1" stop-color="#8f4a1a"/></radialGradient>
  <radialGradient id="mash" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#eadcbc"/></radialGradient>
  <radialGradient id="bun" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#f6c776"/><stop offset=".7" stop-color="#d98d38"/><stop offset="1" stop-color="#a8611f"/></radialGradient>
  <radialGradient id="mac" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#ffd761"/><stop offset="1" stop-color="#e59a1d"/></radialGradient>
  <radialGradient id="cran" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#e0475a"/><stop offset="1" stop-color="#7d0f22"/></radialGradient>
  <radialGradient id="gravy" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#a5672f"/><stop offset="1" stop-color="#5e3412"/></radialGradient>
  <linearGradient id="bowl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dcd3c4"/></linearGradient>
  <filter id="coldFx"><feColorMatrix type="matrix" values=".3 .35 .1 0 .04  .3 .38 .1 0 .08  .32 .38 .22 0 .2  0 0 0 1 0"/></filter>`;

// a deep serving bowl (for mash, mac & cheese, beans, cranberry, gravy)
const bowl = (inner) => `
  <ellipse cx="0" cy="10" rx="50" ry="24" fill="#3b2412" opacity=".22"/>
  <path d="M-46 -2 Q-44 24 0 26 Q44 24 46 -2 Z" fill="url(#bowl)" stroke="#d9cdb8" stroke-width="1.5"/>
  <path d="M-40 10 Q0 22 40 10" fill="none" stroke="#6d8fbf" stroke-width="2" opacity=".55"/>
  <ellipse cx="0" cy="-2" rx="46" ry="20" fill="#fffaf2" stroke="#d9cdb8" stroke-width="1.5"/>
  ${inner}`;

const DISH = {
  // lattice pumpkin pie with whipped cream
  figma: () => plate() + `
    <ellipse cx="0" cy="0" rx="44" ry="22" fill="url(#crust)"/>
    <ellipse cx="0" cy="-1" rx="38" ry="18" fill="url(#pieFill)"/>
    ${[-24, -12, 0, 12, 24].map((x) => `<path d="M${x - 6} -16 L${x + 6} 16" stroke="#f3c47c" stroke-width="4" stroke-linecap="round" opacity=".9"/>`).join("")}
    ${Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return `<circle cx="${(Math.cos(a) * 42).toFixed(1)}" cy="${(Math.sin(a) * 21).toFixed(1)}" r="3.4" fill="#e9b064"/>`; }).join("")}
    <path d="M-6 -6 q6 -14 14 -2 q8 -8 10 4 q-12 10 -24 -2z" fill="#fffdf6" stroke="#eadfc8" stroke-width="1"/>`,
  // golden bread rolls
  whereby: () => plate() + [[-18, -6], [6, -9], [-6, 6], [18, 4], [28, -10]].map(([x, y]) => `
    <ellipse cx="${x}" cy="${y + 3}" rx="15" ry="9" fill="#7a4512" opacity=".25"/>
    <ellipse cx="${x}" cy="${y}" rx="15" ry="10" fill="url(#bun)"/>
    <ellipse cx="${x - 4}" cy="${y - 4}" rx="5" ry="2.5" fill="#fff3d6" opacity=".6"/>`).join("") + `<rect x="-36" y="10" width="12" height="8" rx="2" fill="#fde68a" stroke="#e2c25a"/>`,
  // mashed potatoes with butter and a gravy well
  zoom: () => bowl(`
    <ellipse cx="0" cy="-4" rx="40" ry="16" fill="url(#mash)"/>
    <path d="M-30 -6 q10 -10 20 0 q10 -10 20 0 q10 -8 18 2" stroke="#e6d6b0" stroke-width="3" fill="none"/>
    <ellipse cx="6" cy="-8" rx="13" ry="6" fill="url(#gravy)" opacity=".9"/>
    <rect x="-6" y="-16" width="11" height="8" rx="2" fill="#fde68a" stroke="#e2b84a" transform="rotate(-12)"/>
    <circle cx="-20" cy="-2" r="1.6" fill="#4d7c2e"/><circle cx="18" cy="-1" r="1.6" fill="#4d7c2e"/>`),
  // baked mac & cheese
  linear: () => bowl(`
    <ellipse cx="0" cy="-3" rx="41" ry="17" fill="url(#mac)"/>
    ${Array.from({ length: 22 }, (_, i) => { const x = ((i * 37) % 70) - 35, y = ((i * 19) % 26) - 15; return `<path d="M${x} ${y} q3 -4 6 0" stroke="#f9c54a" stroke-width="3" fill="none" stroke-linecap="round"/>`; }).join("")}
    ${[[-18, -8], [10, -12], [22, 0], [-4, 2]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="3.5" fill="#c46a12" opacity=".55"/>`).join("")}`),
  // herb stuffing with cranberries
  notion: () => plate() + `
    <ellipse cx="0" cy="-2" rx="42" ry="19" fill="#b87a3d"/>
    ${Array.from({ length: 26 }, (_, i) => { const x = ((i * 29) % 74) - 37, y = ((i * 17) % 30) - 17; return `<rect x="${x}" y="${y}" width="7" height="6" rx="2" fill="${i % 3 ? "#d9a05a" : "#8c5524"}" transform="rotate(${(i * 23) % 40} ${x} ${y})"/>`; }).join("")}
    ${[[-20, -6], [14, -10], [4, 6], [26, 2], [-8, 8]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#c0263b"/>`).join("")}
    ${[[-28, 0], [0, -12], [20, 8], [-12, -12]].map(([x, y]) => `<path d="M${x} ${y} l4 -3 l2 4z" fill="#4d8a2e"/>`).join("")}`,
  // green bean casserole with crispy onions
  slack: () => bowl(`
    <ellipse cx="0" cy="-3" rx="41" ry="17" fill="#6e9f3a"/>
    ${Array.from({ length: 16 }, (_, i) => { const x = ((i * 31) % 66) - 33, y = ((i * 13) % 24) - 14, a = (i * 47) % 180; return `<rect x="${x}" y="${y}" width="16" height="4" rx="2" fill="${i % 2 ? "#4f8a2a" : "#7fb24a"}" transform="rotate(${a} ${x + 8} ${y + 2})"/>`; }).join("")}
    ${Array.from({ length: 10 }, (_, i) => { const x = ((i * 23) % 56) - 28, y = ((i * 11) % 18) - 12; return `<path d="M${x} ${y} q4 -5 9 0" stroke="#d69a3a" stroke-width="3.2" fill="none" stroke-linecap="round"/>`; }).join("")}`),
  // mushrooms in gravy
  github: () => plate() + `
    <ellipse cx="0" cy="-1" rx="43" ry="19" fill="url(#gravy)"/>
    ${[[-22, -6], [-4, -10], [14, -4], [-12, 6], [8, 7], [26, -12], [28, 6]].map(([x, y]) => `
      <ellipse cx="${x}" cy="${y}" rx="9" ry="6" fill="#d8b48a"/><ellipse cx="${x}" cy="${y - 1}" rx="9" ry="4" fill="#a26b3c"/><rect x="${x - 2}" y="${y}" width="4" height="5" fill="#f0dcc0"/>`).join("")}
    <circle cx="-30" cy="4" r="2" fill="#4d7c2e"/><circle cx="2" cy="-14" r="2" fill="#4d7c2e"/>`,
  // a casserole with gravy (Loom's dish)
  loom: () => bowl(`
    <ellipse cx="0" cy="-3" rx="41" ry="17" fill="url(#gravy)"/>
    ${[[-20, -6], [0, -10], [18, -4], [-8, 4], [12, 6]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="8" ry="5" fill="#c08850"/>`).join("")}
    <path d="M-30 -4 q14 -6 28 0 q14 -6 26 2" stroke="#d9a76a" stroke-width="2" fill="none" opacity=".6"/>`),
  // cranberry sauce
  sentry: () => bowl(`
    <ellipse cx="0" cy="-3" rx="40" ry="16" fill="url(#cran)"/>
    ${Array.from({ length: 12 }, (_, i) => { const x = ((i * 27) % 60) - 30, y = ((i * 13) % 20) - 13; return `<circle cx="${x}" cy="${y}" r="3.2" fill="#b3192f"/>`; }).join("")}
    <ellipse cx="-12" cy="-10" rx="10" ry="3" fill="#ffffff" opacity=".35"/>`),
};

export function dish(key, state) {
  const art = (DISH[key] || DISH.github)();
  // half-eaten: the right half of the dish is gone, a few crumbs left on the plate
  const half = state === "half" ? `<path d="M4 -26 Q52 -24 52 0 Q50 26 4 27 Q20 0 4 -26z" fill="#f3ede4"/><circle cx="24" cy="-6" r="2" fill="#c98d45"/><circle cx="32" cy="8" r="1.6" fill="#c98d45"/><circle cx="18" cy="12" r="1.4" fill="#c98d45"/>` : "";
  return state === "cold" ? `<g filter="url(#coldFx)">${art}</g>` : art + half;
}

// the roast turkey centrepiece on a big platter
export const TURKEY = `
  <ellipse cx="0" cy="12" rx="96" ry="40" fill="#3b2412" opacity=".25"/>
  <ellipse cx="0" cy="4" rx="94" ry="40" fill="#fffaf2" stroke="#e7dccb" stroke-width="2"/>
  <ellipse cx="0" cy="4" rx="84" ry="34" fill="#f3ede4"/>
  ${[[-70, 6], [-58, -14], [64, -10], [72, 10], [-40, 24], [44, 24]].map(([x, y], i) => `<path d="M${x} ${y} q10 -10 20 0 q-10 10 -20 0z" fill="${i % 2 ? "#5d9a34" : "#3f7a26"}"/>`).join("")}
  ${[[-50, 18], [54, 16], [0, 30]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#f59e0b"/><circle cx="${x}" cy="${y}" r="6" fill="#fcd34d"/>`).join("")}
  ${[[-30, 26], [32, 28], [62, -2]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5" fill="#c0263b"/>`).join("")}
  <ellipse cx="0" cy="-4" rx="58" ry="30" fill="url(#roast)"/>
  <path d="M-46 -12 q46 -26 92 0" stroke="#ffd59a" stroke-width="5" fill="none" opacity=".55"/>
  <ellipse cx="-56" cy="10" rx="22" ry="13" fill="url(#roast)" transform="rotate(-20 -56 10)"/>
  <ellipse cx="56" cy="10" rx="22" ry="13" fill="url(#roast)" transform="rotate(20 56 10)"/>
  <rect x="-84" y="12" width="14" height="7" rx="3.5" fill="#fff7e8" transform="rotate(-30 -77 15)"/>
  <rect x="70" y="12" width="14" height="7" rx="3.5" fill="#fff7e8" transform="rotate(30 77 15)"/>
  <path d="M-12 -24 q12 -8 24 0" stroke="#fff3d6" stroke-width="3" fill="none" opacity=".7"/>`;
