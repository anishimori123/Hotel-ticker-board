// Flight helper: pure logic (no network, no database), so it can be tested with `node --test`.
// Same rules as tools/serpapi_flights.py, written in JavaScript for Cloudflare Workers.

export const CABINS = ["economy", "premium_economy", "business", "first"];
export const CABIN_CODE = { economy: 1, premium_economy: 2, business: 3, first: 4 };

export const QUOTE_COLUMNS = [
  "quote_id", "observed_at", "source", "route_id", "depart_date", "cabin", "airline",
  "flight_numbers", "stops", "duration_min", "depart_time", "arrive_time", "cash_usd",
  "currency", "price_level", "booking_url", "status", "notes", "run_id", "collector",
  "trip_type", "return_date",
];
export const INSIGHT_COLUMNS = ["observed_at", "route_id", "depart_date", "cabin", "lowest_price", "price_level",
  "typical_low", "typical_high", "run_id", "trip_type", "return_date"];
export const HISTORY_COLUMNS = ["observed_at", "route_id", "depart_date", "cabin", "price_date", "price_usd", "run_id",
  "trip_type", "return_date"];
export const MASTER_COLUMNS = ["route_id", "from_ap", "to_ap", "cabins", "track", "added_at", "notes"];
// Same order as the sheet tab flight_requests (A to L), then the helper's own columns.
export const REQUEST_COLUMNS = ["requested_at", "route_id", "depart_date", "return_date", "trips", "cabins",
  "travelers", "searches", "status", "progress", "notes", "depart_times", "id", "done_steps", "run_id",
  "pac_day", "source", "updated_at"];

export const COLLECTOR = "serpapi-flights-worker-v1";

// ---------- checking what the board sends ----------

export function splitRoute(routeId) {
  const m = /^([A-Z]{3})-([A-Z]{3})$/.exec(String(routeId || "").toUpperCase());
  if (!m || m[1] === m[2]) throw new Error("Route must look like LAX-HNL.");
  return [m[1], m[2]];
}

export function isDay(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(s || "")) && !isNaN(Date.parse(s + "T00:00:00Z"));
}

// "8,9" -> "8,9" (leave between 8:00 and 9:59). "", null or "any" -> null (any time).
export function timesParam(times) {
  if (times == null || times === "" || String(times).toLowerCase() === "any") return null;
  const parts = String(times).split(",").map((x) => parseInt(x, 10));
  if (parts.length !== 2 || parts.some((h) => isNaN(h) || h < 0 || h > 23) || parts[0] > parts[1]) {
    throw new Error("Leave times must be two hours from 0 to 23, like 8,9.");
  }
  return parts[0] + "," + parts[1];
}

export function tripTypes(trips) {
  if (trips === "both") return ["one_way", "round_trip"];
  if (trips === "one_way" || trips === "round_trip") return [trips];
  throw new Error("What to check must be both, one_way or round_trip.");
}

// 1 search = 1 route x 1 day x 1 cabin x 1 trip type. All airlines come in the same search.
export function searchesFor(trips) {
  return tripTypes(trips).length * CABINS.length;
}

// Step number -> which search to run. Steps go: one way economy..first, then round trip economy..first.
export function stepPlan(trips, step) {
  const t = tripTypes(trips);
  if (step < 0 || step >= t.length * CABINS.length) return null;
  return { trip: t[Math.floor(step / CABINS.length)], cabin: CABINS[step % CABINS.length] };
}

export function validateRequest(body, todayPacific) {
  const route = String(body.route || "").toUpperCase();
  splitRoute(route);
  const day = String(body.day || "");
  if (!isDay(day)) throw new Error("Picked day must look like 2027-02-10.");
  if (day < todayPacific) throw new Error("The picked day is in the past. Pick a future day.");
  const trips = String(body.trips || "both");
  tripTypes(trips);
  let ret = "";
  if (trips !== "one_way") {
    ret = String(body.ret || "");
    if (!isDay(ret) || ret <= day) throw new Error("Return day must be after the picked day.");
  }
  const pax = Math.min(9, Math.max(1, parseInt(body.pax, 10) || 1));
  const times = timesParam(body.times) || "any";
  return { route, day, ret, trips, pax, times, searches: searchesFor(trips) };
}

// ---------- the 4 locks ----------

export const DEFAULTS = { KEEP_FOR_HOTELS: 80, DAILY_CAP: 16, REUSE_MINUTES: 60 };

// Returns null when OK, or a plain-words reason to refuse.
export function checkLocks({ needed, searchesLeft, usedToday, dailyCap, keep, pausedUntil, now, running }) {
  if (pausedUntil && now < pausedUntil) {
    return "Paused after SerpApi refused a search. Try again after " + pacificClock(pausedUntil) + " Pacific.";
  }
  if (running) return "Another flight check is still running. Wait for it to finish.";
  if (usedToday + needed > dailyCap) {
    return "Daily limit reached: " + usedToday + " of " + dailyCap + " flight searches used today (Pacific). This check needs " + needed + ". Try again tomorrow.";
  }
  if (searchesLeft == null) return "Could not ask SerpApi how many searches are left, so nothing was searched.";
  if (searchesLeft - needed < keep) {
    return "Only " + searchesLeft + " SerpApi searches left this month. This check needs " + needed + ", and " + keep + " are kept for the hotel checks.";
  }
  return null;
}

