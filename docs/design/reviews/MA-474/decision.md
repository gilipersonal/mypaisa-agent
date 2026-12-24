# MA-474: what a pension's provider forecasts

## The request

A second UK workplace pension came with facts the record has no place for. Arun, 23 Dec 2026, on MA-471: "Most of the
pensions will have a similar structure in UK. If something deviates, then adjust accordingly."

## What is there today

- A pension keeps no start date, and no last pay-in without a day.
- `projected_income` is worded "from <the age it opens>", so a forecast made for another age would be shown wrongly. Such a
  forecast is left off the record.

## The same in both

- **A fact shows only when it is on record.** A pension without them does not change.
- **The forecast is the provider's.** It names its own age, and is never in what we own, the graph or the yearly rate.
- **A last pay-in with no day** is shown and never counted as money paid in. One with a day is a payment, as now.
- **Hide amounts** covers the three amounts. The start date and the ages stay.

## The options

Artifact: https://claude.ai/artifact/3eG3cJXUm6wA8QaTfWqbcF (private, 24 Dec 2026, version 1798118025-cf4c, updated with the pick).
Host page: `options.html` in this folder. Boards: `build_boards.py` writes both from MA-473's picked "Two sides".

| Option | The idea | Best at | Gives up |
| --- | --- | --- | --- |
| **1a, recommended: Rows in Pension details** | All of it joins the list the page already has | Staying quiet: one more fact, with its age and whose estimate it is | The forecast does not stand out |
| 1b: A card of its own | The forecast has its own part, the pot and the income side by side | Seeing at a glance what the pension may come to | Room, and a big figure that is not money the household has |

Why 1a: it is the pattern picked in MA-471, and a forecast several times the pension's value should not compete with it.

## What the build would touch

New versions of `workplace_pension`, `sipp` and `nps` in `backend/src/mypaisa_agent/seed/kinds.json`, each keeping every
field it has and adding:

| Field | Type | Rule |
| --- | --- | --- |
| `started` | date | not after today: the write service refuses one that is |
| `last_paid` | money | only for a pay-in with no day; never read by `read_pension` |
| `forecast_age` | int | required before either forecast: the write service refuses one without it |
| `forecast_pot` | money | shown "At 67, the provider's estimate" |
| `forecast_income` | money | shown "From 67, the provider's estimate", " a year" |

Each is marked `editable`, so a pension already on record can be told them by a correction with its audit row. The page
puts no pencil on them, as it puts none on the charges.

`projected_income` stays for a forecast at the age the pension opens, so a pension on record keeps its row.
Then `wealth/pension_sheet.py` (`details_section`, and what a file gave), `docs/backend/pension-design.md` §1 and §3, and
the pension golden files. With 1a the web app draws the new rows with no change of its own; 1b adds a section to the sheet
and a component.

## The pick

**1a, Rows in Pension details.** Arun, 24 Dec 2026: "1a: Rows". Only 1a is built.
