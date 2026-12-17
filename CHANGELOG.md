# Changelog

## v0.4.0 — 2026-12-17, about 5 minutes (GitHub copy)

**What changed**
- Brought in the main board's v0.4.0: adjustable columns (Columns button: show, hide, reorder and resize). Your layout is saved in your browser.
- View-only mode for GitHub Pages kept as before.

**Why**
- Keep the GitHub board the same as the main board.

## v0.3.0 — 2026-12-17, about 10 minutes (GitHub copy)

**What changed**
- Brought in the main board's v0.3.0: trading-terminal look, column header that stays at the top when you scroll, Marriott support (Marriott links and its own cents-per-point colors), right-click function menu, row flashes.
- Kept the view-only mode for GitHub Pages: Refresh, Stop tracking, the refresh queue and the add-hotel form are hidden there.
- `data/board.json` now includes the new Marriott hotel (Vespera Resort on Pismo Beach).

- Added a daily scheduled task (11:47 PM Pacific) that copies the sheet into `data/board.json`, so prices from any Refresh reach the GitHub board within a day.

**Why**
- Atsu wanted the GitHub board to match the main board, with a fixed header and a Bloomberg-style feel.

## v0.2.0 — 2026-12-17, about 20 minutes

**What changed**
- The board now works without Claude. When it opens outside claude.ai (like the GitHub Pages link), it reads `data/board.json` instead of the Google Sheet.
- Added `data/board.json`: a copy of the sheet's prices and hotel list.
- Outside Claude the board is view only: the Refresh button and the "add hotel" form are hidden.
- README: updated links table, added where the saved copy lives.

**Why**
- Atsu wanted to open the board without needing Claude. Claude keeps collecting prices for now and updates the data file after each check.

## v0.1.1 — 2026-12-17, about 10 minutes

**What changed**
- Put the board's code in the GitHub repo `anishimori123/Hotel-ticker-board`.
- Turned on GitHub Pages so the page has a free web link.
- README: added a Links table saying what works on each link, and a screenshot.

**Why**
- Atsu wanted the project saved on GitHub with a link to open it.
- Honest note: the GitHub Pages copy cannot read the private Google Sheet or start Claude, so the claude.ai link stays the real board.

## v0.1.0 — 2026-12-17, about 30 minutes

**What changed**
- New Hotel ticker board: region tabs (All, US West, Hawaii, Japan) with area chips (California, Las Vegas, Arizona, Oahu, Tokyo…), scrolling ticker tape, green/red change arrows vs the last check, cash, points, cents per point, sparkline trend per row.
- Click a row: history chart and every saved check for that hotel.
- ↗ button on every hotel opens its Hilton.com room page for that date and nights.
- Nights box and "Whole stay" view with 5th night free on points.
- Brands panel: average price, cents per point and move per brand.
- Refresh button: saves a request in the sheet and starts Claude to check Hilton.com.
- Hotels list: turn hotels on or off and add new ones from the board.
- Google Sheet: added `Hotels` and `Board requests` tabs, and `Nights` and `Currency` columns on `Hotel prices`.
- Starter hotels added for Las Vegas, Arizona, Hawaii and Japan.

**Why**
- Atsu wanted a Bloomberg-like way to see hotel price moves by region, with points value, and keep the history for trends.
