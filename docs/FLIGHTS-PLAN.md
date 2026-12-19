# Airline Ticker plan (draft, not built)

Status: **plan only, waiting on Atsu's OK and routes.** The tab exists on the board as a preview (v0.10.0). No flight prices are checked or saved yet, and no SerpApi searches are used.

## What Atsu asked for (Dec 19 2026)
- Keep the hotel ticker as one tab. Add a second tab, **Airline Ticker**. The page title is **Ticker price/points**.
- Airlines are **columns**, so they can be compared side by side: Delta, Alaska, Hawaiian, JAL, ANA, ZIPAIR. It must be easy to **add another airline column**.
- A **date range**, with **one picked day** inside it that gets priced.
- Prices for **economy and higher cabins** (premium economy, business, first).

## Board layout
- Top of the page: `TICKER · PRICE / POINTS` with two tabs, **🏨 Hotels** and **✈ Airline Ticker**. The board remembers the last tab (this browser only). `#flights` at the end of the link opens the Airline tab.
- Airline tab: route box, date range (from, to), picked day (always inside the range), then a table:
  - rows = cabin (Economy, Premium economy, Business, First)
  - columns = airlines, with `+ Add column` and `×` to remove (saved in this browser only)
  - each cell = cheapest cash price for that airline and cabin on the picked day, green ▼ / red ▲ against the last check. "—" = that airline doesn't sell that cabin on that route.

## Data source (checked Dec 19 2026)
- **Cash prices: Google Flights through SerpApi** (`engine=google_flights`). It takes `travel_class` 1 economy, 2 premium economy, 3 business, 4 first, and `include_airlines` (IATA codes). The response also has `price_insights` (lowest price, typical range, price history). Source: https://serpapi.com/google-flights-api
- **1 search = 1 route, 1 day, 1 cabin.** One search covers all airlines on that route, so adding airline columns costs no extra searches. Adding cabins, days or routes does.
- Budget: the free SerpApi plan has **250 searches a month, shared with hotels** (the weekly hotel check uses about 80). Example: 2 routes × 4 cabins × 1 picked day, once a week ≈ 35 searches a month. Checking every day of a 30-day range would be 30 × as many, so only the picked day is checked.
- **Miles (award) prices are not in Google Flights.** They would need the airlines' own sites, which is slower and riskier (see the Hilton incident). Cash first; miles is a separate decision.

## Things to know (honest notes)
- **Hawaiian and Alaska are one airline now.** Hawaiian's `HA` flight code was retired and its flights are sold as Alaska (`AS`). Google Flights may show them under one name, so the Hawaiian and Alaska columns may need to be told apart by aircraft or route, or merged. Sources: https://onemileatatime.com/news/hawaiian-ha-code-retired-replaced/ and https://news.alaskaair.com/company/alaska-airlines-and-hawaiian-airlines-reach-major-integration-milestone-a-single-operating-certificate/
- **Not every airline sells every cabin.** ZIPAIR has only standard seats and its "ZIP Full-Flat" seat, JAL/ANA first class is only on some long routes, and Delta's business is "Delta One". Those cells will show "—" or the nearest cabin, labeled.
- ZIPAIR is a low-cost airline; whether every ZIPAIR flight appears in Google Flights will be confirmed with one test search before building.

## Sheet (same idea as hotels)
- `flight_master`: one row per tracked route (id like `FL-LAX-HNL`, from, to, airlines, track yes/no).
- `flight_quotes`: append only, one row per route + day + cabin + airline: checked_at, route_id, depart_date, cabin, airline, cash_usd, stops, source (`serpapi_google_flights`), status.
- Never mixed into the hotel tabs. Never edited or deleted, a fix is a new row.

## Safety rules (same as hotels)
Read only, never book, never sign in, slow, stop on the first refusal, count searches before running.

## Still needed from Atsu
1. Which routes (from and to airports)?
2. Cash only for now, or also miles later?
3. OK on this plan.
