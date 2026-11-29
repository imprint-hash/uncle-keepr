// The sample company for the live demo: Harbor & Pine, a 9-person product studio. Its invoices are
// generated as real PDFs and put in Box. GitHub and Slack usage is measured live through the
// connectors; the other tools' usage comes from a sample export, and the page says so.
const DAY = 86400e3;
const d = (days) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);

export const COMPANY = "Harbor & Pine Studio";

export function sampleBills() {
  return [
    { key: "github", tool: "GitHub", vendor: "GitHub, Inc.", plan: "Team", seats: 6, unitPrice: 4, cycle: "monthly", renewsOn: d(18), category: "code hosting", live: "github" },
    { key: "slack", tool: "Slack", vendor: "Slack Technologies", plan: "Pro", seats: 8, unitPrice: 8.75, cycle: "monthly", renewsOn: d(22), category: "chat", live: "slack" },
    { key: "figma", tool: "Figma", vendor: "Figma, Inc.", plan: "Professional", seats: 5, unitPrice: 16, cycle: "monthly", renewsOn: d(3), category: "design" },
    { key: "notion", tool: "Notion", vendor: "Notion Labs", plan: "Plus", seats: 8, unitPrice: 12, cycle: "monthly", renewsOn: d(11), category: "docs" },
    { key: "linear", tool: "Linear", vendor: "Linear Orbit", plan: "Basic", seats: 8, unitPrice: 10, cycle: "monthly", renewsOn: d(27), category: "issue tracking" },
    { key: "zoom", tool: "Zoom", vendor: "Zoom Communications", plan: "Pro", seats: 4, unitPrice: 15.99, cycle: "monthly", renewsOn: d(6), category: "video calls" },
    { key: "whereby", tool: "Whereby", vendor: "Whereby AS", plan: "Business", seats: 1, unitPrice: 8.99, cycle: "monthly", renewsOn: d(14), category: "video calls" },
    { key: "loom", tool: "Loom", vendor: "Loom, Inc.", plan: "Business", seats: 6, unitPrice: 15, cycle: "monthly", renewsOn: d(9), category: "video messages" },
    { key: "sentry", tool: "Sentry", vendor: "Functional Software, Inc.", plan: "Team", seats: 1, unitPrice: 26, cycle: "monthly", renewsOn: d(20), category: "error tracking" },
  ];
}

const ago = (days) => new Date(Date.now() - days * DAY).toISOString();
const months = (vals) => vals.map((active, i) => ({ month: new Date(Date.now() - (vals.length - 1 - i) * 30 * DAY).toISOString().slice(0, 7), active }));

export function sampleUsage() {
  const s = "sample usage export";
  return {
    figma: { active: 2, lastUsedAt: ago(1), idleUsers: ["mara@", "tolu@", "jun@"], signal: s, history: months([5, 4, 2]) },
    notion: { active: 3, lastUsedAt: ago(0), idleUsers: ["5 people"], signal: s, history: months([8, 6, 3]) },
    linear: { active: 7, lastUsedAt: ago(0), signal: s, history: months([8, 8, 7]) },
    zoom: { active: 1, lastUsedAt: ago(4), idleUsers: ["3 licences"], signal: s, history: months([3, 2, 1]) },
    whereby: { active: 1, lastUsedAt: ago(2), signal: s },
    loom: { active: 0, lastUsedAt: ago(74), signal: s, history: months([4, 1, 0]) },
    sentry: { active: 1, lastUsedAt: ago(0), signal: s },
  };
}

export function invoiceLines(b, n) {
  const total = (b.unitPrice * b.seats).toFixed(2);
  return [
    `**${b.vendor}`,
    `Invoice number: HP-${2026}${String(n).padStart(4, "0")}`,
    `Billed to: ${COMPANY}`,
    `Invoice date: ${new Date().toISOString().slice(0, 10)}`,
    "",
    `**Product: ${b.tool} ${b.plan}`,
    `Seats: ${b.seats}`,
    `Price per seat: USD ${b.unitPrice.toFixed(2)} / month`,
    `Billing cycle: ${b.cycle}`,
    `Total due: USD ${total}`,
    `Next renewal: ${b.renewsOn}`,
    "",
    "Thank you for your business.",
  ];
}

// Read an invoice back from its text (Box extracted text or our own PDF text).
export function parseInvoice(text) {
  const g = (re) => (text.match(re) || [])[1];
  const product = g(/Product:\s*(.+)/i);
  if (!product) return null;
  const seats = Number(g(/Seats:\s*(\d+)/i) || 1);
  const unit = Number(g(/Price per seat:\s*USD\s*([\d.]+)/i) || 0);
  const total = Number(g(/Total due:\s*USD\s*([\d.]+)/i) || unit * seats);
  const [tool, ...plan] = product.trim().split(/\s+/);
  return { tool, plan: plan.join(" ") || null, seats, unitPrice: unit, monthly: total, cycle: (g(/Billing cycle:\s*(\w+)/i) || "monthly").toLowerCase(), renewsOn: g(/Next renewal:\s*([\d-]+)/i) || null, vendor: (text.match(/^(.+)\n\s*Invoice number:/m) || [])[1] || null };
}
