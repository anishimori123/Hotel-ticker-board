// Flight helper on Cloudflare Workers.
// Plain words: the board calls this small program. It keeps the SerpApi key secret, runs Google Flights
// searches one at a time, and saves the prices in a Cloudflare D1 database (append only, like the sheet).
// Read only: it never books, never signs in, and stops on the first refusal from SerpApi.
import {
  CABINS, QUOTE_COLUMNS, INSIGHT_COLUMNS, HISTORY_COLUMNS, MASTER_COLUMNS, REQUEST_COLUMNS, DEFAULTS,
  splitRoute, validateRequest, stepPlan, searchParams, checkLocks, samePasscode, toRows, toInsightRow,
  toHistoryRows, asArray, pacificDay, pacificStamp, nextNineAmPacific, isoNow,
} from "./core.js";

const VERSION = "v0.16.0";
const STALE_MS = 15 * 60 * 1000; // a check with no step for 15 minutes is not "running" any more

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Board-Passcode",
  "Access-Control-Max-Age": "86400",
};
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...CORS } });
}
const fail = (msg, status = 400) => json({ ok: false, error: msg }, status);

function num(env, name) { const n = parseInt(env[name], 10); return isNaN(n) ? DEFAULTS[name] : n; }
function serpBase(env) { return env.SERPAPI_BASE || "https://serpapi.com"; }

// ---------- small database helpers ----------

async function getSetting(db, key) {
  const r = await db.prepare("SELECT value FROM settings WHERE key = ?").bind(key).first();
  return r ? r.value : null;
}
async function setSetting(db, key, value) {
  await db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(key, String(value)).run();
}
async function pausedUntil(db) { return parseInt(await getSetting(db, "paused_until"), 10) || 0; }

async function usedToday(db, day) {
  // Searches already done today, plus the ones still planned in checks that haven't failed.
  const r = await db.prepare("SELECT COALESCE(SUM(CASE WHEN status = 'error' THEN done_steps ELSE searches END), 0) AS n FROM flight_requests WHERE pac_day = ?").bind(day).first();
  return r ? Number(r.n) : 0;
}

async function activeRequest(db, now) {
  return db.prepare("SELECT * FROM flight_requests WHERE status IN ('pending', 'running') AND updated_at > ? ORDER BY id LIMIT 1").bind(now - STALE_MS).first();
}

async function searchesLeft(env) {
  // Asking how many searches are left is free on SerpApi (it is not a search).
  try {
    const r = await fetch(serpBase(env) + "/account.json?api_key=" + encodeURIComponent(env.SERPAPI_KEY || ""));
    if (!r.ok) return null;
    const j = await r.json();
    const n = Number(j.total_searches_left ?? j.plan_searches_left);
    return isNaN(n) ? null : n;
  } catch (e) { return null; }
}

function insertMany(db, table, columns, rows) {
  const sql = `INSERT OR IGNORE INTO ${table} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`;
  return rows.map((row) => db.prepare(sql).bind(...columns.map((c) => (row[c] === undefined ? null : row[c]))));
}

function requestView(r) {
  if (!r) return null;
  return { id: r.id, status: r.status, done_steps: r.done_steps, searches: r.searches, progress: r.progress, prices: r.prices, route: r.route_id, day: r.depart_date };
}

// ---------- create a check (all 4 locks) ----------

async function createRequest(env, body, { now = Date.now(), source = "board" } = {}) {
  const db = env.DB;
  const today = pacificDay(now);
  const req = validateRequest(body, today);
  // Lock 4: the same check finished in the last hour? Show those prices instead of searching again.
  const since = isoNow(now - num(env, "REUSE_MINUTES") * 60000);
  const same = await db.prepare(
    "SELECT * FROM flight_requests WHERE route_id = ? AND depart_date = ? AND return_date = ? AND trips = ? AND depart_times = ? AND status = 'done' AND requested_iso > ? ORDER BY id DESC LIMIT 1"
  ).bind(req.route, req.day, req.ret, req.trips, req.times, since).first();
  if (same) return { ok: true, reused: true, request: requestView(same), message: "This exact check ran less than " + num(env, "REUSE_MINUTES") + " minutes ago, so its saved prices are shown. No searches used." };
  const running = await activeRequest(db, now);
  const used = await usedToday(db, today);
  const left = await searchesLeft(env);
  const why = checkLocks({ needed: req.searches, searchesLeft: left, usedToday: used, dailyCap: num(env, "DAILY_CAP"), keep: num(env, "KEEP_FOR_HOTELS"), pausedUntil: await pausedUntil(db), now, running: !!running });
  if (why) return { ok: false, error: why, searchesLeft: left, usedToday: used };
  const runId = "W-" + pacificStamp(now).replace(/[-: ]/g, "").replace(/^(\d{8})/, "$1-");
  const res = await db.prepare(
    `INSERT INTO flight_requests (requested_at, requested_iso, route_id, depart_date, return_date, trips, cabins, travelers, searches, status, progress, notes, depart_times, done_steps, prices, run_id, pac_day, source, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, 0, 0, ?, ?, ?, ?)`
  ).bind(pacificStamp(now), isoNow(now), req.route, req.day, req.ret, req.trips, CABINS.join(","), req.pax, req.searches,
    "0 of " + req.searches + " searches done", source === "weekly" ? "Weekly check" : "Saved from the board", req.times, runId, today, source, now).run();
  const id = res.meta.last_row_id;
  const row = await db.prepare("SELECT * FROM flight_requests WHERE id = ?").bind(id).first();
  return { ok: true, request: requestView(row), searchesLeft: left, usedToday: used + req.searches };
}

