// Smoke test of every connector Keepr uses, run inside the Sprite.
import { folder, upload, listFiles, text } from "../lib/box.mjs";
import { textPdf } from "../lib/pdf.mjs";
import { sampleBills, invoiceLines, parseInvoice } from "../lib/sample.mjs";
import { githubUsage, slackUsage } from "../lib/meters.mjs";
import { ensureIndex, remember, recall } from "../lib/memory.mjs";
const step = async (name, fn) => { try { console.log(name, JSON.stringify(await fn()).slice(0, 300)); } catch (e) { console.log(name, "ERR", e.message.slice(0, 300)); } };
await step("box", async () => { const id = await folder("Keepr/Bills"); const b = sampleBills()[2]; const f = await upload(id, "test-figma.pdf", textPdf(invoiceLines(b, 1), { title: "Invoice" })); const t = await text(f.id); return { id, file: f.id, parsed: parseInvoice(t) }; });
await step("github", () => githubUsage());
await step("slack", () => slackUsage());
await step("pinecone", async () => { await ensureIndex(); await remember([{ _id: "t:1", text: "Test: Loom unused for 74 days", tool: "Loom", month: "2026-11", active: 0, seats: 6, monthly: 90, action: "cancel" }]); await new Promise((r) => setTimeout(r, 8000)); return recall("which tool did nobody use?", 2); });
