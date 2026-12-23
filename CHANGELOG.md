# Changelog

Each entry: version, date (Pacific time), time spent, what changed, why.

Note: this file was found empty on Dec 17 2026 at about 2:33 PM Pacific (a save to the shared folder had failed). Entries v0.1.0 to v0.7.3 were rebuilt from the work log, so their times are estimates.

## v0.16.0 · 2026-12-22 · about 1 h 30 min
- **Airline tab works without Claude.** New flight helper (`worker/`): a small free Cloudflare Worker that keeps the SerpApi key secret, runs one Google Flights search per call (same rules as `tools/serpapi_flights.py`, including round trip and the Leave … to … times), and saves prices in a free Cloudflare D1 database with the same columns as the sheet tabs (append only).
- **↻ Refresh flight prices** starts the check right away when the helper is set up: a green bar shows "3 of 8 searches done" and prices fill in as they arrive. No words to type in chat. Without the helper, the board works like v0.15.0.
- **4 locks** protect the 250 free searches shared with hotels: board passcode (saved only in your browser), never below 80 searches left for hotels (asked from SerpApi before each check, free), at most 16 flight searches a Pacific day, and the same check within 60 minutes shows saved prices instead of searching. First refusal from SerpApi stops all flight searches until 9 AM Pacific the next day.
- New **FLIGHT HELPER** box at the bottom of the Airline tab: helper address, board passcode, Save, Forget passcode, and today's search count.
- The helper's timer finishes a check left half done (every 10 minutes, one search at a time). A weekly flight check is built but **off** (`WEEKLY_CHECK` in `worker/wrangler.toml`).
- `.github/workflows/flight-helper.yml` sends the helper to Cloudflare on merge (makes the database, copies the old sheet rows from `worker/seed.sql`, saves the secrets). Tests: `worker/test/core.test.js` (`cd worker && npm test`).
- Old sheet rows copied: 3 routes, 45 prices, 9 insights. Google's daily price history comes back with the next check. Sheet tabs stay frozen, never deleted.
- Setup steps for Atsu: [docs/STANDALONE-FLIGHTS.md](docs/STANDALONE-FLIGHTS.md).
**Why:** Atsu wants the Airline tab to work as a standalone app: press Refresh and get new prices without Claude. Hotels stay with Claude for points prices.

## v0.15.0 · 2026-12-19 · about 15 min
- **Leave … to …** boxes: pick a departure time window (by hour, for example 8:00 AM to 9:59 AM). Left on "Any time", the board shows the cheapest flight at any time of day. The table only shows flights leaving inside the window.
- Refresh saves the window in a new `depart_times` column in `flight_requests` (for example "8,9", or "any"), and the words to type include it ("… leaving 8:00 AM to 9:59 AM").
- Checker: `--times=8,9` passes SerpApi's `outbound_times`, so Google Flights searches only inside the window (no extra searches). The rows' notes say which window was searched.
**Why:** Atsu asked to choose a departure time range, and to default to the cheapest when nothing is picked.

## v0.14.0 · 2026-12-19 · about 15 min
- **↻ Refresh flight prices** button at the top of the Airline Ticker tab, with a box to pick what to check: 1-way + RT (8 searches), 1-way only (4) or RT only (4). It saves a request (route, picked day, return day, travelers, trips) in a new sheet tab **flight_requests**, separate from the hotel `Board requests`.
- After saving, a bar says NOT STARTED and shows the words to type in the Claude project chat, with a Copy words button. A FLIGHT REQUESTS list shows the newest requests and their status.
**Why:** Atsu asked which button to press after picking travelers and dates, and asked for a Refresh button like the hotels have.

