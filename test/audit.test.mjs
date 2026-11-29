import test from "node:test";
import assert from "node:assert/strict";
import { auditTools, auditAI, totals, monthlyCost } from "../lib/audit.mjs";

const NOW = Date.parse("2026-11-29T12:00:00Z");

test("annual bills are spread over 12 months", () => {
  assert.equal(monthlyCost({ unitPrice: 120, seats: 2, cycle: "annual" }), 20);
  assert.equal(monthlyCost({ monthly: 69 }), 69);
});

test("a tool nobody used is a cancel, with a full year saved", () => {
  const f = auditTools([{ tool: "Loom", unitPrice: 15, seats: 8 }], { loom: { active: 0, lastUsedAt: "2026-09-01T00:00:00Z", signal: "test" } }, { now: NOW });
  assert.equal(f[0].kind, "dead");
  assert.equal(f[0].saving, 1440);
  assert.match(f[0].why, /89 days/);
});

test("idle seats: keep the active ones, cut the rest", () => {
  const f = auditTools([{ tool: "Figma", unitPrice: 15, seats: 9 }], { figma: { active: 4, signal: "test" } }, { now: NOW });
  assert.equal(f[0].kind, "idle_seats");
  assert.equal(f[0].action, "drop to 4 seats");
  assert.equal(f[0].saving, 900);
});

test("a fully used tool produces no finding", () => {
  const f = auditTools([{ tool: "GitHub", unitPrice: 4, seats: 3 }], { github: { active: 3, signal: "test" } }, { now: NOW });
  assert.equal(f.length, 0);
});

test("no usage signal is reported as unmeasured, never guessed", () => {
  const f = auditTools([{ tool: "Adobe", unitPrice: 60, seats: 2 }], {}, { now: NOW });
  assert.equal(f[0].kind, "unmeasured");
  assert.equal(f[0].saving, 0);
});

test("renewing soon with a saving is urgent and comes first", () => {
  const bills = [{ tool: "Zoom", unitPrice: 15, seats: 5, renewsOn: "2026-12-03" }, { tool: "Loom", unitPrice: 15, seats: 8, renewsOn: "2027-06-01" }];
  const f = auditTools(bills, { zoom: { active: 2 }, loom: { active: 0 } }, { now: NOW });
  assert.equal(f[0].tool, "Zoom");
  assert.equal(f[0].urgent, true);
});

test("two tools in one category are flagged as overlap", () => {
  const bills = [{ tool: "Zoom", unitPrice: 15, seats: 2, category: "video calls" }, { tool: "Google Meet", monthly: 10, category: "video calls" }];
  const f = auditTools(bills, { zoom: { active: 2 }, "google meet": { active: 1 } }, { now: NOW });
  assert.ok(f.find((x) => x.kind === "overlap"));
});

test("fading use is watched, not counted as savings", () => {
  const f = auditTools([{ tool: "Notion", unitPrice: 10, seats: 4 }], { notion: { active: 4, history: [{ month: "2026-09", active: 10 }, { month: "2026-10", active: 6 }, { month: "2026-11", active: 4 }] } }, { now: NOW });
  const fade = f.find((x) => x.kind === "fading");
  assert.ok(fade);
  assert.equal(totals(f, []).tools, 0);
});

test("AI: switch only when the open model agrees on 90%+ of real calls", () => {
  const calls = Array.from({ length: 100 }, (_, i) => ({ at: "2026-11-20T00:00:00Z", model: "big", task: i < 60 ? "classify" : "code", cost: 0.01 }));
  const rows = auditAI(calls, { classify: { agree: 19, total: 20, cheapModel: "gpt-oss:20b", cheapCostPerCall: 0.001 }, code: { agree: 12, total: 20, cheapModel: "gpt-oss:20b", cheapCostPerCall: 0.001 } }, { now: NOW });
  const cls = rows.find((r) => r.task === "classify"), code = rows.find((r) => r.task === "code");
  assert.match(cls.action, /switch/);
  assert.ok(cls.saving > 0);
  assert.equal(code.action, "keep");
});
