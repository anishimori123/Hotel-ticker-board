# Airline tab without Claude (flight helper)

Status (Dec 22 2026, v0.16.0): **built and tested on a test computer with a fake SerpApi.** Atsu OK'd the plan on Dec 22. Not live yet: it needs Atsu's free Cloudflare account and 4 GitHub secrets (steps below). Hotels are not touched: they stay with Claude, because Atsu wants points prices.

Plan doc: https://claude.ai/artifact/FUMAgG3ofXg9UEJLzFuAin

## How it works
1. **The board** (`index.html` + `flights.js`, on GitHub Pages and in the private artifact). The Airline tab asks the helper for prices and, when you press **↻ Refresh flight prices**, tells the helper to search.
2. **The flight helper** (`worker/`), a Cloudflare Worker: a tiny program on Cloudflare's computers. It keeps the SerpApi key secret, runs one Google Flights search per call, and saves the rows.
3. **The database**: Cloudflare D1 (`worker/schema.sql`), with the same tables and columns as the sheet tabs `flight_master`, `flight_quotes`, `flight_insights`, `flight_price_history` and `flight_requests`. Price tables are append only (`INSERT OR IGNORE`, never `UPDATE` or `DELETE`). Only a request's status and progress get updated, like the sheet.
4. **Deploy**: `.github/workflows/flight-helper.yml` sends the helper to Cloudflare whenever `worker/` changes on the default branch, or by hand (Actions > Flight helper: deploy > Run workflow). It makes the database the first time, creates missing tables, copies the old sheet rows once (`worker/seed.sql`), and saves the SerpApi key and passcode as Cloudflare secrets.

A check with 8 searches runs as 8 small calls (one search each), so the board can show "3 of 8 searches done" and each call stays well inside Cloudflare's free limits. If the page is closed half way, the helper's 10-minute timer finishes the check by itself, one search at a time.

## The 4 locks (protect the 250 free searches, shared with hotels)
1. **Board passcode.** Starting a check or adding a route needs the passcode (`BOARD_PASSCODE`). Anyone can view prices. The passcode is typed once per browser and saved only in that browser.
2. **Keep 80 for hotels.** Before every check, the helper asks SerpApi how many searches are left (free, not a search). It refuses if the check would leave fewer than 80 (`KEEP_FOR_HOTELS`). If it can't ask, it refuses.
3. **Daily cap: 16 flight searches a Pacific day** (`DAILY_CAP`, about 2 full checks). Planned searches count as soon as a check starts.
4. **No double checks.** The same route, day, return day, trips and leave times finished less than 60 minutes ago (`REUSE_MINUTES`) shows the saved prices and uses 0 searches. Only one check runs at a time.

Plus: **first refusal stops.** If SerpApi answers with an error code (for example 429 too many, or 5xx), the check stops, nothing is retried, and all flight searches pause until 9 AM Pacific the next day.

The numbers are in `worker/wrangler.toml` under `[vars]`. Change them there (then the deploy runs again).

## Weekly flight check (off)
`WEEKLY_CHECK = "off"` in `worker/wrangler.toml`. Set it to `"on"` to re-check, every Tuesday at 7:47 PM Pacific, the newest finished check of each tracked route whose day is still ahead. It passes the same locks. About 8 searches per route per week (about 35 a month per route), so turn it on only for 1 or 2 routes.

## What it costs
Free. Checked Dec 19 2026:
- Cloudflare Workers Free: 100,000 calls a day, 5 timers per account (this uses 2). https://developers.cloudflare.com/workers/platform/limits
- Cloudflare D1 Free: 5 GB, 5 million rows read and 100,000 rows written a day. Over the limit it just stops until midnight UTC, no bill. https://developers.cloudflare.com/d1/platform/pricing/
- SerpApi Free: 250 searches a month, 50 an hour. https://serpapi.com/pricing
- GitHub Actions: free for a public repository.

No sign-up here should ask for a credit card. If one does, stop.

## Setup (Atsu, about 20 minutes, once)
Never paste a key, token or passcode into a chat. Each one goes only into the GitHub box named below.

