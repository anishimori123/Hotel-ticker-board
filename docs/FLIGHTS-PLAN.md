# Airline Ticker plan

Status (Dec 19 2026, v0.11.0): **Atsu OK'd the plan. Built:** sheet tabs `flight_master` and `flight_quotes`, the checker `tools/serpapi_flights.py` (with tests), and the board reads the saved prices. **Not done yet:** the first test search, because the `SERPAPI_KEY` is not in this project's cloud environment.

## What Atsu asked for (Dec 19 2026)
- Keep the hotel ticker as one tab. Add a second tab, **Airline Ticker**. The page title is **Ticker price/points**.
- Airlines are **columns**, so they can be compared side by side: Delta, Alaska, Hawaiian, JAL, ANA, ZIPAIR. It must be easy to **add another airline column**.
- A **date range**, with **one picked day** inside it that gets priced.
- Prices for **economy and higher cabins** (premium economy, business, first).

## Atsu's answers (Dec 19 2026)
- **Routes:** chosen by Atsu in a **Route box** on the board (pick a saved route, or type From and To airport codes and press + Add route). For now saved in the browser; once built, routes live in `flight_master`.
- **Cash only for now.** No airline miles.
- **Chase Sapphire Preferred points:** each cell also shows about how many Chase Ultimate Rewards points the same ticket would cost through Chase Travel: cash ÷ Chase ¢/pt. The **Chase ¢/pt** box defaults to 1.0. No extra searches needed.

## Chase Sapphire Preferred: what a point is worth on flights (checked Dec 19 2026)
- Chase Travel normal rate: **1.0 ¢ per point**.
- **Points Boost:** up to 1.5 ¢ on select flights (e.g. premium economy) and up to 1.75 ¢ on business/first with select airlines, so far mostly United and Air Canada, so probably not most of Atsu's airlines. Sources: https://www.chase.com/travel/guide/tips/preferred-update and https://thepointsguy.com/credit-cards/chase-sapphire-preferred-card-points-boost/
- **Old 1.25 ¢ rate:** cardholders who applied before June 23 2025 can use 1.25 ¢ for points earned before Oct 26 2025, until Oct 26 2027 (The Points Guy, same link).
- Transferring points to airline programs can be worth more, but that is a miles price, which is out of scope for now.

## Board layout
- Top of the page: `TICKER · PRICE / POINTS` with two tabs, **🏨 Hotels** and **✈ Airline Ticker**. The board remembers the last tab (this browser only). `#flights` at the end of the link opens the Airline tab.
- Airline tab: Route box (pick or add a route), Chase ¢/pt box, date range (from, to), picked day (always inside the range), then a table:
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

## How a flight check runs
1. On the board, Atsu picks the route, days and travelers and presses **↻ Refresh flight prices**. That appends a `pending` row to `flight_requests` (requested_at, route_id, depart_date, return_date, trips, cabins, travelers, searches, status, progress, notes). Then Atsu types the words the board shows, for example `run the flight check LAX-HNL 2027-02-10 round trip back 2027-02-17`, in the project chat. The check runs the oldest pending request and sets its status to `running`, then `done` (status is the one column in `flight_requests` that gets updated; price tabs stay append only).
2. Claude checks searches left first (`python tools/serpapi_flights.py --left`, free) and stops if fewer than 80 would be left for the hotels after the check.
3. One search per cabin: `python tools/serpapi_flights.py LAX-HNL 2027-02-10 economy <run_id>`, then `premium_economy`, `business`, `first`. Each prints one row per airline (cheapest flight of that airline).
4. The rows are appended to `flight_quotes` (never edited or deleted). The board shows them within a minute.

## Stored history and "best time to buy" (v0.12.0)
- Every search also returns Google's `price_insights`: lowest price, price level (low / typical / high), typical range, and `price_history` (one price a day for about the last 60 days, for this exact route, day and cabin). This is free with the search, so it is saved: `flight_insights` (one row per search) and `flight_price_history` (one row per day). Both are append only.
- The board's BEST TIME TO BUY panel uses those days plus our own checks (on days we checked, our cheapest price wins). It shows the cheapest day of the week to buy and the cheapest "days before departure" range, and needs at least 14 days.
- **Last year's prices: not available for free.** Google Flights can't search past dates, and Google's history only reaches about 60 days back. The free Amadeus Self-Service API that had a "price analysis" feature was shut down in July 2026. Real historical fare data (for example OAG) is sold to businesses and is expensive. So history starts with the first check and grows with every check.

## One way and round trip (v0.13.0)
- A round-trip search is `type=1` with `return_date`; Google Flights prices each outbound flight as the whole round-trip fare. It is still 1 search per cabin.
- One way + round trip for 1 route and 1 day in 4 cabins = **8 searches**. With 250 free a month and about 80 kept for hotels, that is about 20 such checks a month.
- Rows carry `trip_type` (one_way / round_trip) and `return_date`. Rows without them are one way.

## Departure time window (v0.15.0)
- Board: "Leave [hour] to [hour]"; "Any time" = cheapest at any time. Filtering uses each row's `depart_time` hour (`inWindow()` in flights.js, easy to reuse).
- Search: `--times=8,9` → SerpApi `outbound_times=8,9` (start hours: leave 8:00 to 9:59). Use it when a request's `depart_times` is not `any`, because a search without it only saves each airline's cheapest flight, which may be outside the window.

## Buy link
Each price has **Buy ↗**: the Google Flights page for that same search (`search_metadata.google_flights_url`, free with the search). On Google Flights, pick the flight, then the airline's own "Book with ..." button takes you to the airline's site. A direct link to each airline's booking page would need 1 more search per airline (SerpApi `booking_token`), so it is left out to save searches. Airline names in the table header link to each airline's home page.

## Without Claude (v0.16.0)
The Airline tab can now run without Claude through a free Cloudflare Worker (the flight helper). Prices then live in a Cloudflare D1 database instead of the sheet. See [STANDALONE-FLIGHTS.md](STANDALONE-FLIGHTS.md).

## Still needed
1. Put the SerpApi key in this project's cloud environment (variable name `SERPAPI_KEY`), then do 1 test search (economy, 1 route) to confirm ZIPAIR and Hawaiian show up.
