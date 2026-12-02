# Due payments: design

2 December 2026. No figures and no names here: this repository is public.

## Why

Roy, 2 December 2026: "in the charges page add section due payment and say up that the charges will
be updated on a weekly basis", with management's balance sheets of that day ("these are what still
pending"). The sheets give, per apartment: operation and maintenance to date, fuel, the additional
fuel budget, and an advance for fuel 9/10.

## What changes

- **My charges** says at the top that the charges are updated every week, and when they last were.
- **Due payment** is the first thing on the page: the home's total, and what it is made of.
- **Home** shows the same amount on its main card.
- **Management** has a Due payments table on its Charges page: every home, the four amounts, the
  date they stand at, and the totals to check against the sheet. It can be typed in or pasted, and
  is published to residents in one go, every week, with no deploy.

## Decisions

- **The balances live in the database, never in the repository.** They are what each home owes; the
  repository is public and the figures change weekly.
- **Total due = maintenance + fuel + additional fuel**, the sum the sheets print as "Balance Due".
  The **advance for fuel 9/10** is outside that sum on the sheet, so it is shown on its own line and
  not added. Roy was told so and gave the go-ahead on it, 2 December 2026.
- **A home's balance is the one answer to "what is left".** Balances go further back than this year,
  so they need not equal this year's charges less the payments recorded. Where a balance is
  published the page does not also show the "left to pay", "paid" and "no payment is recorded"
  figures worked out from recorded payments; this year's charges stay as amounts, and the payments
  received stay listed when there are any.
- **Publishing replaces the whole list**, so no home is left showing an older date than the others.
- A home with no balance published sees the page as before, with the weekly note at the top.
- A list is published only when every amount of every home is written, with the date chosen each
  time, and only over the list it was made from. A paste is the whole list.
- A resident is only ever sent their own home's balance.

## Must not happen

- Two different amounts left to pay on one page.
- A balance, a name or a total in the repository, its tests or its documents.
- A row of a pasted list dropped in silence.
