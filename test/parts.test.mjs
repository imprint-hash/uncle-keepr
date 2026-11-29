import test from "node:test";
import assert from "node:assert/strict";
import { textPdf } from "../lib/pdf.mjs";
import { pdfText } from "../lib/box.mjs";
import { sampleBills, sampleUsage, invoiceLines, parseInvoice } from "../lib/sample.mjs";
import { agrees, PRICES } from "../lib/aimeter.mjs";
import { auditTools, auditAI, totals, monthlyCost } from "../lib/audit.mjs";
import { auditRecords } from "../lib/memory.mjs";

const NOW = Date.parse("2026-11-29T12:00:00Z");

// --- PDF invoices: written, filed, and read back ---
test("a generated invoice is a real PDF", () => {
  const pdf = textPdf(["hello"]);
  assert.equal(pdf.subarray(0, 8).toString(), "%PDF-1.4");
  assert.match(pdf.toString("latin1"), /%%EOF\s*$/);
});
test("PDF text survives a round trip, brackets included", () => {
  const t = pdfText(textPdf(["Plan (annual) costs $10", "Seats: 3"]));
  assert.match(t, /Plan \(annual\) costs \$10/);
  assert.match(t, /Seats: 3/);
});
test("every sample invoice reads back to the same numbers", () => {
  sampleBills().forEach((b, i) => {
    const p = parseInvoice(pdfText(textPdf(invoiceLines(b, i + 1), { title: "Invoice" })));
    assert.equal(p.tool, b.tool, b.tool);
    assert.equal(p.seats, b.seats, b.tool);
    assert.equal(p.unitPrice, b.unitPrice, b.tool);
    assert.equal(p.monthly, Number((b.unitPrice * b.seats).toFixed(2)), b.tool);
    assert.equal(p.renewsOn, b.renewsOn, b.tool);
    assert.equal(p.vendor, b.vendor, b.tool);
  });
});
test("a page that isn't an invoice is not guessed into one", () => {
  assert.equal(parseInvoice("Dear customer, thanks for visiting."), null);
});
test("an invoice without a seat line counts one seat", () => {
  const p = parseInvoice("Acme\nInvoice number: 1\nProduct: Acme Pro\nPrice per seat: USD 9.00 / month\nTotal due: USD 9.00");
  assert.equal(p.seats, 1);
  assert.equal(p.plan, "Pro");
});

// --- sample company data stays honest ---
test("sample usage never claims more active people than paid seats", () => {
  const u = sampleUsage();
  for (const b of sampleBills()) if (u[b.key]) assert.ok(u[b.key].active <= b.seats, b.tool);
});
test("GitHub and Slack are the live-measured tools; the rest are labelled sample", () => {
  const live = sampleBills().filter((b) => b.live).map((b) => b.key).sort();
  assert.deepEqual(live, ["github", "slack"]);
  for (const k of Object.keys(sampleUsage())) assert.equal(sampleUsage()[k].signal, "sample usage export");
});
test("renewal dates on the sample company are always in the future", () => {
  for (const b of sampleBills()) assert.ok(Date.parse(b.renewsOn) >= Date.now() - 86400e3, b.tool);
});

// --- AI answer matching ---
test("one-word labels match only when they are the same word", () => {
  assert.equal(agrees("billing", "Billing."), true);
  assert.equal(agrees("bug", "account"), false);
});
test("a model that rambles instead of answering does not match a label", () => {
  assert.equal(agrees("I'm happy to help you with adding a dark mode!", "feature"), false);
});
test("long answers match when they carry the same key words", () => {
  assert.equal(agrees("We fixed the export button on Safari and added CSV import.", "The export button now works on Safari, and you can import CSV files."), true);
  assert.equal(agrees("Dark mode is here.", "We fixed a crash when uploading large photos and improved search speed."), false);
});
test("empty answers never match", () => {
  assert.equal(agrees("", "bug"), false);
  assert.equal(agrees("bug", ""), false);
});
test("every priced model has an input and an output price", () => {
  for (const [m, p] of Object.entries(PRICES)) { assert.equal(p.length, 2, m); assert.ok(p[0] > 0 && p[1] > 0, m); }
});

