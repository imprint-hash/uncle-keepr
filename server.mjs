// Keepr's HTTP service on the Sprite: the web page, the audit API, the "ask Keepr" search, the
// AI meter (OpenAI-compatible), and the daily wake-up that checks renewals.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { run, latest, isRunning, liveSteps } from "./lib/run.mjs";
import { proxy, aiCalls, aiTests, testCheaper } from "./lib/aimeter.mjs";
import { recall } from "./lib/memory.mjs";
import { chat, MODEL } from "./lib/llm.mjs";
import { connections } from "./lib/gateway.mjs";
import { list as checkpoints } from "./lib/checkpoints.mjs";
import { start as startSlack, pollOnce as slackOnce } from "./lib/slackbot.mjs";
import { auditTools, totals } from "./lib/audit.mjs";

const PORT = Number(process.env.PORT || 8080);
const WEB = path.join(path.dirname(new URL(import.meta.url).pathname), "web");
const TYPES = { ".webp": "image/webp", ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png" };
let lastRunAt = 0, lastWakeAt = 0;
import crypto from "node:crypto";
// The AI meter and the model test spend real provider credit, so they need a key. It is created on
// the Sprite on first start and only apps you give it to can use the meter.
const KEYFILE = path.join(process.env.KEEPR_DIR || path.join(process.env.HOME, ".keepr"), "meter.key");
let METER_KEY; try { METER_KEY = fs.readFileSync(KEYFILE, "utf8").trim(); } catch { METER_KEY = crypto.randomBytes(24).toString("hex"); fs.mkdirSync(path.dirname(KEYFILE), { recursive: true }); fs.writeFileSync(KEYFILE, METER_KEY, { mode: 0o600 }); }
const keyOk = (req) => { const k = String(req.headers["x-keepr-key"] || req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  return k.length === METER_KEY.length && crypto.timingSafeEqual(Buffer.from(k), Buffer.from(METER_KEY)); };
// Per-visitor rate limit for anything that runs a model, and one model job at a time.
const buckets = {};
const limited = (req, max, perMs, name = "default") => { const hits = (buckets[name] ||= new Map()); const ip = String(req.headers["sprite-client-ip"] || req.headers["fly-client-ip"] || req.headers["x-forwarded-for"] || req.socket.remoteAddress).split(",")[0].trim();
  const now = Date.now(), list = (hits.get(ip) || []).filter((t) => now - t < perMs); list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear(); return list.length > max; };
let modelBusy = false, cpCache = null;

const send = (res, code, body, type = "application/json") => {
  res.writeHead(code, { "content-type": type, "cache-control": "no-store" });
  res.end(type === "application/json" ? JSON.stringify(body) : body);
};
const readBody = (req) => new Promise((ok) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => { try { ok(JSON.parse(b || "{}")); } catch { ok({}); } }); });

