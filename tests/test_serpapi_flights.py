import json
import os
import sys
import unittest

HERE = os.path.dirname(__file__)
sys.path.insert(0, os.path.join(HERE, "..", "tools"))
import serpapi_flights as f  # noqa: E402


def load(name):
    with open(os.path.join(HERE, "fixtures", name), encoding="utf-8") as fh:
        return json.load(fh)


class SerpApiFlightsTest(unittest.TestCase):
    def rows(self):
        return f.to_rows(load("serpapi_flights_sample.json"), "LAX-HNL", "2027-02-10", "economy", "J-1", "2026-12-19T00:00:00Z")

    def test_cheapest_nonstop_and_layover_per_airline_cheapest_first(self):
        r = self.rows()
        self.assertEqual([(x["airline"], x["cash_usd"], x["stops"]) for x in r],
                         [("Alaska", 179, 1), ("Alaska", 189, 0), ("Delta", 214, 0), ("United", 260, 1)])
        self.assertIn("with layover", r[0]["notes"])
        self.assertIn("nonstop", r[1]["notes"])

    def test_connection_counts_stops_and_flight_numbers(self):
        ua = [x for x in self.rows() if x["airline"] == "United"][0]
        self.assertEqual((ua["stops"], ua["flight_numbers"], ua["depart_time"], ua["arrive_time"]), (1, "UA 500 / UA 1170", "06:00", "12:20"))

    def test_row_has_link_to_buy_and_every_column(self):
        r = self.rows()[0]
        self.assertEqual(set(r), set(f.FLIGHT_QUOTE_COLUMNS))
        self.assertTrue(r["booking_url"].startswith("https://www.google.com/travel/flights"))
        self.assertEqual((r["status"], r["price_level"], r["source"]), ("ok", "low", "google-flights"))
        self.assertEqual(len(f.as_sheet_row(r)), len(f.FLIGHT_QUOTE_COLUMNS))

    def test_error_and_empty_answers(self):
        self.assertEqual(f.to_rows({"error": "bad key"}, "LAX-HNL", "2027-02-10", "economy", "J-1")[0]["status"], "error")
        self.assertEqual(f.to_rows({}, "LAX-HNL", "2027-02-10", "first", "J-1")[0]["status"], "no_flights")

    def test_budget_keeps_searches_for_hotels(self):
        need = f.searches_needed(["LAX-HNL", "SFO-NRT"], ["economy", "premium_economy", "business", "first"])
        self.assertEqual(need, 8)
        self.assertTrue(f.can_spend(need, 100))
        self.assertFalse(f.can_spend(need, 85))

    def test_insights_and_history(self):
        a = load("serpapi_flights_sample.json")
        i = f.to_insight_row(a, "LAX-HNL", "2027-02-10", "economy", "J-1", "2026-12-19T00:00:00Z")
        self.assertEqual((i["lowest_price"], i["price_level"], i["typical_low"], i["typical_high"]), (179, "low", 200, 320))
        h = f.to_history_rows(a, "LAX-HNL", "2027-02-10", "economy", "J-1", "2026-12-19T00:00:00Z")
        self.assertEqual([(x["price_date"], x["price_usd"]) for x in h],
                         [("2026-12-17", 240), ("2026-12-18", 231), ("2026-12-20", 199)])
        self.assertEqual(len(f.as_sheet_row(h[0], f.HISTORY_COLUMNS)), 9)
        self.assertIsNone(f.to_insight_row({}, "LAX-HNL", "2027-02-10", "economy", "J-1"))
        self.assertEqual(f.to_history_rows({}, "LAX-HNL", "2027-02-10", "economy", "J-1"), [])

    def test_one_way_and_round_trip_rows(self):
        a = load("serpapi_flights_sample.json")
        ow = f.to_rows(a, "LAX-HNL", "2027-02-10", "economy", "J-1")[0]
        self.assertEqual((ow["trip_type"], ow["return_date"]), ("one_way", ""))
        rt = f.to_rows(a, "LAX-HNL", "2027-02-10", "economy", "J-1", return_date="2027-02-17")[0]
        self.assertEqual((rt["trip_type"], rt["return_date"]), ("round_trip", "2027-02-17"))
        self.assertIn("-RT-economy-", rt["quote_id"])
        i = f.to_insight_row(a, "LAX-HNL", "2027-02-10", "economy", "J-1", return_date="2027-02-17")
        self.assertEqual(i["trip_type"], "round_trip")
        self.assertEqual(f.as_sheet_row(rt)[-2:], ["round_trip", "2027-02-17"])

    def test_departure_time_window(self):
        self.assertEqual(f.times_param("6,11"), "6,11")
        self.assertIsNone(f.times_param("any"))
        self.assertIsNone(f.times_param(None))
        for bad in ("11,6", "6,24", "x"):
            with self.assertRaises(ValueError):
                f.times_param(bad)
        r = f.to_rows(load("serpapi_flights_sample.json"), "LAX-HNL", "2027-02-10", "economy", "J-1", times="6,11")[0]
        self.assertIn("searched leaving 6:00-11:59", r["notes"])

    def test_route_check(self):
        self.assertEqual(f.split_route("lax-hnl"), ("LAX", "HNL"))
        for bad in ("LA-HNL", "LAX-LAX", "LAXHNL"):
            with self.assertRaises(ValueError):
                f.split_route(bad)


if __name__ == "__main__":
    unittest.main()