// --- audit edge cases ---
test("a single-seat tool that is used is never cut", () => {
  assert.equal(auditTools([{ tool: "Sentry", unitPrice: 26, seats: 1 }], { sentry: { active: 1 } }, { now: NOW }).length, 0);
});
test("a plan's minimum seats is respected when cutting", () => {
  const f = auditTools([{ tool: "X", unitPrice: 10, seats: 10, minSeats: 3 }], { x: { active: 1 } }, { now: NOW });
  assert.equal(f[0].action, "drop to 3 seats");
  assert.equal(f[0].saving, 840);
});
test("one remaining seat reads 'seat', not 'seats'", () => {
  const f = auditTools([{ tool: "Zoom", unitPrice: 15, seats: 4 }], { zoom: { active: 1 } }, { now: NOW });
  assert.equal(f[0].action, "drop to 1 seat");
});
test("a renewal already in the past is not flagged as urgent", () => {
  const f = auditTools([{ tool: "Loom", unitPrice: 15, seats: 2, renewsOn: "2026-11-01" }], { loom: { active: 0 } }, { now: NOW });
  assert.notEqual(f[0].urgent, true);
});
test("a renewal 30 days out is not urgent (window is 14 days)", () => {
  const f = auditTools([{ tool: "Loom", unitPrice: 15, seats: 2, renewsOn: "2026-12-29" }], { loom: { active: 0 } }, { now: NOW });
  assert.notEqual(f[0].urgent, true);
});
test("a renewal that saves nothing is never urgent", () => {
  const f = auditTools([{ tool: "Linear", unitPrice: 10, seats: 8, renewsOn: "2026-12-01" }], { linear: { active: 8, history: [{ month: "a", active: 8 }, { month: "b", active: 8 }, { month: "c", active: 8 }] } }, { now: NOW });
  assert.equal(f.length, 0);
});
test("history needs three months before Keepr calls a tool fading", () => {
  const f = auditTools([{ tool: "Notion", unitPrice: 10, seats: 8 }], { notion: { active: 8, history: [{ month: "a", active: 8 }, { month: "b", active: 2 }] } }, { now: NOW });
  assert.equal(f.find((x) => x.kind === "fading"), undefined);
});
test("overlap needs two tools in the same category", () => {
  const f = auditTools([{ tool: "Zoom", unitPrice: 15, seats: 1, category: "video calls" }], { zoom: { active: 1 } }, { now: NOW });
  assert.equal(f.find((x) => x.kind === "overlap"), undefined);
});
test("the yearly total adds tool and AI savings and skips 'watch' items", () => {
  const t = totals([{ saving: 100, kind: "dead" }, { saving: 50, kind: "idle_seats" }, { saving: 999, kind: "fading" }], [{ saving: 10 }]);
  assert.deepEqual(t, { tools: 150, ai: 10, year: 160 });
});
test("monthly cost prefers the invoice total when there is one", () => {
  assert.equal(monthlyCost({ monthly: 42, unitPrice: 1, seats: 1 }), 42);
});
test("the sample company audit finds the cancellations the page shows", () => {
  const bills = sampleBills();
  const usage = { ...sampleUsage(), github: { active: 3 }, slack: { active: 1 } };
  const f = auditTools(bills, usage);
  const byTool = Object.fromEntries(f.filter((x) => !x.key.startsWith("overlap") && x.kind !== "fading").map((x) => [x.tool, x.action]));
  assert.equal(byTool.Loom, "cancel");
  assert.equal(byTool.Figma, "drop to 2 seats");
  assert.equal(byTool.Notion, "drop to 3 seats");
  assert.equal(byTool.Slack, "drop to 1 seat");
  assert.equal(Math.round(totals(f, []).tools), 4059);
});

