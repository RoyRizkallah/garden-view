# Resident Portal "Facade" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild every resident screen (sign-in included) in the "Facade" design: the building and its garden under the sky of the hour, the resident's home marked, and big plain controls anyone can use.

**Architecture:** A new style layer `facade.css` (class `fc` on the shell) plus a small `portal/facade/` module: a pure sky clock, a pure home-to-windows mapping, and the `Facade` drawing built from them. The shell (`PortalLayout`) and the shared `PageHeader` change first, so every page gets the sky header and new navigation at once; pages are then converted one at a time to the new rows, cards and wording.

**Tech Stack:** React 19, React Router 7, TypeScript (erasable syntax only), plain CSS, Vite; tests for pure modules with Node's built-in runner (`node --test`, no new dependency); page checks with the Python Playwright script `scripts/portal_check.py`.

**Spec:** `docs/superpowers/specs/2026-11-28-resident-portal-facade-design.md`

## Global Constraints

- No new runtime dependencies; no admin or public-site changes; no feature or data changes.
- Brand: deep green `#182920`, gold `#c9a769`, sheet `#f7f2e8`, card `#fffdf8`, ink `#1e2420`, quiet text `#4f5852`; Archivo, display at `font-stretch: 125%`.
- On a phone: body text 16px and never under 15px; every control at least 48px tall; every control carries a word (an icon alone is not enough); nothing requires swiping.
- No horizontal scrolling at 320px, 390px or 1440px wide.
- `prefers-reduced-motion: reduce` stops all animation.
- New CSS classes are prefixed `fc-` and scoped under `.fc`; old classes are left in place until the final task.
- Checks before every commit: `cd web && npx tsc -b && npm run lint && npm run build` (lint may show only the two long-standing warnings in `planAreas.ts` and `AuthContext.tsx`).
- Commits are local; nothing is pushed until Roy says so. No attribution lines in commit messages.

## Review Focus

1. A resident whose apartment is not matched to the building list: the facade renders with no home marked, and nothing crashes. (Task 2 test, Task 3 check.)
2. Duplex homes (two levels) and Block B (one stack): both levels and both window columns are marked. (Task 2 tests.)
3. The sky at its edges: midnight, exactly sunrise, exactly sunset, and minutes outside 0-1439. (Task 1 tests.)
4. Charges not published, or payments not recorded yet: the Home card says so in words instead of showing "$0 left to pay". (Task 6 check.)
5. Long names and the narrowest phones: "Good afternoon, Abdul Razzak" at 320px wraps instead of overflowing. (Task 4 check via `portal_check.py --width 320`.)

## File Structure

- Create `web/src/portal/facade/sky.ts`: pure. Beirut minutes and month to a sky phase.
- Create `web/src/portal/facade/sky.test.ts`
- Create `web/src/portal/facade/homeWindows.ts`: pure. Block, stack and floors to window cells.
- Create `web/src/portal/facade/homeWindows.test.ts`
- Create `web/src/portal/facade/Facade.tsx`: the drawing (blocks, windows, plants, garden, home mark).
- Create `web/src/portal/facade/Sky.tsx`: the sky band (gradient, sun or moon and stars) and `useSky()`.
- Create `web/src/portal/facade/ui.tsx`: `BigRow`, `MainCard`, `Sheet`, `StatusTag`.
- Create `web/src/styles/facade.css`: tokens, sky, sheet, rows, cards, buttons, top bar, dock, type.
- Create `web/src/portal/pages/Menu.tsx`: every section as rows, and Sign out.
- Create `scripts/portal_check.py`: signs in and checks pages (errors, overflow, small text, small targets) and saves screenshots.
- Modify `web/src/main.tsx` (import `facade.css` last), `web/src/App.tsx` (menu route), `web/src/portal/PortalLayout.tsx`, `web/src/portal/PageHeader.tsx`, `web/src/pages/Login.tsx`, `web/src/portal/ChoosePassword.tsx`, and each file in `web/src/portal/pages/`.

---

### Task 1: The sky clock

