// Keepr's brain: an open model served by Ollama inside this Sprite (localhost:11434), so bills and
// usage never leave the machine. If the Ollama connector has credits, KEEPR_OLLAMA=cloud uses it instead.
import { call, has } from "./gateway.mjs";

const LOCAL = process.env.OLLAMA_HOST || "http://127.0.0.1:11434";
export const MODEL = process.env.KEEPR_MODEL || "qwen2.5:7b";

export async function chat(messages, { json = false, model = MODEL, temperature = 0.2, timeoutMs = 300e3 } = {}) {
  const body = { model, messages, stream: false, keep_alive: "24h", options: { temperature }, ...(json ? { format: "json" } : {}) };
  const t0 = Date.now();
  let d;
  if (process.env.KEEPR_OLLAMA === "cloud" && (await has("ollama"))) d = await call("ollama", "/api/chat", { method: "POST", body, timeoutMs });
  else {
    const r = await fetch(`${LOCAL}/api/chat`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
    if (!r.ok) throw new Error(`ollama ${r.status}: ${(await r.text()).slice(0, 200)}`);
    d = await r.json();
  }
  const text = d.message?.content || "";
  return { text, json: json ? safeJson(text) : null, model, ms: Date.now() - t0, inTokens: d.prompt_eval_count || 0, outTokens: d.eval_count || 0 };
}

function safeJson(t) {
  try { return JSON.parse(t); } catch {}
  const m = t.match(/\{[\s\S]*\}/);
  try { return m ? JSON.parse(m[0]) : null; } catch { return null; }
}
