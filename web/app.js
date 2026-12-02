import { DEFS, dish, TURKEY } from "/dishes.js";
const $ = (s) => document.querySelector(s);
const usd = (n) => "$" + Math.round(n).toLocaleString("en-US");
const usd2 = (n) => "$" + Number(n).toFixed(2);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const EMOJI = { figma: "🥧", github: "🍗", slack: "🥗", notion: "🍠", linear: "🌽", zoom: "🥔", whereby: "🧈", loom: "🥘", sentry: "🍞" };
const FOOD = { figma: "#d9822b", github: "#b5651d", slack: "#7cc47f", notion: "#e8995a", linear: "#f2c94c", zoom: "#e9d8a6", whereby: "#f7e29b", loom: "#c97b4a", sentry: "#d4a373" };

// Uncle's lines, written from the real findings.
function roast(f) {
  const t = f.tool;
  if (f.kind === "dead") return `${t}? ${f.seats} plates set and nobody's touched it in ${f.idleDays ?? 30} days. That casserole has a fly on it.`;
  if (f.kind === "idle_seats") return `${t}: ${f.seats} seats at the table, ${f.active} people eating.${f.urgent ? ` And it renews in ${f.renewsInDays} days!` : ""}`;
  if (f.kind === "overlap") return `${t}? Two gravy boats for one turkey. Pick one.`;
  if (f.kind === "fading") return `${t} used to be popular. Now look at it. ${f.why}`;
  return `${t}: I can see the bill but not who used it. Suspicious.`;
}

