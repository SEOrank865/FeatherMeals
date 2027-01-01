// FeatherMeals anonymous click counter.
// Stores only aggregate counts keyed by (day, event, label). No IP, user agent, or cookies.

const EVENTS = new Set(["outbound", "affiliate", "pdf_download", "signup", "planner_use", "builder_use", "print", "share"]);
const SITE_HOSTS = new Set(["feathermeals.com", "www.feathermeals.com"]);
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const CORS_ORIGIN = "https://feathermeals.com";
const MAX_BODY = 2048;

function allowedSource(request) {
  const origin = request.headers.get("Origin");
  const referer = request.headers.get("Referer");
  const value = origin || referer;
  if (!value) return false;
  let url;
  try { url = new URL(value); } catch { return false; }
  if (SITE_HOSTS.has(url.hostname)) return url.protocol === "https:";
  return LOCAL_HOSTS.has(url.hostname) && (url.protocol === "http:" || url.protocol === "https:");
}

function corsHeaders(request) {
  const origin = request.headers.get("Origin");
  const headers = { "Vary": "Origin" };
  if (origin === CORS_ORIGIN) {
    headers["Access-Control-Allow-Origin"] = CORS_ORIGIN;
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type";
    headers["Access-Control-Max-Age"] = "86400";
  } else if (origin) {
    try {
      const u = new URL(origin);
      if (LOCAL_HOSTS.has(u.hostname)) {
        headers["Access-Control-Allow-Origin"] = origin;
        headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
        headers["Access-Control-Allow-Headers"] = "Content-Type";
      }
    } catch {}
  }
  return headers;
}

