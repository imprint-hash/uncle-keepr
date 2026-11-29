// Every outside service Keepr talks to goes through the Sprites gateway. The Sprite never holds a
// provider token: it calls https://api.sprites.dev/v1/gateway/<provider>/<connection_id>/<path>,
// the gateway checks this Sprite's identity against the connector's access policy, and forwards
// the request with the stored credential attached.
const BASE = process.env.SPRITES_GATEWAY || "https://api.sprites.dev/v1/gateway";

let cache = null, cachedAt = 0;
export async function connections(force = false) {
  if (!force && cache && Date.now() - cachedAt < 5 * 60e3) return cache;
  const r = await fetch(`${BASE}/list`);
  if (!r.ok) throw new Error(`gateway list ${r.status}`);
  const j = await r.json();
  cache = { connected: j.connections || [], available: j.available || [] };
  cachedAt = Date.now();
  return cache;
}

// The gateway base URL for a provider, or null when it is not connected to this Sprite.
// For "custom_api" a name picks one of several (e.g. "groq", "serv").
export async function base(provider, name = null) {
  const { connected } = await connections();
  const c = connected.filter((x) => x.provider === provider && (!name || (x.name || x.display_name || "").toLowerCase().includes(name)));
  const hit = c[0];
  if (!hit) return null;
  return hit.gateway_base_url || `${BASE}/${provider}/${hit.id || hit.connection_id}`;
}

export async function has(provider, name) { return Boolean(await base(provider, name)); }

export async function call(provider, path, { method = "GET", body, headers = {}, name = null, raw = false, timeoutMs = 60e3 } = {}) {
  const b = await base(provider, name);
  if (!b) throw new Error(`${provider}${name ? `/${name}` : ""} is not connected`);
  const init = { method, headers: { ...headers }, signal: AbortSignal.timeout(timeoutMs) };
  if (body !== undefined) {
    if (body instanceof Uint8Array || typeof body === "string" || body instanceof FormData) init.body = body;
    else { init.body = JSON.stringify(body); init.headers["content-type"] ||= "application/json"; }
  }
  const r = await fetch(`${b}${path.startsWith("/") ? "" : "/"}${path}`, init);
  if (raw) return r;
  const text = await r.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  if (!r.ok) { const e = new Error(`${provider} ${method} ${path} -> ${r.status}: ${String(text).slice(0, 300)}`); e.status = r.status; e.data = data; throw e; }
  return data;
}
