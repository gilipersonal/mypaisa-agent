# MA-501 and MA-502: an asset's own page, and search on Assets and Debts

## The request

Arun, 29 Dec 2026: "I want you to work on the asset details page. Make it illustrative with motion graphics and animations like you did for the debt details page."

And the same evening: "There should be a search option for both assets, summary and debt summary page, so that I can search for a particular asset or asset type or debt type and drill down into it directly."

One round, two picks: how an asset's own page looks (MA-501), and how the search works (MA-502).

## What is there today

- **An asset's page** (MA-489): flat drawings on a white card. It is true and holds every fact, but Home, Assets, Debts and a debt's own page have since become one world of paper land and floating 3D islands (MA-496, MA-497), so pressing a house on its island opens a page from another world. `kit/capture.cjs` lifts it from the running app.
- **Search:** the app-wide palette (MA-353), which the two pages never mention, and a field inside a list two presses away. Neither page says it can be searched.

## The designs

Shown to Arun on 1 Jan 2027 with MA-503, MA-504 and MA-505, on one private Artifact: https://claude.ai/artifact/PUzQeQxNox1FSaFL9C23hP (version 1798807573-cc35; its page is `options.html`, written by `kit/options.py`; `kit/gather.cjs` lists and checks the files it needs). Recommended: **1b with MA-505's d2** for the pages, **2b** for the search. 

**The asset's own page (MA-501),** each on four made-up records (a home with a mortgage, a three-year deposit, an investment account, a savings account with one figure):

- **1a, The climb.** Paper land rises from the first day on record to today, its height the value; the thing you own stands on its 3D island over it, on a chain. A deposit's land goes on, pale, to the day it pays. The nearest to the debt page he liked.
- **1b, The island through time.** No graph: the island is the page. Turn it and the date turns; the house grows with each valuation, the tower gains a course each quarter.
- **1c, Cut open.** The island is cut like a cake; each layer is a part of the money, as thick as its amount, with its name and figure beside it.

**Search (MA-502),** each on Assets and on Debts as they are built:

- **2a, Ask the picture.** The field stands on the picture; as you type, what matches rises and the rest sinks into the mist.
- **2b, One place to look.** A field across the page opens a wall of coloured tiles, one for each type, with ways to narrow; typing turns it into results.

## The pick

Arun, 1 Jan 2027, asked "Shall I build the four designs I recommend?": "Build those four". That is **1b, The island through time** for an asset's own page (MA-501), and **2b, One place to look** for the search on Assets and on Debts (MA-502). With it came the first picture of every pair (MA-503), Home's **h1** (MA-504) and a debt's **d2** (MA-505).

Decided by the build where the design left it open, and told to Arun when it is shown:

- No graph comes first, as 1b draws it. The first build took the graphs off altogether; they came back on 2 Jan 2027, because Arun had picked them: a pension's (MA-471, 1a) and an investment account's curve (MA-459). For a pension and an investment account the graph stands under How it grew, below the island, with its ranges and its reading point; no other record's page has a graph.
- The round drew four records: a home, a deposit, an investment account and a savings account. The other eleven kinds were built from the picked design with no board of their own, and Arun was told so on 2 Jan 2027: a flat being built, a plot, a monthly income deposit (MIS), another deposit, a policy, a PPF, a matured certificate, shares, a monthly fund, a pension, and a record with one figure only.
- Choosing a record opens its own page, on both pages. Choosing a type brings its island to the front on Assets with its records, and on Debts that kind's loans together, listed. The field is there whenever there is a record.
- A rise or a fall on the page is a plain arrow with its figure, as the picked boards draw it. The lit badge (MA-492) stays on Home, on Assets and in its lists.
- The "Show all" lists on Assets and Debts stay beside the search.
- "Looked at lately" is a list of record ids on the device, dropped at sign-out and when someone signs in.
- A property says what it is (house, flat, villa or plot) in a new field of its record; until one is filled in, its name says it, then its country.

**Settled by the second app test, 2 Jan 2027, and on no board.** On a phone a small "Saved", "Waiting" or "Not sent" stands by the large figure after a correction, for the sheet that says it in full may be low. In another currency the page keeps its figures until the new ones are in. With amounts hidden the picture stands in one place, whatever the figures are.

**The search, settled by the same test.** Its panel stands over the tab bar and the keyboard, and where there is little room the page moves up so that the field is at its top; on a phone on its side its chips and its field share one line.
