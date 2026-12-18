# Changelog

Each entry: version, date (Pacific time), time spent, what changed, why.

Note: this file was found empty on Dec 17 2026 at about 2:33 PM Pacific (a save to the shared folder had failed). Entries v0.1.0 to v0.7.3 were rebuilt from the work log, so their times are estimates.

## v0.9.7 · 2026-12-18 · about 10 min
- Collector spec: the first page of a check loads right away, and the gap is only between pages. Checks Atsu starts use about 3 minutes between pages; the weekly check keeps about 9 to 10 minutes. **Why:** Atsu picked 1 hotel and the board said 9 and 18 minutes, which was slower than needed. The daily page budget still applies.

## v0.9.6 · 2026-12-18 · about 25 min
- `tools/serpapi_cash.py`: cash price backup from Google Hotels through SerpApi (free plan). One search per hotel and stay gives one `quotes` row (source google-hotels): the hotel's own website price before tax, plus the lowest price from any seller in the notes. 3 new tests (12 in total).
- Tested live with Atsu's key: 3 of the 250 free searches used. Two real rows saved for Sat Jan 16: Hilton Santa Barbara $384 on its own site (lowest anywhere $312), Embassy Suites La Quinta sold out (matches Hilton.com).
**Why:** Atsu chose "small checks + free cash backup".

## v0.9.5 · 2026-12-17 · about 10 min
- Design section 1a: the operating model Atsu chose. One slow weekly check (Tuesdays 6:47 PM Pacific, about 3 hours, one Saturday stay, every room type, plus SerpApi cash) and on demand checks of 2 to 5 hotels. **Why:** Atsu: "once a week for 2-3 hr", and "I will manually pick few hotels to check ... when needed".

## v0.9.4 · 2026-12-17 · about 15 min
- Collector spec: about 9 minutes between brand-site pages (a full day's 20 pages over about 3 hours). Brand sites only for checks Atsu starts, 2 to 5 hotels. The weekly timer check is SerpApi cash only. **Why:** Atsu chose "small checks + free cash backup" and asked for a really slow check, about 3 hours.

## v0.9.3 · 2026-12-17 · about 25 min
- Phase A of the migration done: new tabs `quotes` (43 rows, all history) and `hotel_master` (18 hotels) in the Hotel tracker sheet. Old tabs untouched.
- `docs/COLLECTOR-SPEC.md`: exactly how a price check saves one row per room type, with the new rules.
- Migration script writes whole numbers without ".0".
**Why:** the data foundation from the design, and room types for the expand function Atsu asked for.

## v0.9.2 · 2026-12-17 · about 30 min
- Incident review of Hilton.com refusing our pages today, including what Hilton's and Marriott's site rules say about automated checks. New rules in the design: never signed in, stop for the day on the first refusal, log every refusal, no probing. **Why:** Atsu asked to understand Hilton's behavior and learn the lesson.

## v0.9.1 · 2026-12-17 · about 10 min
- Design: on demand checks start with no hotels picked (Atsu usually picks 2 to 5), full sweeps are for the weekly check only, and small jobs go first. Added what Hilton and Marriott room pages really show. Added a daily page budget per site (20 Hilton, 30 Marriott) and "stop until tomorrow" after two blocks; the weekly sweep is spread over two days. Added a fair test of the built-in browser against Chrome with Claude in Chrome (section 6a). **Why:** Atsu's note about delays, and Hilton.com refusing pages on Dec 17 even at a slow pace.

## v0.9.0 · 2026-12-17 · about 60 min (design) + board work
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

## GitHub copy notes (anishimori123/Hotel-ticker-board)

The GitHub repo uses the same `index.html` as the main board, plus a small view-only patch: when the page opens outside claude.ai it reads `data/board.json` instead of the Google Sheet and hides Refresh, Stop tracking, the refresh queue and the add-hotel form.

- 2026-12-17 · about 45 min total: put the board on GitHub, turned on GitHub Pages, added `data/board.json` and the view-only mode, added a daily copy job (11:47 PM Pacific). Synced with main board up to v0.9.0.
