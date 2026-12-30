"""Cash price backup from Google Hotels, through SerpApi (free plan: 250 searches a month).

Plain words: for each hotel and stay, ask Google Hotels (one search) and turn
the answer into one `quotes` row with source = google-hotels. Points are never
in Google Hotels, so points stay blank.

- cash_low_per_night = the hotel's OWN website price on Google (official = true),
  before tax, so it can be compared with Hilton.com and Marriott.com prices.
- notes = the lowest price from any seller, and who sells it.

The key is read from the SERPAPI_KEY environment variable and is never printed.

Usage:
  python tools/serpapi_cash.py "Hilton Santa Barbara Beachfront Resort" HH-SBAFPHH 2027-01-16 1 J-20261222-1847
prints one quotes row as JSON.
"""
import json
import os
import re
import sys
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta, timezone

API = "https://serpapi.com/search.json"

# Names Google Hotels finds best, by hotel_id. Used instead of the board name when present.
SEARCH_NAMES = {
    "HH-LAQCAES": "Embassy Suites by Hilton La Quinta Hotel & Spa",
    "HH-SBPQQQQ": "Inn at the Pier Pismo Beach, Curio Collection by Hilton",
    "HH-SBAZDQQ": "Zachari Dunes on Mandalay Beach, Curio Collection by Hilton",
    "HH-PHXBMWA": "Arizona Biltmore, LXR Hotels & Resorts",
    "MB-SBPAK": "Vespera Resort on Pismo Beach",
    "HH-OXRCIHX": "Hampton Inn Channel Islands Harbor Oxnard",
}


def fetch(hotel_name, check_in, nights, adults=2):
    key = os.environ.get("SERPAPI_KEY")
    if not key:
        raise SystemExit("SERPAPI_KEY is not set")
    check_out = (date.fromisoformat(check_in) + timedelta(days=nights)).isoformat()
    query = urllib.parse.urlencode({
        "engine": "google_hotels", "q": hotel_name, "check_in_date": check_in,
        "check_out_date": check_out, "adults": adults, "currency": "USD",
        "gl": "us", "hl": "en", "api_key": key,
    })
    with urllib.request.urlopen(f"{API}?{query}", timeout=60) as r:
        return json.load(r)


def before_tax(price):
    rate = (price or {}).get("rate_per_night") or {}
    return rate.get("extracted_before_taxes_fees") or rate.get("extracted_lowest")


def _words(text):
    return set(re.findall(r"[a-z0-9]+", (text or "").lower())) - {"by", "the", "a", "and", "hotel", "resort", "collection"}


def pick_from_list(answer, wanted_name):
    """Google sometimes answers with a list of hotels instead of one. Pick the
    one whose name matches ours best (all of its main words must be in ours or
    the other way round). Returns None when nothing matches clearly."""
    want = _words(wanted_name)
    best = None
    for prop in answer.get("properties") or []:
        have = _words(prop.get("name"))
        if have and (have <= want or want <= have):
            score = len(have & want)
            if not best or score > best[0]:
                best = (score, prop)
    return best[1] if best else None


def to_quote(answer, hotel_id, check_in, nights, run_id, observed_at=None, wanted_name=None):
    observed_at = observed_at or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    if "properties" in answer and "prices" not in answer and not answer.get("name"):
        prop = pick_from_list(answer, wanted_name or "")
        check_out = (date.fromisoformat(check_in) + timedelta(days=nights)).isoformat()
        price = before_tax(prop) if prop else None
        if prop and price:
            status, notes = "ok_cash_only", f"From Google's hotel list ({prop.get('name')}): lowest seller, hotel's own price not shown"
        elif prop:
            status, notes = "sold_out", "Google Hotels shows no prices for this stay (sold out, or a minimum stay)"
        else:
            status, notes = "not_checked", "Google Hotels did not find this hotel by name. Fix the search name"
        q = _row(observed_at, hotel_id, check_in, nights, check_out, run_id, status, price, notes)
        return q
    prices = answer.get("prices") or []
    official = next((p for p in prices if p.get("official")), None)
    priced = [(before_tax(p), p.get("source", "?")) for p in prices if before_tax(p)]
    cheapest = min(priced) if priced else None
    if answer.get("error"):
        status, notes = "error", f"Google Hotels: {answer['error']}"
    elif not priced:
        status, notes = "sold_out", "Google Hotels shows no prices for this stay (sold out, or a minimum stay)"
    else:
        status = "ok_cash_only"
        notes = f"Lowest on Google: ${cheapest[0]:,} at {cheapest[1]}"
        if not official:
            notes += ". Hotel's own site not listed"
    check_out = (date.fromisoformat(check_in) + timedelta(days=nights)).isoformat()
    price = before_tax(official) if official else (cheapest[0] if cheapest else None)
    return _row(observed_at, hotel_id, check_in, nights, check_out, run_id, status, price, notes)


def _row(observed_at, hotel_id, check_in, nights, check_out, run_id, status, price, notes):
    return {
        "quote_id": f"Q-{run_id}-{hotel_id}-G",
        "observed_at": observed_at, "source": "google-hotels", "hotel_id": hotel_id,
        "check_in": check_in, "nights": nights, "check_out": check_out, "adults": 2,
        "room_class": "any", "room_name": "", "room_sqft": None,
        "is_cheapest": "Yes", "is_preferred": "", "status": status,
        "points_per_night": None, "cash_flex_per_night": None,
        "cash_low_per_night": price,
        "currency": "USD", "fee_per_night": None, "cash_includes_fee": "No",
        "notes": notes, "run_id": run_id, "collector": "serpapi-v1", "legacy_row": None,
    }


if __name__ == "__main__":
    name, hotel_id, check_in, nights, run_id = sys.argv[1:6]
    name = SEARCH_NAMES.get(hotel_id, name)
    print(json.dumps(to_quote(fetch(name, check_in, int(nights)), hotel_id, check_in, int(nights), run_id, wanted_name=name)))
