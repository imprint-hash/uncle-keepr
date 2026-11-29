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
  let g = `
  <defs>
    <linearGradient id="rock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6bd1"/><stop offset=".55" stop-color="#5b21b6"/><stop offset="1" stop-color="#2e1065"/></linearGradient>
    <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8f0d8"/><stop offset="1" stop-color="#7fd8b4"/></linearGradient>
    <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e7a865"/><stop offset="1" stop-color="#b9783e"/></linearGradient>
    <clipPath id="food"><circle cx="0" cy="0" r="46"/></clipPath>
    <clipPath id="halfFood"><path d="M-46 0 A46 46 0 0 1 46 0 Z"/></clipPath>
    <clipPath id="bigFood"><circle cx="0" cy="0" r="70"/></clipPath>
    <filter id="cold"><feColorMatrix type="matrix" values=".25 .3 .1 0 .05  .25 .35 .1 0 .1  .3 .35 .2 0 .22  0 0 0 1 0"/></filter>
  </defs>
  <path d="M40 335 C 60 420, 170 470, 260 488 C 320 540, 420 560, 470 548 C 560 560, 650 520, 700 488 C 790 460, 860 400, 862 335 Z" fill="url(#rock)"/>
  <path d="M250 470 l18 50 l14 -34 M520 520 l10 34 l12 -30 M660 470 l8 30 l10 -22" fill="#2e1065" opacity=".6"/>
  <ellipse cx="451" cy="335" rx="412" ry="96" fill="url(#grass)"/>
  <ellipse cx="451" cy="330" rx="412" ry="90" fill="none" stroke="#ffffff" stroke-opacity=".5" stroke-width="3"/>
  <g opacity=".95">
    <circle cx="90" cy="318" r="22" fill="#4fbf8f"/><rect x="86" y="330" width="8" height="18" fill="#7a4a2a"/>
    <circle cx="815" cy="320" r="18" fill="#4fbf8f"/><rect x="811" y="330" width="7" height="16" fill="#7a4a2a"/>
    <ellipse cx="140" cy="370" rx="16" ry="12" fill="#f08a24"/><rect x="138" y="355" width="4" height="7" fill="#4a7a2a"/>
    <ellipse cx="770" cy="372" rx="14" ry="11" fill="#f08a24"/><rect x="768" y="358" width="4" height="6" fill="#4a7a2a"/>
  </g>
`;
  svg.innerHTML = g;
  // Dish positions on the feast photo (percent), one dish per tool.
  const SPOT = { figma: [50, 10], whereby: [25, 13], zoom: [33, 25], linear: [83, 37], github: [64, 56], notion: [33, 56], slack: [22, 72], loom: [52, 75], sentry: [86, 52] };
  $("#tags").innerHTML = `<div class="center-tag" style="left:52%;top:40%">the bill: ${r?.spend ? usd2(r.spend) + "/mo" : "?"}</div>` + bills.map((b) => {
    const f = find[b.key];
    const state = f?.kind === "dead" ? "cold" : f?.kind === "idle_seats" ? "half" : "hot";
    const [x, y] = SPOT[b.key] || [50, 50];
    const used = state === "cold" ? "untouched" : b.active != null ? `${b.active}/${b.seats} eating` : "";
    return `<div class="dish ${state}" style="left:${x}%;top:${y}%" title="${esc(b.tool)}: ${esc(used)}${f ? " · " + esc(f.action) : ""}">
      <div class="ring">${state === "cold" ? '<span class="flyer">🪰</span>' : ""}</div>
      <div class="tagp">${esc(b.tool)} <small>${esc(used)}</small></div></div>`;
  }).join("");
}
function unusedOldTable(bills, find) {
  let g = "";
  const n = bills.length;
  let plates = "";
  bills.forEach((b, i) => {
    const f = find[b.key];
    const state = f?.kind === "dead" ? "cold" : f?.kind === "idle_seats" ? "half" : "hot";
    const food = state === "cold" ? "#9db3d4" : FOOD[b.key] || "#d9822b";
    const used = b.active != null ? `${b.active}/${b.seats} eating` : "";
    plates += `<g class="plate ${state}" data-a="${(-Math.PI / 2 + (i / n) * Math.PI * 2 + Math.PI / n).toFixed(4)}"><title>${esc(b.tool)}: ${esc(used)}${f ? " · " + esc(f.action) : ""}</title>
      <ellipse cx="0" cy="7" rx="58" ry="30" fill="#000" opacity=".12"/>
      <ellipse cx="0" cy="0" rx="58" ry="30" fill="#fff" stroke="#e8e1f7" stroke-width="2"/>
      <image href="/food/${b.key}.jpg" x="-46" y="-46" width="92" height="92" clip-path="url(#${state === "half" ? "halfFood" : "food"})" transform="scale(1 .5)" ${state === "cold" ? 'filter="url(#cold)" opacity=".85"' : ""}/>
      ${state === "half" ? `<path d="M-46 0 A46 23 0 0 0 46 0" fill="none" stroke="#d8cfee" stroke-dasharray="4 5" stroke-width="2"/>` : ""}
      ${state === "hot" ? `<g class="steam"><path d="M-12 -18 q-6 -10 0 -20"/><path d="M8 -20 q6 -10 0 -20" style="animation-delay:.8s"/></g>` : ""}
      ${state === "cold" ? `<g class="fly"><ellipse cx="22" cy="-26" rx="6" ry="4" fill="#24133f"/><ellipse cx="18" cy="-32" rx="5" ry="3" fill="#cfe4ff" opacity=".9"/><ellipse cx="26" cy="-32" rx="5" ry="3" fill="#cfe4ff" opacity=".9"/></g>` : ""}
      <text x="0" y="52" text-anchor="middle" class="label">${esc(b.tool)}</text>
      <text x="0" y="68" text-anchor="middle" class="sub">${state === "cold" ? "untouched" : esc(used)}</text></g>`;
  });
  svg.innerHTML = g + `<g id="plates">${plates}</g>`;
  spin();
}

