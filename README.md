# Hotel ticker

A trading-terminal style board for Hilton and Marriott hotel prices (read only, never books). Hotels are grouped by region (US West, Hawaii, Japan) like stock exchanges. Each row shows cash price, points price and cents per point, with green ▼ when the price dropped since the last check and red ▲ when it went up.

![Hotel ticker board](v0.1.0-board.png)

## Links

| Link | What works there |
|---|---|
| **Main board (use this):** https://claude.ai/artifact/PB8HgECmv3du8Noq39HcXf | Everything: live prices from the Google Sheet, Refresh button, Hotels list. Only works for Atsu, signed in to claude.ai. |
| **GitHub Pages board (no Claude needed):** https://anishimori123.github.io/Hotel-ticker-board/ | View only. Shows the saved prices, history, charts and brand averages from `data/board.json`. Opens on any phone or PC, no sign in. No Refresh button and no hotel editing. |
| **Code:** https://github.com/anishimori123/Hotel-ticker-board | The source file (`index.html`), this README and the changelog. A backup and history of the code. |

## How it works

| Part | Where it lives | What it does |
|---|---|---|
| Board (this page) | Claude artifact | Shows prices, colors, trends, brand averages. Works on phone and PC. |
| Price history ("database") | Google Sheet **Hotel tracker**, tab `Hotel prices` | Every price check is one row. Nothing is ever overwritten, so the history grows. |
| Hotel list | Same sheet, tab `Hotels` | Name, region, area, brand, Hilton code, Track? (Yes/No). Edit here or on the board's **Hotels list** button. |
| Saved copy for GitHub Pages | `data/board.json` in this repo | A copy of the `Hotel prices` and `Hotels` tabs. Rewritten by the Tuesday price check and by a daily copy job (**Hotel ticker GitHub copy**, 11:47 PM Pacific), so the GitHub board is at most a day behind the sheet. |
| Refresh requests | Same sheet, tab `Board requests` | The Refresh button adds a row here with status `pending`. |
| Price checker | Scheduled task **Hotel ticker refresh** (runs when the button is pressed) and **Weekly Hilton price check** (Tuesdays 7:13 PM Pacific) | Claude opens Hilton.com in the browser of the Claude desktop app on Atsu's PC, reads the prices, adds rows to the sheet. |

Cost: free (Google Sheets, Claude artifact and scheduled tasks are included with the plan).

## Rules used on the board

- Green = cheaper for you, red = more expensive.
- Cents per point = cash ÷ points × 100. Under 0.4 red (pay cash), 0.4 to 0.5 amber, 0.5 and up green (use points), 0.7 and up bright green.
- "Whole stay" view multiplies by nights and gives every 5th night free on points (Hilton Honors standard rooms).
- Yen prices are turned into dollars with the "¥ per $1" box (default 150).
- Cash is before tax.

## Limits (honest)

- The GitHub board is only as fresh as the last time Claude updated `data/board.json`. It is a public repo, so anyone with the link can see the prices (nothing private is in it).

- Hilton.com blocks robots, so a refresh is not instant. It takes a few minutes and needs the Claude desktop app open on the PC.
- Only Hilton hotels for now (Hilton.com). Other brands would need their own site steps.
