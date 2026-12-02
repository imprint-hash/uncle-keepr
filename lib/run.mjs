// One Keepr audit, start to finish:
// bills from Box -> usage from the connectors -> plain-code audit -> Ollama writes the summary ->
// report and draft letters filed back to Box -> summary posted to Slack -> month stored in Pinecone.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { folder, upload, listFiles, text } from "./box.mjs";
import { textPdf } from "./pdf.mjs";
import { COMPANY, sampleBills, sampleUsage, invoiceLines, parseInvoice } from "./sample.mjs";
import { githubUsage, slackUsage } from "./meters.mjs";
import { auditTools, auditAI, totals, monthlyCost } from "./audit.mjs";
import { remember, recall, auditRecords } from "./memory.mjs";
import { chat, MODEL } from "./llm.mjs";
import { call, has } from "./gateway.mjs";
import { aiCalls, aiTests } from "./aimeter.mjs";
import { pricing } from "./prices.mjs";
import { snapshot } from "./checkpoints.mjs";

export const DIR = process.env.KEEPR_DIR || path.join(os.homedir(), ".keepr");
fs.mkdirSync(DIR, { recursive: true });
const REPORT = path.join(DIR, "report.json");
export const latest = () => { try { return JSON.parse(fs.readFileSync(REPORT, "utf8")); } catch { return null; } };

export async function seedBox() {
  const id = await folder("Keepr/Bills");
  const have = new Set((await listFiles(id)).map((f) => f.name));
  let n = 0, i = 0;
  for (const b of sampleBills()) {
    i++;
    const name = `${b.tool.toLowerCase()}-invoice.pdf`;
    if (have.has(name)) continue;
    await upload(id, name, textPdf(invoiceLines(b, i), { title: "Invoice" }));
    n++;
  }
  return { folder: id, uploaded: n };
}

async function readBills(log) {
  const id = await folder("Keepr/Bills");
  const files = (await listFiles(id)).filter((f) => f.name.endsWith(".pdf") && !f.name.startsWith("test-"));
  const known = Object.fromEntries(sampleBills().map((b) => [b.tool.toLowerCase(), b]));
  const bills = [];
  for (const f of files) {
    const t = await text(f.id);
    const p = parseInvoice(t);
    if (!p) { log(`could not read ${f.name}`); continue; }
    const k = known[p.tool.toLowerCase()] || {};
    if (bills.some((b) => b.key === p.tool.toLowerCase())) continue;
    bills.push({ ...p, key: p.tool.toLowerCase(), category: k.category || null, live: k.live || null, boxFile: f.id, file: f.name });
  }
  log(`read ${bills.length} invoices from Box`);
  return bills;
}

async function measure(bills, log) {
  const usage = sampleUsage();
  const live = {};
  for (const b of bills) {
    if (b.live === "github") live.github = await githubUsage().catch((e) => (log(`github: ${e.message}`), null));
    if (b.live === "slack") live.slack = await slackUsage().catch((e) => (log(`slack: ${e.message}`), null));
  }
  for (const [k, v] of Object.entries(live)) if (v) { usage[k] = { ...v, live: true }; log(`${k}: ${v.active} active (${v.signal})`); }
  // Month-by-month history for live tools comes from Keepr's own memory in Pinecone.
  for (const k of Object.keys(live)) {
    const hits = await recall(`${k} usage by month`, 12, { tool: { $eq: bills.find((b) => b.key === k)?.tool } }).catch(() => []);
    const hist = hits.filter((h) => h.active >= 0).map((h) => ({ month: h.month, active: h.active })).sort((a, b) => a.month.localeCompare(b.month));
    if (hist.length && usage[k]) usage[k].history = [...hist.filter((h) => h.month !== month()), { month: month(), active: usage[k].active }];
  }
  return usage;
}

const month = () => new Date().toISOString().slice(0, 7);
const usd = (n) => `$${Math.round(n).toLocaleString("en-US")}`;

function letter(f) {
  return [`Subject: ${f.kind === "dead" ? "Cancel" : "Reduce"} our ${f.tool} subscription`, "",
    `Hello ${f.tool} billing team,`, "",
    f.kind === "dead" ? `Please cancel ${COMPANY}'s ${f.tool} ${f.plan || ""} subscription at the end of the current period${f.renewsOn ? ` (renewal on ${f.renewsOn})` : ""}.`
      : `Please reduce ${COMPANY}'s ${f.tool} ${f.plan || ""} plan from ${f.seats} seats to ${f.action.match(/\d+/)?.[0]} seats before the next renewal${f.renewsOn ? ` on ${f.renewsOn}` : ""}.`,
    "", "Please confirm by reply. Thank you.", "", `${COMPANY}`, "", `(Drafted by Keepr. Not sent: a person on the team reviews and sends it.)`].join("\n");
}

let running = null;
export let liveSteps = [];
export function run(opts) { return (running ||= doRun(opts).finally(() => (running = null))); }
export const isRunning = () => Boolean(running);

