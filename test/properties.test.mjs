// Generated property checks: the same rules, run across hundreds of inputs. Each case is one test.
import test from "node:test";
import assert from "node:assert/strict";
import { auditTools, monthlyCost } from "../lib/audit.mjs";
import { textPdf } from "../lib/pdf.mjs";
import { pdfText } from "../lib/box.mjs";
import { invoiceLines, parseInvoice } from "../lib/sample.mjs";
import { agrees } from "../lib/aimeter.mjs";

const NOW = Date.parse("2026-11-29T12:00:00Z");
const DAY = 86400e3;
const day = (n) => new Date(NOW + n * DAY).toISOString().slice(0, 10);

// Seeded random numbers, so every run checks the same cases.
let seed = 20261129;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];

// 1) Seat rules: every seat count 1-12, every usage level, four renewal dates.
for (let seats = 1; seats <= 12; seats++) {
  for (let active = 0; active <= seats; active++) {
    for (const renew of [-3, 2, 10, 30]) {
      const unit = 4 + ((seats * 7 + active * 3) % 20);
      test(`seats rule: ${active}/${seats} used, $${unit}/seat, renews in ${renew} days`, () => {
        const f = auditTools([{ tool: "T", unitPrice: unit, seats, renewsOn: day(renew) }], { t: { active } }, { now: NOW });
        const main = f.find((x) => x.kind !== "fading");
        if (active === 0) {
          assert.equal(main.kind, "dead");
          assert.equal(main.saving, Math.round(unit * seats * 12 * 100) / 100);
        } else if (active < seats) {
          assert.equal(main.kind, "idle_seats");
          assert.equal(main.saving, Math.round(unit * (seats - active) * 12 * 100) / 100);
          assert.match(main.action, new RegExp(`^drop to ${active} seats?$`));
        } else {
          assert.equal(main, undefined, "a fully used tool is never cut");
        }
        for (const x of f) assert.ok(x.saving >= 0, "savings are never negative");
        if (main) assert.equal(Boolean(main.urgent), renew >= 0 && renew <= 14, "urgent means renews within 14 days");
      });
    }
  }
}

// 2) Invoices: generated, written as PDFs, read back.
const TOOLS = ["Figma", "Slack", "Notion", "Linear", "Zoom", "Loom", "Sentry", "Miro", "Airtable", "Asana", "Webflow", "Calendly"];
const PLANS = ["Pro", "Team", "Business", "Plus", "Starter"];
for (let i = 0; i < 120; i++) {
  const b = { tool: pick(TOOLS), plan: pick(PLANS), vendor: `${pick(TOOLS)} (Vendor) Inc.`, seats: 1 + Math.floor(rnd() * 40), unitPrice: Math.round((1 + rnd() * 80) * 100) / 100, cycle: "monthly", renewsOn: day(1 + Math.floor(rnd() * 60)) };
  test(`invoice round trip #${i + 1}: ${b.tool} ${b.plan}, ${b.seats} seats at $${b.unitPrice}`, () => {
    const p = parseInvoice(pdfText(textPdf(invoiceLines(b, i + 1), { title: "Invoice" })));
    assert.equal(p.tool, b.tool);
    assert.equal(p.plan, b.plan);
    assert.equal(p.seats, b.seats);
    assert.equal(p.unitPrice, b.unitPrice);
    assert.equal(p.monthly, Number((b.unitPrice * b.seats).toFixed(2)));
    assert.equal(p.renewsOn, b.renewsOn);
    assert.equal(p.vendor, b.vendor);
    assert.ok(Math.abs(monthlyCost(p) - b.unitPrice * b.seats) < 0.01);
  });
}

// 3) Answer matching on one-word labels: same label matches whatever the casing and punctuation,
//    a different label never does.
const LABELS = ["billing", "bug", "feature", "account"];
const DRESS = [(s) => s, (s) => s.toUpperCase(), (s) => `${s}.`, (s) => ` ${s[0].toUpperCase()}${s.slice(1)}! `];
for (const a of LABELS) for (const b of LABELS) for (const d of DRESS) {
  test(`label match: "${d(a).trim()}" vs "${b}"`, () => assert.equal(agrees(d(a), b), a === b));
}
