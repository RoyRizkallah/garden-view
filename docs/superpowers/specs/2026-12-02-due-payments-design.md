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

- **The balances live in the database, never in plain in the repository.** They are what each home owes; the
  repository is public and the figures change weekly.
- **A list can ship with the code, sealed** (Roy, 2 December 2026: "you seed it automatically for
  all"): `prisma/data/balances.seed`, opened with the server's RESIDENTS_SEED_KEY when it starts and
  published once, never over a list of the same day or later. In plain it stays out of the repository.
- **Total due = maintenance + fuel + additional fuel**, the sum the sheets print as "Balance Due".
  The **advance for fuel 9/10** is outside that sum on the sheet, so it is shown on its own line and
  not added. Roy was told so and gave the go-ahead on it, 2 December 2026.
- **What was paid is worked out from what is left** (Roy, 2 December 2026: "you should know from what
  is rest"). Where a balance is published, paid = charged - left, for each of the year's charges:
  - Money pays the oldest charge first, so what is left of the maintenance is put on the latest
    installment, then on the one before. Additional fuel is its own charge.
  - What is left beyond the year's charges is never a negative payment. It is kept apart and named
    ("not part of the 2026 charges"), since the sheets do not say what it is for.
  - Fuel and its advance have no paid figure: no sheet gives what was charged for them.
  - Payments recorded one by one stay listed and change no figure until the next publication.
  - Management's payments board shows the same figures as the owners.
  - The sheet writes installments in whole dollars, which can miss the year's maintenance by one: the
    last installment is what the others leave of the year, so the lines add up to it and to the balance.
  - Only a balance of the same year as the charges tells what was paid. This takes the sheet's "to
    date" to hold the whole year's maintenance, both installments.
  - "Paid all" is always said of something: the year's installments and additional fuel.
- **Publishing replaces the whole list**, so no home is left showing an older date than the others.
- A home with no balance published sees the page as before, with the weekly note at the top.
- A list is published only when every amount of every home is written, with the date chosen each
  time, and only over the list it was made from. A paste is the whole list.
- A resident is only ever sent their own home's balance.

- **Where to transfer** (Roy, 3 December 2026: "put these wiring details to know where to transfer"):
  the building's account from the bank's letter, under "How to pay", each part with a Copy button and
  a "Where to transfer" button beside what is due. It is sealed (`prisma/data/bank-account.seed`) and
  given only to signed-in residents. An account whose IBAN does not check out is not shown.

## Must not happen

- A bank account in plain in the repository or in the public pages, or one with a wrong figure.

- Two different amounts left to pay on one page with nothing saying how they differ.
- A home told it has paid all of something while a dollar of it is left.
- A balance, a name or a total in the repository, its tests or its documents.
- A row of a pasted list dropped in silence.
