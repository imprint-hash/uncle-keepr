// Keepr's long memory lives in Pinecone: every audit writes one record per tool per month (who used
// it, what it cost, what Keepr advised). That history is what lets Keepr see a tool fading over
// months, and answer questions like "what did we stop using this year?".
import { call, has } from "./gateway.mjs";

const INDEX = process.env.KEEPR_INDEX || "keepr";
const NS = "audits";
let ready = false;

export async function ensureIndex() {
  if (ready) return true;
  if (!(await has("pinecone"))) return false;
  const list = await call("pinecone", "/indexes");
  if (!(list.indexes || []).some((i) => i.name === INDEX)) {
    await call("pinecone", "/indexes/create-for-model", { method: "POST", headers: { "X-Pinecone-API-Version": "2025-04" },
      body: { name: INDEX, cloud: "aws", region: "us-east-1", embed: { model: "llama-text-embed-v2", field_map: { text: "text" } } } });
    for (let i = 0; i < 30; i++) {
      const d = await call("pinecone", `/indexes/${INDEX}`);
      if (d.status?.ready) break;
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  ready = true;
  return true;
}

export async function remember(records) {
  if (!records.length || !(await ensureIndex())) return 0;
  const ndjson = records.map((r) => JSON.stringify(r)).join("\n");
  await call("pinecone", `/indexes/${INDEX}/records/namespaces/${NS}/upsert`, { method: "POST", body: ndjson, headers: { "content-type": "application/x-ndjson", "X-Pinecone-API-Version": "2025-04" } });
  return records.length;
}

export async function recall(question, topK = 6, filter = undefined) {
  if (!(await ensureIndex())) return [];
  const r = await call("pinecone", `/indexes/${INDEX}/records/namespaces/${NS}/search`, { method: "POST", headers: { "X-Pinecone-API-Version": "2025-04" },
    body: { query: { inputs: { text: question }, top_k: topK, ...(filter ? { filter } : {}) }, fields: ["text", "tool", "month", "active", "seats", "monthly", "action"] } });
  return (r.result?.hits || []).map((h) => ({ id: h._id, score: h._score, ...h.fields }));
}

// One record per tool per audit month.
export function auditRecords(company, month, bills, usage, findings) {
  return bills.map((b) => {
    const u = usage[b.key] || {};
    const f = findings.find((x) => x.key === b.key);
    const text = `${company}, ${month}: ${b.tool} ${b.plan || ""}, ${b.seats} paid seats, ${u.active ?? "unknown"} active in 30 days, $${(b.unitPrice * b.seats).toFixed(2)}/month. ${f ? `Keepr: ${f.action} — ${f.why}` : "Keepr: fully used, keep."}`;
    return { _id: `${b.key}:${month}`, text, tool: b.tool, month, active: Number(u.active ?? -1), seats: Number(b.seats), monthly: Number((b.unitPrice * b.seats).toFixed(2)), action: f?.action || "keep" };
  });
}