http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  try {
    if (u.pathname === "/health") return send(res, 200, { ok: true, model: MODEL, running: isRunning() });
    if (u.pathname === "/api/report") return send(res, 200, latest() || {});
    if (u.pathname === "/api/status") return send(res, 200, { running: isRunning(), steps: liveSteps });
    if (u.pathname === "/api/connectors") {
      const c = await connections();
      // Provider names only: connection display names can carry the account owner's name.
      return send(res, 200, { connected: [...new Set(c.connected.map((x) => x.provider))] });
    }
    if (u.pathname === "/api/run" && req.method === "POST") {
      // Public demo button: a quiet audit (no Slack post, no Box writes) at most every 3 minutes;
      // otherwise everyone sees the latest one.
      if (!isRunning() && Date.now() - lastRunAt > 180e3) { lastRunAt = Date.now(); run({ post: false, quiet: true }).catch((e) => console.error(e)); }
      return send(res, 202, { started: true });
    }
    if (u.pathname === "/api/wake") {
      if (Date.now() - lastWakeAt < 3600e3) return send(res, 200, { checked: latest()?.at || null, note: "already checked this hour" });
      lastWakeAt = Date.now();
      // Called once a day by a scheduler: waking the Sprite is enough to check every renewal.
      const r = await run({ post: true }).catch((e) => ({ error: e.message }));
      const soon = (r.findings || []).filter((f) => f.urgent).map((f) => `${f.tool} renews in ${f.renewsInDays} days: ${f.action}`);
      return send(res, 200, { checked: r.at, urgent: soon });
    }
    if (u.pathname === "/api/ask") {
      const q = (u.searchParams.get("q") || "").slice(0, 300);
      if (!q) return send(res, 400, { error: "q is required" });
      if (limited(req, 6, 60e3, "ask")) return send(res, 429, { error: "Uncle needs a breather. Try again in a minute." });
      if (modelBusy) return send(res, 503, { error: "Uncle is answering someone else. Try again in a few seconds." });
      const hits = await recall(q, 6);
      const ctx = hits.map((h) => `- ${h.text}`).join("\n");
      modelBusy = true;
      const r = await chat([{ role: "system", content: "Answer in 2 sentences using only these notes from Keepr's audit memory. If the notes don't answer it, say so." }, { role: "user", content: `Notes:\n${ctx}\n\nQuestion: ${q}` }]);
      modelBusy = false;
      return send(res, 200, { answer: r.text.trim(), sources: hits.map((h) => ({ text: h.text, score: Math.round(h.score * 100) / 100 })), model: MODEL });
    }
    if (u.pathname === "/api/slack-check") return send(res, 200, { answered: await slackOnce(latest).catch(() => 0) });
    if (u.pathname === "/api/checkpoints") {
      if (!cpCache || Date.now() - cpCache.at > 60e3) cpCache = { at: Date.now(), list: (await checkpoints()).slice(0, 12) };
      return send(res, 200, { checkpoints: cpCache.list });
    }
    if (u.pathname === "/api/try" && req.method === "POST") {
      if (limited(req, 30, 60e3, "try")) return send(res, 429, { error: "Easy there. Try again in a minute." });
      // "Bring your own table": audit a stack someone types in. Plain rules only, nothing stored.
      const body = await readBody(req);
      const rows = (Array.isArray(body.tools) ? body.tools : []).slice(0, 30).map((x, i) => ({
        key: `t${i}`, tool: String(x.tool || `Tool ${i + 1}`).slice(0, 40), seats: Math.max(1, Math.min(10000, Math.floor(Number(x.seats) || 1))),
        unitPrice: Math.max(0, Math.min(100000, Number(x.price) || 0)), cycle: "monthly",
        renewsOn: Number.isFinite(Number(x.renewsInDays)) ? new Date(Date.now() + Number(x.renewsInDays) * 86400e3).toISOString().slice(0, 10) : null,
        category: x.category ? String(x.category).slice(0, 30) : null, active: Math.max(0, Math.floor(Number(x.active) || 0)) }));
      const usage = Object.fromEntries(rows.map((b) => [b.key, { active: Math.min(b.active, b.seats), signal: "typed in" }]));
      const findings = auditTools(rows, usage);
      return send(res, 200, { findings, totals: totals(findings, []), spend: rows.reduce((s, b) => s + b.unitPrice * b.seats, 0) });
    }
    if (u.pathname === "/api/ai") return send(res, 200, { calls: aiCalls().length, tests: aiTests() });
    if (u.pathname === "/api/ai/test" && req.method === "POST") {
      if (!keyOk(req)) return send(res, 401, { error: "meter key required" }); const t = await testCheaper({ n: 16 }); return send(res, 200, t); }
    if (u.pathname === "/v1/chat/completions" && req.method === "POST") {
      if (!keyOk(req)) return send(res, 401, { error: { message: "Keepr meter key required (X-Keepr-Key or Authorization: Bearer)." } });
      const body = await readBody(req);
      const r = await proxy(body, req.headers["x-keepr-task"] || null, req.headers["x-keepr-provider"] || null);
      return send(res, 200, r);
    }
    const file = path.join(WEB, u.pathname === "/" ? "index.html" : path.normalize(u.pathname).replace(/^(\.\.[/\\])+/, ""));
    if (file.startsWith(WEB) && fs.existsSync(file) && fs.statSync(file).isFile()) return send(res, 200, fs.readFileSync(file), TYPES[path.extname(file)] || "application/octet-stream");
    send(res, 404, { error: "not found" });
  } catch (e) { modelBusy = false; console.error(e); send(res, 500, { error: "Something went wrong on Uncle's side. Try again in a moment." }); }
}).listen(PORT, () => { console.log("keepr on", PORT); startSlack(latest); });
