// Uncle Keepr in Slack: every few seconds he reads the channels he's in, and answers any message that
// mentions him (@Uncle / "uncle keepr") in a thread, with the real numbers from the latest audit.
// Tool questions are answered by plain code from the report; anything else goes to his memory
// (Pinecone) and the open model inside this Sprite.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { call, has } from "./gateway.mjs";
import { recall } from "./memory.mjs";
import { chat } from "./llm.mjs";

const STATE = path.join(process.env.KEEPR_DIR || path.join(os.homedir(), ".keepr"), "slack-seen.json");
const usd = (n) => "$" + Math.round(n).toLocaleString("en-US");
let me = null, seen = {}, busy = false;
try { seen = JSON.parse(fs.readFileSync(STATE, "utf8")); } catch {}

export function answerFromReport(q, r) {
  if (!r?.bills) return null;
  const text = q.toLowerCase();
  const b = r.bills.find((x) => text.includes(x.tool.toLowerCase()));
  if (b) {
    const f = r.findings.find((x) => x.key === b.key && x.kind !== "fading");
    const head = `*${b.tool}* (${b.plan || "plan"}): ${b.seats} seats at $${Number(b.unitPrice).toFixed(2)} = *${usd(b.monthly)}/month*. ${b.active ?? "?"} of ${b.seats} used it in the last 30 days${b.live ? " (measured live)" : ""}.`;
    if (!f) return `${head}\nEvery plate's clean on this one. Keep it.`;
    const roast = f.kind === "dead" ? `Nobody's touched it in ${f.idleDays ?? 30} days. That casserole has a fly on it.` : `${f.seats} seats at the table, ${f.active} eating.`;
    return `${head}\n${roast} My advice: *${f.action}*, saves *${usd(f.saving)}/year*${f.urgent ? `, and it renews in *${f.renewsInDays} days*` : ""}. I drafted the letter in Box › Keepr › Drafts. You send it.`;
  }
  if (/total|how much|leftover|save|waste|everything|all/.test(text)) {
    const top = r.findings.filter((f) => f.saving > 0).slice(0, 4).map((f, i) => `${i + 1}. *${f.tool}*: ${f.action} (${usd(f.saving)}/yr)`).join("\n");
    return `You're spending *${usd(r.spend)}/month* on software, and *${usd(r.totals.year)}/year* of it is leftovers:\n${top}`;
  }
  return null;
}

async function answer(q, report) {
  const direct = answerFromReport(q, report);
  if (direct) return direct;
  const hits = await recall(q, 5).catch(() => []);
  const r = await chat([{ role: "system", content: "You are Uncle Keepr, a funny, blunt Thanksgiving uncle who audits software bills. Answer in at most 2 sentences using only these notes. If the notes don't cover it, say so." },
    { role: "user", content: `Notes:\n${hits.map((h) => `- ${h.text}`).join("\n")}\n\nQuestion: ${q}` }]);
  return r.text.trim();
}

export async function pollOnce(getReport) {
  if (busy || !(await has("slack_bot"))) return 0;
  busy = true;
  let n = 0;
  try {
    me ||= await call("slack_bot", "/auth.test");
    const chans = await call("slack_bot", "/conversations.list?limit=200&types=public_channel&exclude_archived=true");
    for (const c of (chans.channels || []).filter((x) => x.is_member)) {
      const oldest = seen[c.id] || String(Date.now() / 1000 - 600);
      const h = await call("slack_bot", `/conversations.history?channel=${c.id}&oldest=${oldest}&limit=50`);
      const msgs = (h.messages || []).filter((m) => !m.bot_id && m.user && m.user !== me.user_id).reverse();
      for (const m of msgs) {
        seen[c.id] = m.ts;
        const text = String(m.text || "");
        if (!text.includes(`<@${me.user_id}>`) && !/\buncle\b/i.test(text)) continue;
        const q = text.replace(/<@[^>]+>/g, "").replace(/^\s*uncle( keepr)?[,:]?\s*/i, "").trim() || "how much are we wasting?";
        const reply = await answer(q, getReport()).catch(() => "I dozed off. Ask me again in a minute.");
        await call("slack_bot", "/chat.postMessage", { method: "POST", body: { channel: c.id, thread_ts: m.ts, text: reply } });
        n++;
      }
      if (h.messages?.length) seen[c.id] = h.messages[0].ts > (seen[c.id] || "0") ? h.messages[0].ts : seen[c.id];
    }
    fs.writeFileSync(STATE, JSON.stringify(seen));
  } finally { busy = false; }
  return n;
}

export function start(getReport, everyMs = 8000) {
  const tick = () => pollOnce(getReport).catch((e) => console.error("[slack]", e.message)).finally(() => setTimeout(tick, everyMs));
  setTimeout(tick, 3000);
}
