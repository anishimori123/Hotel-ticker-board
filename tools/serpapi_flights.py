"""Cash flight prices from Google Flights, through SerpApi (free plan: 250 searches a month,
shared with the hotel checks).

Plain words: for one route, one day and one cabin, ask Google Flights (1 search).
The answer lists flights from every airline. We keep each airline's cheapest nonstop
and cheapest flight with a layover, and turn each into one `flight_quotes` row. Read only: nothing is ever booked.

- cash_usd = the one-way ticket price Google Flights shows, for 1 adult, in USD.
- booking_url = the Google Flights page for that same search. Atsu clicks it, picks
  the flight and buys it on the airline's or agency's own site.
- Points/miles are never in Google Flights. The board shows a Chase points estimate
  (cash / Chase cents per point), which needs no search.

The key is read from the SERPAPI_KEY environment variable and is never printed.

Usage:
  python tools/serpapi_flights.py LAX-HNL 2027-02-10 economy J-20261219-1500
  python tools/serpapi_flights.py LAX-HNL 2027-02-10 economy J-20261219-1500 2027-02-17   (round trip)
  python tools/serpapi_flights.py LAX-HNL 2027-02-10 economy J-20261219-1500 - --times=6,11   (one way, leave 6:00-11:59)
prints JSON with the rows to append to flight_quotes, flight_insights and flight_price_history.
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
    "trip_type", "return_date",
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


def times_param(times):
    """'6,11' -> leave between 6:00 and 11:59 (SerpApi outbound_times: start hours of a window).
    None, '' or 'any' -> no limit."""
    if not times or str(times).lower() == "any":
        return None
    a, b = (int(x) for x in str(times).split(","))
    if not (0 <= a <= 23 and 0 <= b <= 23 and a <= b):
        raise ValueError(f"times must look like 6,11 with hours 0-23, got {times!r}")
    return f"{a},{b}"


def fetch(route_id, depart_date, cabin, return_date=None, times=None):
    """One way when return_date is None, otherwise round trip (same cost: 1 search).
    For a round trip, Google Flights prices each outbound flight as the total round-trip fare."""
    dep, arr = split_route(route_id)
    params = {
        "engine": "google_flights", "departure_id": dep, "arrival_id": arr,
        "outbound_date": depart_date, "type": 1 if return_date else 2,  # 1 = round trip, 2 = one way
        "travel_class": CABINS[cabin], "adults": 1, "currency": "USD",
        "gl": "us", "hl": "en", "api_key": _key(),
    }
    if return_date:
        params["return_date"] = return_date
    if times_param(times):
        params["outbound_times"] = times_param(times)
    query = urllib.parse.urlencode(params)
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


def _trip(return_date):
    return ("round_trip", return_date) if return_date else ("one_way", "")


def to_rows(answer, route_id, depart_date, cabin, run_id, observed_at=None, return_date=None, times=None):
    observed_at = observed_at or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    trip_type, ret = _trip(return_date)
    tag = "RT-" if return_date else ""
    url = (answer.get("search_metadata") or {}).get("google_flights_url", "")
    level = (answer.get("price_insights") or {}).get("price_level", "")
    base = {
        "observed_at": observed_at, "source": "google-flights", "route_id": route_id,
        "depart_date": depart_date, "cabin": cabin, "currency": "USD", "price_level": level,
        "booking_url": url, "run_id": run_id, "collector": "serpapi-flights-v1",
        "trip_type": trip_type, "return_date": ret,
    }
    if answer.get("error"):
        return [dict(base, quote_id=f"F-{run_id}-{route_id}-{tag}{cabin}-ERR", airline="", flight_numbers="",
                     stops=None, duration_min=None, depart_time="", arrive_time="", cash_usd=None,
                     status="error", notes=f"Google Flights: {answer['error']}")]
    options = (answer.get("best_flights") or []) + (answer.get("other_flights") or [])
    # Keep the cheapest NONSTOP and the cheapest WITH-LAYOVER flight of each airline,
    # so the board can filter "Nonstop only" or "With layover" without a new search.
    best = {}
    for o in options:
        if not o.get("price"):
            continue
        k = (_airline(o), len(o.get("flights") or []) > 1)
        if k not in best or o["price"] < best[k]["price"]:
            best[k] = o
    if not best:
        return [dict(base, quote_id=f"F-{run_id}-{route_id}-{tag}{cabin}-NONE", airline="", flight_numbers="",
                     stops=None, duration_min=None, depart_time="", arrive_time="", cash_usd=None,
                     status="no_flights", notes="Google Flights shows no priced flights for this day and cabin")]
    rows = []
    for i, ((a, _), o) in enumerate(sorted(best.items(), key=lambda kv: kv[1]["price"])):
        legs = o.get("flights") or []
        rows.append(dict(
            base, quote_id=f"F-{run_id}-{route_id}-{tag}{cabin}-{i + 1}", airline=a,
            flight_numbers=" / ".join(l.get("flight_number", "") for l in legs),
            stops=max(len(legs) - 1, 0), duration_min=o.get("total_duration"),
            depart_time=_time((legs[0].get("departure_airport") or {}).get("time")) if legs else "",
            arrive_time=_time((legs[-1].get("arrival_airport") or {}).get("time")) if legs else "",
            cash_usd=o["price"], status="ok",
            notes=("cheapest nonstop" if len(legs) <= 1 else "cheapest with layover") + " for this airline"
            + ("" if i else "; cheapest overall")
            + (f"; searched leaving {times_param(times).replace(',', ':00-')}:59" if times_param(times) else ""),
        ))
    return rows


INSIGHT_COLUMNS = ["observed_at", "route_id", "depart_date", "cabin", "lowest_price", "price_level",
                   "typical_low", "typical_high", "run_id", "trip_type", "return_date"]
HISTORY_COLUMNS = ["observed_at", "route_id", "depart_date", "cabin", "price_date", "price_usd", "run_id",
                   "trip_type", "return_date"]


def to_insight_row(answer, route_id, depart_date, cabin, run_id, observed_at=None, return_date=None):
    """Google's own view of this search: lowest price, low/typical/high, typical range.
    Comes free with the search. None when Google shows no insights."""
    pi = answer.get("price_insights") or {}
    if not pi.get("lowest_price"):
        return None
    rng = pi.get("typical_price_range") or [None, None]
    return {
        "observed_at": observed_at or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "route_id": route_id, "depart_date": depart_date, "cabin": cabin,
        "lowest_price": pi.get("lowest_price"), "price_level": pi.get("price_level", ""),
        "typical_low": rng[0] if len(rng) > 0 else None, "typical_high": rng[1] if len(rng) > 1 else None,
        "run_id": run_id, "trip_type": _trip(return_date)[0], "return_date": _trip(return_date)[1],
    }


def to_history_rows(answer, route_id, depart_date, cabin, run_id, observed_at=None, return_date=None):
    """Google's daily price history for this route, day and cabin (about the last 60 days),
    free with the search. This is what lets the board find the best time to buy right away,
    without waiting weeks for our own checks to pile up."""
    observed_at = observed_at or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    rows = []
    for point in (answer.get("price_insights") or {}).get("price_history") or []:
        if not isinstance(point, (list, tuple)) or len(point) < 2 or not point[1]:
            continue
        day = datetime.fromtimestamp(int(point[0]), timezone.utc).strftime("%Y-%m-%d")
        rows.append({"observed_at": observed_at, "route_id": route_id, "depart_date": depart_date,
                     "cabin": cabin, "price_date": day, "price_usd": point[1], "run_id": run_id,
                     "trip_type": _trip(return_date)[0], "return_date": _trip(return_date)[1]})
    return rows


def as_sheet_row(row, columns=None):
    columns = columns or FLIGHT_QUOTE_COLUMNS
    return ["" if row[c] is None else row[c] for c in columns]




if __name__ == "__main__":
    if sys.argv[1:] == ["--left"]:
        print(searches_left())
        raise SystemExit
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    times = next((f.split("=", 1)[1] for f in flags if f.startswith("--times=")), None)
    route_id, depart_date, cabin, run_id = args[0:4]
    ret = args[4] if len(args) > 4 and args[4] != "-" else None
    answer = fetch(route_id, depart_date, cabin, ret, times)
    out = {
        "flight_quotes": [as_sheet_row(r) for r in
                          to_rows(answer, route_id, depart_date, cabin, run_id, return_date=ret, times=times)],
        "flight_insights": [as_sheet_row(r, INSIGHT_COLUMNS) for r in
                            [to_insight_row(answer, route_id, depart_date, cabin, run_id, return_date=ret)] if r],
        "flight_price_history": [as_sheet_row(r, HISTORY_COLUMNS) for r in
                                 to_history_rows(answer, route_id, depart_date, cabin, run_id, return_date=ret)],
    }
    print(json.dumps(out))
