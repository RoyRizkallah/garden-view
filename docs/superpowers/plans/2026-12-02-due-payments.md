# Due Payments Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Residents see what their home still owes, updated weekly by management without a deploy.

**Architecture:** A `Balance` row per unit. A pure server module shapes a row for the resident and validates a publication; the admin route replaces the whole list in one transaction. The resident Charges page and Home card read the home's balance from the existing `/resident/installments`.

**Tech Stack:** Express 5 + Prisma 7 + Postgres, React 19 + Vite; `node --test` on both sides.

**Spec:** `docs/superpowers/specs/2026-12-02-due-payments-design.md`

## Global Constraints

- No real balance, name or total in the repository, its tests or documents. Made-up homes only (block Z).
- Additive migration only.
- Total due = maintenance + fuel + additional fuel. The fuel advance is never added to it.
- Resident pages: phone first (320, 360, 390), text at least 15px, controls at least 48px with a word.
- Checks: server `npx tsc --noEmit && npm test`; web `npx tsc -b && npm run lint && npm run build && npm test`.

## Review Focus

- A home that owes nothing but has an advance: "$0" due, the advance still shown.
- A home with a balance and recorded payments: one amount left to pay on the page, not two.
- A home with a balance and no charges sheet row: the balance is still shown.
- Pasted amounts as a sheet writes them: "$1,234", "1,234.50", "-", empty; a row for an unknown home is named back.
- A publication with a home twice, an unknown home, a negative or non-number amount: refused, nothing changed.

### Task 1: Server

**Files:** create `server/src/balances.ts`, `server/src/balances.test.ts`, `server/prisma/migrations/20261202150000_balances/migration.sql`; modify `server/prisma/schema.prisma`, `server/src/routes/resident.ts`, `server/src/routes/admin.ts`.

**Interfaces (produces):**
```ts
export type BalanceRow = { maintenance: number; fuel: number; fuelAdditional: number; fuelAdvance: number; asOf: Date };
export type DueBalance = { asOf: string; lines: { id: 'maintenance' | 'fuel' | 'fuelAdditional'; label: string; amount: number }[]; total: number; advance: number };
export function dueBalance(row: BalanceRow): DueBalance;            // lines of $0 left out
export const publicationSchema;                                     // zod: { asOf: 'YYYY-MM-DD', balances: [{ unitId, maintenance, fuel, fuelAdditional, fuelAdvance }] }
export function publicationError(unitIds: string[], known: string[]): string | null; // twice, or unknown
```
Wire: `GET /resident/installments` gains `balance: DueBalance | null`. `GET /admin/balances` → `{ asOf, publishedBy, homes: [{ unitId, block, number, ownerName, balance: {...four amounts} | null }] }`. `PUT /admin/balances` takes a publication.

- [ ] Tests first (total, advance kept out, cents, $0 lines left out, the day; schema refusals; twice/unknown) → RED → implement → GREEN → routes → migrate the local database → check with curl → commit.

### Task 2: Resident pages

**Files:** modify `web/src/portal/facade/chargesCard.ts` (+ test), `web/src/portal/api.ts`, `web/src/portal/pages/Charges.tsx`, `web/src/portal/pages/Overview.tsx`, `web/src/styles/facade.css`.

**Interfaces:** `chargesCard(charges, statement, thisYear, balance: Balance | null = null)`, with `Balance = { asOf: string; total: number; advance: number }`.

- [ ] Tests first for the card (amount due, nothing due, an advance asked, balance without charges) → RED → GREEN → page → gate at 320, 360, 390, 1280 → commit.

### Task 3: Management's table

**Files:** create `web/src/portal/admin/BalancesBoard.tsx`, `web/src/portal/admin/balancePaste.ts` (+ test); modify `web/src/portal/admin/Charges.tsx`, `web/src/portal/api.ts`, admin styles.

**Interfaces:** `parseBalances(text: string, homes: { unitId: string; number: string }[]): { amounts: Map<string, Amounts>; problems: string[] }`, one home per line: apartment, maintenance, fuel, additional fuel, fuel advance, separated by tabs, semicolons or spaced columns.

- [ ] Tests first → RED → GREEN → table, totals, publish → publish made-up balances locally and read them back as a resident → commit.