## v0.13.0 · 2026-12-19 · about 25 min
- **Fix: "I don't see the price yet."** The first real check (LAX → HNL, Feb 10 2027) saved fine, but the board opened on its default picked day (about 30 days ahead, Jan 18), which had no prices. Now, when the picked day has no prices for the route, the board jumps to the nearest day that has them and says so in the top bar.
- **All airlines found** (ticked by default): airlines that had a price that day but aren't your columns (for example United, American, Southwest) get their own column, marked +. Click + to keep one.
- **One way and round trip:** each cell shows "1-way" and "RT" (round trip, total for both flights) when saved, each with its own Buy ↗ link. New **Return** day box (default 7 days after the picked day) and **Compare** box (One way / Round trip) that decides which price is big, sorted, and boxed green.
- Checker: `tools/serpapi_flights.py` takes an optional return day for round trips. New columns `trip_type` and `return_date` added at the end of `flight_quotes`, `flight_insights` and `flight_price_history` (old rows count as one way). Best time to buy uses one-way prices.
- Cost: a round trip is also 1 search per cabin, so one way + round trip for 1 route and day = 8 searches (4 cabins × 2).
**Why:** Atsu couldn't see prices on the board and asked for one-way and round-trip prices.

## v0.12.0 · 2026-12-19 · about 40 min
- **Route drop-downs** show the airport code, city and country (for example "LAX · Los Angeles, USA", "HNL · Honolulu, Oahu, USA (Hawaii)", "NRT · Tokyo Narita, Japan"), grouped by region. The Route box shows "LAX (USA) → NRT (Japan)".
- **Stops:** Any, Direct (nonstop) only, or With layover only. The checker now saves each airline's cheapest nonstop and cheapest layover flight, so this needs no extra searches.
- **Cheapest first:** airline columns are ordered cheapest on the left (Order: Cheapest first / My order). The cheapest price in each cabin has a green box.
- **Travelers (1–9):** prices show the total for everyone, with the price each. Checks are for 1 person; set the same number on Google Flights before buying.
- **BEST TIME TO BUY** panel: a verdict (good time / normal / pricey), now vs lowest seen vs usual price, Google's low/typical/high, and bars for the average price by day of the week you buy and by how far ahead you buy. It needs at least 14 days of prices; each check brings about 60 days of Google's history for free.
- Two new append-only sheet tabs: `flight_insights` (Google's price level and typical range per check) and `flight_price_history` (Google's daily price history). The checker prints rows for all three flight tabs.
**Why:** Atsu asked for airport code and country in a drop-down, direct or layover, cheapest first, the number of people, and a ticker-plant style analysis of the best day to buy from stored history.

## v0.11.0 · 2026-12-19 · about 45 min
- **Airline Ticker now reads real saved prices** from two new tabs in the Hotel tracker sheet: `flight_master` (routes) and `flight_quotes` (prices, append only). Each cell shows cash $, green ▼ / red ▲ against the last check, about how many Chase points, nonstop or stops, the departure time, and a **Buy ↗** link.
- **Buy ↗** opens the same search on Google Flights. Pick the flight there and use the airline's own booking button. The board never books.
- Airline names in the header link to each airline's website.
- **+ Add route** on the private board also saves the route to `flight_master`. Remove route hides it on this board only (set track to No in the sheet to stop checks).
- "Days with saved prices in this range" buttons jump the picked day to a day that already has prices. Dates, route and Chase ¢/pt are remembered in this browser.
- New `tools/serpapi_flights.py` (Google Flights through SerpApi, one row per airline, cheapest first, keeps 80 searches for hotels) and `tests/test_serpapi_flights.py`.
- The flight tab code moved to its own file, `flights.js`.
- Not done: the first real search, because the SerpApi key is not in this project's cloud environment yet.
**Why:** Atsu OK'd the plan and asked for a link to buy the ticket on the site.

## v0.10.1 · 2026-12-19 · about 10 min
- Airline Ticker preview: the **Route box** is now a list you control. Type From and To airport codes (for example SFO and NRT) and press **+ Add route**, or press **Remove route**. Saved in this browser only for now.
- New **Chase ¢/pt** box (default 1.0). Once prices exist, each cell shows cash $ and about how many Chase Sapphire Preferred points the same ticket costs through Chase Travel (cash ÷ ¢/pt).
- `docs/FLIGHTS-PLAN.md` updated with Atsu's answers and the current Chase point values.
**Why:** Atsu asked to choose routes in a box, said cash only for now, and wants to see the cost in Chase Sapphire Preferred points.

