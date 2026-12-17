# Activity: where residents spend their time

Approved by Roy on 17 December 2026.

## Why

Management wants to see, for each home, which pages of the resident portal are used and for how
long: who has started using the site, and what is worth improving.

## Goals

- An admin page, **Activity**, laid out as a dashboard: four figures with their change since the
  period before, homes that visited day by day, time by page, and a table of every home with its
  status, time by page, days and last visit. The table can be searched, filtered and sorted;
  pressing a home shows every page and its time day by day.
- Time is real time: it counts while the page is on screen, and stops when the tab or phone is
  hidden, or after two minutes without a touch, scroll or key.
- Periods: 7 days, 30 days, 12 months.

## Not goals

- No record of what anyone types, opens inside a page, or where they are; no device or address.
- No outside analytics service.
- Nothing about visitors who are not signed in, or about management's own use.

## Approaches considered

1. **Our own counter** (chosen): seconds per home, page and day, in our database. Small, private,
   shows each resident by name.
2. Outside analytics (Google Analytics and the like): sends residents' data to another company and
   is not made to show a person by name.
3. Logging every request on the server: shows visits, not time, and keeps far more than needed.

## How it works

- **Counting** (`web/src/portal/activeTime.ts`, pure): a clock told of the page shown, the screen
  being hidden or shown, and each touch. `useActivity` feeds it from the portal's frame and sends
  what it has every minute, and when the screen is hidden. Not while a resident is still choosing
  their first password.
- **Saving**: `POST /api/resident/activity` `{ pages: [{ page, seconds }] }`. Only the pages in the
  server's list, 1 to 300 seconds each. Added to one row per account, day (in Beirut) and page:
  table `PageTime`. Rows older than 12 months are deleted at start-up and once a day.
- **Showing**: `GET /api/admin/activity?days=7|30|365` gives every home with its seconds by page
  and by day, and its last visit. Shares, order, status, columns and words are worked out in
  `web/src/portal/activityWords.ts` (pure).
- **Change since the period before**: shown only when that whole period was counted, so the first
  weeks are never compared with days when nothing was being counted.
- **Status**: active this week, not this week, never signed in. Always a word, never only a colour.
- **Chart**: five pages keep a colour of their own everywhere (Charges, Budget, Works, Documents,
  Our people); the rest are grey "Other pages". Colours are checked for colour blindness. Every
  figure is also written as text when a resident is opened.

## Tasks

1. Server: `activity.ts` (pages, report check, Beirut day, period start) with tests; table and
   migration; the two routes; the daily clean-up.
2. Web: `activeTime.ts` and `activityWords.ts` with tests; `useActivity` in `PortalLayout`.
3. Admin page, its link, styles.
4. Run against a local database with made-up homes: counting, hiding, idle, page changes, limits,
   who may read it; then the page at 320, 390, 820, 1280 and
   1440.

## What to watch

- Two tabs at once add up twice; accepted.
- A letter or budget opens in a tab of its own: the time reading the PDF is not counted, only the
  time on the Documents page.
- A home seen as "not visited" may have signed in before counting began: say "since <day>".
- The figures name people. Only management may read them; a resident asking gets 403.