function tableSvg(r) {
  const svg = $("#tableSvg");
  const find = Object.fromEntries((r?.findings || []).filter((f) => !f.key.startsWith("overlap") && f.kind !== "fading").map((f) => [f.key, f]));
  const bills = r?.bills?.length ? r.bills : ["figma", "github", "slack", "notion", "linear", "zoom", "whereby", "loom", "sentry"].map((k) => ({ key: k, tool: k[0].toUpperCase() + k.slice(1), seats: "?", active: null }));
  const leaves = [[150, 250, "#e0782a"], [740, 230, "#c9472c"], [690, 360, "#e9a23b"], [200, 350, "#c9472c"], [460, 150, "#e9a23b"], [600, 160, "#e0782a"]]
    .map(([x, y, c], i) => `<path d="M${x} ${y} l7 -10 l4 6 l8 -4 l-2 9 l9 3 l-9 4 l3 8 l-9 -3 l-4 8 l-3 -9z" fill="${c}" opacity=".85" transform="rotate(${i * 37} ${x} ${y})"/>`).join("");
  let g = `
  <defs>
    <linearGradient id="rock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6bd1"/><stop offset=".55" stop-color="#5b21b6"/><stop offset="1" stop-color="#2e1065"/></linearGradient>
    <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8f0d8"/><stop offset="1" stop-color="#7fd8b4"/></linearGradient>
    <radialGradient id="tabletop" cx=".45" cy=".35" r=".75"><stop offset="0" stop-color="#d79a5b"/><stop offset=".7" stop-color="#b9783e"/><stop offset="1" stop-color="#8f5426"/></radialGradient>
    ${DEFS}
  </defs>
  <path d="M40 395 C 60 470, 170 510, 260 520 C 320 556, 420 560, 470 556 C 560 560, 650 540, 700 520 C 790 500, 860 450, 862 395 Z" fill="url(#rock)"/>
  <path d="M250 515 l18 40 l14 -30 M520 545 l10 15 l12 -18 M660 510 l8 26 l10 -20" fill="#2e1065" opacity=".6"/>
  <ellipse cx="451" cy="395" rx="412" ry="92" fill="url(#grass)"/>
  <ellipse cx="451" cy="390" rx="412" ry="86" fill="none" stroke="#ffffff" stroke-opacity=".5" stroke-width="3"/>
  <circle cx="80" cy="378" r="22" fill="#4fbf8f"/><rect x="76" y="390" width="8" height="18" fill="#7a4a2a"/>
  <circle cx="828" cy="380" r="18" fill="#4fbf8f"/><rect x="824" y="390" width="7" height="16" fill="#7a4a2a"/>
  <!-- autumn harvest scatter on the grass rim (leaves and acorns, no pumpkins) -->
  <g class="harvest"><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#d9622b" transform="translate(74 400) rotate(0) scale(0.80)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(74 400) rotate(0) scale(0.80)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#c8402e" transform="translate(84 421) rotate(47) scale(0.98)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(84 421) rotate(47) scale(0.98)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#e9a23b" transform="translate(101 418) rotate(94) scale(1.15)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(101 418) rotate(94) scale(1.15)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#b8542a" transform="translate(125 439) rotate(141) scale(0.89)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(125 439) rotate(141) scale(0.89)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#f0b43c" transform="translate(155 435) rotate(188) scale(1.06)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(155 435) rotate(188) scale(1.06)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#a8361f" transform="translate(190 454) rotate(235) scale(0.80)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(190 454) rotate(235) scale(0.80)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#d9622b" transform="translate(230 448) rotate(282) scale(0.98)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(230 448) rotate(282) scale(0.98)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#c8402e" transform="translate(275 465) rotate(329) scale(1.15)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(275 465) rotate(329) scale(1.15)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#e9a23b" transform="translate(323 457) rotate(16) scale(0.89)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(323 457) rotate(16) scale(0.89)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#b8542a" transform="translate(373 472) rotate(63) scale(1.06)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(373 472) rotate(63) scale(1.06)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#f0b43c" transform="translate(425 461) rotate(110) scale(0.80)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(425 461) rotate(110) scale(0.80)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#a8361f" transform="translate(477 473) rotate(157) scale(0.98)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(477 473) rotate(157) scale(0.98)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#d9622b" transform="translate(529 460) rotate(204) scale(1.15)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(529 460) rotate(204) scale(1.15)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#c8402e" transform="translate(579 469) rotate(251) scale(0.89)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(579 469) rotate(251) scale(0.89)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#e9a23b" transform="translate(627 453) rotate(298) scale(1.06)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(627 453) rotate(298) scale(1.06)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#b8542a" transform="translate(672 460) rotate(345) scale(0.80)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(672 460) rotate(345) scale(0.80)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#f0b43c" transform="translate(712 442) rotate(32) scale(0.98)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(712 442) rotate(32) scale(0.98)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#a8361f" transform="translate(747 447) rotate(79) scale(1.15)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(747 447) rotate(79) scale(1.15)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#d9622b" transform="translate(777 427) rotate(126) scale(0.89)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(777 427) rotate(126) scale(0.89)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#c8402e" transform="translate(801 430) rotate(173) scale(1.06)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(801 430) rotate(173) scale(1.06)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#e9a23b" transform="translate(818 409) rotate(220) scale(0.80)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(818 409) rotate(220) scale(0.80)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#b8542a" transform="translate(828 412) rotate(267) scale(0.98)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(828 412) rotate(267) scale(0.98)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#e9a23b" transform="translate(150 352) rotate(0) scale(0.75)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(150 352) rotate(0) scale(0.75)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#b8542a" transform="translate(250 330) rotate(61) scale(0.75)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(250 330) rotate(61) scale(0.75)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#f0b43c" transform="translate(660 335) rotate(122) scale(0.75)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(660 335) rotate(122) scale(0.75)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#a8361f" transform="translate(760 355) rotate(183) scale(0.75)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(760 355) rotate(183) scale(0.75)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#d9622b" transform="translate(520 318) rotate(244) scale(0.75)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(520 318) rotate(244) scale(0.75)"/><path d="M0 -9 L3 -3 L9 -5 L6 1 L11 4 L4 5 L5 11 L0 7 L-5 11 L-4 5 L-11 4 L-6 1 L-9 -5 L-3 -3 Z" fill="#c8402e" transform="translate(330 322) rotate(305) scale(0.75)"/><path d="M0 7 L0 13" stroke="#6b3f1d" stroke-width="1.4" transform="translate(330 322) rotate(305) scale(0.75)"/><g transform="translate(200 420)"><ellipse cx="0" cy="2" rx="5" ry="6" fill="#a86b32"/><path d="M-6 -2 q6 -6 12 0z" fill="#5e3a1a"/></g><g transform="translate(700 425)"><ellipse cx="0" cy="2" rx="5" ry="6" fill="#a86b32"/><path d="M-6 -2 q6 -6 12 0z" fill="#5e3a1a"/></g><g transform="translate(470 462)"><ellipse cx="0" cy="2" rx="5" ry="6" fill="#a86b32"/><path d="M-6 -2 q6 -6 12 0z" fill="#5e3a1a"/></g></g>
`;
  // When the illustrated table PNG is present, only the island is drawn here; the PNG and hotspots sit on top.
  // contact shadow so the illustrated table sits on the grass instead of hovering
  if (ART) { svg.innerHTML = pedestal(r); renderHotspots(r, bills, find); return; }
  g += `
  <!-- shadow and legs: the table stands on the grass -->
  <ellipse cx="450" cy="446" rx="300" ry="38" fill="#2e1065" opacity=".26"/>
  ${[[230, 330], [658, 330], [440, 346]].map(([x, y]) => `<rect x="${x}" y="${y}" width="22" height="${438 - y}" rx="7" fill="#6b3f1d"/><rect x="${x + 5}" y="${y}" width="7" height="${438 - y}" rx="3" fill="#8f5a2e"/><ellipse cx="${x + 11}" cy="440" rx="16" ry="5" fill="#2e1065" opacity=".35"/>`).join("")}
  <!-- the round table -->
  <ellipse cx="450" cy="262" rx="352" ry="150" fill="#6b3f1d"/>
  <ellipse cx="450" cy="250" rx="352" ry="150" fill="url(#tabletop)"/>
  <clipPath id="topClip"><ellipse cx="450" cy="250" rx="350" ry="148"/></clipPath>
  <g clip-path="url(#topClip)">${[-120, -60, 0, 60, 120].map((d) => `<path d="M${450 + d * 2.6} ${102 + Math.abs(d) * .25} Q${450 + d * 2.9} 250 ${450 + d * 2.6} ${398 - Math.abs(d) * .25}" stroke="#8f5426" stroke-width="1.5" fill="none" opacity=".35"/>`).join("")}</g>
  <ellipse cx="450" cy="250" rx="352" ry="150" fill="none" stroke="#f0c48a" stroke-opacity=".5" stroke-width="2"/>
  ${leaves}
  <g transform="translate(450 250)">${TURKEY}</g>
  <text x="450" y="318" text-anchor="middle" class="sub" style="font:600 14px 'IBM Plex Mono';fill:#fff;paint-order:stroke;stroke:#5b21b6;stroke-width:5px">the bill: ${r?.spend ? usd2(r.spend) + "/mo" : "?"}</text>`;
  const n = bills.length;
  let plates = "";
  bills.forEach((b, i) => {
    const f = find[b.key];
    const state = f?.kind === "dead" ? "cold" : f?.kind === "idle_seats" ? "half" : "hot";
    const used = state === "cold" ? "untouched" : b.active != null ? `${b.active}/${b.seats} eating` : "";
    plates += `<g class="plate ${state}" data-a="${(-Math.PI / 2 + (i / n) * Math.PI * 2 + Math.PI / n).toFixed(4)}"><title>${esc(b.tool)}: ${esc(used)}${f ? " · " + esc(f.action) : ""}</title>
      ${dish(b.key, state)}
      ${state === "hot" ? `<g class="steam"><path d="M-12 -24 q-6 -10 0 -20"/><path d="M8 -26 q6 -10 0 -20" style="animation-delay:.8s"/></g>` : ""}
      ${state === "cold" ? `<g class="fly"><ellipse cx="24" cy="-30" rx="6" ry="4" fill="#24133f"/><ellipse cx="20" cy="-36" rx="5" ry="3" fill="#cfe4ff" opacity=".9"/><ellipse cx="28" cy="-36" rx="5" ry="3" fill="#cfe4ff" opacity=".9"/></g>` : ""}
      <text x="0" y="50" text-anchor="middle" class="label">${esc(b.tool)}</text>
      <text x="0" y="66" text-anchor="middle" class="sub">${esc(used)}</text></g>`;
  });
  svg.innerHTML = g + `<g id="plates">${plates}</g>`;
  spin();
}