## v0.10.0 · 2026-12-19 · about 35 min
- The page is now **Ticker price/points** with two tabs at the top: **🏨 Hotels** and **✈ Airline Ticker**. The Hotels tab is the same board as before (v0.9.14 brand colors kept). The board remembers the last tab you used, and a link ending in `#flights` opens the Airline tab.
- The Airline Ticker tab is a **plan preview** with no prices yet: a route box, a date range with one picked day, and a table with cabins as rows (Economy, Premium economy, Business, First) and airlines as columns (Delta, Alaska, Hawaiian, JAL, ANA, ZIPAIR). "+ Add column" adds another airline and × removes one (saved in this browser only). Screenshot: `v0.10.0-airline-tab.png`.
- New `docs/FLIGHTS-PLAN.md`: the airline plan (SerpApi Google Flights for cash, search budget, sheet tabs, honest notes). Nothing is checked or saved for flights until Atsu OKs it.
**Why:** Atsu asked to keep the hotel ticker as one tab and add an Airline Ticker tab, with airline columns to compare, a date range with one picked day, and economy plus higher cabins.

## v0.9.14 · 2026-12-19 · about 10 min
- Embassy Suites hotels are now **pink** and Hilton Grand Vacations (HGV) hotels are **blue**: the hotel name and its grey brand label in the table, and the brand name in the BRANDS box. Other hotels keep their normal colors. Screenshot: `v0.9.14-brand-colors.png`.
- Note: v0.9.13 (progress bar in the REFRESH QUEUE) is on the private board only and is not copied into this repo yet. This repo change adds only the brand colors on top of v0.9.12.
**Why:** Atsu asked to spot Embassy Suites and HGV hotels quickly on the board.

## v0.9.12 · 2026-12-18 · about 15 min
- The board says plainly when a request is saved but not running. A red NOT STARTED bar tells you to type "run the hotel refresh" in your Claude project chat, and has a Copy words button. When a check is really running, the bar changes to PRICE CHECK.
- The queue no longer shows "done about" times for requests that haven't started. It shows "saved, NOT STARTED · about N min once started".
- In the Refresh box, "Send to Claude" is now "Save request", with a "Step 2" line saying how to start it.
**Why:** Atsu pressed Send to Claude and expected the check to start. The board can't start it by itself: the start call from the page has never worked.

## v0.9.11 · 2026-12-18 · about 15 min
- Hotels list has a new **Show** tick box for each hotel. All are ticked by default. Untick hotels to hide them from the table, or use "✓ Tick all (show all)" and "☐ Untick all". The choice is saved in this browser only, and the sheet doesn't change. While some hotels are hidden, the bar above the table says "Showing 3 of 18 hotels" and has a "Show all hotels" button. Track (price checks on or off) stays a separate box.
- The Hotels list window is wider and left-aligned, so no columns are cut off.
**Why:** Atsu asked to pick which hotels to focus on in the table.

## v0.9.10 · 2026-12-18 · about 5 min
- The column headers now follow the Show setting: CASH $ /NIGHT and POINTS /NIGHT · LEFT, or CASH $ /STAY and POINTS /STAY · LEFT. The "left" figure is always after the whole stay.
**Why:** Atsu read a per-night points price as the total for the stay.

## v0.9.9 · 2026-12-18 · about 15 min
- POINTS now also shows how many points you'd have left after using points for that whole stay, for example "95,000 60k left", using your Hilton or Marriott balance from the HH · BONVOY button. When the balance isn't enough, it shows red "short 480k". The 5th night free is counted. Hover for the exact numbers.
- This is inside the POINTS column (renamed POINTS · LEFT) rather than a new column, so the table stays narrow. The board redraws as soon as you save new balances.
**Why:** Atsu asked to see the points left, combined into the points column.

## v0.9.8 · 2026-12-18 · about 20 min
- New layout on PC: the amber button bar moved left, so the mini calendar now sits in the top-right corner. The page itself no longer scrolls. The hotel table scrolls inside its own area, with the column headers always visible and REFRESH QUEUE pinned at the bottom.
- Tighter top: a slimmer button bar, a smaller region strip and ticker tape, a one-line PRICE CHECK bar (hover for the estimate rule), and "Colors and rules" folded into one line you can click open.
- On a 1280×800 screen the table area went from about 330 px to about 470 px tall (about 17 rows). Phones keep normal page scrolling.
**Why:** Atsu asked for the calendar in the top right and more of the list visible, scrolling inside the table.

