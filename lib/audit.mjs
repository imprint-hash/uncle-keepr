// The audit itself is plain code: every number on Keepr's cut list comes from here, never from a
// model. The language model only writes the explanation around these findings.
const DAY = 86400e3;
const money = (n) => Math.round(n * 100) / 100;

export function monthlyCost(b) {
  if (b.monthly != null) return Number(b.monthly);
  const per = Number(b.unitPrice || 0) * Number(b.seats || 1);
  return b.cycle === "annual" ? per / 12 : per;
}

// usage: { [toolKey]: { seats, active, lastUsedAt, activeUsers, history: [{ month, active }] , signal } }
export function auditTools(bills, usage, { now = Date.now(), renewWindowDays = 14 } = {}) {
  const findings = [];
  const byCategory = {};
  for (const b of bills) {
    const key = b.key || b.tool.toLowerCase();
    const u = usage[key];
    const cost = monthlyCost(b);
    const seats = Number(b.seats || 1);
    const unit = seats ? cost / seats : cost;
    const renewIn = b.renewsOn ? Math.round((new Date(b.renewsOn).getTime() - now) / DAY) : null;
    const base = { key, tool: b.tool, plan: b.plan || null, monthly: money(cost), seats, renewsOn: b.renewsOn || null, renewsInDays: renewIn, measuredBy: u?.signal || null };
    (byCategory[b.category || key] ||= []).push(base);

    if (!u) { findings.push({ ...base, kind: "unmeasured", action: "check", saving: 0, why: `No usage signal for ${b.tool} yet: only the bill is known.` }); continue; }
    const active = Number(u.active || 0);
    const idleDays = u.lastUsedAt ? Math.floor((now - new Date(u.lastUsedAt).getTime()) / DAY) : null;
    if (active === 0) {
      findings.push({ ...base, kind: "dead", action: "cancel", saving: money(cost * 12), active, idleDays,
        why: idleDays != null ? `Nobody has used ${b.tool} in ${idleDays} days.` : `Nobody used ${b.tool} in the last 30 days.` });
      continue;
    }
    if (seats > 1 && active < seats) {
      const keep = Math.max(active, Number(b.minSeats || 1));
      const cut = seats - keep;
      if (cut > 0) findings.push({ ...base, kind: "idle_seats", action: `drop to ${keep} seat${keep === 1 ? "" : "s"}`, saving: money(unit * cut * 12), active, idle: u.idleUsers || [],
        why: `${active} of ${seats} paid seats were used in the last 30 days.` });
    }
    const h = (u.history || []).filter((x) => x.active != null);
    if (h.length >= 3) {
      const old = h[0].active, cur = h[h.length - 1].active;
      if (old > 0 && cur / old <= 0.5) findings.push({ ...base, kind: "fading", action: "watch", saving: 0, active,
        why: `${b.tool} use fell from ${old} to ${cur} active people since ${h[0].month}.` });
    }
  }
  for (const [cat, list] of Object.entries(byCategory)) {
    if (list.length < 2 || cat === list[0].key) continue;
    const sorted = [...list].sort((a, b) => a.monthly - b.monthly);
    const cheap = sorted[0];
    findings.push({ key: `overlap:${cat}`, tool: list.map((x) => x.tool).join(" + "), kind: "overlap", action: `keep one ${cat} tool`, saving: money(cheap.monthly * 12), monthly: money(list.reduce((s, x) => s + x.monthly, 0)),
      why: `${list.length} tools do the same job (${cat}). Keeping one saves at least ${cheap.tool}'s cost.` });
  }
  for (const f of findings) if (f.renewsInDays != null && f.renewsInDays >= 0 && f.renewsInDays <= renewWindowDays && f.saving > 0) f.urgent = true;
  return findings.sort((a, b) => (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0) || b.saving - a.saving);
}

// calls: [{ at, model, provider, task, inTokens, outTokens, cost, prompt, answer }]
// tests: { [task]: { agree, total, cheapModel, cheapCostPerCall } }
export function auditAI(calls, tests = {}, { days = 30, now = Date.now() } = {}) {
  const since = now - days * DAY;
  const groups = {};
  for (const c of calls) {
    if (new Date(c.at).getTime() < since) continue;
    const g = (groups[c.task || "other"] ||= { task: c.task || "other", calls: 0, cost: 0, models: {}, unpriced: 0 });
    g.calls++; g.cost += Number(c.cost || 0); if (c.cost == null) g.unpriced++; g.models[c.model] = (g.models[c.model] || 0) + 1;
  }
  const scale = 30 / days;
  const out = [];
  for (const g of Object.values(groups)) {
    const t = tests[g.task];
    const monthly = g.cost * scale;
    const row = { task: g.task, calls: g.calls, monthly: money(monthly), models: g.models, priced: g.unpriced === 0, per1k: g.unpriced === g.calls ? null : money((g.cost / Math.max(1, g.calls - g.unpriced)) * 1000) };
    if (t && t.total) {
      const rate = t.agree / t.total;
      const cheapMonthly = (t.cheapCostPerCall || 0) * g.calls * scale;
      row.test = { agree: t.agree, total: t.total, rate: Math.round(rate * 100), cheapModel: t.cheapModel };
      row.cheapPer1k = money((t.cheapCostPerCall || 0) * 1000);
      if (rate >= 0.9 && t.cheapCostPerCall != null && cheapMonthly < monthly) Object.assign(row, { action: `switch to ${t.cheapModel}`, saving: money((monthly - cheapMonthly) * 12), why: `${t.cheapModel} gave the same answer on ${t.agree} of ${t.total} real ${g.task} calls, for less per call.` });
      else if (rate >= 0.9) Object.assign(row, { action: "keep", saving: 0, why: `${t.cheapModel} matched ${t.agree} of ${t.total}, but would not cost less than what you pay now.` });
      else Object.assign(row, { action: "keep", saving: 0, why: `The best cheaper option (${t.cheapModel}) matched only ${t.agree} of ${t.total} real calls; the current model earns its price here.` });
    } else Object.assign(row, { action: "test", saving: 0, why: "Not tested against an open model yet." });
    out.push(row);
  }
  return out.sort((a, b) => b.saving - a.saving || b.monthly - a.monthly);
}

export function totals(toolFindings, aiRows) {
  const tools = toolFindings.reduce((s, f) => s + (f.kind === "fading" ? 0 : f.saving || 0), 0);
  const ai = aiRows.reduce((s, r) => s + (r.saving || 0), 0);
  return { tools: money(tools), ai: money(ai), year: money(tools + ai) };
}