// ---- The round harvest pedestal the illustrated table stands on ----
function pedestal(r) {
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const COLS = ["#e0621f", "#c93a22", "#f0a530", "#b5471f", "#e8862a", "#9e2e1c", "#f6c445", "#d4552a"];
  const leaf = (x, y, sc, rot, c) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(0)}) scale(${sc.toFixed(2)})">
    <path d="M0 -14 L4 -5 L13 -8 L9 1 L17 6 L6 7 L7 16 L0 10 L-7 16 L-6 7 L-17 6 L-9 1 L-13 -8 L-4 -5 Z" fill="${c}"/>
    <path d="M0 10 L0 -9 M0 -1 L-8 -5 M0 -1 L8 -5 M0 4 L-9 5 M0 4 L9 5" stroke="#00000033" stroke-width="1.2" fill="none"/></g>`;
  const ring = (rx, ry, n, size, cy = 300) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.15, j = 1 + (rnd() - .5) * .08;
    return { x: 450 + Math.cos(a) * rx * j, y: cy + Math.sin(a) * ry * j, a };
  });
  // back half first, front half last, so the front of the wreath overlaps the back
  const items = [];
  for (const p of ring(418, 196, 70, 1)) items.push({ ...p, k: "leaf", sc: 1.1 + rnd() * .9 });
  for (const p of ring(388, 178, 46, 1)) items.push({ ...p, k: "leaf", sc: .9 + rnd() * .7 });
  for (const p of ring(405, 188, 16, 1)) items.push({ ...p, k: rnd() < .55 ? "berries" : "acorn" });
  items.sort((a, b) => a.y - b.y);
  const draw = (p) => p.k === "leaf" ? leaf(p.x, p.y, p.sc, rnd() * 360, COLS[Math.floor(rnd() * COLS.length)])
    : p.k === "berries" ? `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})">${[[-5, 0], [4, -2], [0, 5], [7, 5], [-6, 7]].map(([dx, dy]) => `<circle cx="${dx}" cy="${dy}" r="4.2" fill="#b3122e"/><circle cx="${dx - 1.3}" cy="${dy - 1.3}" r="1.2" fill="#fff" opacity=".55"/>`).join("")}</g>`
    : `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${(rnd() * 60 - 30).toFixed(0)})"><ellipse cx="0" cy="3" rx="6" ry="8" fill="#a86b32"/><path d="M-7 -2 q7 -8 14 0z" fill="#5e3a1a"/><path d="M0 -6 v-4" stroke="#5e3a1a" stroke-width="2"/></g>`;
  // a ring of the actual bills the feast sits on: overlapping invoices and curled receipts,
  // a few stamped with the real findings
  const cuts = (r?.findings || []).filter((f) => f.saving > 0 && !f.key.startsWith("overlap"));
  const stamps = cuts.slice(0, 4).map((f) => (f.kind === "dead" ? `${f.tool.toUpperCase()}: UNUSED` : f.urgent ? `${f.tool.toUpperCase()}: RENEWS ${f.renewsInDays}D` : `${f.tool.toUpperCase()}: ${f.seats - f.active} IDLE`));
  const N = 96, sheets = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + rnd() * .05;
    sheets.push({ a, x: 450 + Math.cos(a) * (434 + rnd() * 24), y: 372 + Math.sin(a) * (202 + rnd() * 14), rot: (rnd() - .5) * 50, curl: rnd() < .25 });
  }
  sheets.sort((p, q) => p.y - q.y);
  const frontSlots = sheets.filter((p) => Math.sin(p.a) > .55).sort((p, q) => p.x - q.x);
  stamps.forEach((txt, k) => { const p = frontSlots[Math.floor(((k + .5) / stamps.length) * frontSlots.length)]; if (p) p.stamp = txt; });
  const paper = (p) => {
    const lines = [-10, -5, 0, 5, 10].map((dy, j) => `<path d="M-13 ${dy} h${j === 0 ? 14 : 24 - (j % 2) * 8}" stroke="#c9c2d6" stroke-width="1.6"/>`).join("");
    const body = p.curl
      ? `<path d="M-10 -26 h20 v46 l-3 3 l-3 -3 l-4 3 l-3 -3 l-4 3 l-3 -3 z" fill="#fffdf7" stroke="#d9d0e8" stroke-width="1"/><path d="M-6 -18 h12 M-6 -12 h9 M-6 -6 h12 M-6 0 h7" stroke="#c9c2d6" stroke-width="1.6"/><path d="M-6 8 h12" stroke="#e5484d" stroke-width="2"/>`
      : `<rect x="-18" y="-22" width="36" height="44" rx="2" fill="#fffdf7" stroke="#d9d0e8" stroke-width="1"/><path d="M-13 -16 h10" stroke="#7c3bed" stroke-width="2.4"/>${lines}<path d="M4 15 h10" stroke="#24133f" stroke-width="2"/>`;
    return `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.rot.toFixed(0)})"><rect x="-17" y="-19" width="36" height="44" rx="2" fill="#1a0840" opacity=".18"/>${body}</g>`;
  };
  const stamp = (p) => { const w = p.stamp.length * 7.2 + 18;
    return `<g transform="translate(${p.x.toFixed(1)} ${(p.y + 6).toFixed(1)}) rotate(${(-10 + rnd() * 6).toFixed(0)})"><rect x="${-w / 2}" y="-11" width="${w}" height="22" rx="3" fill="#fffdf7" stroke="#e5484d" stroke-width="2.4"/><text x="0" y="4.5" text-anchor="middle" style="font:700 11px 'IBM Plex Mono';fill:#e5484d">${esc(p.stamp)}</text></g>`; };
  const papers = sheets.map(paper).join("") + sheets.filter((p) => p.stamp).map(stamp).join("");
  return `<defs>
      <radialGradient id="pedTop" cx=".5" cy=".42" r=".6"><stop offset="0" stop-color="#b48cff"/><stop offset=".6" stop-color="#8b4cf6"/><stop offset="1" stop-color="#6d28d9"/></radialGradient>
      <linearGradient id="pedSide" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6d28d9"/><stop offset="1" stop-color="#3b0f86"/></linearGradient>
      <filter id="pedGlow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="22"/></filter>
    </defs>
    <ellipse cx="450" cy="350" rx="430" ry="200" fill="#8b5cf6" opacity=".55" filter="url(#pedGlow)"/>
    ${papers}
    <ellipse cx="450" cy="362" rx="410" ry="192" fill="url(#pedSide)"/>
    <rect x="40" y="300" width="820" height="62" fill="url(#pedSide)"/>
    <path d="M40 362 A410 192 0 0 0 860 362" fill="none" stroke="#c4a3ff" stroke-width="5" opacity=".9"/>
    <path d="M40 330 A410 192 0 0 0 860 330" fill="none" stroke="#e9d8ff" stroke-width="2" opacity=".35"/>
    <ellipse cx="450" cy="300" rx="410" ry="192" fill="url(#pedTop)"/>
    <ellipse cx="450" cy="300" rx="410" ry="192" fill="none" stroke="#d8c4ff" stroke-width="4" opacity=".85"/>
    <ellipse cx="450" cy="300" rx="400" ry="186" fill="none" stroke="#f3e8ff" stroke-width="1.5" opacity=".5"/>
    <ellipse cx="450" cy="420" rx="300" ry="40" fill="#2e1065" opacity=".38"/>
    ${items.filter((p) => p.y < 300).map(draw).join("")}
    <g id="wreathFront">${items.filter((p) => p.y >= 300).map(draw).join("")}</g>`;
}