### A. Make a free Cloudflare account
1. Open https://dash.cloudflare.com/sign-up
2. Type your email and a new password, and press **Sign up**. Open the email Cloudflare sends and click the link to verify.
3. In the menu on the left, click **Compute (Workers)** and then **Workers & Pages** (on some screens it is just **Workers & Pages**).
4. If it asks you to choose a **workers.dev subdomain**, type a short name (for example `atsu-ticker`) and save. Your helper's address will be `https://ticker-flights.<that name>.workers.dev`.
5. Find **Account ID** on the right side of that page and click **Copy** next to it. Keep this tab open.

### B. Make a Cloudflare API token (lets GitHub update your helper)
6. Click the person icon at the top right, then **Profile**, then **API Tokens** on the left.
7. Click **Create Token**. Next to **Edit Cloudflare Workers**, click **Use template**.
8. Under **Permissions**, click **+ Add more**, and pick **Account**, **D1**, **Edit**.
9. Under **Account Resources**, pick **Include** and your account. Leave the rest as it is.
10. Click **Continue to summary**, then **Create Token**. Click **Copy**. You see this token only once.

### C. Put 4 secrets in GitHub
11. Open https://github.com/anishimori123/hotel-ticker-board/settings/secrets/actions
12. Click **New repository secret**. Name: `CLOUDFLARE_API_TOKEN`. Secret: paste the token. Click **Add secret**.
13. **New repository secret** again. Name: `CLOUDFLARE_ACCOUNT_ID`. Secret: paste the Account ID.
14. **New repository secret**. Name: `SERPAPI_KEY`. Secret: your key from https://serpapi.com/manage-api-key
15. **New repository secret**. Name: `BOARD_PASSCODE`. Secret: make one up, for example 3 random words and a number like `pelican-mango-violin-58`. Don't use a real password. Write it down; you'll type it on the board.
16. You should see 4 secrets listed. GitHub never shows their values again, not even to you.

### D. Turn it on
17. Open the pull request and click **Merge pull request**, then **Confirm merge**.
18. Click the **Actions** tab at the top of the repo, then **Flight helper: deploy** on the left. A run starts by itself within a minute. If none starts, click **Run workflow**, then the green **Run workflow** button.
19. Wait for a green check mark (about 1 to 2 minutes). A red ✗ means something is missing: click the run to see which step failed.
20. Click the run, then the **deploy** box, then the step **Send the helper to Cloudflare**. Copy the address that ends in `workers.dev`. The address is not a secret.

### E. Try it
21. Open the public board: https://anishimori123.github.io/Hotel-ticker-board/#flights
22. Scroll to the bottom, to **FLIGHT HELPER**. Paste the address, type your passcode, and press **Save**. You should see **Passcode OK**.
23. Scroll to the top, pick a route and a Picked day, and press **↻ Refresh flight prices**. A green bar shows "1 of 8 searches done", then "2 of 8"…, and prices fill in. That's it, no Claude needed.
24. On your phone, do step 22 once on that phone too.

If you send the address to Claude (it's not secret), it can be built into the board so step 22 is only the passcode.

## Private board (Claude artifact)
The private board uses the same `flights.js`. If the helper address is saved there and the artifact can reach it, it shows the helper's prices. If the artifact can't reach the helper (Claude artifacts may block outside addresses), it shows the sheet's prices like before, and its Refresh saves a sheet request for Claude. So the public board is the one to use for flights.

## Old sheet rows
`worker/seed.sql` holds the 3 routes, 45 prices and 9 insight rows that were in the sheet on Dec 22 2026. Google's daily price history (`flight_price_history`) was not copied: the next check of the same route and day brings about 60 days of it again, for free. The 2 pending SFO-NRT requests in the sheet were never run, so they were not copied: press Refresh for SFO-NRT on the board instead. The sheet tabs stay as they are (frozen, never deleted).

## Test it on a computer
- `cd worker && npm install && npm test`: checks the search rules and the 4 locks (success shows `fail 0`).
- Full test with a fake SerpApi: run `npx wrangler dev` with a `worker/.dev.vars` file holding `SERPAPI_KEY`, `BOARD_PASSCODE` and `SERPAPI_BASE=http://127.0.0.1:8788`, a small fake server on port 8788, and open the board with the helper address `http://127.0.0.1:8787`.
