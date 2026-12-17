# Hotel price plant: design (v1)

Status: **proposed** · Written 2026-12-17 · Owner: Atsu

This is the plan for the system behind the Hotel ticker board, written the way
a professional team writes a design before building. It borrows the shape of a
stock market "ticker plant" (the system that collects, cleans, stores and shows
prices), but at hotel speed: a check every day or week, not thousands a second.

Words used here, in one sentence each:

- **Quote**: one price look-up, for one hotel, one stay, at one moment.
- **Append only**: new rows are added at the bottom and old rows are never changed or deleted.
- **Schema**: the fixed list of columns a table has, and what each one means.
- **Job**: one request to check prices, such as "all hotels, Jan 23, 2 nights".
- **Idempotent**: running the same step twice gives the same result, with no duplicates.

## 1. Goals and rules

Goals, in order:

1. **Collect price history** (cash and points) for the hotels Atsu tracks, and never lose it.
2. Show it on one board, with a private version that has controls and a public view only version.
3. Tell Atsu when something breaks or the data gets old.

Rules that every part must follow:

| Rule | Why |
|---|---|
| **Read only.** Never book, hold, change or cancel anything. Never press Book, Reserve or Continue. Never type a password or card number. | Atsu's rule. |
| **Polite pace.** One page at a time, in one tab, about 30 to 45 seconds apart. | Hilton.com showed error pages on Dec 17 when pages loaded quickly. |
| **Stop on a block.** If a site shows an error, "access denied" or a robot check, stop that site, wait about 10 minutes, try one page, and stop for the day if it fails again. Never solve or get around a robot check. | Respect the site's limits. Working around them could get Atsu's account in trouble. |
| **Daily page budget per site.** At most **20 Hilton.com** and **30 Marriott.com** page loads per day (a starting guess, tuned from the `quotes` log). On the **first** refusal from a site (403, 429, an error page or a robot check), stop that site **until tomorrow** and mark the rest of the job `paused`. It resumes by itself the next day. | On Dec 17 Hilton.com kept refusing pages (403) even at a slow pace, after about two full sweeps (40 or more pages) that day. A pause between pages is not enough; the total per day matters too. |
| **Never signed in.** Collectors never run while signed in to Hilton Honors or Marriott Bonvoy. | Keeps Atsu's points accounts apart from automated checks. See [the Dec 17 incident review](incidents/2026-12-17-hilton-refusals.md). |
| **Log every refusal.** A refused page becomes a quote row with `status = blocked` and the error code in `notes`. No one probes for limits on purpose. | Real limits are learned from normal use over time. |
| **History is never overwritten.** A correction is a new row, not an edit. | The history is the whole point. |
| **Private stays private.** Point balances stay in Atsu's browser only. Nothing private goes in the public repo. | The repo and the GitHub board are public. |
| **Free first.** Anything that costs money is marked clearly and is optional. | Atsu's rule. |

## 1a. Operating model (Atsu's choice, Dec 17)

| What | When | Source | Pages |
|---|---|---|---|
| Weekly slow check | Tuesdays 6:47 PM Pacific, about 3 hours | Hilton.com and Marriott.com, every tracked hotel, one Saturday stay about 4 weeks ahead, every room type. Plus SerpApi cash for the same stay. | About 17 Hilton + 1 Marriott, one page every 9 to 10 minutes |
| On demand | When Atsu picks 2 to 5 hotels on the board | Same sites, same pace | 2 to 5 |
| Cash backup | With every weekly check | SerpApi Google Hotels (free plan, 250 searches a month) | API calls, not site pages |

Atsu knows both sites' terms forbid automated checks and chose this small,
slow version. The PC must be on with the Claude app open while a check runs.

## 2. The parts

```
  Hilton.com ─┐                                 ┌─► Private board (Claude artifact, has controls)
              ├─► Collector ─► Normalizer ─► Tick store ─┤
 Marriott.com ┘      ▲           (quote)     (quotes tab) └─► Nightly copy ─► Public board (GitHub Pages)
                     │                            │
               Request queue ◄── Refresh button   └─► Monitor ─► warns Atsu
                (jobs tab)        Weekly schedule
                     ▲
               Hotel master list (hotels tab)
```

