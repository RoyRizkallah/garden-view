# Weighted Voting Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Vote results weigh each home by its share of the building, for residents and for management.

**Architecture:** A pure tally function on the server adds up homes and shares per answer. The two vote routes look up each ballot's home in the charges sheet and return the old fields plus the weighted ones. The two pages turn shares into percentages of the whole building with one small tested module.

**Tech Stack:** Express 5 + Prisma 7 (server, `node --test` through tsx), React 19 + Vite (web, `node --test`).

**Spec:** `docs/superpowers/specs/2026-11-30-weighted-voting-design.md`

## Global Constraints

- No database change. No change to who can vote or how a ballot is stored.
- The response keeps `tally` and `totalVotes` (homes) exactly as today; weighted fields are added.
- No page says or implies one vote per home. No percentage of ballots cast is shown as the result. No verdict.
- Percentages: of all homes' shares in the sheet, one decimal place, no trailing ".0".
- Resident pages: phone first (320, 360, 390), text at least 15px, controls at least 48px with a word, plain words.
- Tests use made-up homes only.
- Checks before each commit: server `npx tsc --noEmit && npm test`; web `npx tsc -b && npm run lint && npm run build && npm test`.

## Review Focus

- A vote with no ballots: every figure is 0, nothing divides by zero, nothing shows "NaN". (Task 1 and Task 2 tests)
- Every home has voted: the three answers add up to 100% and the turnout reads 100%, not 100.0%. (Task 2 test)
- A home whose block or number is written with different spacing or case in the database and in the sheet still gets its share. (Task 1 test)
- A home that voted and has no row in the sheet: counted as a home, no weight, reported to management. (Task 1 test)
- The sheet cannot be read: homes only, no percentage, no error. (Task 1 and Task 2 tests)

---

### Task 1: Server tally by share

**Files:**
- Create: `server/src/voteTally.ts`, `server/src/voteTally.test.ts`
- Modify: `server/src/installments.ts` (add `buildingShares`), `server/src/installments.test.ts`
- Modify: `server/src/routes/resident.ts` (`GET /votes`), `server/src/routes/admin.ts` (`GET /votes`)

**Interfaces:**
- Produces, in `server/src/voteTally.ts`:
  ```ts
  export type Choice = 'YES' | 'NO' | 'ABSTAIN';
  /** one home's ballot; share is the home's share per 1,000, null when the sheet has no row for it */
  export type Ballot = { choice: Choice; share: number | null };
  export type VoteTally = {
    tally: Record<Choice, number>;   // homes that voted each way
    totalVotes: number;              // homes that voted
    shares: Record<Choice, number>;  // those homes' shares, added up
    sharesVoted: number;
    totalShares: number | null;      // every home's share added up; null when the sheet cannot be read
    unweighted: number;              // homes that voted and have no share
  };
  export function tallyVote(ballots: Ballot[], totalShares: number | null): VoteTally;
  ```
- Produces, in `server/src/installments.ts`:
  ```ts
  /** every home's share of the building from the year's sheet; null when the sheet cannot be read */
  export function buildingShares(): { total: number; of(block: string, number: string): number | null } | null;
  ```
- Produces, on the wire: `GET /resident/votes` items gain `shares`, `sharesVoted`, `totalShares`, `myShare: number | null`; `GET /admin/votes` items gain `shares`, `sharesVoted`, `totalShares`, `unweighted`.

- [ ] **Step 1: Write the failing tests** in `server/src/voteTally.test.ts`:
  - `a home's vote weighs its share: two small homes do not outweigh one large home`: ballots YES 17, YES 17, NO 42 with total 1001 give `tally {YES:2, NO:1, ABSTAIN:0}`, `shares {YES:34, NO:42, ABSTAIN:0}`, `totalVotes 3`, `sharesVoted 76`, `totalShares 1001`, `unweighted 0`.
  - `no ballots: every figure is zero`.
  - `a home with no share is counted as a home and adds no weight`: YES 25, YES null gives `tally.YES 2`, `shares.YES 25`, `unweighted 1`.
  - `without the sheet the homes are still counted`: `tallyVote([{YES, null}], null)` gives `totalVotes 1`, `totalShares null`, `sharesVoted 0`, `unweighted 0` (nothing is called unweighted when no home has a weight).
  And in `server/src/installments.test.ts`, with `INSTALLMENTS_JSON_FILE` pointed at a made-up sheet written to a temp file before the module's first read:
  - `the building's shares: each home's share and the total`: `of('A', '3 A1')` is 25, `total` is the sum of the rows.
  - `a home is found whatever the spacing or case`: `of(' a ', '3  a1')` is 25.
  - `a home that is not in the sheet has no share`: `of('Z', '99')` is null.