// The lazy Susan: dishes slowly turn around the table; back plates shrink, front plates grow.
let spinOn = false, t0 = performance.now();
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
function place(now) {
  const els = [...document.querySelectorAll("#plates .plate")];
  const off = still ? 0 : ((now - t0) / 1000) * 0.12;
  for (const el of els) {
    const a = Number(el.dataset.a) + off;
    const x = 450 + Math.cos(a) * 282, y = 280 + Math.sin(a) * 102;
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
function startBubble(r) {
  lines = (r.findings || []).filter((f) => f.kind !== "unmeasured").slice(0, 7).map(roast);
  if (r.totals) lines.push(`All in, that's ${usd(r.totals.year)} a year of leftovers. I drafted the letters. You send them.`);
  clearInterval(timer); li = 0;
  if (!lines.length) return;
  $("#bubble").textContent = lines[0];
  timer = setInterval(() => { li = (li + 1) % lines.length; $("#bubble").textContent = lines[li]; }, 4500);
}

function render(r) {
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
  if (r.summary) { $("#summary").classList.remove("hidden"); $("#summary").innerHTML = `${esc(r.summary)}<small>written by ${esc(r.model)} in Ollama, inside this Sprite</small>`; }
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

async function poll() {
  const s = await (await fetch("/api/status")).json();
  if (s.steps?.length) {
    $("#log").classList.remove("hidden");
    $("#log").innerHTML = s.steps.map((x) => `<li>${esc(x.s)} <span class="muted">· ${(x.at / 1000).toFixed(1)}s</span></li>`).join("");
    $("#bubble").textContent = `Hmm... ${s.steps[s.steps.length - 1].s}`;
  }
  if (s.running) return setTimeout(poll, 1500);
  $("#run").disabled = false; $("#run").textContent = "Ask Uncle Keepr again";
  render(await (await fetch("/api/report")).json());
}

$("#run").addEventListener("click", async () => {
  $("#run").disabled = true; $("#run").textContent = "Uncle is checking the plates…";
  clearInterval(timer); $("#bubble").textContent = "Right. Let me see the bills.";
  await fetch("/api/run", { method: "POST" });
  setTimeout(poll, 1200);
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

tableSvg(null);
fetch("/api/report").then((r) => r.json()).then(render).catch(() => {});
