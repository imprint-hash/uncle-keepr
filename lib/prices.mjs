// Apify reads each tool's live pricing page, so the cut list can say what the plan really costs
// today and whether a cheaper plan exists. Cached for a week per tool.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { call, has } from "./gateway.mjs";

const FILE = path.join(process.env.KEEPR_DIR || path.join(os.homedir(), ".keepr"), "prices.json");
const WEEK = 7 * 86400e3;
// Official pricing pages; anything else falls back to a web search.
const PAGES = { Loom: "https://www.loom.com/pricing", Figma: "https://www.figma.com/pricing/", Notion: "https://www.notion.com/pricing", Zoom: "https://zoom.us/pricing",
  Slack: "https://slack.com/pricing", GitHub: "https://github.com/pricing", Linear: "https://linear.app/pricing", Whereby: "https://whereby.com/information/pricing", Sentry: "https://sentry.io/pricing/" };
const load = () => { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return {}; } };

export async function pricing(tool) {
  const cache = load();
  if (cache[tool] && Date.now() - cache[tool].at < WEEK) return cache[tool];
  if (!(await has("apify"))) return null;
  // The Apify connector allows: start a run, poll it, read its dataset.
  const started = await call("apify", "/v2/actors/apify~rag-web-browser/runs", { method: "POST", timeoutMs: 60e3,
    body: { query: PAGES[tool] || `${tool} pricing plans per user per month`, maxResults: 1, outputFormats: ["markdown"] } });
  let run = started.data;
  for (let i = 0; i < 45 && !["SUCCEEDED", "FAILED", "ABORTED", "TIMED-OUT"].includes(run.status); i++) {
    await new Promise((r) => setTimeout(r, 3000));
    run = (await call("apify", `/v2/actor-runs/${run.id}`)).data;
  }
  if (run.status !== "SUCCEEDED") return null;
  const items = await call("apify", `/v2/datasets/${run.defaultDatasetId}/items`);
  const it = Array.isArray(items) ? items[0] : null;
  if (!it) return null;
  const md = String(it.markdown || it.text || "");
  // Lines on the pricing page that carry a per-seat or per-month price.
  const lines = md.split("\n").map((l) => l.replace(/[#*_>|`\[\]()]/g, " ").replace(/\s+/g, " ").trim()).filter((l) => /(\$|US\$|USD)\s?\d/.test(l) && l.length < 180);
  const out = { tool, at: Date.now(), url: it.metadata?.url || it.searchResult?.url || null, title: it.metadata?.title || null, lines: [...new Set(lines)].slice(0, 6) };
  if (!out.lines.length) return out;
  cache[tool] = out;
  fs.writeFileSync(FILE, JSON.stringify(cache, null, 1));
  return out;
}