// ---- Illustrated table (PNG sprite) with interactive dish hotspots ----
// Dish positions on /assets/feast-table.png, in percent of the stage. Tune these to the final art.
const SPOTS = {               // [top%, left%], measured on feast-table.png (1376 x 768)
  turkey: [50, 50],          // the bill, just under the turkey
  figma: [26, 37],           // pie
  sentry: [26, 55],          // cranberry sauce
  github: [24, 66],          // pitcher & cider
  whereby: [37, 75],         // dinner rolls
  zoom: [43, 23],            // mashed potatoes
  linear: [58, 24],          // mac & cheese
  notion: [71, 35],          // stuffing
  loom: [72, 54],            // mushroom casserole (the cold one)
  slack: [60, 72],           // green salad
};
let ART = false, selected = null, lastReport = null, lastBills = [], lastFind = {};
const pct = (b) => (b.active != null && Number(b.seats) > 0 ? b.active / Number(b.seats) : null);
function seatLine(b, f) {
  if (f?.kind === "dead") return `${b.tool}? ${b.seats} plates set and nobody's touched it. That casserole has a fly on it.`;
  return `${b.tool}: ${b.seats} seat${b.seats == 1 ? "" : "s"} at the table, ${b.active ?? "?"} ${b.active == 1 ? "person" : "people"} eating.${f?.urgent ? ` And it renews in ${f.renewsInDays} days!` : ""}`;
}
function renderHotspots(r, bills, find) {
  lastReport = r; lastBills = bills; lastFind = find;
  const box = $("#hotspots");
  if (!box) return;
  const nodes = bills.map((b) => {
    const [top, left] = SPOTS[b.key] || [50, 50];
    const p = pct(b), f = find[b.key];
    const low = f?.kind === "dead" || (p != null && p < 0.25);
    const label = f?.kind === "dead" ? "0 eating" : b.active != null ? `${b.active}/${b.seats} eating` : "";
    return `<button type="button" class="dish-node${low ? " low" : ""}${selected === b.key ? " selected" : ""}" data-key="${esc(b.key)}" style="top:${top}%;left:${left}%" aria-pressed="${selected === b.key}" aria-label="${esc(b.tool)}: ${esc(label)}">
      ${f?.kind === "dead" ? '<span class="cold-patch" aria-hidden="true"><span class="flyer">🪰</span></span>' : ""}
      <span class="dish-tag">${esc(b.tool)}${low ? '<span class="leftover-badge" aria-hidden="true">leftovers</span>' : ""}</span>
      <span class="dish-use">${esc(label)}</span></button>`;
  }).join("");
  const [tt, tl] = SPOTS.turkey;
  box.innerHTML = `<div class="bill-pill" style="top:${tt}%;left:${tl}%">the bill: ${r?.spend ? usd2(r.spend) + "/mo" : "?"}</div>` + nodes;
}
document.addEventListener("click", (e) => {
  const node = e.target.closest?.(".dish-node");
  if (!node) return;
  selected = node.dataset.key;
  const b = lastBills.find((x) => x.key === selected);
  if (b) { clearInterval(timer); $("#bubble").textContent = seatLine(b, lastFind[selected]); nudge("lean"); timer = setTimeout(() => lastReport && startBubble(lastReport), 12000); }
  renderHotspots(lastReport, lastBills, lastFind);
});
function initArt() {
  const img = $("#feastImg");
  if (!img) return;
  const ok = () => { ART = true; const st = $("#feastStage"); st.style.aspectRatio = `${img.naturalWidth} / ${img.naturalHeight}`; st.classList.add("has-art"); tableSvg(lastReport || null); };
  const bad = () => { ART = false; img.remove(); $("#feastStage")?.classList.remove("has-art"); };
  if (img.complete) { img.naturalWidth ? ok() : bad(); } else { img.addEventListener("load", ok); img.addEventListener("error", bad); }
}

