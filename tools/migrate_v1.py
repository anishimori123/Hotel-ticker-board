"""Turn the old 'Hotel prices' and 'Hotels' tabs into the v1 tables.

Plain words: the old tabs mix numbers with "$" and "," signs, use the hotel
name as the key, and some rows have blank Nights or Currency. This script
reads those rows and writes clean rows for the new tabs:

  quotes  - one row per price look-up, never changed after it is written
  hotels  - one row per hotel, keyed by a fixed id such as HH-LAQCAES

It never deletes anything. The old tabs stay as they are.

Usage (input is the JSON the Sheets API returns, or data/board.json):
  python tools/migrate_v1.py data/board.json  > out.json
"""
import hashlib
import json
import re
import sys
from datetime import date, timedelta

QUOTE_COLUMNS = [
    "quote_id", "observed_at", "source", "hotel_id", "check_in", "nights",
    "check_out", "adults", "room_class", "room_name", "room_sqft", "is_cheapest",
    "is_preferred", "status", "points_per_night", "cash_flex_per_night",
    "cash_low_per_night", "currency", "fee_per_night", "cash_includes_fee",
    "notes", "run_id", "collector", "legacy_row",
]
HOTEL_COLUMNS = [
    "hotel_id", "program", "property_code", "name", "region", "area", "brand",
    "preferred_room", "track", "added_on", "notes", "legacy_name",
]
PROGRAMS = {"hilton honors": ("HH", "hilton.com"), "marriott bonvoy": ("MB", "marriott.com")}


def cell(row, i):
    return row[i].strip() if i < len(row) and row[i] is not None else ""


def number(text):
    """'$1,023' -> 1023.0, '¥95,738' -> 95738.0, '' -> None."""
    t = re.sub(r"[^\d.]", "", text or "")
    if not t:
        return None
    value = float(t)
    return int(value) if value.is_integer() else value


def currency_of(raw_currency, *cash_texts):
    c = (raw_currency or "").strip().upper()
    if c:
        return c
    joined = " ".join(cash_texts)
    if "¥" in joined:
        return "JPY"
    return "USD"


def program_of(text):
    key = (text or "hilton honors").strip().lower()
    return PROGRAMS.get(key, ("HH", "hilton.com"))


def migrate_hotels(hotel_rows):
    out, by_name = [], {}
    for r in hotel_rows:
        name = cell(r, 0)
        if not name:
            continue
        prefix, _ = program_of(cell(r, 5))
        code = cell(r, 4).upper()
        hotel_id = f"{prefix}-{code}" if code else f"{prefix}-TBD-{len(out) + 1}"
        row = {
            "hotel_id": hotel_id, "program": prefix, "property_code": code,
            "name": name, "region": cell(r, 1) or "Other", "area": cell(r, 2),
            "brand": cell(r, 3), "preferred_room": "", "track": "Yes" if cell(r, 6).lower() != "no" else "No",
            "added_on": "", "notes": cell(r, 7), "legacy_name": name,
        }
        out.append(row)
        by_name[name] = row
    return out, by_name


def quote_id(observed_at, hotel_id, check_in, nights, legacy_row):
    raw = f"{observed_at}|{hotel_id}|{check_in}|{nights}|{legacy_row}"
    return "Q-" + hashlib.sha1(raw.encode()).hexdigest()[:12]


def status_of(sold_out, points, flex, low, notes):
    if sold_out.lower().startswith("y"):
        return "sold_out"
    if re.search(r"not checked", notes, re.I):
        return "not_checked"
    if points is None and flex is None and low is None:
        return "error"
    if points is None:
        return "ok_cash_only"
    if flex is None and low is None:
        return "ok_points_only"
    return "ok"


def migrate_prices(price_rows, hotels_by_name, first_sheet_row=5):
    out, problems = [], []
    for i, r in enumerate(price_rows):
        sheet_row = first_sheet_row + i
        checked, check_in, name = cell(r, 0), cell(r, 1), cell(r, 3)
        if not (checked and check_in and name):
            problems.append(f"row {sheet_row}: missing date or hotel, skipped")
            continue
        hotel = hotels_by_name.get(name)
        if not hotel:
            problems.append(f"row {sheet_row}: hotel '{name}' is not in Hotels")
            hotel_id = "UNKNOWN-" + re.sub(r"\W+", "_", name)[:30]
            source = "hilton.com"
        else:
            hotel_id = hotel["hotel_id"]
            source = "marriott.com" if hotel["program"] == "MB" else "hilton.com"
        nights = int(number(cell(r, 10)) or 1)  # old rows were all 1 night
        notes = cell(r, 9)
        points, flex, low = number(cell(r, 4)), number(cell(r, 5)), number(cell(r, 6))
        fee = re.search(r"includes the \$(\d+)\s*(?:daily )?resort fee", notes, re.I)
        out.append({
            "quote_id": quote_id(checked, hotel_id, check_in, nights, sheet_row),
            # The old tab kept only the day of the check, not the time.
            "observed_at": checked,
            "source": source,
            "hotel_id": hotel_id,
            "check_in": check_in,
            "nights": nights,
            "check_out": (date.fromisoformat(check_in) + timedelta(days=nights)).isoformat(),
            "adults": 2,
            # Old rows kept only the lowest price of any room, so the class is unknown.
            "room_class": "any",
            "room_name": "",
            "room_sqft": None,
            "is_cheapest": "Yes",
            "is_preferred": "",
            "status": status_of(cell(r, 8), points, flex, low, notes),
            "points_per_night": points,
            "cash_flex_per_night": flex,
            "cash_low_per_night": low,
            "currency": currency_of(cell(r, 11), cell(r, 5), cell(r, 6)),
            "fee_per_night": int(fee.group(1)) if fee else None,
            "cash_includes_fee": "Yes" if fee else "No",
            "notes": notes,
            "run_id": "legacy",
            "collector": "legacy-sheet",
            "legacy_row": sheet_row,
        })
    return out, problems


def to_rows(dicts, columns):
    return [["" if d[c] is None else d[c] for c in columns] for d in dicts]


def main(path):
    data = json.load(open(path, encoding="utf-8"))
    hotels, by_name = migrate_hotels(data.get("hotels", []))
    quotes, problems = migrate_prices(data.get("prices", []), by_name)
    json.dump({
        "hotels": [HOTEL_COLUMNS] + to_rows(hotels, HOTEL_COLUMNS),
        "quotes": [QUOTE_COLUMNS] + to_rows(quotes, QUOTE_COLUMNS),
        "problems": problems,
    }, sys.stdout, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main(sys.argv[1])
