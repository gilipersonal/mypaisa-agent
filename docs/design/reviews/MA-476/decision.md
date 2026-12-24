# MA-476: Investments has no page of its own

## The request

Arun, 24 Dec 2026: "For investments, I see there is an all investments tab. When I click on the investment details, I don't
think we need that details. I see the investments assets under assets, and then I should really go into the details like
other things like deposits, property, cash, etc. I don't need a investment separate investment detailing."

## The pick

**No page of all investments; each opens from Assets.** Arun, 24 Dec 2026, decided it himself, in the words above. There was no options round and no Artifact: an investment account keeps the page
picked for it in MA-459 (1a, the curve leads) and MA-473 (1a, Two sides), and nothing new is drawn.

## What goes

- The page of all investments (`/assets/investments`) and the "All investments" row that opened it on Assets.
- What only that page showed: the combined XIRR with its working in parts, the combined curve, and the accounts listed by
  owner with what went into them all.
- The read behind it, `GET /v1/investments`.

This supersedes only that page in MA-459, MA-462 and MA-473. Their records stay as they were written.

## What stays

- Each investment account's own page, at `/assets/<id>`: its curve, its returns, its own XIRR with its steps and its worked
  example, its payments and balances, what is inside it, its details and its files. It opens straight from Assets, like a
  deposit, a flat or cash, and its way back is Assets.
- On Assets: the Investments with their total, what they gained, their money trail and their list.
- Every figure. None changed.

## The old address

`/assets/investments` redirects (307) to `/assets/kind/investments`, which is Assets with the list of Investments open over
it, so a kept link still lands on them.
