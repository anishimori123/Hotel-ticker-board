# Hotel ticker

A trading-terminal style board for hotel prices. Hotels are grouped by region (US West, Hawaii, Japan) like stock exchanges. Each row shows cash price, points price and cents per point, with green ▼ when the price dropped since the last check and red ▲ when it went up.

Open it here: https://claude.ai/artifact/PB8HgECmv3du8Noq39HcXf


## Links

| Link | What works there |
|---|---|
| **Main board:** https://claude.ai/artifact/PB8HgECmv3du8Noq39HcXf | Everything: live prices from the Google Sheet, Refresh button, Hotels list. Only works for Atsu, signed in to claude.ai. |
| **GitHub Pages board (no Claude needed):** https://anishimori123.github.io/Hotel-ticker-board/ | View only. Shows the saved prices, room types, history and brand averages from `data/board.json`. Opens on any phone or PC, no sign in. No Refresh, no tick boxes, no hotel editing. |
| **Code:** https://github.com/anishimori123/Hotel-ticker-board | The board's code, design docs, this README and the changelog. |

`data/board.json` is a copy of the sheet's `quotes`, `hotel_master`, `Hotel prices` and `Hotels` tabs, rewritten every night at 11:47 PM Pacific by the scheduled task **Hotel ticker GitHub copy**. The repo is public, so anyone with the link can see the prices. Your points balances are never in it.

## How it works

| Part | Where it lives | What it does |
|---|---|---|
| Board (this page) | Claude artifact | Shows prices, colors, trends, brand averages. Works on phone and PC. |
| Price history ("database") | Google Sheet **Hotel tracker**, tab `quotes` (one row per room type; the old `Hotel prices` tab is still read as a safety net) and `hotel_master` | Every price check is one row. Nothing is ever overwritten, so the history grows. |
| Hotel list | Same sheet, tab `Hotels` | Name, region, area, brand, Hilton code, Track? (Yes/No). Edit here or on the board's **Hotels list** button. |
| Refresh requests | Same sheet, tab `Board requests` | The Refresh button adds a row here with status `pending`. |
| Price checker | Only when Atsu asks: tick up to 5 hotels, press Refresh, and Claude reads Hilton.com / Marriott.com on Atsu's PC, one page about every 9 minutes. The weekly automatic check only collects cash prices through Google Hotels (SerpApi), never points. | Claude opens Hilton.com in the browser of the Claude desktop app on Atsu's PC, reads the prices, adds rows to the sheet. |

Cost: free (Google Sheets, Claude artifact and scheduled tasks are included with the plan).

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

- Hilton.com blocks robots, so a refresh is not instant. It takes a few minutes and needs the Claude desktop app open on the PC.
- Hilton (Hilton.com) and Marriott (Marriott.com) hotels. Checks are read only: nothing is ever booked.

## Room types (v0.9.0)

- Each hotel row shows the cheapest room (CASH $, POINTS, ¢/PT) and **YOUR ROOM** next to it. Your room means a suite with a separate living room first, and otherwise the biggest room. You can change this for one hotel in Hotels list ▸ Your room.
- Click ▸ by the hotel name to see every room type, biggest first. ★ amber = your room. Open rows are remembered in this browser.
- Older prices only kept the cheapest room, so their ▸ is grey until the next check.
- "via Google" = the cash price came from Google Hotels because the hotel site gave none.
- SITE PAUSED = the hotel site asked us to stop for today.