async function doRun({ post = true, quiet = false } = {}) {
  const t0 = Date.now(), steps = [];
  liveSteps = steps;
  const log = (s) => { steps.push({ at: Date.now() - t0, s }); console.log("[keepr]", s); };
  if (!quiet) { log("seeding sample invoices into Box"); await seedBox(); }
  const bills = await readBills(log);
  const usage = await measure(bills, log);
  const findings = auditTools(bills, usage);
  const ai = auditAI(aiCalls(), aiTests());
  const sum = totals(findings, ai);
  const spend = bills.reduce((s, b) => s + monthlyCost(b), 0);
  log(`audit: ${findings.length} findings, ${usd(sum.year)}/year to save`);
  // Live pricing pages for the biggest cuts, read by Apify.
  for (const f of findings.filter((x) => x.saving > 0 && !x.key.startsWith("overlap")).slice(0, 3)) {
    try { const p = await pricing(f.tool); if (p) { f.pricing = p; log(`Apify read ${f.tool}'s pricing page (${p.lines.length} price lines)`); } } catch (e) { log(`apify ${f.tool}: ${e.message.slice(0, 80)}`); }
  }

  const brief = findings.filter((f) => f.saving > 0).slice(0, 6).map((f) => `- ${f.tool}: ${f.action} (saves ${usd(f.saving)}/yr). ${f.why}${f.urgent ? ` Renews in ${f.renewsInDays} days.` : ""}`).join("\n");
  // If the model on the Sprite is busy or slow, fall back to a plain note built from the same numbers.
  let summary = `Software costs ${usd(spend)} a month. ${findings.filter((f) => f.saving > 0).slice(0, 3).map((f) => `${f.tool}: ${f.action} (${usd(f.saving)}/yr)`).join("; ")}. In total, ${usd(sum.year)} a year can be cut.`;
  let summaryBy = "plain note (the model was busy)";
  try {
    const r = await chat([
      { role: "system", content: "You write a short note to a startup founder about their software bills. Use ONLY the facts and numbers given. Do not add numbers. 3 sentences, plain words, no greeting." },
      { role: "user", content: `Monthly software spend: ${usd(spend)}. Possible savings: ${usd(sum.year)} per year.\nFindings:\n${brief}` }], { timeoutMs: 150e3, model: process.env.KEEPR_NOTE_MODEL || "llama3.2:3b" });
    summary = r.text.trim(); summaryBy = `${r.model} in Ollama, inside this Sprite`;
    log(`Ollama (${MODEL}, inside this Sprite) wrote the summary in ${(r.ms / 1000).toFixed(1)}s`);
  } catch (e) { log(`the model was busy, so Uncle used his plain note (${e.message.slice(0, 40)})`); }

  const day = new Date().toISOString().slice(0, 10);
  const drafts = [];
  if (quiet) log("demo run: report and letters stay in the Sprite (daily audits file them in Box)");
  else try {
    const rep = await folder("Keepr/Reports");
    const dr = await folder("Keepr/Drafts");
    for (const f of findings.filter((x) => x.kind === "dead" || x.kind === "idle_seats")) {
      const up = await upload(dr, `${day} ${f.tool} ${f.kind === "dead" ? "cancellation" : "seat reduction"}.txt`, Buffer.from(letter(f)), "text/plain");
      drafts.push({ tool: f.tool, file: up.id, name: up.name });
    }
    const md = [`# Keepr audit, ${day}`, "", `${COMPANY}: ${usd(spend)} a month on software. Keepr found ${usd(sum.year)} a year to cut.`, "", summary, "", "| Tool | Finding | Action | Saves / year |", "|---|---|---|---|",
      ...findings.map((f) => `| ${f.tool} | ${f.why} | ${f.action} | ${f.saving ? usd(f.saving) : "-"} |`)].join("\n");
    const r = await upload(rep, `Keepr audit ${day}.md`, Buffer.from(md), "text/markdown");
    log(`report and ${drafts.length} draft letters filed in Box`);
    var reportFile = r.id;
  } catch (e) { log(`box report: ${e.message}`); }

  let slack = null;
  if (post && (await has("slack_bot"))) {
    try {
      const top = findings.filter((f) => f.saving > 0).slice(0, 5).map((f, i) => `${i + 1}. *${f.tool}*: ${f.action}, saves ${usd(f.saving)}/yr${f.urgent ? ` (renews in ${f.renewsInDays} days)` : ""}`).join("\n");
      const chans = await call("slack_bot", "/conversations.list?limit=200&types=public_channel&exclude_archived=true");
      const ch = (chans.channels || []).find((c) => c.is_member) || (chans.channels || []).find((c) => c.is_general);
      const res = await call("slack_bot", "/chat.postMessage", { method: "POST", body: { channel: ch?.id || "#general", text: `:receipt: *Keepr audit, ${day}*: ${usd(sum.year)}/year to cut from ${usd(spend * 12)}/year of software.\n${top}\n\n${summary}\n\nDraft letters are in Box › Keepr › Drafts. Nothing is cancelled or sent until someone on the team does it.` } });
      slack = res.ok ? { ts: res.ts, channel: res.channel } : { error: res.error };
      log(res.ok ? "posted to Slack #general" : `slack: ${res.error}`);
    } catch (e) { log(`slack: ${e.message}`); }
  }

  try { const n = await remember(auditRecords(COMPANY, month(), bills, usage, findings)); log(`${n} records remembered in Pinecone for ${month()}`); } catch (e) { log(`pinecone: ${e.message}`); }

  const report = { summaryBy, at: new Date().toISOString(), company: COMPANY, month: month(), spend: Math.round(spend * 100) / 100, totals: sum, summary, model: MODEL,
    bills: bills.map((b) => ({ ...b, monthly: monthlyCost(b), measured: usage[b.key]?.signal || null, live: Boolean(usage[b.key]?.live), active: usage[b.key]?.active ?? null })),
    findings, ai, drafts, reportFile, slack, steps, ms: Date.now() - t0 };
  fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));
  // Freeze today's audit as a Sprite checkpoint (once a day). Runs after the report is saved, so the
  // snapshot holds it.
  snapshot(report).then((c) => c && log(`Sprite checkpoint saved: ${c}`)).catch(() => {});
  return report;
}