## v0.9.7 · 2026-12-18 · about 10 min
- Cash deal color: the CASH $ number turns green when it is 10% or more below the hotel's usual price, and red when it is 10% or more above. The usual price is the middle (median) per-night cash of that hotel's other saved stays. A color only shows once the hotel has at least 3 other saved stays. Hover over the price to see the %, the usual price and how many stays were compared.
**Why:** Atsu asked to color the cash when a night is a decent deal compared with other nights.

## v0.9.6 · 2026-12-18 · about 5 min
- Hovering a colored ¢/pt value now shows Atsu's 3-line rule, with ▶ marking the line that applies: 1. Green, 0.5 and up: use points. 2. Amber, 0.4 to 0.5: either is fine. 3. Red, under 0.4: pay cash and keep your points for a better night. Marriott hotels show the same words with 0.8 and 0.6. The legend uses the same words.
**Why:** asked by Atsu.

## v0.9.5 · 2026-12-18 · about 15 min
- Refresh prices now opens on the same stay the board shows: your picked stay (calendar day plus Nights), otherwise the stay the calendar is showing. Before, it reused the dates from the last time the box was open, so it could say Jan 14–19 while the board said Jul 5–10.
- When you point at a hotel row, the mini calendar now shows that row's real stay (for example a 2-night check shows 2 nights), not the Nights box length. Moving off the table brings back your picked stay.
- Changing Nights with no stay picked updates the calendar preview from the same check-in.
- The Refresh box won't pick a past check-in, and check-out can't be on or before check-in.
- After you send a request, the board calendar shows the requested stay.
**Why:** Atsu found the board's dates and the Refresh box's dates out of sync.

## v0.9.4 · 2026-12-18 · about 10 min
- Japan hotels show yen in purple next to the dollar price: in CASH $, YOUR ROOM, the room-type lines and the history box. When the site showed yen, it's the exact yen price. When only dollars were saved (for example a Google price in USD), it shows "≈¥", converted with the ¥ per $1 box. "Whole stay" multiplies the yen too.
- The CASH $ column is wider to fit. HOTEL, YOUR ROOM and TREND are a little narrower. Saved column widths were reset once.
**Why:** Atsu asked to see both USD and yen for Japan. No extra searches are needed, because the sheet already stores the currency the site showed.

## v0.9.3 · 2026-12-18 · about 10 min
- The Refresh estimate follows the new pacing for checks you start: the first page opens right away, then there are about 3 minutes between pages. 1 Hilton hotel ≈ 1 min, 1 Marriott hotel (2 pages) ≈ 4 min, 5 Hilton hotels ≈ 13 min. The PRICE CHECK bar uses the same rule, and switches to the real pace once 2 hotels are done.
**Why:** Atsu asked why 1 hotel showed 9 and 18 minutes. The gap now applies only between pages.

## v0.9.2 · 2026-12-18 · about 10 min
- REFRESH QUEUE is now pinned to the bottom of the screen and stays visible while you scroll the hotel list. It shows the newest requests first, scrolls if the list is long, and has a ▾ hide / ▴ show button that is remembered.
- A blocked price now reads PAUSED so it fits the column. Hover over it for the explanation.
**Why:** Atsu uses the queue as a live log while checks run.

## v0.9.1 · 2026-12-18 · about 10 min
- Clicking a grey ▸ now explains why nothing opens: no room types are saved yet for that hotel, and they're saved the next time Claude reads it on Hilton.com or Marriott.com (at the weekly check on Tuesdays at 6:47 PM, or sooner with tick + Refresh). The grey ▸ is easier to see, and the legend explains it.
**Why:** Atsu reported that expand "is not working to show". The sheet has no room-type rows yet, only older cheapest-room prices and Google cash prices, so there was nothing to open and no message saying so.

