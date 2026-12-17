# Migration v1: clean history table and hotel master list

Status: **Phase A done (2026-12-17, 3:20 PM Pacific)**. Phase B: collectors follow [COLLECTOR-SPEC.md](COLLECTOR-SPEC.md). Phase C: board switch in progress.

Goal: move from today's three mixed tabs to the clean tables in
[DESIGN.md](DESIGN.md), **without losing one row of history** and without
breaking the board or the scheduled checks while we do it.

## What is wrong today (found on 2026-12-17)

| Problem | Example | Fix in v1 |
|---|---|---|
| Numbers saved as text with signs | `"$1,023"`, `"62,000"`, `"¥95,738"` | Plain numbers: `1023`, `62000`, `95738`. |
| Hotel name is the key | "Arizona Biltmore, A Waldorf Astoria Resort" is now called "Arizona Biltmore, LXR" on Hilton.com | Fixed `hotel_id` such as `HH-PHXBMWA`. |
| Old rows have blank Nights and Currency | The first 10 rows (Dec 15) | Filled in: 1 night, USD. Those checks were all 1 night in dollars (see the tab's own heading). |
| Resort fee hidden in Notes | "Cash includes the $45 daily resort fee" | Own columns `fee_per_night` and `cash_includes_fee`. |
| Only the time-less date of the check | `2026-12-15` | New rows get the full UTC time. Old rows keep the day. |
| No room type | Only the lowest room of any kind | `room_class`, `room_name`, plus a `preferred_room` per hotel. Old rows are marked `room_class = any`. |
| "Board requests" is the queue and the log | Rows stay "pending" forever if no check starts | New `jobs` tab in step 3. |
| Board computes from text in Notes | The resort fee is read out of a sentence | Board reads the new columns. |

## The plan, in 3 phases

### Phase A: add the new tabs next to the old ones (done)

Result: `hotel_master` has 18 hotels, `quotes` has 43 rows, one for each old row
5 to 47 with no gaps, no `UNKNOWN-` hotels. Status counts: 34 ok, 5 sold out,
4 cash only. Old tabs untouched.


1. Add two new tabs to the **Hotel tracker** sheet: `quotes` and `hotel_master`.
2. Fill `hotel_master` from `Hotels` and fill `quotes` from `Hotel prices` with
   `tools/migrate_v1.py`.
3. Check: every old row has exactly one quote (`legacy_row` 5, 6, 7 … with no
   gaps), and the counts by hotel match.

Nothing reads or writes the new tabs yet, so the board, the weekly check, the
Refresh button and the nightly GitHub copy all keep working exactly as before.
Old tabs are not touched. **Wait until no price check is running**, so the copy
is complete. Running it again later is safe: rows already copied are skipped by
`legacy_row`.

### Phase B: collectors write to both places (needs Atsu's OK)

For one to two weeks, every price check writes its quotes to `quotes` (new
format, with room types) **and** a summary row to `Hotel prices` (old format),
so the current board keeps working. This means editing the instructions of the
scheduled tasks "Weekly hotel price check" and "Hotel ticker refresh", which
other threads own, so it is coordinated with them first.

### Phase C: switch readers, freeze the old tabs (needs Atsu's OK)

1. The board reads `quotes` and `hotel_master` (this is also when step 4,
   one board codebase, happens).
2. The nightly GitHub copy writes `data/quotes.json` and `data/hotels.json`
   in the new format.
3. Collectors stop writing the old format.
4. The old tabs are renamed `OLD Hotel prices (frozen)` and `OLD Hotels (frozen)`
   and protected from edits. **They are never deleted.**

## How to undo

- Phase A: delete the two new tabs. Nothing else changed.
- Phase B: the old tab still gets every check, so the board never lost data.
  Remove the extra step from the task instructions.
- Phase C: point the board back at the frozen tabs. Any quotes taken after the
  switch can be copied back with the same script, run the other way.

## Checks after each phase

- Row count of `quotes` with `run_id = legacy` equals the old tab's row count.
- No `hotel_id` starts with `UNKNOWN-` (the script lists any it finds).
- For 5 random rows, points and cash match the old tab by eye.
- The board still loads and shows the same number of checks.
- `python -m unittest discover -s tests` passes.