// The lazy Susan: dishes slowly turn around the table; back plates shrink, front plates grow.
let spinOn = false, t0 = performance.now();
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
function place(now) {
  const els = [...document.querySelectorAll("#plates .plate")];
  const off = still ? 0 : ((now - t0) / 1000) * 0.12;
  for (const el of els) {
    const a = Number(el.dataset.a) + off;
    const x = 450 + Math.cos(a) * 262, y = 250 + Math.sin(a) * 104;
    const s = 0.86 + 0.2 * ((Math.sin(a) + 1) / 2);
    el.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(3)})`);
    el.dataset.y = y;
  }
  // Re-stack only when the back-to-front order changes (moving nodes every frame restarts the steam).
  const g = document.getElementById("plates");
  const sorted = [...els].sort((p, q) => p.dataset.y - q.dataset.y);
  if (g && sorted.some((el, i) => el !== els[i])) sorted.forEach((el) => g.appendChild(el));
}
function spin() {
  place(performance.now());
  if (spinOn || still) return;
  spinOn = true;
  const loop = (now) => { place(now); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}

let lines = [], li = 0, timer = null;
function nudge(kind = "talk") {
  const u = $("#uncle"); if (!u) return;
  u.classList.remove("talk", "lean"); void u.offsetWidth; u.classList.add(kind);
}
function startBubble(r) {
  lines = (r.findings || []).filter((f) => f.kind !== "unmeasured").slice(0, 7).map(roast);
  if (r.totals) lines.push(`All in, that's ${usd(r.totals.year)} a year of leftovers. I drafted the letters. You send them.`);
  clearInterval(timer); li = 0;
  if (!lines.length) return;
  $("#bubble").textContent = lines[0]; nudge();
  timer = setInterval(() => { li = (li + 1) % lines.length; $("#bubble").textContent = lines[li]; nudge(); }, 4500);
}

