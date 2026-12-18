# Hotel ticker

A trading-terminal style board for hotel prices. Hotels are grouped by region (US West, Hawaii, Japan) like stock exchanges. Each row shows cash price, points price and cents per point, with green ▼ when the price dropped since the last check and red ▲ when it went up.

## Links

| Link | What works there |
|---|---|
| **Main board:** https://claude.ai/artifact/PB8HgECmv3du8Noq39HcXf | Everything: live prices from the Google Sheet, Refresh button, Hotels list. Only works for Atsu, signed in to claude.ai. |
| **GitHub Pages board (no Claude needed):** https://anishimori123.github.io/Hotel-ticker-board/ | View only. Shows the saved prices, history, charts and brand averages from `data/board.json`. Opens on any phone or PC, no sign in. No Refresh button and no hotel editing. |
| **Code:** https://github.com/anishimori123/Hotel-ticker-board | The board's code, this README and the changelog. |

## Design (how the system is built)

The system is planned like a stock market "ticker plant": collectors read prices, a normalizer turns them into one standard **quote**, an append only history keeps every quote forever, a request queue runs checks one at a time, and the board shows the result.

- [docs/DESIGN.md](docs/DESIGN.md): the parts, the quote format (with room types), the rules (read only, polite pace), data sources and APIs, and what is possible for running missed checks when the Claude app opens.
- [docs/MIGRATION-v1.md](docs/MIGRATION-v1.md): how the Google Sheet moves to the clean `quotes` and `hotel_master` tabs without losing history.
- [docs/incidents/2026-12-17-hilton-refusals.md](docs/incidents/2026-12-17-hilton-refusals.md): what happened when Hilton.com refused our pages, what the sites' rules say, and the rules we follow now.
- [docs/COLLECTOR-SPEC.md](docs/COLLECTOR-SPEC.md): how a price check saves quotes, one row per room type.
- `tools/serpapi_cash.py`: free cash price backup from Google Hotels (SerpApi). Needs the `SERPAPI_KEY` environment variable in the cloud environment; the key is never printed or saved in the repo.
- `tools/migrate_v1.py` turns old rows into quotes. Test it with `python -m unittest discover -s tests` (success looks like `OK`).

## How it works today

| Part | Where it lives | What it does |
|---|---|---|
| Board (this page) | Claude artifact | Shows prices, colors, trends, brand averages. Works on phone and PC. |
| Price history ("database") | Google Sheet **Hotel tracker**, tab `Hotel prices` | Every price check is one row. Nothing is ever overwritten, so the history grows. |
| Hotel list | Same sheet, tab `Hotels` | Name, region, area, brand, Hilton code, Track? (Yes/No). Edit here or on the board's **Hotels list** button. |
| Saved copy for GitHub Pages | `data/board.json` in this repo | A copy of the `Hotel prices` and `Hotels` tabs. Rewritten by the Tuesday price check and by a daily copy job (**Hotel ticker GitHub copy**, 11:47 PM Pacific), so the GitHub board is at most a day behind the sheet. |
| Refresh requests | Same sheet, tab `Board requests` | The Refresh button adds a row here with status `pending`. |
| Price checker | Scheduled task **Hotel ticker refresh** (runs when the button is pressed) and **Weekly Hilton price check** (Tuesdays 7:13 PM Pacific) | Claude opens Hilton.com in the browser of the Claude desktop app on Atsu's PC, reads the prices, adds rows to the sheet. |

Cost: free. Google Sheets, the Claude artifact and scheduled tasks are included with the plan. SerpApi's free plan gives 250 searches a month, and the weekly check uses about 80.

## Rules used on the board

- Green = cheaper for you, red = more expensive.
- Cents per point = cash ÷ points × 100. Under 0.4 red (pay cash), 0.4 to 0.5 amber, 0.5 and up green (use points), 0.7 and up bright green.
- "Whole stay" multiplies each row by its own number of nights and gives every 5th night free on points (Hilton and Marriott).
- Marriott ¢/pt leaves out the daily resort fee, because Marriott charges it on points stays too.
- Click a day on the mini calendar to see one stay (the Nights box sets its length). Esc or ✕ goes back.
- Cash is white and points are blue, side by side. Your own point balances (the HH · BONVOY button) are saved only in your browser, never in the sheet or on GitHub.
- Yen prices are turned into dollars with the "¥ per $1" box (default 150).
- Cash is before tax.

## Limits (honest)

- The GitHub board is only as fresh as the last copy into `data/board.json`. The repo is public, so anyone with the link can see the prices (nothing private is in it).

- Hilton.com blocks robots, so a refresh is not instant. It takes a few minutes and needs the Claude desktop app open on the PC.
- Hilton (Hilton.com) and Marriott (Marriott.com) hotels. Checks are read only: nothing is ever booked.