## v0.9.0 · 2026-12-17 · about 60 min
- The board now reads the new `quotes` and `hotel_master` tabs. The old `Hotel prices` tab is still read as a safety net: any newer row there that isn't in `quotes` yet is shown too, and duplicates are skipped.
- New YOUR ROOM column next to the cheapest room, showing cash, points, ¢/pt and the room name and size.
- ▸ / ▾ on each hotel expands one line per room type, biggest first: type (SUITE / LARGER / STD), size, cash, points, ¢/pt and the change since the last check of that same room. Your room is highlighted. The open rows are remembered.
- Statuses: SITE PAUSED (the site asked us to stop for today), ERROR and NOT CHECKED. A Google Hotels cash price is used only when the hotel site gave no cash, and it is tagged "via Google".
- Tick boxes in the SYM column: tick up to 5 hotels, then Refresh opens with them already ticked. The Refresh box allows at most 5, and its estimate now uses about 9 minutes between pages (Marriott needs 2 pages). It warns when Hilton or Marriott asked us to stop for today, and it says plainly that Send only saves the request.
- Board requests marked "cancelled" show in grey and are left out of the ETA.
- Hotels list: new "Your room" box per hotel (writes hotel_master column H). Tracking on/off and new hotels are written to both hotel_master and the old Hotels tab.
- The latest-check filter now compares days, because new checks have times.
- To make room, HIGH, LOW, %CHG and PTS CHG are hidden by default. Turn them back on with Columns.
**Why:** Atsu asked to expand each hotel by room type and to tick hotels in the table for Refresh. Checks are now slow, on request only and limited to 5 hotels.

## v0.8.3 · 2026-12-17 · about 5 min
- Every SYM cell now has a 📍 next to the ↗. It opens the hotel in Google Maps, searching by name, area and country. The right-click menu has "MAP Open in Google Maps ↗" too. It's free and needs no key.
**Why:** asked by Atsu.

## v0.8.2 · 2026-12-17 · about 15 min
- The Refresh box now starts with no hotels picked. Tick the hotels you want, or use "tick all" for a whole region. It shows the ETA at about 1 minute per hotel, counting the requests already in line, and warns when more than 5 are picked, because the full sweep is the weekly check's job.
- Opening Refresh from a hotel row ticks that hotel.
- The default pace in the PRICE CHECK bar is now about 1 minute per hotel.
**Why:** Atsu will usually check 2 to 5 hotels at a time, to avoid long waits.

## v0.8.1 · 2026-12-17 · about 15 min
- New PRICE CHECK bar with an ETA: "checking 7/18 hotels · done about 3:11 PM (31 min)", "paused until 2:59 PM (site asked to slow down)" or "waiting in line", plus when everything waiting will be done. The Refresh button shows how many requests are in line, and you can still add more.
- The ETA uses the real pace once 2 hotels are done, otherwise about 45 seconds a hotel. It updates every 30 seconds. If there has been no progress for 10 minutes, it says the PC may be offline.
- Board requests tab: new columns H Progress (7/18), I Started at, J Paused until, K Updated at, filled in by the price checker.
**Why:** checks now go slowly on purpose so Hilton.com doesn't block them, and Atsu asked to see an ETA.

## v0.8.0 · 2026-12-17 · about 35 min
**Changed**
- Click a day on the mini calendar to show prices for a stay starting that day. The Nights box sets how many nights (1 = Sat Jan 16 to Sun Jan 17). The bar says how many hotels have that exact stay saved, which other stay lengths are saved, and has a "Check this stay now" button. Back, ✕, Esc or Backspace returns to the full list.
- Hotels without that exact stay show "NO 1N QUOTE (2N saved)". Clicking one opens Refresh with the right dates.
- The STAY column always shows the nights (1N, 2N) and a cyan "1/4" tag when a hotel has several saved stays. Hover over the tag for an explanation.
- "Whole stay" now multiplies each row by its own number of nights. Before, it used the Nights box, so a 2-night row could be shown as a 1-night total.
- Marriott ¢/pt now leaves out the daily resort fee, because Marriott charges that fee on points stays too. (Vespera Jan 23: 0.42 became 0.36.)
- Cash and points sit side by side (CASH $, then POINTS in blue, then ¢/PT). Saved column orders were reset once so the new layout shows.
- New "HH · BONVOY" balance button at the top. Type your Hilton and Marriott point balances. They are saved only in this browser, not in the sheet and not on GitHub. Hovering a points price says whether your balance covers it.
- The detail history shows nights per row. The Refresh message no longer claims a check has started.
**Why:** Atsu asked for the Jan 16–17 weekend, side-by-side cash and points, and their balances. The review found the whole-stay and resort-fee mistakes.

