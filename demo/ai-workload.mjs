// Sends Harbor & Pine's sample AI workload through Keepr's meter (http://localhost:8080/v1), the way
// an app would after pointing its OpenAI base URL at Keepr. Real calls, real tokens, real cost.
import fs from "node:fs";
const METER = process.env.METER || "http://127.0.0.1:8080/v1/chat/completions";
const KEY = process.env.KEEPR_METER_KEY || fs.readFileSync(`${process.env.HOME}/.keepr/meter.key`, "utf8").trim();

const tickets = [
  "I was charged twice for my November invoice.", "The export button does nothing when I click it.", "Can you add a dark mode to the dashboard?",
  "I can't log in, it says my password is wrong but I just reset it.", "Please refund the annual plan, we switched tools.", "The app crashes when I upload a photo larger than 10 MB.",
  "Would love an integration with Notion.", "How do I change the email on my account?", "Your invoice shows the wrong company name.",
  "Search results are empty even though the files exist.", "Could you support CSV import?", "My teammate didn't get the invite email.",
  "We were billed for 12 seats but only have 8 users.", "The page freezes on Safari after the latest update.", "Please add two-factor login.", "I want to delete my account and all my data.",
];
const commits = [
  ["fix: export button on Safari", "feat: CSV import", "chore: bump deps"],
  ["feat: dark mode", "fix: crash on large photo upload", "docs: API examples"],
  ["fix: double charge on plan change", "feat: two-factor login", "refactor: billing service"],
  ["feat: Notion integration", "fix: invite emails not sent", "test: search indexing"],
];

async function ask(model, task, system, user, provider) {
  const r = await fetch(METER, { method: "POST", headers: { "content-type": "application/json", "x-keepr-key": KEY, "x-keepr-task": task, ...(provider ? { "x-keepr-provider": provider } : {}) },
    body: JSON.stringify({ model, temperature: 0, messages: [{ role: "system", content: system }, { role: "user", content: user }] }) });
  const j = await r.json();
  if (!r.ok) throw new Error(JSON.stringify(j).slice(0, 200));
  return j.choices?.[0]?.message?.content;
}

const triage = "Classify the support ticket. Answer with exactly one word: billing, bug, feature, or account.";
const notes = "Write a 2-sentence release note for customers from these commit messages. Plain words.";
let n = 0;
for (const t of tickets) { const a = await ask("openai/gpt-oss-120b", "ticket triage", triage, t, "groq"); n++; console.log("triage", JSON.stringify(a)); }
const notesModel = process.env.NOTES_MODEL || "gpt-6-luna";
for (const c of commits) {
  try { const a = await ask(notesModel, "release notes", notes, c.join("\n")); n++; console.log("notes", a?.slice(0, 80)); }
  catch (e) { console.log("notes failed:", e.message); }
}
console.log("sent", n, "calls through the meter");
