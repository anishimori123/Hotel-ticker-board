import json
import os
import sys
import unittest

HERE = os.path.dirname(__file__)
sys.path.insert(0, os.path.join(HERE, "..", "tools"))
import migrate_v1  # noqa: E402
import serpapi_cash as s  # noqa: E402


def load(name):
    with open(os.path.join(HERE, "fixtures", name), encoding="utf-8") as f:
        return json.load(f)


class SerpApiCashTest(unittest.TestCase):
    def test_uses_hotels_own_site_price_before_tax(self):
        q = s.to_quote(load("serpapi_hotel_sample.json"), "HH-SBAFPHH", "2027-01-16", 1, "J-1", "2026-12-18T00:00:00Z")
        self.assertEqual((q["cash_low_per_night"], q["status"], q["source"]), (384, "ok_cash_only", "google-hotels"))
        self.assertIn("$312", q["notes"])
        self.assertIsNone(q["points_per_night"])

    def test_no_prices_is_sold_out(self):
        q = s.to_quote(load("serpapi_hotel_noprices.json"), "HH-LAQCAES", "2027-01-16", 1, "J-1")
        self.assertEqual((q["status"], q["cash_low_per_night"]), ("sold_out", None))

    def test_row_has_every_quotes_column(self):
        q = s.to_quote(load("serpapi_hotel_sample.json"), "HH-SBAFPHH", "2027-01-16", 2, "J-1")
        self.assertEqual(set(q), set(migrate_v1.QUOTE_COLUMNS))
        self.assertEqual(q["check_out"], "2027-01-18")


class ListAnswerTest(unittest.TestCase):
    LIST = {"properties": [
        {"name": "West Japan Kyoto Kiyomizu", "rate_per_night": {"extracted_before_taxes_fees": 71}},
        {"name": "Hilton Tokyo", "rate_per_night": {"extracted_before_taxes_fees": 308}},
    ]}

    def test_picks_matching_hotel_from_list(self):
        q = s.to_quote(self.LIST, "HH-TYOHITW", "2027-01-23", 1, "J-1", wanted_name="Hilton Tokyo")
        self.assertEqual((q["status"], q["cash_low_per_night"]), ("ok_cash_only", 308))
        self.assertIn("list", q["notes"])

    def test_no_match_is_not_checked_not_sold_out(self):
        q = s.to_quote(self.LIST, "HH-PHXBMWA", "2027-01-23", 1, "J-1", wanted_name="Arizona Biltmore Phoenix")
        self.assertEqual((q["status"], q["cash_low_per_night"]), ("not_checked", None))


if __name__ == "__main__":
    unittest.main()