## v0.7.3 · 2026-12-17 · about 10 min
- The calendar highlight now follows the Nights box. The footer shows "(checked xN)" in red when a row was checked for a different number of nights. **Why:** Atsu asked whether the calendar and Nights were in sync.

## v0.7.2 · 2026-12-17 · about 10 min
- Added a ✕ on the view tag and made Backspace and Esc return to the full list. **Why:** a quick way back from Compare.

## v0.7.1 · 2026-12-17 · about 10 min
- Added a "← Back to full list" button after Compare, Region only or Brand only. **Why:** there was no way back.

## v0.7.0 · 2026-12-17 · about 25 min
- Hover pop-ups explain every color and every column header. **Why:** Atsu asked what the colors and columns mean.

## v0.6.2 · 2026-12-17 · about 15 min
- The calendar sits beside the top bars, with no empty space. **Why:** it took too much room.

## v0.6.1 · 2026-12-17 · about 15 min
- The Refresh box shows check-in, check-out and a mini calendar. **Why:** asked by Atsu.

## v0.6.0 · 2026-12-17 · about 20 min
- Mini month calendar that highlights the stay of the row you point at. **Why:** asked by Atsu.

## v0.5.0 · 2026-12-17 · about 20 min
- Sort and filter from each column header. **Why:** asked by Atsu.

## v0.4.1 · 2026-12-17 · about 10 min
- Region drop-down in the table's region bar, including ALL REGIONS. **Why:** asked by Atsu.

## v0.4.0 · 2026-12-17 · about 25 min
- Drag columns to move or resize them, plus a Columns dialog to hide or reorder them. **Why:** asked by Atsu.

## v0.3.0 · 2026-12-17 · about 40 min
- Terminal look, right-click menu, a header that stays fixed while scrolling, and Marriott support. **Why:** asked by Atsu.

## v0.2.0 · 2026-12-17 · about 20 min
- A quick ↗ link for each hotel. **Why:** asked by Atsu.

## v0.1.1 · 2026-12-17 · about 10 min
- A message appears when a refresh has waited over 20 minutes. **Why:** the board stayed on "Checking…".

## v0.1.0 · 2026-12-17 · about 60 min
- First board: regions, cash, points, ¢/pt, green and red moves, history in the Hotel tracker sheet, Refresh, and per-night or whole-stay views.

## Price plant changes (data, collector, docs)

These were made in the repo by the price plant design work. They use their own version numbers, which overlap with the board's numbers above.

### Plant v0.9.7 · 2026-12-18 · about 10 min
- Collector spec: the first page of a check loads right away, and the gap is only between pages. Checks Atsu starts use about 3 minutes between pages; the weekly check keeps about 9 to 10 minutes. **Why:** Atsu picked 1 hotel and the board said 9 and 18 minutes, which was slower than needed. The daily page budget still applies.

### Plant v0.9.6 · 2026-12-18 · about 25 min
- `tools/serpapi_cash.py`: cash price backup from Google Hotels through SerpApi (free plan). One search per hotel and stay gives one `quotes` row (source google-hotels): the hotel's own website price before tax, plus the lowest price from any seller in the notes. 3 new tests (12 in total).
- Tested live with Atsu's key: 3 of the 250 free searches used. Two real rows saved for Sat Jan 16: Hilton Santa Barbara $384 on its own site (lowest anywhere $312), Embassy Suites La Quinta sold out (matches Hilton.com).
**Why:** Atsu chose "small checks + free cash backup".

### Plant v0.9.5 · 2026-12-17 · about 10 min
- Design section 1a: the operating model Atsu chose. One slow weekly check (Tuesdays 6:47 PM Pacific, about 3 hours, one Saturday stay, every room type, plus SerpApi cash) and on demand checks of 2 to 5 hotels. **Why:** Atsu: "once a week for 2-3 hr", and "I will manually pick few hotels to check ... when needed".

