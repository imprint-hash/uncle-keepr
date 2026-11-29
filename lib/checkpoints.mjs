// Every day's audit is frozen as a Sprite checkpoint: the whole machine (bills read, usage history,
// AI meter log, report) as it was, restorable with one command. At most one per day, so the public
// demo button can't fill the Sprite with snapshots.
import { execFile } from "node:child_process";

const run = (args) => new Promise((ok) => execFile("sprite-env", args, { timeout: 60e3 }, (e, out) => ok(e ? null : String(out))));

export async function list() {
  const out = await run(["checkpoints", "list"]);
  try { return JSON.parse(out).filter((c) => c.id !== "Current").map((c) => ({ id: c.id, at: c.create_time, comment: c.comment || "" })).sort((a, b) => b.at.localeCompare(a.at)); }
  catch { return []; }
}

export async function snapshot(report) {
  const day = new Date().toISOString().slice(0, 10);
  const have = await list();
  if (have.some((c) => c.comment.startsWith(`Keepr audit ${day}`))) return null;
  const comment = `Keepr audit ${day}: $${Math.round(report.totals.year).toLocaleString("en-US")}/yr to cut, ${report.findings.filter((f) => f.saving > 0).length} cuts`;
  const out = await run(["checkpoints", "create", "--comment", comment]);
  return out ? comment : null;
}