// ---------- run the next search of a check ----------

async function runStep(env, id, { now = Date.now() } = {}) {
  const db = env.DB;
  const r = await db.prepare("SELECT * FROM flight_requests WHERE id = ?").bind(id).first();
  if (!r) return { ok: false, error: "No such check." };
  if (r.status !== "pending" && r.status !== "running") return { ok: true, request: requestView(r) };
  const until = await pausedUntil(db);
  if (until > now) return { ok: false, error: "Paused after SerpApi refused a search.", request: requestView(r) };
  const step = r.done_steps;
  const plan = stepPlan(r.trips, step);
  if (!plan) {
    await db.prepare("UPDATE flight_requests SET status = 'done', updated_at = ? WHERE id = ?").bind(now, id).run();
    return { ok: true, request: requestView({ ...r, status: "done" }) };
  }
  // Claim this step first, so two browsers (or the timer) can never run the same search twice.
  const claim = await db.prepare(
    "UPDATE flight_requests SET done_steps = done_steps + 1, status = 'running', updated_at = ? WHERE id = ? AND done_steps = ? AND status IN ('pending', 'running')"
  ).bind(now, id, step).run();
  if (!claim.meta.changes) {
    const cur = await db.prepare("SELECT * FROM flight_requests WHERE id = ?").bind(id).first();
    return { ok: true, request: requestView(cur) };
  }
  const p = searchParams(r.route_id, r.depart_date, plan.cabin, plan.trip, r.return_date, r.depart_times);
  const url = serpBase(env) + "/search.json?" + new URLSearchParams({ ...p, api_key: env.SERPAPI_KEY || "" });
  let answer = null, refused = "";
  try {
    const resp = await fetch(url);
    if (!resp.ok) {
      let msg = "";
      try { msg = (await resp.json()).error || ""; } catch (e) { /* not JSON */ }
      refused = "SerpApi refused (HTTP " + resp.status + (msg ? ": " + msg : "") + ")";
    } else answer = await resp.json();
  } catch (e) { refused = "Could not reach SerpApi"; }
  if (refused) {
    // First refusal stops all flight searches until 9 AM Pacific tomorrow. No retry.
    const until9 = nextNineAmPacific(now);
    await setSetting(db, "paused_until", until9);
    await db.prepare("UPDATE flight_requests SET status = 'error', progress = ?, updated_at = ? WHERE id = ?")
      .bind(refused + ". Stopped after " + step + " of " + r.searches + " searches; paused until 9 AM Pacific tomorrow.", now, id).run();
    const cur = await db.prepare("SELECT * FROM flight_requests WHERE id = ?").bind(id).first();
    return { ok: false, error: refused, request: requestView(cur) };
  }
  const ctx = { route: r.route_id, day: r.depart_date, cabin: plan.cabin, runId: r.run_id, observedAt: isoNow(now), trip: plan.trip, ret: r.return_date, times: r.depart_times };
  const quotes = toRows(answer, ctx);
  const ins = toInsightRow(answer, ctx);
  const hist = toHistoryRows(answer, ctx);
  const okPrices = quotes.filter((q) => q.status === "ok").length;
  const done = step + 1 >= r.searches;
  const label = (plan.trip === "round_trip" ? "round trip " : "one way ") + plan.cabin.replace("_", " ");
  const prices = (r.prices || 0) + okPrices;
  const progress = done ? "Done: " + r.searches + " searches, " + prices + " prices saved" : (step + 1) + " of " + r.searches + " searches done (last: " + label + ")";
  await db.batch([
    ...insertMany(db, "flight_quotes", QUOTE_COLUMNS, quotes),
    ...(ins ? insertMany(db, "flight_insights", INSIGHT_COLUMNS, [ins]) : []),
    ...insertMany(db, "flight_price_history", HISTORY_COLUMNS, hist),
    db.prepare("UPDATE flight_requests SET prices = ?, progress = ?, status = ?, updated_at = ? WHERE id = ?").bind(prices, progress, done ? "done" : "running", now, id),
  ]);
  const cur = await db.prepare("SELECT * FROM flight_requests WHERE id = ?").bind(id).first();
  return { ok: true, request: requestView(cur), searched: label, pricesFound: okPrices };
}

// ---------- read everything the board needs ----------

async function rows(db, sql, binds, columns) {
  const res = await db.prepare(sql).bind(...binds).all();
  return (res.results || []).map((r) => asArray(r, columns));
}