function render(r) {
  lastReport = r;
  tableSvg(r);
  if (!r || !r.bills) return;
  $("#total").textContent = usd(r.totals.year);
  $("#spend").textContent = usd2(r.spend);
  $("#month").textContent = `${r.company} · ${r.month}`;
  $("#saved").textContent = `${usd(r.totals.year)}/yr`;
  const dead = new Set(r.findings.filter((f) => f.kind === "dead").map((f) => f.key));
  $("#receipt").innerHTML = r.bills.map((b) => `<li class="${dead.has(b.key) ? "dead" : ""}"><span class="em">${EMOJI[b.key] || "🍽️"}</span>
    <span><span class="n">${esc(b.tool)}</span><span class="tag ${b.live ? "live" : "sample"}" title="${esc(b.measured || "")}">${b.live ? "LIVE" : "SAMPLE"}</span><span class="p">${esc(b.plan || "")} · renews ${esc(b.renewsOn || "?")}</span></span>
    <span class="u">${b.active ?? "?"}/${b.seats}</span><span class="c">${usd2(b.monthly)}</span></li>`).join("");
  if (r.summary) { $("#summary").classList.remove("hidden"); $("#summary").innerHTML = `${esc(r.summary)}<small>written by ${esc(r.summaryBy || r.model + " in Ollama, inside this Sprite")}</small>`; }
  $("#findings").innerHTML = r.findings.map((f) => `<li class="${f.kind === "fading" ? "watch" : ""}">
    <span class="act">${EMOJI[f.key] || "🍽️"} ${esc(f.tool)}: ${esc(f.action)}${f.urgent ? `<span class="urgent">renews in ${f.renewsInDays} days</span>` : ""}</span>
    <span class="save">${f.saving ? usd(f.saving) + "/yr" : ""}</span>
    <span class="why">${esc(f.why)}${f.pricing?.lines?.length ? ` · Pricing page today (Apify): ${esc(f.pricing.lines.slice(0, 3).join(" · "))}` : ""}</span>
    <span class="roast">“${esc(roast(f))}”</span></li>`).join("") || `<li class="empty">Every plate is clean. Uncle is proud of you.</li>`;
  $("#filed").textContent = r.drafts?.length ? `${r.drafts.length} draft letters and the full report are in Box › Keepr. ${r.slack?.ts ? "The summary went to Slack." : ""} Nothing is cancelled or sent by Keepr.` : "";
  startBubble(r);
  renderAI(r.ai || []);
}

