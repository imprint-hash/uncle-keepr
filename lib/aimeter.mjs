// The AI meter: an OpenAI-compatible endpoint on Keepr's Sprite. Point your app's base URL at it and
// it forwards each call to your real provider through the Sprites gateway (the key stays in Fly),
// and logs model, tokens, cost, task and a copy of the prompt. That log is the AI half of the bill.
// Keepr then re-runs a sample of each task on the open model inside the Sprite and compares.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { call, has } from "./gateway.mjs";
import { chat, MODEL } from "./llm.mjs";
const TEST_MODEL = process.env.KEEPR_TEST_MODEL || "qwen2.5:7b";

const DIR = process.env.KEEPR_DIR || path.join(os.homedir(), ".keepr");
fs.mkdirSync(DIR, { recursive: true });
const LOG = path.join(DIR, "ai-calls.jsonl");
const TESTS = path.join(DIR, "ai-tests.json");

// List prices, USD per million tokens (input, output). Unknown models are logged with cost null.
export const PRICES = {
  "llama-3.3-70b-versatile": [0.59, 0.79],
  "openai/gpt-oss-120b": [0.15, 0.75],
  "openai/gpt-oss-20b": [0.075, 0.3],
  "llama-3.1-8b-instant": [0.05, 0.08],
  "moonshotai/kimi-k2-instruct": [1.0, 3.0],
};
// What the same call costs on the Sprite: CPU seconds at an assumed rate (set KEEPR_CPU_USD_PER_S).
const CPU_USD_PER_S = Number(process.env.KEEPR_CPU_USD_PER_S || 0.00004);