async function readData(env, url, now = Date.now()) {
  const db = env.DB;
  const route = String(url.searchParams.get("route") || "").toUpperCase();
  const day = String(url.searchParams.get("day") || "");
  const out = {
    ok: true, version: VERSION,
    master: await rows(db, "SELECT * FROM flight_master ORDER BY added_at, route_id", [], MASTER_COLUMNS),
    requests: await rows(db, "SELECT * FROM flight_requests ORDER BY id DESC LIMIT 20", [], REQUEST_COLUMNS),
    quotes: [], insights: [], history: [],
    usage: { usedToday: await usedToday(db, pacificDay(now)), dailyCap: num(env, "DAILY_CAP"), keepForHotels: num(env, "KEEP_FOR_HOTELS") },
    pausedUntil: await pausedUntil(db),
  };
  if (/^[A-Z]{3}-[A-Z]{3}$/.test(route)) {
    // Only one route at a time, so the page stays small and fast as history grows.
    out.quotes = await rows(db, "SELECT * FROM flight_quotes WHERE route_id = ? ORDER BY observed_at", [route], QUOTE_COLUMNS);
    out.insights = await rows(db, "SELECT * FROM flight_insights WHERE route_id = ? ORDER BY observed_at", [route], INSIGHT_COLUMNS);
    if (/^\d{4}-\d{2}-\d{2}$/.test(day)) {
      out.history = await rows(db, "SELECT * FROM flight_price_history WHERE route_id = ? AND depart_date = ? ORDER BY observed_at, price_date", [route, day], HISTORY_COLUMNS);
    }
  }
  return out;
}

async function addRoute(env, body, now = Date.now()) {
  const route = String(body.route || "").toUpperCase();
  const [a, b] = splitRoute(route);
  await env.DB.prepare("INSERT OR IGNORE INTO flight_master (route_id, from_ap, to_ap, cabins, track, added_at, notes) VALUES (?, ?, ?, ?, 'Yes', ?, 'Added from the board')")
    .bind(route, a, b, CABINS.join(","), pacificDay(now)).run();
  return { ok: true, route };
}

// ---------- timer jobs ----------

// Every 10 minutes: if a check was left half done (for example the page was closed), run its next search.
async function resumeOne(env, now) {
  const r = await env.DB.prepare("SELECT id FROM flight_requests WHERE status IN ('pending', 'running') AND updated_at < ? ORDER BY id LIMIT 1").bind(now - 3 * 60000).first();
  if (r) await runStep(env, r.id, { now });
}

// Weekly (only when WEEKLY_CHECK is "on"): check again the newest finished check of each tracked route
// whose day is still ahead. Each one passes the same 4 locks; the 10-minute timer then runs it slowly.
async function weekly(env, now) {
  if (String(env.WEEKLY_CHECK || "off").toLowerCase() !== "on") return;
  const today = pacificDay(now);
  const tracked = await env.DB.prepare("SELECT route_id FROM flight_master WHERE lower(track) <> 'no'").all();
  for (const t of tracked.results || []) {
    const last = await env.DB.prepare("SELECT * FROM flight_requests WHERE route_id = ? AND status = 'done' AND depart_date > ? ORDER BY id DESC LIMIT 1").bind(t.route_id, today).first();
    if (!last) continue;
    const res = await createRequest(env, { route: last.route_id, day: last.depart_date, ret: last.return_date, trips: last.trips, pax: last.travelers, times: last.depart_times }, { now, source: "weekly" });
    if (!res.ok) break; // a lock said no: stop for this week
  }
}

// ---------- the front door ----------

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (!env.DB) return fail("The helper has no database yet.", 500);
    try {
      if (request.method === "GET" && url.pathname === "/api/health") return json({ ok: true, version: VERSION });
      if (request.method === "GET" && url.pathname === "/api/data") return json(await readData(env, url));
      if (request.method !== "POST") return fail("Not found", 404);
      // Everything below can spend searches or change data, so it needs the board passcode.
      if (!env.BOARD_PASSCODE) return fail("The helper has no passcode set yet, so Refresh is off.", 503);
      if (!samePasscode(request.headers.get("X-Board-Passcode"), env.BOARD_PASSCODE)) return fail("Wrong passcode.", 401);
      let body = {};
      try { body = await request.json(); } catch (e) { body = {}; }
      if (url.pathname === "/api/login") return json({ ok: true });
      if (url.pathname === "/api/routes") return json(await addRoute(env, body));
      if (url.pathname.startsWith("/api/requests") && !env.SERPAPI_KEY) return fail("The helper has no SerpApi key yet.", 503);
      if (url.pathname === "/api/requests") { const r = await createRequest(env, body); return json(r, r.ok ? 200 : 429); }
      const m = /^\/api\/requests\/(\d+)\/step$/.exec(url.pathname);
      if (m) { const r = await runStep(env, Number(m[1])); return json(r, r.ok ? 200 : 429); }
      return fail("Not found", 404);
    } catch (e) {
      return fail(String((e && e.message) || e), 400);
    }
  },
  async scheduled(event, env, ctx) {
    const now = Date.now();
    if (event.cron === "*/10 * * * *") ctx.waitUntil(resumeOne(env, now));
    else ctx.waitUntil(weekly(env, now));
  },
};