function cleanLabel(value) {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFKC")
    .replace(/[^A-Za-z0-9 ._:/?=&+,'()%-]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

async function readHit(request) {
  const length = Number(request.headers.get("Content-Length") || "0");
  if (length > MAX_BODY) return null;
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("{")) {
    try {
      const data = JSON.parse(trimmed);
      if (!data || typeof data !== "object") return null;
      return { event: data.event, label: data.label };
    } catch { return null; }
  }
  const params = new URLSearchParams(trimmed);
  if (!params.has("event")) return null;
  return { event: params.get("event"), label: params.get("label") || "" };
}

function utcDay(offsetDays = 0) {
  const d = new Date(Date.now() - offsetDays * 86400000);
  return d.toISOString().slice(0, 10);
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function totals(env, sinceDay) {
  const sql = sinceDay
    ? "SELECT event, label, SUM(count) AS count FROM clicks WHERE day >= ? GROUP BY event, label ORDER BY count DESC, event, label"
    : "SELECT event, label, SUM(count) AS count FROM clicks GROUP BY event, label ORDER BY count DESC, event, label";
  const stmt = sinceDay ? env.DB.prepare(sql).bind(sinceDay) : env.DB.prepare(sql);
  const { results } = await stmt.all();
  return (results || []).map((r) => ({ event: r.event, label: r.label, count: Number(r.count) }));
}

function table(title, rows) {
  const body = rows.length
    ? rows.map((r) => "<tr><td>" + escapeHtml(r.event) + "</td><td>" + escapeHtml(r.label) + "</td><td>" + r.count + "</td></tr>").join("")
    : '<tr><td colspan="3">No clicks recorded yet.</td></tr>';
  return "<h2>" + escapeHtml(title) + "</h2><table><thead><tr><th>Event</th><th>Label</th><th>Count</th></tr></thead><tbody>" + body + "</tbody></table>";
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

function validDay(value) {
  if (!DAY_RE.test(value)) return false;
  const d = new Date(value + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

async function dailyRows(env, from, to) {
  const where = [];
  const binds = [];
  if (from) { where.push("day >= ?"); binds.push(from); }
  if (to) { where.push("day <= ?"); binds.push(to); }
  const sql = "SELECT day, event, label, count FROM clicks" + (where.length ? " WHERE " + where.join(" AND ") : "") + " ORDER BY day, event, label";
  const stmt = binds.length ? env.DB.prepare(sql).bind(...binds) : env.DB.prepare(sql);
  const { results } = await stmt.all();
  return (results || []).map((r) => ({ day: r.day, event: r.event, label: r.label, count: Number(r.count) }));
}

async function stats(request, env, url) {
  const cors = corsHeaders(request);
  const key = url.searchParams.get("key") || "";
  const statsKeyMatch = Boolean(env.STATS_KEY) && safeEqual(key, env.STATS_KEY);
  let ownerKeyMatch = false;
  if (key && typeof env.OWNER_KEY_SHA256 === "string" && /^[0-9a-f]{64}$/.test(env.OWNER_KEY_SHA256)) {
    ownerKeyMatch = safeEqual(await sha256Hex(key), env.OWNER_KEY_SHA256);
  }
  if (!statsKeyMatch && !ownerKeyMatch) {
    return new Response("Not found", { status: 404, headers: { ...cors, "Cache-Control": "no-store" } });
  }
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  if ((from !== null && !validDay(from)) || (to !== null && !validDay(to)) || (from && to && from > to)) {
    return new Response(JSON.stringify({ error: "Use from and to as YYYY-MM-DD, with from on or before to." }), {
      status: 400,
      headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  if (from !== null || to !== null || url.searchParams.get("daily") === "1") {
    const rows = await dailyRows(env, from, to);
    return new Response(JSON.stringify({
      generated_at: new Date().toISOString(),
      timezone: "UTC",
      from: from,
      to: to,
      rows,
    }, null, 2), {
      headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
    });
  }
  const data = {
    generated_at: new Date().toISOString(),
    timezone: "UTC",
    last_7_days: await totals(env, utcDay(6)),
    last_30_days: await totals(env, utcDay(29)),
    all_time: await totals(env, null),
  };
  const wantsJson = url.searchParams.get("format") === "json" || (request.headers.get("Accept") || "").includes("application/json");
  if (wantsJson) {
    return new Response(JSON.stringify(data, null, 2), {
      headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
    });
  }
  const html = "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"robots\" content=\"noindex\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><title>FeatherMeals click counts</title><style>body{font-family:system-ui,sans-serif;margin:2rem;color:#222}table{border-collapse:collapse;margin-bottom:1.5rem}th,td{border:1px solid #ccc;padding:.35rem .6rem;text-align:left}td:last-child,th:last-child{text-align:right}</style></head><body><h1>FeatherMeals click counts</h1><p>Aggregate counts only. Days are UTC. Generated " + escapeHtml(data.generated_at) + ".</p>"
    + table("Last 7 days", data.last_7_days)
    + table("Last 30 days", data.last_30_days)
    + table("All time", data.all_time)
    + "</body></html>";
  return new Response(html, { headers: { ...cors, "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/stats" && request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }
    if (url.pathname === "/stats" && request.method === "GET") return stats(request, env, url);

    if (url.pathname === "/hit" && request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    if (url.pathname === "/hit" && request.method === "POST") {
      const headers = { ...corsHeaders(request), "Cache-Control": "no-store" };
      if (!allowedSource(request)) return new Response(null, { status: 403, headers });
      let hit;
      try { hit = await readHit(request); } catch { hit = null; }
      if (!hit || typeof hit.event !== "string" || !EVENTS.has(hit.event)) {
        return new Response(null, { status: 400, headers });
      }
      const label = cleanLabel(hit.label == null ? "" : String(hit.label));
      const day = utcDay(0);
      await env.DB.prepare(
        "INSERT INTO clicks (day, event, label, count) VALUES (?, ?, ?, 1) ON CONFLICT(day, event, label) DO UPDATE SET count = count + 1"
      ).bind(day, hit.event, label).run();
      return new Response(null, { status: 204, headers });
    }

    return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  },
};