export const aiCalls = () => { try { return fs.readFileSync(LOG, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } };
export const aiTests = () => { try { return JSON.parse(fs.readFileSync(TESTS, "utf8")); } catch { return {}; } };

// Which connected provider serves a model: OpenServ's SERV models, everything else on Groq.
// A caller can also force one with the X-Keepr-Provider header.
export async function pickProvider(model, forced) {
  const want = forced || (/^gpt-6|serv/i.test(model || "") ? "serv" : "groq");
  if (await has("custom_api", want)) return want;
  for (const p of ["groq", "serv"]) if (await has("custom_api", p)) return p;
  return null;
}

export async function proxy(reqBody, task, forced = null) {
  const upstream = await pickProvider(reqBody.model, forced);
  if (!upstream) throw new Error("no AI provider connected to the meter (add a Groq or OpenServ Custom API connector)");
  const t0 = Date.now();
  const res = await call("custom_api", "/chat/completions", { method: "POST", body: { ...reqBody, stream: false }, name: upstream, timeoutMs: 120e3 });
  const u = res.usage || {};
  const p = PRICES[res.model] || PRICES[reqBody.model];
  const cost = p ? ((u.prompt_tokens || 0) * p[0] + (u.completion_tokens || 0) * p[1]) / 1e6 : null;
  const last = (reqBody.messages || []).filter((m) => m.role === "user").pop();
  fs.appendFileSync(LOG, JSON.stringify({ at: new Date().toISOString(), provider: upstream, model: res.model || reqBody.model, task: task || "other",
    inTokens: u.prompt_tokens || 0, outTokens: u.completion_tokens || 0, cost, ms: Date.now() - t0,
    system: (reqBody.messages || []).find((m) => m.role === "system")?.content?.slice(0, 600) || null,
    prompt: String(last?.content || "").slice(0, 2000), answer: String(res.choices?.[0]?.message?.content || "").slice(0, 600) }) + "\n");
  return res;
}

const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

// Same answer? Short answers (labels, yes/no, a number) must match after normalising; longer ones
// count as a match when the cheap answer contains the expensive one's key words.
export function agrees(a, b) {
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  if (x.split(" ").length <= 4 || y.split(" ").length <= 4) return x === y || x.startsWith(y) || y.startsWith(x);
  const ws = new Set(x.split(" ").filter((w) => w.length > 3)), wb = y.split(" ").filter((w) => w.length > 3);
  return wb.length > 0 && wb.filter((w) => ws.has(w)).length / wb.length >= 0.6;
}

// Re-run up to `n` logged calls per task on cheaper candidates and keep the cheapest one that gives
// the same answer on 90%+ of them. Candidates: the smaller hosted sibling on Groq, and the open
// model on this Sprite priced at Fly's real metered rate (CPU-seconds x $0.0385/CPU-hour + memory).
const SPRITE_USD_PER_S = Number(process.env.KEEPR_SPRITE_USD_PER_S || (8 * 0.0385 + 5 * 0.021875) / 3600);
const CANDIDATES = [
  { name: "openai/gpt-oss-20b (Groq)", hosted: "openai/gpt-oss-20b" },
  { name: `${TEST_MODEL} (Ollama on this Sprite)`, local: TEST_MODEL },
];

async function runCandidate(cand, msgs) {
  if (cand.hosted) {
    const res = await call("custom_api", "/chat/completions", { method: "POST", name: "groq", body: { model: cand.hosted, messages: msgs, temperature: 0 }, timeoutMs: 120e3 });
    const u = res.usage || {}, p = PRICES[cand.hosted];
    return { text: res.choices?.[0]?.message?.content || "", cost: p ? ((u.prompt_tokens || 0) * p[0] + (u.completion_tokens || 0) * p[1]) / 1e6 : null };
  }
  const r = await chat(msgs, { temperature: 0, model: cand.local, timeoutMs: 300e3 });
  return { text: r.text, cost: (r.ms / 1000) * SPRITE_USD_PER_S };
}

export async function testCheaper({ n = 10, onlyTasks = null } = {}) {
  const calls = aiCalls();
  const byTask = {};
  for (const c of calls) (byTask[c.task] ||= []).push(c);
  const tests = aiTests();
  for (const [task, list] of Object.entries(byTask)) {
    if (onlyTasks && !onlyTasks.includes(task)) continue;
    const sample = list.slice(-n);
    const paid = sample.filter((c) => c.cost != null);
    const paidPerCall = paid.length ? paid.reduce((s, c) => s + c.cost, 0) / paid.length : null;
    const results = [];
    for (const cand of CANDIDATES) {
      if (cand.hosted && !(await has("custom_api", "groq"))) continue;
      if (cand.hosted && sample.every((c) => c.model === cand.hosted)) continue;
      let agree = 0, cost = 0, priced = 0;
      const pairs = [];
      for (const c of sample) {
        const msgs = [...(c.system ? [{ role: "system", content: c.system }] : []), { role: "user", content: c.prompt }];
        let r;
        try { r = await runCandidate(cand, msgs); } catch (e) { r = { text: `(error: ${e.message.slice(0, 60)})`, cost: null }; }
        if (r.cost != null) { cost += r.cost; priced++; }
        const ok = agrees(r.text, c.answer);
        if (ok) agree++;
        pairs.push({ prompt: c.prompt.slice(0, 160), expensive: c.answer.slice(0, 160), cheap: r.text.slice(0, 160), ok });
      }
      results.push({ cheapModel: cand.name, agree, total: sample.length, cheapCostPerCall: priced ? cost / priced : null, pairs });
    }
    // Best = cheapest candidate that agrees on 90%+ and is cheaper than today; else the closest match.
    const good = results.filter((r) => r.agree / r.total >= 0.9 && r.cheapCostPerCall != null && (paidPerCall == null || r.cheapCostPerCall < paidPerCall)).sort((a, b) => a.cheapCostPerCall - b.cheapCostPerCall);
    const best = good[0] || results.sort((a, b) => b.agree - a.agree)[0];
    if (best) tests[task] = { ...best, paidPerCall, candidates: results.map(({ pairs, ...r }) => r), at: new Date().toISOString() };
  }
  fs.writeFileSync(TESTS, JSON.stringify(tests, null, 1));
  return tests;
}