// --- AI bill ---
test("AI calls older than the window are ignored", () => {
  const rows = auditAI([{ at: "2026-01-01T00:00:00Z", task: "x", cost: 5, model: "m" }], {}, { now: NOW });
  assert.equal(rows.length, 0);
});
test("an unpriced provider is shown as unpriced, not as free", () => {
  const rows = auditAI([{ at: "2026-11-28T00:00:00Z", task: "notes", cost: null, model: "gpt-6-luna" }], {}, { now: NOW });
  assert.equal(rows[0].priced, false);
  assert.equal(rows[0].per1k, null);
});
test("a cheaper model that matches but costs more is not recommended", () => {
  const calls = Array.from({ length: 10 }, () => ({ at: "2026-11-28T00:00:00Z", task: "t", cost: 0.0001, model: "big" }));
  const rows = auditAI(calls, { t: { agree: 10, total: 10, cheapModel: "local", cheapCostPerCall: 0.01 } }, { now: NOW });
  assert.equal(rows[0].action, "keep");
  assert.match(rows[0].why, /would not cost less/);
});
test("an untested task is marked for testing, with no saving", () => {
  const rows = auditAI([{ at: "2026-11-28T00:00:00Z", task: "t", cost: 0.01, model: "m" }], {}, { now: NOW });
  assert.equal(rows[0].action, "test");
  assert.equal(rows[0].saving, 0);
});

// --- memory records ---
test("each tool gets exactly one memory record per month", () => {
  const bills = sampleBills();
  const recs = auditRecords("Co", "2026-11", bills, sampleUsage(), []);
  assert.equal(recs.length, bills.length);
  assert.equal(new Set(recs.map((r) => r._id)).size, bills.length);
  assert.ok(recs.every((r) => r._id.endsWith(":2026-11")));
});
test("a memory record says what Keepr advised", () => {
  const bills = [{ key: "loom", tool: "Loom", plan: "Business", seats: 6, unitPrice: 15 }];
  const recs = auditRecords("Co", "2026-11", bills, { loom: { active: 0 } }, [{ key: "loom", action: "cancel", why: "Nobody used it." }]);
  assert.match(recs[0].text, /Keepr: cancel/);
  assert.equal(recs[0].active, 0);
});
test("unknown usage is stored as -1, never as zero", () => {
  const recs = auditRecords("Co", "2026-11", [{ key: "x", tool: "X", seats: 2, unitPrice: 1 }], {}, []);
  assert.equal(recs[0].active, -1);
});

// --- Uncle in Slack: tool questions are answered from the audit report, not guessed ---
import { answerFromReport } from "../lib/slackbot.mjs";
const REPORT = { spend: 538.95, totals: { year: 4058.52 },
  bills: [{ key: "figma", tool: "Figma", plan: "Professional", seats: 5, unitPrice: 16, monthly: 80, active: 2, live: false }, { key: "github", tool: "GitHub", plan: "Team", seats: 6, unitPrice: 4, monthly: 24, active: 6, live: true }],
  findings: [{ key: "figma", tool: "Figma", kind: "idle_seats", seats: 5, active: 2, action: "drop to 2 seats", saving: 576, urgent: true, renewsInDays: 2 }] };
test("Slack: a tool question gets that tool's real numbers and advice", () => {
  const a = answerFromReport("how much is Figma costing us?", REPORT);
  assert.match(a, /\$80\/month/); assert.match(a, /2 of 5/); assert.match(a, /drop to 2 seats/); assert.match(a, /\$576\/year/); assert.match(a, /renews in \*2 days/);
});
test("Slack: a fully used tool is told to keep", () => assert.match(answerFromReport("what about github", REPORT), /Keep it/));
test("Slack: a total question lists the leftovers", () => assert.match(answerFromReport("how much are we wasting?", REPORT), /\$4,059\/year/));
test("Slack: an unrelated question is not answered from the report", () => assert.equal(answerFromReport("what's for dessert?", REPORT), null));
test("Slack: no report yet means no made-up answer", () => assert.equal(answerFromReport("figma?", null), null));
