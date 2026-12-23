// Run: node --test worker/test   (success shows "pass" for every test and "fail 0")
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import * as c from "../src/core.js";

const sample = JSON.parse(fs.readFileSync(fileURLToPath(new URL("../../tests/fixtures/serpapi_flights_sample.json", import.meta.url)), "utf8"));
const ctx = { route: "LAX-HNL", day: "2027-02-10", cabin: "economy", runId: "W-1", observedAt: "2026-12-23T00:00:00Z", trip: "one_way", ret: "", times: "any" };

test("search count: 4 cabins per trip type", () => {
  assert.equal(c.searchesFor("both"), 8);
  assert.equal(c.searchesFor("one_way"), 4);
  assert.equal(c.searchesFor("round_trip"), 4);
  assert.deepEqual(c.stepPlan("both", 0), { trip: "one_way", cabin: "economy" });
  assert.deepEqual(c.stepPlan("both", 7), { trip: "round_trip", cabin: "first" });
  assert.deepEqual(c.stepPlan("round_trip", 1), { trip: "round_trip", cabin: "premium_economy" });
  assert.equal(c.stepPlan("one_way", 4), null);
});

test("request checks", () => {
  const ok = c.validateRequest({ route: "lax-hnl", day: "2027-02-10", ret: "2027-02-17", trips: "both", pax: "5", times: "8,9" }, "2026-12-23");
  assert.deepEqual(ok, { route: "LAX-HNL", day: "2027-02-10", ret: "2027-02-17", trips: "both", pax: 5, times: "8,9", searches: 8 });
  assert.equal(c.validateRequest({ route: "LAX-HNL", day: "2027-02-10", trips: "one_way" }, "2026-12-23").ret, "");
  assert.throws(() => c.validateRequest({ route: "LAX-LAX", day: "2027-02-10", trips: "one_way" }, "2026-12-23"));
  assert.throws(() => c.validateRequest({ route: "LAX-HNL", day: "2026-12-01", trips: "one_way" }, "2026-12-23"), /past/);
  assert.throws(() => c.validateRequest({ route: "LAX-HNL", day: "2027-02-10", ret: "2027-02-09", trips: "both" }, "2026-12-23"), /Return/);
  assert.throws(() => c.validateRequest({ route: "LAX-HNL", day: "2027-02-10", trips: "one_way", times: "9,8" }, "2026-12-23"));
});

test("the 4 locks", () => {
  const base = { needed: 8, searchesLeft: 200, usedToday: 0, dailyCap: 16, keep: 80, pausedUntil: 0, now: 1000, running: false };
  assert.equal(c.checkLocks(base), null);
  assert.match(c.checkLocks({ ...base, searchesLeft: 87 }), /kept for the hotel/);
  assert.equal(c.checkLocks({ ...base, searchesLeft: 88 }), null);
  assert.match(c.checkLocks({ ...base, usedToday: 9 }), /Daily limit/);
  assert.equal(c.checkLocks({ ...base, usedToday: 8 }), null);
  assert.match(c.checkLocks({ ...base, searchesLeft: null }), /Could not ask/);
  assert.match(c.checkLocks({ ...base, pausedUntil: 5000 }), /Paused/);
  assert.match(c.checkLocks({ ...base, running: true }), /still running/);
});

test("passcode compare", () => {
  assert.equal(c.samePasscode("blue-otter-42", "blue-otter-42"), true);
  assert.equal(c.samePasscode("blue-otter-4", "blue-otter-42"), false);
  assert.equal(c.samePasscode("", ""), false);
  assert.equal(c.samePasscode("x", undefined), false);
});

test("Pacific time", () => {
  const t = Date.UTC(2026, 11, 23, 5, 0); // Dec 23 05:00 UTC = Dec 22 9:00 PM PST
  assert.equal(c.pacificDay(t), "2026-12-22");
  assert.equal(c.pacificStamp(t), "2026-12-22 21:00");
  assert.equal(c.nextNineAmPacific(t), Date.UTC(2026, 11, 23, 17, 0));
  assert.equal(c.nextNineAmPacific(Date.UTC(2027, 6, 1, 20)), Date.UTC(2027, 6, 2, 16, 0)); // summer: PDT
});

test("search parameters", () => {
  const p = c.searchParams("SFO-HNL", "2027-02-14", "business", "round_trip", "2027-02-17", "8,9");
  assert.equal(p.type, "1"); assert.equal(p.travel_class, "3"); assert.equal(p.return_date, "2027-02-17"); assert.equal(p.outbound_times, "8,9");
  const o = c.searchParams("SFO-HNL", "2027-02-14", "economy", "one_way", "", "any");
  assert.equal(o.type, "2"); assert.equal(o.return_date, undefined); assert.equal(o.outbound_times, undefined);
  assert.equal("api_key" in o, false);
});

test("rows match the Python checker", () => {
  const rows = c.toRows(sample, ctx);
  assert.ok(rows.length >= 2);
  assert.equal(rows[0].status, "ok");
  assert.match(rows[0].notes, /cheapest overall/);
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i].cash_usd >= rows[i - 1].cash_usd);
  assert.equal(rows[0].quote_id, "F-W-1-LAX-HNL-economy-1");
  assert.equal(rows[0].collector, "serpapi-flights-worker-v1");
  assert.equal(c.asArray(rows[0], c.QUOTE_COLUMNS).length, 22);
  const rt = c.toRows(sample, { ...ctx, trip: "round_trip", ret: "2027-02-17" });
  assert.equal(rt[0].quote_id, "F-W-1-LAX-HNL-RT-economy-1");
  assert.equal(rt[0].return_date, "2027-02-17");
  const win = c.toRows(sample, { ...ctx, times: "8,9" });
  assert.match(win[0].notes, /searched leaving 8:00-9:59/);
});

test("errors and empty answers become one row", () => {
  assert.equal(c.toRows({ error: "no results" }, ctx)[0].status, "error");
  assert.equal(c.toRows({ best_flights: [] }, ctx)[0].status, "no_flights");
});

test("insights and history", () => {
  const ins = c.toInsightRow(sample, ctx);
  assert.equal(ins.lowest_price, sample.price_insights.lowest_price);
  const h = c.toHistoryRows(sample, ctx);
  assert.equal(h.length, sample.price_insights.price_history.filter((p) => p[1]).length);
  assert.match(h[0].price_date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(c.toInsightRow({}, ctx), null);
});
