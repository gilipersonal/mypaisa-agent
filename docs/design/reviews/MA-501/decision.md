# MA-501 and MA-502: an asset's own page, and search on Assets and Debts

## The request

Arun, 29 Dec 2026: "I want you to work on the asset details page. Make it illustrative with motion graphics and animations like you did for the debt details page."

And the same evening: "There should be a search option for both assets, summary and debt summary page, so that I can search for a particular asset or asset type or debt type and drill down into it directly."

One round, two picks: how an asset's own page looks (MA-501), and how the search works (MA-502).

## What is there today

- **An asset's page** (MA-489): flat drawings on a white card. It is true and holds every fact, but Home, Assets, Debts and a debt's own page have since become one world of paper land and floating 3D islands (MA-496, MA-497), so pressing a house on its island opens a page from another world. `kit/capture.cjs` lifts it from the running app.
- **Search:** the app-wide palette (MA-353), which the two pages never mention, and a field inside a list two presses away. Neither page says it can be searched.
