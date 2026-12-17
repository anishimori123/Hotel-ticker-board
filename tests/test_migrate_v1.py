import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "tools"))
import migrate_v1 as m  # noqa: E402

HOTELS = [
    ["Embassy Suites La Quinta", "US West", "California", "Embassy Suites", "LAQCAES", "Hilton Honors", "Yes"],
    ["Conrad Tokyo", "Japan", "Tokyo", "Conrad", "TYOCICI", "Hilton Honors", "Yes"],
    ["Vespera Resort", "US West", "California", "Autograph Collection", "SBPAK", "Marriott Bonvoy", "Yes"],
]


class MigrateTest(unittest.TestCase):
    def setUp(self):
        self.hotels, self.by_name = m.migrate_hotels(HOTELS)

    def run_one(self, row):
        quotes, problems = m.migrate_prices([row], self.by_name)
        return quotes[0], problems

    def test_hotel_ids_use_program_and_code(self):
        self.assertEqual([h["hotel_id"] for h in self.hotels], ["HH-LAQCAES", "HH-TYOCICI", "MB-SBPAK"])

    def test_old_row_without_nights_or_currency(self):
        q, _ = self.run_one(["2026-12-15", "2027-01-13", "Wed", "Embassy Suites La Quinta", "62,000", "$250", "$200", "0.40", "No"])
        self.assertEqual((q["nights"], q["currency"], q["check_out"]), (1, "USD", "2027-01-14"))
        self.assertEqual((q["points_per_night"], q["cash_flex_per_night"], q["cash_low_per_night"]), (62000, 250, 200))
        self.assertEqual(q["status"], "ok")

    def test_old_rows_are_lowest_of_any_room(self):
        q, _ = self.run_one(["2026-12-15", "2027-01-13", "Wed", "Embassy Suites La Quinta", "62,000", "$250", "$200", "0.40", "No"])
        self.assertEqual((q["room_class"], q["is_cheapest"]), ("any", "Yes"))

    def test_every_row_has_every_column(self):
        quotes, _ = m.migrate_prices([["2026-12-15", "2027-01-13", "Wed", "Conrad Tokyo", "1", "", "", "", "No"]], self.by_name)
        self.assertEqual(len(m.to_rows(quotes, m.QUOTE_COLUMNS)[0]), len(m.QUOTE_COLUMNS))
        self.assertEqual(len(m.to_rows(self.hotels, m.HOTEL_COLUMNS)[0]), len(m.HOTEL_COLUMNS))

    def test_sold_out(self):
        q, _ = self.run_one(["2026-12-15", "2027-01-16", "Sat", "Embassy Suites La Quinta", "", "", "", "", "Yes", "No rooms"])
        self.assertEqual(q["status"], "sold_out")

    def test_yen_detected_from_symbol(self):
        q, _ = self.run_one(["2026-12-17", "2027-01-23", "Sat", "Conrad Tokyo", "288,000", "¥127,650", "¥95,738", "", "No", "", "2"])
        self.assertEqual((q["currency"], q["cash_flex_per_night"], q["nights"]), ("JPY", 127650, 2))

    def test_marriott_fee_moves_to_its_own_column(self):
        q, _ = self.run_one(["2026-12-17", "2027-01-23", "Sat", "Vespera Resort", "69,000", "", "$293", "", "No",
                             "Cash includes the $45 daily resort fee.", "2", "USD"])
        self.assertEqual((q["source"], q["fee_per_night"], q["cash_includes_fee"]), ("marriott.com", 45, "Yes"))

    def test_unknown_hotel_is_kept_and_reported(self):
        q, problems = self.run_one(["2026-12-17", "2027-01-23", "Sat", "Mystery Inn", "1", "$1", "$1", "", "No"])
        self.assertTrue(q["hotel_id"].startswith("UNKNOWN-"))
        self.assertEqual(len(problems), 1)

    def test_ids_are_unique_and_stable(self):
        rows = [["2026-12-17", "2027-01-23", "Sat", "Conrad Tokyo", "1", "", "", "", "No"]] * 2
        a, _ = m.migrate_prices(rows, self.by_name)
        b, _ = m.migrate_prices(rows, self.by_name)
        self.assertNotEqual(a[0]["quote_id"], a[1]["quote_id"])
        self.assertEqual([q["quote_id"] for q in a], [q["quote_id"] for q in b])


if __name__ == "__main__":
    unittest.main()