**Files:** Create `web/src/portal/facade/sky.ts`, `web/src/portal/facade/sky.test.ts`

**Interfaces:**
- Produces: `type SkyPhase = 'night' | 'dawn' | 'day' | 'dusk'`; `sunTimes(month: number): { rise: number; set: number }` (month 1-12, minutes from midnight, Beirut); `skyPhase(minutes: number, month: number): SkyPhase`; `isDark(phase: SkyPhase): boolean` (true for dusk and night).
- Rule: dawn is from 45 minutes before sunrise to 45 after; dusk the same around sunset; day between; night otherwise. `minutes` is taken modulo 1440.
- Sunrise/sunset by month (Beirut, local time): Jan 6:40/16:50, Feb 6:20/17:20, Mar 5:45/17:45, Apr 6:05/19:05, May 5:35/19:30, Jun 5:25/19:50, Jul 5:40/19:45, Aug 6:00/19:20, Sep 6:20/18:40, Oct 6:40/18:00, Nov 6:05/16:35, Dec 6:30/16:30.

- [ ] **Step 1: Write the failing tests** in `sky.test.ts` (`node:test`, `node:assert/strict`, import `./sky.ts`):
  - `skyPhase(10 * 60, 11) === 'day'`; `skyPhase(16 * 60 + 35, 11) === 'dusk'`; `skyPhase(23 * 60, 11) === 'night'`; `skyPhase(0, 6) === 'night'`; `skyPhase(6 * 60 + 5, 11) === 'dawn'` (exactly sunrise); `skyPhase(17 * 60 + 20, 11) === 'night'` (sunset + 45 is night).
  - `skyPhase(-30, 11) === 'night'` and `skyPhase(1440 + 600, 11) === 'day'` (wraps).
  - `sunTimes(6).set === 19 * 60 + 50`; `sunTimes(13)` and `sunTimes(0)` throw a `RangeError`.
  - `isDark('dusk') && isDark('night') && !isDark('day') && !isDark('dawn')`.
- [ ] **Step 2: Run** `cd web && node --test src/portal/facade/sky.test.ts`. Expected: fails, module not found.
- [ ] **Step 3: Implement `sky.ts`** to the interface above.
- [ ] **Step 4: Run the tests.** Expected: all pass.
- [ ] **Step 5: Commit** `Facade: the sky clock (Beirut's dawn, day, dusk and night by month)`.

### Task 2: Which windows are a home's

**Files:** Create `web/src/portal/facade/homeWindows.ts`, `web/src/portal/facade/homeWindows.test.ts`

**Interfaces:**
- Produces: `const BLOCKS: { id: 'A' | 'B' | 'C'; columns: number; stacks: string[] }[]` = A (4 columns, stacks `A1`,`A2`), B (2 columns, stack `B`), C (4 columns, `C1`,`C2`); `const LEVELS = 11` (levels 0-10); `type Cell = { block: 'A' | 'B' | 'C'; column: number; level: number }`; `homeWindows(block: string, stack: string, floors: number[]): Cell[]`.
- Rule: each stack owns two adjacent columns, in the order of `stacks`; a home marks both columns on each of its floors. Unknown block or stack, or a floor outside 0-10, contributes no cells (never throws).

- [ ] **Step 1: Write the failing tests:** `homeWindows('A', 'A1', [4])` deep-equals `[{block:'A',column:0,level:4},{block:'A',column:1,level:4}]`; `homeWindows('C', 'C2', [9, 10])` has 4 cells with columns 2 and 3 on levels 9 and 10; `homeWindows('B', 'B', [3, 4])` has 4 cells with columns 0 and 1; `homeWindows('Z', 'A1', [4])`, `homeWindows('A', 'A9', [4])` and `homeWindows('A', 'A1', [42])` are all `[]`.
- [ ] **Step 2: Run** `node --test src/portal/facade/homeWindows.test.ts`. Expected: fails.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: pass.
- [ ] **Step 5: Commit** `Facade: a home's windows from its block, stack and floors`.

### Task 3: The drawing, the sky, and the check script