- [ ] **Step 2: Run** `cd server && npm test`. Expected: FAIL, `voteTally` not found / `buildingShares` is not a function.
- [ ] **Step 3: Implement** `tallyVote` and `buildingShares` (reuse `isHome` and the sheet loader already in `installments.ts`; rows whose share is not a positive number count as no share).
- [ ] **Step 4: Use them in both routes.** One helper shared by the two routers (in `server/src/voteTally.ts` is not allowed: it stays pure; put it in `server/src/voteShares.ts`): `unitShares(): Promise<{ total: number | null; of(unitId: string): number | null }>` reads the units (`id`, `block`, `number`) and `buildingShares()`. Each route spreads `tallyVote(...)` into the item; the resident route adds `myShare`.
- [ ] **Step 5: Run** `cd server && npx tsc --noEmit && npm test`. Expected: PASS, all tests.
- [ ] **Step 6: Commit.**

### Task 2: Residents see weighted results

**Files:**
- Create: `web/src/portal/voteWords.ts`, `web/src/portal/voteWords.test.ts`
- Modify: `web/src/portal/api.ts` (`VoteSummary`, `AdminVote`), `web/src/portal/pages/Voting.tsx`, `web/src/styles/facade.css` only if the result line needs it

**Interfaces:**
- Consumes: the wire fields of Task 1.
- Produces, in `web/src/portal/voteWords.ts`:
  ```ts
  /** shares as a percentage of the whole building: '2.5%', '34%', '100%' */
  export function percentOfBuilding(shares: number, totalShares: number): string;
  /** how much of the building has voted, in a sentence */
  export function turnoutWords(homes: number, allHomes: number, sharesVoted: number, totalShares: number | null): string;
  /** what one home's vote counts for, or null when its share is not known */
  export function weightWords(myShare: number | null, totalShares: number | null): string | null;
  /** one answer's result: '33.9% of the building, 12 homes' */
  export function answerWords(homes: number, shares: number, totalShares: number | null): string;
  ```

- [ ] **Step 1: Write the failing tests** in `web/src/portal/voteWords.test.ts`:
  - `percentOfBuilding(25, 1001)` is `'2.5%'`; `(340, 1000)` is `'34%'`; `(1001, 1001)` is `'100%'`; `(0, 1001)` is `'0%'`.
  - `turnoutWords(12, 41, 314, 1001)` is `'12 of 41 homes have voted. Together they hold 31.4% of the building.'`; `(1, 41, 25, 1001)` starts `'1 of 41 homes has voted. It holds 2.5%'`; `(0, 41, 0, 1001)` is `'No home has voted yet.'`; `(12, 41, 0, null)` is `'12 of 41 homes have voted.'`; `(41, 41, 1001, 1001)` ends `'100% of the building.'`.
  - `weightWords(25, 1001)` is `'Your home’s vote counts for 2.5% of the building: its share is 25 of 1,000.'`; `(null, 1001)` and `(25, null)` are null.
  - `answerWords(12, 339, 1001)` is `'33.9% of the building, 12 homes'`; `(1, 25, 1001)` is `'2.5% of the building, 1 home'`; `(0, 0, 1001)` is `'No home'`; `(3, 0, null)` is `'3 homes'`.
- [ ] **Step 2: Run** `cd web && npm test`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** the four functions.
- [ ] **Step 4: Run** `cd web && npm test`. Expected: PASS.
- [ ] **Step 5: Voting page.** Under the three buttons, the hint becomes the weight sentence (when known) followed by "You will be asked to confirm before it is sent." The results title is `turnoutWords(...)`; each answer's bar is its share of the whole building (its share of the 41 homes when there are no weights) and its value is `answerWords(...)`. Update the file's opening comment.
- [ ] **Step 6: Run** `cd web && npx tsc -b && npm run lint && npm run build && npm test`, then the page gate on `/portal/voting` at 320, 360, 390 and 1280. Expected: no errors, no sideways scroll, no small text.
- [ ] **Step 7: Commit.**

### Task 3: Management sees weighted results

**Files:**
- Modify: `web/src/portal/admin/Votes.tsx`, `web/src/portal/admin/Profile.tsx`

**Interfaces:**
- Consumes: `AdminVote` with `shares`, `sharesVoted`, `totalShares`, `unweighted` (Task 2 adds the types); `percentOfBuilding`, `turnoutWords` from `web/src/portal/voteWords.ts`.

- [ ] **Step 1: Votes page.** The ring is the whole building: one arc per answer by its shares and the rest left as the ring's own track (a fourth segment with the track colour and the shares that have not voted). The centre gives the leading answer's percentage of the building and its word; "No votes" when none. The legend gives, per answer, the homes and the percentage of the building. The line under it is `turnoutWords(...)` after the closing date. When `unweighted > 0`: a note, "1 home that voted has no share in the charges sheet, so its vote adds no weight." Without weights (`totalShares` null): the ring and the legend count homes, as before.
- [ ] **Step 2: Profile page.** Remove the "Voting: One vote per residence" row.
- [ ] **Step 3: Run** `cd web && npx tsc -b && npm run lint && npm run build && npm test`, then look at `/admin/votes` on the local copy with ballots from homes with and without a share. Expected: figures match the resident page for the same proposal.
- [ ] **Step 4: Commit.**
