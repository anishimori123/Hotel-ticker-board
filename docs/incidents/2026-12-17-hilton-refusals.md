# Incident review: Hilton.com refused our page loads (2026-12-17)

Written 2026-12-17 · Times are Pacific · "Blameless" review: it looks at what
the system did and what we change, not at who to blame.

## Summary in 3 lines

1. In about 15 minutes we loaded about 28 Hilton.com room pages with almost no pause between them.
2. Half an hour later Hilton.com started refusing our pages (error 403, "forbidden", and some 500 errors), and kept refusing even when we went slowly.
3. Marriott.com kept working. Atsu can still open Hilton.com in their own browser. Lesson: the site counts **how many pages a day**, not only how fast, and our rules didn't.

## What happened (timeline)

| Time | What we did | What the site did |
|---|---|---|
| Earlier in the day | A browser running in the cloud (not on Atsu's PC) tried Hilton.com. | Refused it at once. (Reported by the project; exact time not recorded.) |
| 1:51 PM | Check 1 starts on Atsu's PC, in the Claude app's built-in browser: all 17 Hilton hotels, Jan 23, 2 nights. | Pages load normally. |
| 2:02 PM | Check 1 done: 17 Hilton pages in about 10 minutes (about 35 seconds each, including reading). | Normal. |
| 2:02 to 2:06 PM | Check 2: 9 Hilton hotels in US West, Jan 16. About 20 seconds per page. | Normal. |
| 2:06 PM | Total so far: about 26 Hilton pages in 15 minutes, plus a Marriott page. | |
| 2:35 PM | Check 3 starts (3 more "all hotels" requests waiting, 54 Hilton pages in total). | The first page or two load, then error pages (403 and 500). |
| 2:38 PM | We stop Hilton and wait about 20 minutes. Marriott pages are read instead. | Marriott works. |
| 2:59 PM | One slow retry on Hilton (one page, with a pause). | Still refused (403). |
| 3:02 PM | We pause Hilton until 3:48 PM. Marriott parts of all three requests are done (rows 43 to 47). | |
| 3:48 PM (planned) | One more single page. If refused, stop Hilton for today. | |

## What we know

- Hilton.com allowed about 26 to 28 quick page loads, then refused more within the next half hour.
- Going slowly after the refusal did not help. The refusal lasted at least 25 minutes.
- Marriott.com never refused us today (about 6 pages).
- Hilton.com still opens for Atsu in their own browser, so Atsu is not blocked as a person and the home internet connection is not blocked from everything.

## What we do not know

- Hilton's real limits. Hilton doesn't publish them, and **we will not test them on purpose** (see "rules").
- Whether the refusal is tied to the Claude app's browser, the PC, the home connection, or a mix.
- How long a refusal lasts. We will find out from the next normal day.
- Whether the earlier cloud browser refusal and the afternoon refusal are linked.

## What we got wrong (our side)

1. **No daily limit.** The rules said "go slowly" but nothing about how many pages per day. Two big checks back to back looked like a robot to the site, because it was one.
2. **No pace from the first page.** The first two checks ran at 20 to 35 seconds a page because they were "only" 18 and 10 hotels.
3. **"All hotels" as the default request.** The Refresh box defaulted to every hotel, so three clicks queued 54 Hilton pages. (Fixed on the board in v0.8.2: no hotels are ticked to start.)
4. **We retried after a refusal.** Waiting 20 minutes and trying again was polite, but still a retry on a day the site had already said no.
5. **No log of refusals.** Times and error codes were only in chat messages, so this review had to be pieced together.

## What the sites' rules say (read 2026-12-17)

This part is uncomfortable, and it should be said plainly.

- **Hilton** ([Site Usage Agreement](https://www.hilton.com/en/p/site-usage-agreement/)), section XII: "You will not use any robot, spider, other automatic device, or manual process to monitor or copy the Site … without our prior express written consent." Section II says the site may only be used "to make legitimate reservations or purchases".
- **Marriott** ([Terms of Use](https://www.marriott.com/about/terms-of-use.mi)), section 4.B: no "robots, spiders, or other automatic or high-volume methods or devices" to access or collect data "without our written permission". Section 7.A allows content for "personal, non-commercial use", but only through ordinary browsing with a normal browser.

What that means: **a program that checks prices on these sites by itself, on a schedule, is against both sites' written rules, even if it is slow, read only and for personal use.** Being polite lowers the chance of being blocked, but it does not make it allowed. The realistic risk for Atsu is not legal trouble. It is being blocked, or, if checks run while signed in, a problem with the Hilton Honors or Marriott Bonvoy account where the points are.

## Rules from now on

| Rule | Detail |
|---|---|
| **Never signed in** | Collectors never run while signed in to Hilton Honors or Marriott Bonvoy, so Atsu's points accounts are never linked to automated checks. This rules out using Atsu's own signed-in Chrome for collection. |
| **Daily page budget per site** | Hilton at most 20 pages a day, Marriott at most 30 (starting guesses, only ever lowered by what we see). |
| **Pace from the first page** | At least 45 seconds between pages, always, even for a 2 hotel check. |
| **Small on demand checks** | The Refresh box starts empty. 2 to 5 hotels is normal. Full sweeps only from the weekly check, spread over two days. |
| **Stop for the day on the first refusal** | The first 403, 429, 5xx error page or robot check from a site stops that site until the next day. No retry that day, no other browser, no other computer. |
| **Log every refusal** | Every refused page is saved as a quote row with `status = blocked` and the error code and time in `notes`. Over weeks this shows the real limits from normal use, without testing them. |
| **No probing** | Nobody loads pages to find out where the limit is. |

## Open decision for Atsu

Because both sites' rules forbid automated checking, Atsu should choose how far
to go. Options and a recommendation are in the project thread.