async function renderAI(rows) {
  if (!rows.length) return;
  let tests = {};
  try { tests = (await (await fetch("/api/ai")).json()).tests || {}; } catch {}
  $("#ai").classList.remove("hidden");
  $("#aiRows").innerHTML = rows.map((r) => {
    const t = tests[r.task];
    const pct = r.cheapPer1k != null && r.per1k ? Math.round((1 - r.cheapPer1k / r.per1k) * 100) : null;
    const pairs = t?.pairs?.length ? `<div class="pairs"><table><tr><th>Real call</th><th>Paid model said</th><th>Cheaper cousin said</th><th></th></tr>${t.pairs.slice(0, 4).map((p) => `<tr><td>${esc(p.prompt)}</td><td>${esc(p.expensive)}</td><td>${esc(p.cheap)}</td><td class="${p.ok ? "ok" : "no"}">${p.ok ? "same" : "differs"}</td></tr>`).join("")}</table></div>` : "";
    return `<div class="airow"><header><b>${esc(r.task)}</b><span class="mono small">${r.calls} real calls · ${esc(Object.keys(r.models).join(", "))}</span></header>
      <div style="margin-top:6px"><b>${esc(r.action)}</b>${r.action.startsWith("switch") && pct > 0 ? ` <span class="ok">${pct}% less per call</span>` : ""} <span class="muted">${esc(r.why)}</span></div>${pairs}</div>`;
  }).join("");
}

let pollStart = 0, shownLatest = false;
async function poll() {
  const s = await (await fetch("/api/status")).json();
  // Show the latest finished audit straight away; a fresh one swaps in when it's done.
  if (!shownLatest) { shownLatest = true; render(await (await fetch("/api/report")).json()); }
  if (s.steps?.length) {
    $("#log").classList.remove("hidden");
    $("#log").innerHTML = s.steps.map((x) => `<li>${esc(x.s)} <span class="muted">· ${(x.at / 1000).toFixed(1)}s</span></li>`).join("");
    $("#bubble").textContent = `Hmm... ${s.steps[s.steps.length - 1].s}`;
  }
  if (s.running) {
    if (Date.now() - pollStart > 20e3) $("#run").textContent = "Fresh audit still running… (showing the last one)";
    return setTimeout(poll, 2500);
  }
  $("#run").disabled = false; $("#run").textContent = "Ask Uncle Keepr again";
  render(await (await fetch("/api/report")).json());
}

$("#run").addEventListener("click", async () => {
  $("#run").disabled = true; $("#run").textContent = "Uncle is checking the plates…";
  clearInterval(timer); $("#bubble").textContent = "Right. Let me see the bills.";
  await fetch("/api/run", { method: "POST" });
  pollStart = Date.now(); shownLatest = false;
  setTimeout(poll, 800);
});

$("#askForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const q = $("#q").value.trim() || $("#q").placeholder;
  $("#answer").classList.remove("hidden"); $("#answer").textContent = "Uncle is thinking back…";
  try {
    const r = await (await fetch("/api/ask?q=" + encodeURIComponent(q))).json();
    $("#answer").innerHTML = `<b>Uncle Keepr:</b> ${esc(r.answer)}<ul>${(r.sources || []).slice(0, 4).map((s) => `<li>${esc(s.text)}</li>`).join("")}</ul>`;
  } catch { $("#answer").textContent = "Uncle dozed off. Try again in a moment."; }
});

initArt();
tableSvg(null);
fetch("/api/report").then((r) => r.json()).then(render).catch(() => {});

