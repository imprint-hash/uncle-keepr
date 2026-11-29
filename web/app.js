const $ = (s) => document.querySelector(s);
const usd = (n) => "$" + Math.round(n).toLocaleString("en-US");
const usd2 = (n) => "$" + Number(n).toFixed(2);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

async function chips() {
  try {
    const { connected } = await (await fetch("/api/connectors")).json();
    const names = { box: "Box", github: "GitHub", slack_bot: "Slack", pinecone: "Pinecone", apify: "Apify", ollama: "Ollama", custom_api: "Groq / OpenServ", typesafe: "TypeSafe" };
    $("#chips").innerHTML = connected.map((p) => `<span class="chip on" title="connected through the Sprites gateway">${esc(names[p] || p)}</span>`).join("") + `<span class="chip on">Ollama on this Sprite</span>`;
  } catch {}
}

function render(r) {
  if (!r || !r.bills) return;
  $("#total").textContent = usd(r.totals.year);
  $("#totalSub").innerHTML = `from ${usd(r.spend * 12)} a year of software at ${esc(r.company)}. Last audit ${new Date(r.at).toLocaleString()}.`;
  $("#month").textContent = r.month;
  $("#spend").textContent = usd2(r.spend);
  const cutKeys = new Set(r.findings.filter((f) => f.kind === "dead").map((f) => f.key));
  $("#receipt").innerHTML = r.bills.map((b) => `<li class="line ${cutKeys.has(b.key) ? "cut" : ""}">
    <span><span class="name">${esc(b.tool)}</span><span class="tag ${b.live ? "live" : "sample"}" title="${esc(b.measured || "")}">${b.live ? "LIVE" : "SAMPLE"}</span><br><span class="plan">${esc(b.plan || "")} · renews ${esc(b.renewsOn || "?")}</span></span>
    <span class="use">${b.active ?? "?"} / ${b.seats}</span><span class="cost">${usd2(b.monthly)}</span></li>`).join("");
  if (r.summary) { $("#summary").classList.remove("hidden"); $("#summary").innerHTML = `${esc(r.summary)}<small>written by ${esc(r.model)} running in Ollama inside this Sprite</small>`; }
  $("#findings").innerHTML = r.findings.map((f) => `<li class="find ${f.kind === "fading" ? "watch" : f.kind === "unmeasured" ? "check" : ""}">
    <span class="act">${esc(f.tool)}: ${esc(f.action)}${f.urgent ? `<span class="urgent">RENEWS IN ${f.renewsInDays} DAYS</span>` : ""}</span>
    <span class="save">${f.saving ? usd(f.saving) + "/yr" : ""}</span><span class="why">${esc(f.why)}${f.pricing?.lines?.length ? `<br><span class="mono small">Pricing page today (via Apify): ${esc(f.pricing.lines.slice(0, 2).join(" · "))}</span>` : ""}</span></li>`).join("") || `<li class="empty">Nothing to cut. Every tool is used.</li>`;
  $("#filed").textContent = r.drafts?.length ? `${r.drafts.length} draft letters and the full report were filed in Box › Keepr. ${r.slack?.ts ? "The summary was posted to Slack." : ""} Nothing is cancelled or sent by Keepr.` : "";
  renderAI(r.ai || []);
}

async function renderAI(rows) {
  let tests = {};
  try { tests = (await (await fetch("/api/ai")).json()).tests || {}; } catch {}
  if (!rows.length) return;
  $("#aiBox").classList.remove("hidden");
  $("#ai").innerHTML = `<div class="rows">${rows.map((r) => {
    const t = tests[r.task];
    const pairs = t?.pairs?.length ? `<div class="pairs"><table><tr><th>Prompt</th><th>Paid model said</th><th>Cheaper model said</th><th></th></tr>${t.pairs.slice(0, 4).map((p) => `<tr><td>${esc(p.prompt)}</td><td>${esc(p.expensive)}</td><td>${esc(p.cheap)}</td><td class="${p.ok ? "ok" : "no"}">${p.ok ? "same" : "differs"}</td></tr>`).join("")}</table></div>` : "";
    return `<div class="airow"><header><b>${esc(r.task)}</b><span class="mono">${r.calls} calls · ${esc(Object.keys(r.models).join(", "))} · ${r.per1k == null ? "provider publishes no per-token price" : usd2(r.per1k) + " per 1,000 calls"}${r.cheapPer1k != null && r.test ? ` vs ${usd2(r.cheapPer1k)} on ${esc(r.test.cheapModel)}` : ""}</span></header>
      <div><b>${esc(r.action)}</b>${r.saving >= 1 ? ` <span class="ok mono">saves ${usd(r.saving)}/yr</span>` : r.cheapPer1k != null && r.per1k != null && r.cheapPer1k < r.per1k ? ` <span class="ok mono">${Math.round((1 - r.cheapPer1k / r.per1k) * 100)}% less per call</span>` : ""} <span class="muted">${esc(r.why)}</span></div>${pairs}</div>`;
  }).join("")}</div>`;
}

async function poll() {
  const s = await (await fetch("/api/status")).json();
  if (s.steps?.length) { $("#logBox").classList.remove("hidden"); $("#log").innerHTML = s.steps.map((x) => `<li>${esc(x.s)} <span class="muted">${(x.at / 1000).toFixed(1)}s</span></li>`).join(""); }
  if (s.running) return setTimeout(poll, 1500);
  $("#run").disabled = false; $("#run").textContent = "Run the audit again";
  render(await (await fetch("/api/report")).json());
}

$("#run").addEventListener("click", async () => {
  $("#run").disabled = true; $("#run").textContent = "Auditing…";
  $("#logBox").classList.remove("hidden"); $("#log").innerHTML = "<li>starting…</li>";
  await fetch("/api/run", { method: "POST" });
  setTimeout(poll, 1200);
});

$("#askForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const q = $("#q").value.trim() || $("#q").placeholder;
  $("#answer").classList.remove("hidden"); $("#answer").textContent = "Searching Keepr's memory…";
  try {
    const r = await (await fetch("/api/ask?q=" + encodeURIComponent(q))).json();
    $("#answer").innerHTML = `${esc(r.answer)}<ul>${(r.sources || []).slice(0, 4).map((s) => `<li>${esc(s.text)}</li>`).join("")}</ul>`;
  } catch { $("#answer").textContent = "Couldn't reach Keepr's memory just now."; }
});

chips();
fetch("/api/report").then((r) => r.json()).then(render).catch(() => {});
