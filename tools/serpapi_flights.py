"""Cash flight prices from Google Flights, through SerpApi (free plan: 250 searches a month,
shared with the hotel checks).

Plain words: for one route, one day and one cabin, ask Google Flights (1 search).
The answer lists flights from every airline. We keep the cheapest flight per airline
and turn each into one `flight_quotes` row. Read only: nothing is ever booked.

- cash_usd = the one-way ticket price Google Flights shows, for 1 adult, in USD.
- booking_url = the Google Flights page for that same search. Atsu clicks it, picks
  the flight and buys it on the airline's or agency's own site.
- Points/miles are never in Google Flights. The board shows a Chase points estimate
  (cash / Chase cents per point), which needs no search.

The key is read from the SERPAPI_KEY environment variable and is never printed.

Usage:
  python tools/serpapi_flights.py LAX-HNL 2027-02-10 economy J-20261219-1500
prints the flight_quotes rows as JSON lines.
  python tools/serpapi_flights.py --left
prints how many searches are left this month (this check is free, it is not a search).
"""
import json
import os
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone

API = "https://serpapi.com/search.json"
ACCOUNT_API = "https://serpapi.com/account.json"

CABINS = {"economy": 1, "premium_economy": 2, "business": 3, "first": 4}

FLIGHT_QUOTE_COLUMNS = [
    "quote_id", "observed_at", "source", "route_id", "depart_date", "cabin", "airline",
    "flight_numbers", "stops", "duration_min", "depart_time", "arrive_time", "cash_usd",
    "currency", "price_level", "booking_url", "status", "notes", "run_id", "collector",
]

# Never spend the last searches: the weekly hotel check needs about 80 a month.
KEEP_FOR_HOTELS = 80


def _key():
    key = os.environ.get("SERPAPI_KEY")
    if not key:
        raise SystemExit("SERPAPI_KEY is not set")
    return key


def searches_left():
    """Searches left this month. Reading the account page is free (not a search)."""
    q = urllib.parse.urlencode({"api_key": _key()})
    with urllib.request.urlopen(f"{ACCOUNT_API}?{q}", timeout=60) as r:
        return int(json.load(r).get("total_searches_left", 0))


def searches_needed(routes, cabins, days=1):
    """1 search = 1 route x 1 day x 1 cabin. Airlines are free (one search covers all)."""
    return len(routes) * len(cabins) * days


def can_spend(needed, left, keep=KEEP_FOR_HOTELS):
    return left - needed >= keep


def split_route(route_id):
    a, b = route_id.upper().split("-")
    if len(a) != 3 or len(b) != 3 or not a.isalpha() or not b.isalpha() or a == b:
        raise ValueError(f"route must look like LAX-HNL, got {route_id!r}")
    return a, b


def fetch(route_id, depart_date, cabin):
    dep, arr = split_route(route_id)
    query = urllib.parse.urlencode({
        "engine": "google_flights", "departure_id": dep, "arrival_id": arr,
        "outbound_date": depart_date, "type": 2,  # 2 = one way
        "travel_class": CABINS[cabin], "adults": 1, "currency": "USD",
        "gl": "us", "hl": "en", "api_key": _key(),
    })
    with urllib.request.urlopen(f"{API}?{query}", timeout=60) as r:
        return json.load(r)


def _airline(option):
    names = []
    for leg in option.get("flights") or []:
        n = leg.get("airline")
        if n and n not in names:
            names.append(n)
    return " + ".join(names) if names else "?"


def _time(s):
    # "2027-02-10 08:05" -> "08:05"
    return (s or "").split(" ")[-1]


def to_rows(answer, route_id, depart_date, cabin, run_id, observed_at=None):
    observed_at = observed_at or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    url = (answer.get("search_metadata") or {}).get("google_flights_url", "")
    level = (answer.get("price_insights") or {}).get("price_level", "")
    base = {
        "observed_at": observed_at, "source": "google-flights", "route_id": route_id,
        "depart_date": depart_date, "cabin": cabin, "currency": "USD", "price_level": level,
        "booking_url": url, "run_id": run_id, "collector": "serpapi-flights-v1",
    }
    if answer.get("error"):
        return [dict(base, quote_id=f"F-{run_id}-{route_id}-{cabin}-ERR", airline="", flight_numbers="",
                     stops=None, duration_min=None, depart_time="", arrive_time="", cash_usd=None,
                     status="error", notes=f"Google Flights: {answer['error']}")]
    options = (answer.get("best_flights") or []) + (answer.get("other_flights") or [])
    best = {}
    for o in options:
        if not o.get("price"):
            continue
        a = _airline(o)
        if a not in best or o["price"] < best[a]["price"]:
            best[a] = o
    if not best:
        return [dict(base, quote_id=f"F-{run_id}-{route_id}-{cabin}-NONE", airline="", flight_numbers="",
                     stops=None, duration_min=None, depart_time="", arrive_time="", cash_usd=None,
                     status="no_flights", notes="Google Flights shows no priced flights for this day and cabin")]
    rows = []
    for i, (a, o) in enumerate(sorted(best.items(), key=lambda kv: kv[1]["price"])):
        legs = o.get("flights") or []
        rows.append(dict(
            base, quote_id=f"F-{run_id}-{route_id}-{cabin}-{i + 1}", airline=a,
            flight_numbers=" / ".join(l.get("flight_number", "") for l in legs),
            stops=max(len(legs) - 1, 0), duration_min=o.get("total_duration"),
            depart_time=_time((legs[0].get("departure_airport") or {}).get("time")) if legs else "",
            arrive_time=_time((legs[-1].get("arrival_airport") or {}).get("time")) if legs else "",
            cash_usd=o["price"], status="ok",
            notes="cheapest for this airline" + ("" if i else "; cheapest overall"),
        ))
    return rows


def as_sheet_row(row):
    return ["" if row[c] is None else row[c] for c in FLIGHT_QUOTE_COLUMNS]


if __name__ == "__main__":
    if sys.argv[1:] == ["--left"]:
        print(searches_left())
        raise SystemExit
    route_id, depart_date, cabin, run_id = sys.argv[1:5]
    for r in to_rows(fetch(route_id, depart_date, cabin), route_id, depart_date, cabin, run_id):
        print(json.dumps(r))
