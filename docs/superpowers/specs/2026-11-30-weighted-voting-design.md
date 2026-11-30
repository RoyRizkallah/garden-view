# Weighted voting: design

30 November 2026

## Why

Roy, 30 November 2026: "not each house one vote, the vote weight will depend on the share", and
earlier the same day: "Each house has a percentage of voting depends on the size."

Until now the portal stored one ballot per home and counted ballots, so results read as if every
home weighed the same. In this building a home's say follows its share of the building.

## What changes

- A home's vote weighs its **share of the building**: the share per 1,000 already in the yearly
  charges sheet (`server/prisma/data/installments-2026.json`, 41 homes, shares 17 to 42, adding up
  to 1,001 because the sheet rounds). This is the figure residents already see on the Charges page
  as "Your share of the building: 25 of 1,000".
- Results are given as a **percentage of the whole building**: each answer's shares over all homes'
  shares, with the number of homes beside it. Residents and management see the same figures.
- Before voting, a resident is told what their home's vote counts for.
- Management is told when a home that voted has no share in the sheet.

## Not in this change

- No verdict (passed or not passed). The rule (which majority, of what) has not been given.
- No change to who can vote or how: still one ballot per home, final once sent.
- No change to the database.

## Must not happen

- A page that says or implies one vote per home.
- A percentage of the ballots cast shown as the result.

## Approaches

1. **Read the weights from the charges sheet when results are shown** (chosen). No database
   change; one source for a home's share, the one its charges already use. If the sheet is
   corrected, results follow the correction.
2. Store the weight on each ballot when it is cast. Results never move afterwards, but it needs a
   database change and a rule for ballots already cast, and a wrong share would stay wrong.
3. A separate table of voting weights. A second place to keep the same figure in step.

The first is the smallest and keeps one source of truth.

## Decisions

- **Denominator:** all homes' shares added up from the sheet (1,001), not a fixed 1,000, so the
  three answers and "not voted" always add up to the whole.
- **Percentages:** one decimal place, without a trailing ".0" (2.5%, 34%).
- **A home with no row in the sheet:** its ballot is kept and counted as a home; it adds no
  weight. Management's page says how many such homes voted. Not expected in production: all 41
  homes are in the sheet.
- **The sheet cannot be read:** results fall back to the number of homes, with no percentage.
- **The response keeps its old fields** (`tally`, `totalVotes`: homes) and gains the weighted ones,
  so a page loaded before a deploy keeps working.

## Left to the builder

Wording and layout on the two pages, within the portal's rules: phone first (320, 360, 390), text
at least 15px, plain words.