| # | Part | Pro name | Our version | Where it lives |
|---|---|---|---|---|
| 1 | Collector | Feed handler | One per brand (Hilton, Marriott). Opens the brand's own room page in the built-in browser of the Claude desktop app on Atsu's PC and reads the prices. | Claude task + Atsu's PC |
| 2 | Normalizer | Normalizer | Turns what the page shows into one standard quote (section 3). Numbers are stored as plain numbers, never "$1,023" text. | Inside the collector |
| 3 | Hotel master list | Symbol master | One row per hotel with a fixed id, such as `HH-LAQCAES`. Names can change (Arizona Biltmore did), the id never does. | Sheet tab `hotels` |
| 4 | Tick store | Tick database | Every quote ever taken, append only. | Sheet tab `quotes` |
| 5 | Request queue | Order queue | One row per job with status, progress, ETA and the last error. | Sheet tab `jobs` (step 3) |
| 6 | Display | Market data display | One `index.html`. It runs as the private board inside claude.ai and as the view only board on GitHub Pages. | Repo + artifact |
| 7 | Monitor | Surveillance / alerting | Checks every day: is any tracked hotel older than 8 days, is a job stuck, did a site block us? | Claude task (step 5) |

## 3. The quote (the standard record)

Every room read on a page becomes one row in `quotes`. One look-up (one hotel,
one stay) gives a few rows: the cheapest room, the best price in each bigger
room class, and Atsu's preferred room (section 3a). Columns:

| Column | Example | Meaning |
|---|---|---|
| `quote_id` | `Q-3f2a9c01b7de` | Unique id. Made from the other fields, so saving the same quote twice can be spotted. |
| `observed_at` | `2026-12-17T22:15:04Z` | When the page was read, in UTC (world time). Old rows only have the day. |
| `source` | `hilton.com` | Which site the price came from. |
| `hotel_id` | `HH-LAQCAES` | Links to the `hotels` tab. |
| `check_in` | `2027-01-23` | First night of the stay. |
| `nights` | `2` | Length of the stay. |
| `check_out` | `2027-01-25` | `check_in` + `nights`. Stored so nobody has to work it out. |
| `adults` | `2` | Guests searched for. |
| `room_class` | `suite` | `suite` (separate living room), `larger` (junior or studio suite, or a bigger room), `standard`, or `any` for old rows that kept only the lowest price of any room. |
| `room_name` | `King Suite Ocean View` | The room name exactly as the site shows it. Blank for old rows. |
| `room_sqft` | `650` | Room size in square feet, if the site shows it (square meters are converted). Blank if not shown. |
| `is_cheapest` | `Yes` | `Yes` on the cheapest room of this look-up, so "lowest price" charts stay simple. |
| `is_preferred` | `Yes` | `Yes` when this room matches the hotel's `preferred_room` setting. |
| `status` | `ok` | One of `ok`, `ok_cash_only`, `ok_points_only`, `sold_out`, `not_checked`, `blocked`, `error`. |
| `points_per_night` | `80000` | Lowest standard reward, per night. Blank if none. |
| `cash_flex_per_night` | `449` | Lowest refundable rate per night, before tax. |
| `cash_low_per_night` | `388` | Lowest rate of any kind per night, before tax. |
| `currency` | `USD` | What the site showed: `USD`, `JPY` and so on. Never converted when saved. |
| `fee_per_night` | `45` | Resort fee per night, if the site shows one. |
| `cash_includes_fee` | `Yes` | Whether the cash numbers above already include that fee. |
| `notes` | `HGV resort, no points` | Anything a person should know. |
| `run_id` | `J-20261217-2215` | The job that took this quote. `legacy` for rows moved from the old tab. |
| `collector` | `hilton-browser-v1` | Which collector version read the page, so a bug can be traced. |
| `legacy_row` | `16` | For moved rows only: the row number in the old `Hotel prices` tab. |

### 3a. Room types

Atsu's default room (their words, Dec 17): **"A suite, with a separate living
room as priority. Then the next big room."** So room type is part of every
quote from the start, not added later.

