// Every outside service Keepr talks to goes through the Sprites gateway. The Sprite never holds a
// provider token: it calls https://api.sprites.dev/v1/gateway/<provider>/<connection_id>/<path>,
// the gateway checks this Sprite's identity against the connector's access policy, and forwards
// the request with the stored credential attached.
const BASE = process.env.SPRITES_GATEWAY || "https://api.sprites.dev/v1/gateway";

let cache = null, cachedAt = 0;
export async function connections(force = false) {
  if (!force && cache && Date.now() - cachedAt < 5 * 60e3) return cache;
  let r;
  for (let a = 0; ; a++) { try { r = await fetch(`${BASE}/list`, { signal: AbortSignal.timeout(20e3) }); if (r.ok || a >= 2) break; } catch (e) { if (a >= 2) throw e; } await new Promise((ok) => setTimeout(ok, 800 * (a + 1))); }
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
  // Retry network blips (connection reset, gateway 502/503/504) twice, with a short pause.
  const url = `${b}${path.startsWith("/") ? "" : "/"}${path}`;
  let r;
  for (let attempt = 0; ; attempt++) {
    try {
      r = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
      if (![502, 503, 504].includes(r.status) || attempt >= 2) break;
    } catch (e) { if (attempt >= 2 || e.name === "TimeoutError") throw e; }
    await new Promise((ok) => setTimeout(ok, 800 * (attempt + 1)));
  }
  if (raw) return r;
  const text = await r.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  if (!r.ok) { const e = new Error(`${provider} ${method} ${path} -> ${r.status}: ${String(text).slice(0, 300)}`); e.status = r.status; e.data = data; throw e; }
  return data;
}
