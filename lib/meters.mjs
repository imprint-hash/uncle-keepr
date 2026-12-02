// Fly's connectors are Keepr's usage meters: the same gateway that lets an agent act in GitHub or
// Slack lets Keepr see who actually used them in the last 30 days.
import { call, has } from "./gateway.mjs";

const DAY = 86400e3;

// GitHub: a seat counts as active if that person pushed a commit to any repo the connected
// account can see in the last 30 days.
export async function githubUsage({ days = 30 } = {}) {
  if (!(await has("github"))) return null;
  const since = new Date(Date.now() - days * DAY).toISOString();
  const me = await call("github", "/user", { timeoutMs: 15e3 });
  const repos = await call("github", `/user/repos?per_page=100&sort=pushed&affiliation=owner,organization_member`, { timeoutMs: 15e3 });
  const recent = repos.filter((r) => !r.fork && r.pushed_at && r.pushed_at >= since).slice(0, 10);
  const people = new Map();
  let commits = 0, last = null;
  for (const r of recent) {
    let list = [];
    try { list = await call("github", `/repos/${r.full_name}/commits?since=${since}&per_page=100`, { timeoutMs: 15e3 }); } catch { continue; }
    for (const c of Array.isArray(list) ? list : []) {
      const who = c.author?.login;
      if (!who || /\[bot\]$/.test(who) || c.author?.type === "Bot") continue;
      const at = c.commit?.author?.date;
      commits++;
      people.set(who, Math.max(people.get(who) || 0, Date.parse(at) || 0));
      if (!last || at > last) last = at;
    }
  }
  return { active: people.size, activeUsers: [...people.keys()], lastUsedAt: last, signal: `GitHub connector: commits in ${recent.length} repos, last ${days} days`, detail: { repos: recent.length, commits, account: me.login } };
}

// Slack: a member counts as active if they posted in any channel the bot can read in the last 30 days.
export async function slackUsage({ days = 30 } = {}) {
  if (!(await has("slack_bot"))) return null;
  const oldest = String(Math.floor((Date.now() - days * DAY) / 1000));
  const users = await call("slack_bot", "/users.list?limit=200");
  const humans = (users.members || []).filter((u) => !u.is_bot && !u.deleted && u.id !== "USLACKBOT");
  const chans = await call("slack_bot", "/conversations.list?limit=200&types=public_channel&exclude_archived=true");
  const posted = new Map();
  let messages = 0, readable = 0;
  for (const c of chans.channels || []) {
    let h;
    try { h = await call("slack_bot", `/conversations.history?channel=${c.id}&oldest=${oldest}&limit=200`); } catch { continue; }
    if (!h.ok) continue;
    readable++;
    for (const m of h.messages || []) {
      if (!m.user || m.bot_id) continue;
      messages++;
      posted.set(m.user, Math.max(posted.get(m.user) || 0, Number(m.ts) * 1000));
    }
  }
  const active = humans.filter((u) => posted.has(u.id));
  const last = Math.max(0, ...posted.values());
  return { active: active.length, members: humans.length, activeUsers: active.map((u) => u.name), idleUsers: humans.filter((u) => !posted.has(u.id)).map((u) => u.name),
    lastUsedAt: last ? new Date(last).toISOString() : null, signal: `Slack connector: messages in ${readable} channels, last ${days} days`, detail: { channels: readable, messages } };
}