// ---- Bring your own table ----
const TRY_ROWS = [
  { tool: "Figma", price: 16, seats: 6, active: 2, renewsInDays: 5 },
  { tool: "Notion", price: 12, seats: 10, active: 9, renewsInDays: 40 },
  { tool: "Zoom", price: 15.99, seats: 4, active: 0, renewsInDays: 12 },
  { tool: "Your mystery tool", price: 20, seats: 5, active: 1, renewsInDays: 30 },
];
function tryRow(x = { tool: "", price: "", seats: "", active: "", renewsInDays: "" }) {
  const tr = document.createElement("tr");
  tr.innerHTML = `<td><input name="tool" value="${esc(x.tool)}" aria-label="Tool"></td><td><input name="price" type="number" min="0" step="0.01" value="${esc(x.price)}" aria-label="Price per seat per month"></td>
    <td><input name="seats" type="number" min="1" value="${esc(x.seats)}" aria-label="Seats paid"></td><td><input name="active" type="number" min="0" value="${esc(x.active)}" aria-label="People using it"></td>
    <td><input name="renewsInDays" type="number" min="0" value="${esc(x.renewsInDays)}" aria-label="Renews in days"></td><td><button type="button" class="del" aria-label="Remove">×</button></td>`;
  tr.querySelector(".del").addEventListener("click", () => tr.remove());
  $("#tryTable tbody").appendChild(tr);
}
TRY_ROWS.forEach(tryRow);
$("#tryAdd").addEventListener("click", () => tryRow());
$("#tryRun").addEventListener("click", async () => {
  const tools = [...document.querySelectorAll("#tryTable tbody tr")].map((tr) => Object.fromEntries([...tr.querySelectorAll("input")].map((i) => [i.name, i.value]))).filter((x) => x.tool && x.seats);
  const out = $("#tryOut"); out.classList.remove("hidden"); out.textContent = "Uncle is looking at your table…";
  try {
    const r = await (await fetch("/api/try", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tools }) })).json();
    const cuts = r.findings.filter((f) => f.kind !== "unmeasured");
    out.innerHTML = `<div class="try-total">Leftovers: <span>${usd(r.totals.year)}</span> a year <small class="muted mono">from ${usd(r.spend * 12)}/yr</small></div>
      <ul class="cuts">${cuts.map((f) => `<li><span class="act">${esc(f.tool)}: ${esc(f.action)}${f.urgent ? `<span class="urgent">renews in ${f.renewsInDays} days</span>` : ""}</span><span class="save">${f.saving ? usd(f.saving) + "/yr" : ""}</span><span class="roast">“${esc(roast(f))}”</span></li>`).join("") || `<li class="empty">Every plate is clean. Uncle is proud of you.</li>`}</ul>`;
    const top = cuts.find((f) => f.saving > 0);
    if (top) { clearInterval(timer); $("#bubble").textContent = roast(top); timer = setTimeout(() => lastReport && startBubble(lastReport), 12000); }
  } catch { out.textContent = "Uncle dozed off. Try again in a moment."; }
});

// ---- Uncle's memory: Sprite checkpoints ----
fetch("/api/checkpoints").then((r) => r.json()).then(({ checkpoints }) => {
  const list = (checkpoints || []).filter((c) => c.comment.startsWith("Keepr audit"));
  if (!list.length) return;
  $("#memory").classList.remove("hidden");
  $("#memList").innerHTML = list.map((c) => `<li><span class="v">${esc(c.id)}</span><b>${esc(c.comment.replace(/^Keepr audit /, ""))}</b><span class="t">frozen ${new Date(c.at).toLocaleString()}</span></li>`).join("");
}).catch(() => {});

// ---- Uncle's voice: the browser reads his lines out loud (no service, nothing sent anywhere) ----
let voiceOn = false, voice = null;
function pickVoice() {
  const vs = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
  voice = vs.find((v) => /(Daniel|Fred|Ralph|Guy|David|Mark|George|Alex|Male)/i.test(v.name)) || vs.find((v) => /en-US/i.test(v.lang)) || vs[0] || null;
}
if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; } else $("#voice").remove();
function say(text) {
  if (!voiceOn || !("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/\$/g, " dollars ").replace(/(\d+)\/(\d+)/g, "$1 of $2"));
  if (voice) u.voice = voice;
  u.rate = .95; u.pitch = .7;
  speechSynthesis.speak(u);
}
// speak whatever lands in the bubble while the voice is on
new MutationObserver(() => say($("#bubble").textContent)).observe($("#bubble"), { childList: true, characterData: true, subtree: true });
$("#voice")?.addEventListener("click", () => {
  voiceOn = !voiceOn;
  $("#voice").setAttribute("aria-pressed", String(voiceOn));
  $("#voice").textContent = voiceOn ? "🔊 Uncle is talking" : "🔊 Hear Uncle";
  if (voiceOn) say($("#bubble").textContent); else speechSynthesis.cancel();
});