**Files:** Create `web/src/portal/facade/Facade.tsx`, `web/src/portal/facade/Sky.tsx`, `web/src/styles/facade.css` (sky and facade parts), `scripts/portal_check.py`; modify `web/src/main.tsx`.

**Interfaces:**
- Consumes: Task 1 and 2 exports; `useBeirutNow()` from `web/src/portal/shifts.ts`; `matchResidence(block, number)` from `web/src/data/useUnitPlan.ts` (returns `{ block, stack, floors, apartment } | null`).
- Produces:
  - `useSky(): { phase: SkyPhase; dark: boolean }` (Beirut time, updates with the clock).
  - `<Sky phase height? className? children?>`: the gradient band with a sun (day, dawn) or a moon and stars (dusk, night); children are laid over it.
  - `<Facade phase home? focus? label? className?>`: `home?: { block: string; stack: string; floors: number[] }`, `focus?: 'all' | 'A' | 'B' | 'C'` (default `'all'`; a block letter zooms on that block with its neighbour at the edge), `label?: string` (the pill beside the home, e.g. "4 A1, your home"). One `<svg role="img">` with an `aria-label` naming the hour and the home; all three blocks from `BLOCKS` and `LEVELS`; plants and flowers on fixed balconies; olive trees, shrubs and the hedge in front; by day the home has a gold frame, in the dark its windows are lit and other windows are lit from a fixed list (same every render); with no `home`, nothing is marked.
  - `scripts/portal_check.py BASE EMAIL PASSWORD OUT ROUTE... [--width N]`: signs in, and for each route at 390x844 and 1440x900 (or only `N` wide) saves `OUT/<route>-<w>.png` (full page) and prints, per page: page errors, horizontal overflow in px, the smallest visible text size, the smallest link or button height, and controls with no text. Exit code 1 if any page has an error, overflow, text under 15px or a control under 44px high.

- [ ] **Step 1: Write `scripts/portal_check.py`** to the interface above.
- [ ] **Step 2: Write `Sky.tsx`, `Facade.tsx` and their CSS** with the spec's values (sky gradients, facade, garden).
- [ ] **Step 3: Import `./styles/facade.css` last in `main.tsx`.**
- [ ] **Step 4: Verify** with `tsc -b`, lint and build. (The drawing is first seen in Task 5.)
- [ ] **Step 5: Commit** `Facade: the building and its garden drawn under the sky of the hour`.

### Task 4: The shell: top bar, bottom bar, Menu, and the sky page header

**Files:** Modify `web/src/portal/PortalLayout.tsx`, `web/src/portal/PageHeader.tsx`, `web/src/App.tsx`; create `web/src/portal/pages/Menu.tsx`, `web/src/portal/facade/ui.tsx`; extend `web/src/styles/facade.css`.

**Interfaces:**
- Produces:
  - `ui.tsx`: `<BigRow to|href icon tone title note? external? />` (`tone: 'clay' | 'green' | 'sky' | 'gold' | 'stone'`, renders a `Link` or `<a>`), `<MainCard label figure note? action? />` (`action: { to: string; label: string }`), `<Sheet>` (the limestone panel), `<StatusTag tone label />` (`tone: 'paid' | 'part' | 'due' | 'none'`).
  - `PageHeader` keeps its props (`kicker`, `title`, `lede?`, `actions?`) and now renders `<Sky>` with the title over it, the hedge along its foot, and the page's content sits on a `Sheet` below. `kicker` is no longer shown.
  - Shell root is `<div className="rs-shell fc">`. Phone (under 900px): top bar with a worded Back (every page but `/portal`), the wordmark, and a "My account" pill; bottom bar with Home, Charges, Works, Menu. Desktop: one top bar with Home, Charges, Works, Our people, Documents, More, and "My account". The old sidebar, tab bar and More sheet are removed.
  - Route `/portal/menu` lists, as `BigRow`s under plain group headings: My home (My residence, Report a problem, Plumber or electrician, Sell or rent); The building (Charges, Budget, Works, Voting, Meetings, Who looks after the building, Who is on duty, Letters and budget); My account (My details and password), then a Sign out button.

