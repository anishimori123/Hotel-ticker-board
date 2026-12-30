# Collector spec v1: how a price check saves quotes

For anyone (Claude task or thread) that reads Hilton.com or Marriott.com prices.
Design background: [DESIGN.md](DESIGN.md). Rules come from the
[Dec 17 incident review](incidents/2026-12-17-hilton-refusals.md).

## Rules (always)

- Read only. Never book, hold, or click Book, Reserve or Continue. Never type a password or card.
- **Signed out.** Never collect while signed in to Hilton Honors or Marriott Bonvoy.
- One page at a time, in one tab. The **first page loads right away**; the gap is only **between** pages. Gap: **about 3 minutes** for checks Atsu starts (2 to 5 hotels, so a 1 hotel Hilton check is done in about a minute and 5 hotels in about 15 minutes), and **about 9 to 10 minutes** for the weekly check (about 3 hours, Atsu's wish). Fixed spacing, not random: the point is to load the site lightly, not to look like a person. The daily page budget below is what really protects against refusals.
- Brand sites are read in only two ways (Atsu's operating model, Dec 17): **one slow weekly check** (Tuesday 6:47 PM Pacific, one Saturday stay, about 3 hours), and checks **Atsu starts** from the board for 2 to 5 hotels. Atsu chose this knowing both sites' terms forbid automated monitoring; going slow lowers the load but does not change those terms.
- The PC must stay on with the Claude app open for the whole check. If the PC goes offline, the job pauses and says so.
- Daily budget: at most **20 Hilton.com** and **30 Marriott.com** page loads per day (Pacific), counted across all checks that day. Count today's rows in `quotes` (and any refusals) before starting.
- **First refusal stops that site for the day:** a 403, 429, 5xx error page, "access denied" or a robot check. No retry that day, no other browser, no other PC. Record it (below) and mark the rest of the job paused until 9 AM Pacific the next day.
- Never solve or get around a robot check. Never load pages to find out where the limit is.

## What to write (during the change-over, write both)

### 1. `quotes` tab: one row per room type on the page

Append to the `quotes` tab of the Hotel tracker sheet. Columns A to X, in this order:

| Col | Field | How to fill it |
|---|---|---|
| A | quote_id | `Q-` + run_id + `-` + hotel_id + `-` + room number on the page (1, 2, 3…), e.g. `Q-J20261218-0900-HH-LAQCAES-3` |
| B | observed_at | UTC time the page was read, `YYYY-MM-DDTHH:MM:SSZ` |
| C | source | `hilton.com` or `marriott.com` |
| D | hotel_id | From `hotel_master` column A, e.g. `HH-LAQCAES` |
| E | check_in | `YYYY-MM-DD` |
| F | nights | Plain number |
| G | check_out | `YYYY-MM-DD` |
| H | adults | `2` |
| I | room_class | `suite` (name says suite and description says separate living room, parlor or 1+ bedroom), `larger` (junior, studio or mini suite, or deluxe/premium/larger than the standard room), else `standard` |
| J | room_name | Exactly as the site shows it |
| K | room_sqft | Plain number if shown (square meters × 10.764, rounded). Blank if not shown |
| L | is_cheapest | `Yes` on the room with the lowest points (or lowest cash if no points), else blank |
| M | is_preferred | `Yes` on Atsu's room, else blank. Rule: `hotel_master` column H if filled (words in the room name); otherwise the cheapest `suite`; if none, the room with the most square feet; if no sizes, first match of junior/studio suite, then deluxe/premium/larger, then two beds, then the cheapest room. Views, high floors and club access do not count as bigger. Skip accessible rooms (names with Mobility, Hearing or Accessible) unless no other room fits; they are still saved, just not marked. Ties go to the cheaper room |
| N | status | `ok`, `ok_cash_only`, `ok_points_only`, `sold_out`, `blocked`, `error`, `not_checked` |
| O | points_per_night | Plain number. Hilton shows "for first night"; Marriott shows per stay, so divide by nights |
| P | cash_flex_per_night | Plain number, before tax. Blank on Marriott unless shown without a click |
| Q | cash_low_per_night | Plain number, before tax |
| R | currency | As shown: `USD`, `JPY` … never converted |
| S | fee_per_night | Resort fee per night if shown, plain number |
| T | cash_includes_fee | `Yes` or `No` |
| U | notes | Short, plain words |
| V | run_id | `J-YYYYMMDD-HHMM` (Pacific start time of the check) |
| W | collector | `hilton-browser-v1` or `marriott-browser-v1` |
| X | legacy_row | Blank |

A sold out hotel, a refused page or an error is **one** row with that status,
blank prices and blank room fields. A refusal's notes say the error and time,
e.g. `HTTP 403 at 09:14 PT, Hilton stopped for today`.

### 2. Old `Hotel prices` tab: one summary row per hotel, as today

Unchanged (columns A to L), using the cheapest room, so the current board keeps
working until it switches to `quotes`.

## Never

- Never edit or delete a row in `quotes` or `Hotel prices`. A fix is a new row.
- Never write to `hotel_master` except column C (`property_code`) when it is blank.

## SerpApi cash backup

Run `python tools/serpapi_cash.py "<hotel name from hotel_master>" <hotel_id> <check_in> <nights> <run_id>` once per hotel and stay; it prints one quotes row (source `google-hotels`, collector `serpapi-v1`). Free plan: 250 searches a month. The weekly check uses about 18 a week. Never print the key.