// Constant-time compare, so the passcode can't be guessed one letter at a time.
export function samePasscode(a, b) {
  a = String(a || ""); b = String(b || "");
  if (!b) return false;
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

// ---------- Pacific time ----------

function pacParts(ms) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const o = {};
  for (const p of f.formatToParts(new Date(ms))) o[p.type] = p.value;
  return o;
}
export function pacificDay(ms) { const o = pacParts(ms); return `${o.year}-${o.month}-${o.day}`; }
export function pacificStamp(ms) { const o = pacParts(ms); return `${o.year}-${o.month}-${o.day} ${o.hour}:${o.minute}`; }
export function pacificClock(ms) { return new Date(ms).toLocaleString("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); }
// 9:00 AM Pacific on the day after `ms` (winter PST = 17:00 UTC, summer PDT = 16:00 UTC).
export function nextNineAmPacific(ms) {
  const [y, m, d] = pacificDay(ms).split("-").map(Number);
  for (const utcHour of [17, 16]) {
    const t = Date.UTC(y, m - 1, d + 1, utcHour);
    if (pacParts(t).hour === "09") return t;
  }
  return Date.UTC(y, m - 1, d + 1, 17);
}
export function isoNow(ms) { return new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z"); }

// ---------- SerpApi Google Flights ----------

export function searchParams(route, day, cabin, trip, ret, times) {
  const [dep, arr] = splitRoute(route);
  const p = {
    engine: "google_flights", departure_id: dep, arrival_id: arr, outbound_date: day,
    type: trip === "round_trip" ? "1" : "2", travel_class: String(CABIN_CODE[cabin]), adults: "1",
    currency: "USD", gl: "us", hl: "en",
  };
  if (trip === "round_trip") p.return_date = ret;
  const t = timesParam(times);
  if (t) p.outbound_times = t;
  return p;
}

function airlineOf(o) {
  const names = [];
  for (const leg of o.flights || []) if (leg.airline && !names.includes(leg.airline)) names.push(leg.airline);
  return names.length ? names.join(" + ") : "?";
}
const hhmm = (s) => String(s || "").split(" ").pop();

export function toRows(answer, { route, day, cabin, runId, observedAt, trip, ret, times }) {
  const rt = trip === "round_trip";
  const tag = rt ? "RT-" : "";
  const meta = answer.search_metadata || {};
  const level = (answer.price_insights || {}).price_level || "";
  const base = {
    observed_at: observedAt, source: "google-flights", route_id: route, depart_date: day, cabin,
    currency: "USD", price_level: level, booking_url: meta.google_flights_url || "", run_id: runId,
    collector: COLLECTOR, trip_type: rt ? "round_trip" : "one_way", return_date: rt ? ret : "",
  };
  const empty = { airline: "", flight_numbers: "", stops: null, duration_min: null, depart_time: "", arrive_time: "", cash_usd: null };
  if (answer.error) {
    return [{ ...base, ...empty, quote_id: `F-${runId}-${route}-${tag}${cabin}-ERR`, status: "error", notes: "Google Flights: " + answer.error }];
  }
  const options = [...(answer.best_flights || []), ...(answer.other_flights || [])];
  // Each airline's cheapest NONSTOP and cheapest WITH-LAYOVER flight, so the board can filter without a new search.
  const best = new Map();
  for (const o of options) {
    if (!o.price) continue;
    const k = airlineOf(o) + "|" + ((o.flights || []).length > 1);
    if (!best.has(k) || o.price < best.get(k).price) best.set(k, o);
  }
  if (!best.size) {
    return [{ ...base, ...empty, quote_id: `F-${runId}-${route}-${tag}${cabin}-NONE`, status: "no_flights", notes: "Google Flights shows no priced flights for this day and cabin" }];
  }
  const t = timesParam(times);
  return [...best.values()].sort((a, b) => a.price - b.price).map((o, i) => {
    const legs = o.flights || [];
    return {
      ...base, quote_id: `F-${runId}-${route}-${tag}${cabin}-${i + 1}`, airline: airlineOf(o),
      flight_numbers: legs.map((l) => l.flight_number || "").join(" / "),
      stops: Math.max(legs.length - 1, 0), duration_min: o.total_duration ?? null,
      depart_time: legs.length ? hhmm((legs[0].departure_airport || {}).time) : "",
      arrive_time: legs.length ? hhmm((legs[legs.length - 1].arrival_airport || {}).time) : "",
      cash_usd: o.price, status: "ok",
      notes: (legs.length <= 1 ? "cheapest nonstop" : "cheapest with layover") + " for this airline"
        + (i ? "" : "; cheapest overall") + (t ? `; searched leaving ${t.replace(",", ":00-")}:59` : ""),
    };
  });
}

export function toInsightRow(answer, { route, day, cabin, runId, observedAt, trip, ret }) {
  const pi = answer.price_insights || {};
  if (!pi.lowest_price) return null;
  const r = pi.typical_price_range || [];
  const rt = trip === "round_trip";
  return { observed_at: observedAt, route_id: route, depart_date: day, cabin, lowest_price: pi.lowest_price,
    price_level: pi.price_level || "", typical_low: r[0] ?? null, typical_high: r[1] ?? null, run_id: runId,
    trip_type: rt ? "round_trip" : "one_way", return_date: rt ? ret : "" };
}

export function toHistoryRows(answer, { route, day, cabin, runId, observedAt, trip, ret }) {
  const rt = trip === "round_trip";
  const out = [];
  for (const pt of (answer.price_insights || {}).price_history || []) {
    if (!Array.isArray(pt) || pt.length < 2 || !pt[1]) continue;
    out.push({ observed_at: observedAt, route_id: route, depart_date: day, cabin,
      price_date: new Date(Number(pt[0]) * 1000).toISOString().slice(0, 10), price_usd: pt[1], run_id: runId,
      trip_type: rt ? "round_trip" : "one_way", return_date: rt ? ret : "" });
  }
  return out;
}

// Row objects -> arrays in sheet column order (what the board already understands).
export function asArray(row, columns) {
  return columns.map((c) => (row[c] == null ? "" : String(row[c])));
}