- [ ] **Step 1: Build `ui.tsx` and the shell CSS** (tokens, sheet, rows, cards, buttons, bars) in `facade.css`.
- [ ] **Step 2: Rewrite `PortalLayout.tsx`** to the shell above; keep `goBack`, the scroll-to-top effect, the choose-password gate and sign out.
- [ ] **Step 3: Rewrite `PageHeader.tsx`;** add `Menu.tsx` and its route.
- [ ] **Step 4: Verify:** checks pass; `python scripts/portal_check.py <base> <email> <password> <out> charges budget projects menu documents` exits 0, and again with `--width 320`; look at the screenshots: every page has the sky header, the bars, readable content.
- [ ] **Step 5: Commit** `Portal shell: sky header on every page, one top bar, a worded bottom bar, and a Menu page`.

### Task 5: Sign in and Choose your password

**Files:** Modify `web/src/pages/Login.tsx`, `web/src/portal/ChoosePassword.tsx`; extend `facade.css`.

- The whole screen is the sky with the full facade (`focus="all"`, no home); by night and dusk the windows come on one after another once (the single orchestrated motion). The form is a sheet at the foot on a phone and a card at the right on a desktop: Email, Password, a "Sign in" button 56px tall, the reset note, and the link back to the public site. Fields are 54px tall with 16px text and labels above them.
- Choose your password uses the same layout: two fields, the rule in words, "Save and open my portal", Sign out.

- [ ] **Step 1: Rebuild both screens.**
- [ ] **Step 2: Verify:** checks pass; screenshots of `/login` at 320, 390 and 1440 (signed out) look right by day and by night (set the phase with `?sky=night` read only in development builds, via `import.meta.env.DEV`).
- [ ] **Step 3: Commit** `Sign in: the building at this hour, and a plain form`.

### Task 6: Home

**Files:** Modify `web/src/portal/pages/Overview.tsx`; extend `facade.css`.

- Sky with greeting ("Good morning, <first name>"), the date, and the facade zoomed on the resident's block with their home marked and labelled ("4 A1, your home"); unmatched homes show the whole building, unmarked.
- `MainCard`: "Left to pay this year" with the amount, "You have paid $X of $Y.", and "See my charges". When payments are not recorded yet: label "Your charges for 2026", the year's total, note "Payments are not recorded here yet." When charges are not published: "Your charges are not published yet."
- "What would you like to do?" rows: Works on the building; Who is on duty (with the live count); Report a problem; Plumber or electrician; Letters and budget.
- Things that need the resident (an open vote, a meeting coming, an open request) appear above the rows as a short "For you" list of rows, only when there are any.
- Desktop: the picture and greeting on the left, the card and rows in a sheet on the right.

- [ ] **Step 1: Rebuild the page** (keep its data loading).
- [ ] **Step 2: Verify:** checks pass; `portal_check.py ... ""` exits 0 at 320, 390 and 1440; check the three charges states by pointing the local API at no charges file, charges without payments, and with a payment.
- [ ] **Step 3: Commit** `Home: your building, what is left to pay, and five plain choices`.

### Task 7: Charges

**Files:** Modify `web/src/portal/pages/Charges.tsx`; extend `facade.css`.

- Three figures in words and numbers (Total for 2026, You have paid, Left to pay), then "Your 2026 statement" as large rows per charge (name, period, amount, paid, left, a `StatusTag`), a total, "Payments received", "How to pay", and a row to the Budget. The not-recorded and not-published states keep their wording from the current page.

- [ ] **Step 1: Rebuild.** - [ ] **Step 2: Verify** (`portal_check.py ... charges` at all three widths, three data states). - [ ] **Step 3: Commit** `Charges: the year's statement in large, plain rows`.

### Task 8: Budget

**Files:** Modify `web/src/portal/BudgetPanel.tsx`, `web/src/portal/pages/Budget.tsx`; extend `facade.css`.