How each room on the page is sorted into a class:

| Class | Rule | Examples |
|---|---|---|
| `suite` | The name says suite **and** the description says separate living room, parlor or 1 bedroom (or more). | "1 King Bed 1 Bedroom Suite", "Two Room Suite" |
| `larger` | Any other suite (junior, studio, mini), or a room bigger than the hotel's standard room. | "Junior Suite", "Studio Suite", "2 Queen Beds Deluxe" |
| `standard` | Everything else. | "1 King Bed", "2 Queen Beds" |

Atsu's preferred room, the rule in plain words:

1. Pick the cheapest **suite** with a separate living room.
2. If none is offered for that stay, pick the **next biggest room**: the room
   with the most square feet shown on the page.
3. If the page shows no sizes, use this order instead: junior or studio suite,
   then a room called deluxe, premium or larger, then a room with two beds,
   then the standard room.
4. Ocean view, high floor or club access do **not** count as bigger. If two
   rooms are the same size, the cheaper one wins.

This rule is the default for every hotel (`preferred_room` left blank). Atsu
can override one hotel by typing words from a room name, such as `Ocean View
Suite`, in that hotel's `preferred_room`.

The board shows two prices per hotel: the **cheapest standard room** (as today,
so history stays comparable) and **Atsu's room** next to it, with its name.
Note: at all-suite hotels such as Zachari Dunes, the cheapest room already is a
1 bedroom suite, so both prices are the same.

What a look-up saves: **one row per room type the page lists**, each with its
cheapest points price and cash prices. One row is marked `is_cheapest`, one is
marked `is_preferred`. (An earlier draft saved only 4 rooms. Atsu then asked to
expand each hotel to see its room types, so every room type is kept.)