### Plant v0.9.4 · 2026-12-17 · about 15 min
- Collector spec: about 9 minutes between brand-site pages (a full day's 20 pages over about 3 hours). Brand sites only for checks Atsu starts, 2 to 5 hotels. The weekly timer check is SerpApi cash only. **Why:** Atsu chose "small checks + free cash backup" and asked for a really slow check, about 3 hours.

### Plant v0.9.3 · 2026-12-17 · about 25 min
- Phase A of the migration done: new tabs `quotes` (43 rows, all history) and `hotel_master` (18 hotels) in the Hotel tracker sheet. Old tabs untouched.
- `docs/COLLECTOR-SPEC.md`: exactly how a price check saves one row per room type, with the new rules.
- Migration script writes whole numbers without ".0".
**Why:** the data foundation from the design, and room types for the expand function Atsu asked for.

### Plant v0.9.2 · 2026-12-17 · about 30 min
- Incident review of Hilton.com refusing our pages today, including what Hilton's and Marriott's site rules say about automated checks. New rules in the design: never signed in, stop for the day on the first refusal, log every refusal, no probing. **Why:** Atsu asked to understand Hilton's behavior and learn the lesson.

### Plant v0.9.1 · 2026-12-17 · about 10 min
- Design: on demand checks start with no hotels picked (Atsu usually picks 2 to 5), full sweeps are for the weekly check only, and small jobs go first. Added what Hilton and Marriott room pages really show. Added a daily page budget per site (20 Hilton, 30 Marriott) and "stop until tomorrow" after two blocks; the weekly sweep is spread over two days. Added a fair test of the built-in browser against Chrome with Claude in Chrome (section 6a). **Why:** Atsu's note about delays, and Hilton.com refusing pages on Dec 17 even at a slow pace.

### Plant v0.9.0 · 2026-12-17 · about 60 min (design) + board work
**Design (docs only)**
- `docs/DESIGN.md`: the price plant design: parts, the standard quote record, room types with Atsu's preferred room rule (suite with a living room first, then the next biggest room), the rules, a check of APIs and paid backups, and what the Claude desktop app can do for missed checks.
- `docs/MIGRATION-v1.md` and `tools/migrate_v1.py` with 9 tests.
**Board**
- The board now reads the new `quotes` and `hotel_master` tabs. The old `Hotel prices` tab is still read as a safety net: any newer row there that isn't in `quotes` yet is shown too, and duplicates are skipped.
- New YOUR ROOM column next to the cheapest room, showing cash, points, ¢/pt and the room name and size.
- ▸ / ▾ on each hotel expands one line per room type, biggest first: type (SUITE / LARGER / STD), size, cash, points, ¢/pt and the change since the last check of that same room. Your room is highlighted. The open rows are remembered.
- Statuses: SITE PAUSED (the site asked us to stop for today), ERROR and NOT CHECKED. A Google Hotels cash price is used only when the hotel site gave no cash, and it is tagged "via Google".
- Tick boxes in the SYM column: tick up to 5 hotels, then Refresh opens with them already ticked. The Refresh box allows at most 5, and its estimate now uses about 9 minutes between pages (Marriott needs 2 pages). It warns when Hilton or Marriott asked us to stop for today, and it says plainly that Send only saves the request.
- Board requests marked "cancelled" show in grey and are left out of the ETA.
- Hotels list: new "Your room" box per hotel (writes hotel_master column H). Tracking on/off and new hotels are written to both hotel_master and the old Hotels tab.
- The latest-check filter now compares days, because new checks have times.
- To make room, HIGH, LOW, %CHG and PTS CHG are hidden by default. Turn them back on with Columns.
**Why:** Atsu asked to expand each hotel by room type and to tick hotels in the table for Refresh. Checks are now slow, on request only and limited to 5 hotels.

## GitHub copy notes (anishimori123/Hotel-ticker-board)

The GitHub repo uses the same `index.html` as the main board, plus a small view-only patch: when the page opens outside claude.ai it reads `data/board.json` instead of the Google Sheet and hides Refresh, Stop tracking, the refresh queue and the add-hotel form.

- 2026-12-17 · about 45 min total: put the board on GitHub, turned on GitHub Pages, added `data/board.json` and the view-only mode, added a daily copy job (11:47 PM Pacific). Synced with main board up to v0.9.12.