- Two figures (Initial budget, This year) and the reason for the difference in a sentence; posts as tappable rows (name, bar, this year's amount, share) opening to their lines; the works by year; the PDF as a button.

- [ ] **Step 1: Rebuild.** - [ ] **Step 2: Verify** (`budget`). - [ ] **Step 3: Commit** `Budget: where the money goes, post by post`.

### Task 9: Works

**Files:** Modify `web/src/portal/pages/Projects.tsx`, `web/src/portal/WorksShowcase.tsx`; extend `facade.css`.

- "Done in 2026": one card per work with its before and after photographs large, side by side on a desktop and stacked with clear "Before" and "After" words on a phone; the viewer's buttons carry words (Close, Previous, Next). "Planned and underway" below.

- [ ] **Step 1: Rebuild.** - [ ] **Step 2: Verify** (`projects`; open the viewer and step once in the check). - [ ] **Step 3: Commit** `Works: before and after, large and labelled`.

### Task 10: Home services and Requests

**Files:** Modify `web/src/portal/pages/Services.tsx`, `web/src/portal/pages/Requests.tsx`; extend `facade.css`.

- Services: each trade is a `BigRow` that opens WhatsApp, with the number shown once at the top; past requests listed below when there are any.
- Requests: a clear choice of two large buttons ("Report a problem", "Plan a renovation"), a short form with large fields, and "Your requests" with a `StatusTag` each.

- [ ] **Step 1: Rebuild.** - [ ] **Step 2: Verify** (`services requests`; submit a request in the check). - [ ] **Step 3: Commit** `Services and requests: large rows and a short form`.

### Task 11: Our people

**Files:** Modify `web/src/portal/pages/People.tsx`, `web/src/portal/pages/PeopleSchedule.tsx`, `web/src/portal/PeopleHeader.tsx`, `web/src/portal/ScheduleBoard.tsx`; extend `facade.css`.

- Garden Tree keeps its tree on a desktop; on a phone it is a list: each person a row with their role, hours and a "Call" button 48px tall. Schedule keeps the board, with "On duty now" first as a list of rows (name, post, until when, Call when there is a number).

- [ ] **Step 1: Rebuild.** - [ ] **Step 2: Verify** (`people people/schedule`). - [ ] **Step 3: Commit** `Our people: who is on duty first, and a Call button for each`.

### Task 12: Documents, Meetings and Voting

**Files:** Modify `web/src/portal/pages/Documents.tsx`, `web/src/portal/pages/Meetings.tsx`, `web/src/portal/pages/Voting.tsx`; extend `facade.css`.

- Documents: one row per document (title, date, "Open"), grouped under plain headings.
- Meetings: the next meeting as a `MainCard` (date, time, place, agenda), earlier ones as rows.
- Voting: each open proposal a card with the question large and three large worded buttons (Yes, No, Abstain) and the closing date in words; results as plain bars with numbers.

- [ ] **Step 1: Rebuild.** - [ ] **Step 2: Verify** (`documents meetings voting`; cast a vote in the check). - [ ] **Step 3: Commit** `Documents, meetings and voting: one clear thing each`.

### Task 13: My residence, Sell or rent, My details

**Files:** Modify `web/src/portal/pages/Residence.tsx`, `web/src/portal/pages/SellRent.tsx`, `web/src/portal/pages/Profile.tsx`; extend `facade.css`.

- Residence: the facade with the home marked, then the home's facts as large rows and the 3D plan below. Sell or rent and My details: large fields, one primary button each, states in words.

- [ ] **Step 1: Rebuild.** - [ ] **Step 2: Verify** (`residence sell-rent profile`). - [ ] **Step 3: Commit** `My residence, sell or rent, my details`.

### Task 14: The whole portal, once more

**Files:** any page that fails; `web/src/styles/facade.css`.

- [ ] **Step 1:** Run `portal_check.py` over every route at 320, 390 and 1440, by day and by night. Fix every failure and anything that looks wrong in the screenshots.
- [ ] **Step 2:** Run both test files, `tsc -b`, lint, build; run the server's `tsc --noEmit`.
- [ ] **Step 3: Commit** `Portal: a last pass over every screen at three widths`, and report to Roy with what was checked and what was not.