On the board (Atsu's words, Dec 17: "each hotel can have a expand/collapse to
show those types of room"):

- **Collapsed** (default): one row per hotel, as today, showing the cheapest
  standard room and Atsu's room side by side.
- **Expanded** (click ▸ on the row): one line per room type, biggest first,
  with points, cash, cents per point and size. Atsu's room is highlighted.
- Expanded rows are remembered in the browser, like the column layout.

**What the pages show** (seen by the price check on Dec 17):

- Hilton.com, room page with points on: after 6 to 8 seconds the page says
  "N rooms found" and lists every room type, suites included, each with "Pay
  with Points: X for first night", "Flexible Rate $Y" and "More Rates From $Z".
  No click needed. Points are for the first night only; cash is the average per
  night. HGV resorts show no points. Japan hotels show yen.
- Marriott.com: the room list shows "Rates from X Points / Stay" for each room
  type, and cash with the resort fee included. The flexible rate for a room
  needs a "View Rates" click on the same page, so for Marriott we save the
  lowest cash per room type and leave flexible blank unless it is shown.
- Room size: not in the list text. It is in each room's details, if shown. The
  collector reads it when it is on the page and leaves `room_sqft` blank
  otherwise, and the preferred room rule then falls back to the name order in
  step 3 above.

**Cost in page loads: none extra.** On Hilton.com the room page we already open
(with "use points" on) lists every room type with its points and cash price.
On Marriott.com the two pages we already open (points, then cash) also list
every room type. So the pace rule is not affected. The only costs are a little
more reading time per page and more rows in the sheet: about 10 to 20 times as many,
roughly 1,000 to 2,000 rows a week for 18 hotels and 2 stays, because big
resorts list 15 to 30 room types. See section 8 for what that means for the
sheet. Not tested yet: whether every Hilton room type shows a points price
on that page or needs a "more rooms" click. If it needs a click, that is a click
on the same page, not a new page load.

What is **not** stored: cents per point, price change arrows, averages. Those are
worked out by the board from the stored numbers, so a formula fix never needs a
data fix.

## 4. The hotel master list

Tab `hotels`, one row per hotel:

| Column | Example | Meaning |
|---|---|---|
| `hotel_id` | `HH-LAQCAES` | Program + the brand's own property code. Never changes. |
| `program` | `HH` | `HH` = Hilton Honors, `MB` = Marriott Bonvoy. |
| `property_code` | `LAQCAES` | Hilton's 7 letter `ctyhocn` or Marriott's 5 letter code. |
| `name` | `Embassy Suites La Quinta` | Name shown on the board. Can change. |
| `region`, `area`, `brand` | `US West`, `California`, `Embassy Suites` | For grouping. |
| `preferred_room` | blank, or `Ocean View Suite` | Blank = Atsu's default rule (suite with a living room, else the next biggest room, section 3a). Words from a room name override it for this hotel. |
| `track` | `Yes` | Whether checks include it. Hotels are switched off, never deleted, so old quotes still have a home. |
| `added_on`, `notes` | | |
| `legacy_name` | | The exact name used in the old tab, so old rows can be matched. |

## 5. The request queue (step 3, designed now, built later)

Tab `jobs`, one row per job: `job_id`, `created_at`, `created_by` (board,
schedule, chat), `scope` (ALL, a region, or hotel ids), `check_in`, `nights`,
`status`, `done`, `total`, `started_at`, `eta`, `finished_at`, `last_error`.

Statuses and how they move:

```
pending ─► running ─► done
              │  └──► failed   (with last_error in plain words)
              └─────► paused   (site asked us to slow down; resumes later by itself)
pending ─► cancelled           (Atsu pressed Cancel)
```

The collector takes the oldest `pending` job, sets it to `running`, and updates
`done` and `eta` after every hotel (ETA = hotels left × average seconds per
hotel so far). A job left `running` for more than 2 hours is shown as stuck.

Job size (Atsu, Dec 17: "it probably best to just choose 2~5 hotel instead of
everything then to avoid the delay"):

- **On demand** (the board's Refresh box): starts with **no hotels picked**, not
  "All". Atsu ticks 2 to 5 hotels. At about 1 minute per hotel at the polite
  pace, that is done in 2 to 6 minutes. Picking more than 5 shows the ETA and a
  note that the full sweep is the weekly check's job.
- **Full sweep** (every tracked hotel): only the scheduled weekly check, and
  catch-up runs after the PC was off.
- Small on demand jobs go ahead of a waiting full sweep, so a quick check never
  waits an hour behind it.
- The daily page budget (section 1) is shared by all jobs. With 20 Hilton pages
  a day, the weekly full sweep (17 Hilton hotels × 2 stays = 34 pages) is spread
  over two days: the Wednesday stay on Tuesday, the Saturday stay on Wednesday.
  The ETA counts the budget, so a job that must wait for tomorrow says so.

## 6. Running checks when the Claude app opens

Atsu asked that missed checks run by themselves when the Claude app opens. What
is really possible, from the
[Claude desktop scheduled tasks docs](https://code.claude.com/docs/en/desktop-scheduled-tasks):

- Today's checks are **cloud** scheduled tasks. They run on Anthropic's servers
  and must connect to Atsu's PC to use its browser, which is why Atsu has had
  to press Allow. If the PC is off, the check fails or is skipped. They do not
  catch up later.
- The desktop app also has **local** scheduled tasks ("Only on this computer").
  They run on the PC itself. The docs say: "When the app starts or your
  computer wakes, Desktop checks whether each task missed any runs in the last
  seven days. If it did, Desktop starts exactly one catch-up run for the most
  recently missed time." So **yes, this is possible**, with limits:
  - It runs **one** catch-up, not one per missed time. That is fine here,
    because one run empties the whole request queue.
  - The PC must be awake and the app open. A sleeping PC skips the run until it wakes.
  - Permission prompts can stop a run. The fix is to press "always allow" once
    on the first run.
  - **Not tested yet:** whether a local task can use the app's built-in
    browser. This must be tried once before we switch over.

Plan: in step 3, create one local task, "hotel-price-collector", that runs
hourly and works through the `jobs` queue. With an empty queue it stops at
once. The weekly check becomes a job that a small cloud task adds to the queue
on Tuesdays, so even a week with the PC off is caught up on the next open.

## 6a. Which browser the collector uses (test in step 3)

Two choices, both on Atsu's PC:

| | Built-in browser of the Claude desktop app (today) | Atsu's own Chrome, through the Claude in Chrome extension |
|---|---|---|
| Cost | Free with the plan | Free with any paid Claude plan ([Claude in Chrome](https://claude.com/changelog/claude-in-chrome-generally-available)). Needs the extension installed in Chrome. |
| Sign-in | Its own separate profile, signed out | Atsu's real Chrome, where they are probably signed in to Hilton and Marriott. The "never signed in" rule means this needs a separate Chrome profile that is signed out. |
| Seen so far | Hilton.com refused pages (403) on Dec 17 after about 40 pages that day | Not tried. Hilton's service desk once told Atsu Chrome works better than Edge. |

Honest note: the Dec 17 block most likely came from how many pages we loaded
that day, not from which browser. Changing browsers is **not** a way around a
block, and nobody retries Hilton through another browser on a day it asks us
to back off.

The fair test, on a normal day with the budget unused:

1. Day 1: built-in browser, the same 5 Hilton hotels, one stay, 45 seconds apart.
2. Day 2: Chrome with the extension, the same 5 hotels and stay, same pace.
3. Compare: pages that loaded fully, seconds until the room list showed, any
   error page, and whether every room type and points price was readable.
4. Keep the better one as the collector's browser. Write the result here.

## 7. Data sources and APIs (checked 2026-12-17)

**Hilton and Marriott have no price API for individuals.** Their APIs are for
travel companies and booking systems that sign contracts. So the brand sites,
read in a browser at a normal pace, stay the main source. They are also the only
free source of **points** prices.

Possible backups, mostly for **cash** prices:

| Option | Cash | Points | Cost | Verdict |
|---|---|---|---|---|
| Brand sites in the browser (today) | Yes | Yes | Free | Main source. |
| [SerpApi](https://serpapi.com/pricing) Google Hotels | Yes, from Google Hotels, usually including the hotel's official site | No | Free: 250 searches a month. Paid from $25 a month | Best backup. 18 hotels × 2 dates a week is about 160 a month, inside the free plan. |
| Other Google Hotels resellers (DataForSEO, Serpent API, Apify) | Yes | No | Pay per use, about $0.21 to $4 per 1,000 | Fine, but no reason to pick over SerpApi's free plan. |
| [Xotelo](https://xotelo.com) | Yes, from TripAdvisor partners | No | Free | Third-party sellers' prices, not always the brand's. Good for a sanity check only. |
| [AwardWallet hotel award API](https://awardwallet.com/api/hotel-award-search) | Yes | Yes, Hilton and Marriott | Not listed. Key by request, aimed at companies | The only points source found. Probably not open to a hobby project. Worth one email if points collection keeps failing. |
| Amadeus self-service API | | | | **Gone.** Shut down July 17 2026 ([PhocusWire](https://www.phocuswire.com/amadeus-shut-down-self-service-apis-portal-developers)). |

Recommendation: keep the browser collector as the main source. Add SerpApi's
free plan later as a second cash feed with `source = google-hotels`, so the board
can still show cash prices on a day Hilton.com blocks us.

## 8. Storage choice

Google Sheets is the tick store for now. It is free, Atsu can look at it, and the
board already reads it. It is fine up to roughly 400,000 rows (a Google Sheet
holds 10 million cells; `quotes` has 24 columns). Saving every room type means
about 50,000 to 100,000 rows a year, so the sheet lasts about 4 to 8 years, and
the board gets slower to load well before that (it reads the whole tab). Plan:
move to a real database once `quotes` passes about 50,000 rows, or sooner if
the board feels slow. When it gets big, the same `quotes` schema moves to a
real database (for example SQLite in the repo, or Supabase's free plan) with no
change to what a quote means.

## 9. Build order

| Step | What | State |
|---|---|---|
| 1 | Write this design | Done (this file) |
| 2 | Data foundation: `quotes` and `hotels` tabs, move the old rows, switch writers and the board | See [MIGRATION-v1.md](MIGRATION-v1.md) |
| 3 | Request queue `jobs` with ETA, and the local collector task | Later |
| 4 | One board codebase: private and public builds from the same file | Later |
| 5 | Monitor and tests | Tests started (`tests/`), monitor later |

New board features are paused until steps 1 and 2 are done.
