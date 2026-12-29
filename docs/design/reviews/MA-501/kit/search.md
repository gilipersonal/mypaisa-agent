# Finding one asset or one debt (MA-502)

Two options are drawn at the same time by two designers; Arun then picks one. Make yours the best version of its own idea.

## What Arun asked (29 Dec 2026)

"There should be **a search option for both** [the] **assets summary and debt summary page**, so that I can **search for a particular asset or asset type or debt type and drill down into it directly.**"

Today the only ways are the app-wide ⌘K palette, which these pages never mention, and a "Search 87" field inside a list that is itself two presses away. On the two summary pages nothing says you can search.

## What you draw it on

The pages he has just had built, as they stand: **Assets**, The turning islands (`../MA-497/3a`, five islands on a ring; `kit/look/isle-*.png`) and **Debts**, The range and the islands (`../MA-496/1d`; `kit/look/debt-debts-*.png`). `python3 kit/build.py 2a` (or `2b`) builds both pages on `desk`, `phone` and `iphone` with your `2x.css` and `2x.js`, and `2x/<page>.css|js`, loaded after everything of theirs. Read `../MA-497/3a/assets.js`, `../MA-497/3a/world.js` (its head comment), `../MA-496/1d/debts.js`, `../MA-496/1d/sky.js` and `../MA-497/kit/sheet.js` first: you drive the picture through what they already offer
(go to a kind, go near to a record, dim, the front debt, `Sky.go`, `Sky.near`, `Ridge.go`), and you may wrap or take over one of their functions from your own file, but never edit theirs. If a page needs a hook that is not there, reach the same end from outside and name the hook in your report. The records are the pages' own (`K.data`, `K.all`). Move or replace what stands where your field must go.

## The rules

1. **One press to reach, on the page itself, on every device**, in the same place on Assets and Debts, and it looks like search: a field or a capsule with the glass and the words ("Find an asset", "Find a debt"), never a lone icon on a laptop. On a laptop `/` opens it too; ⌘K stays the app-wide palette. On an iPhone follow Apple's guidelines for search (`WebFetch` developer.apple.com, "Search fields" and "Searching", if you want them exactly): near the thumb, the keyboard comes up with it, Cancel leaves.
2. **Finds the way he thinks:** a name or a part of one; **a type** ("deposits", "pension", "car loan", and the words people use for one: "FD", "TD", "house", "cards"); who holds it ("Banyan"); whose it is; a country; a tag ("locked", "can sell"); a year or a month in which something ends or matures ("2027"). A slip of one letter still finds. More than one word narrows. Say, in a few words, why a result matched when its name does not show it ("Matures Mar 2027"). Order: types first, then records whose name starts with it, then the rest, larger first.
3. **Drill down directly.** A **type** goes to that type: its island or its debts, near, with the list of them. **A record opens its own page** (in the design: go near to it on the picture, its card up, and the button "Open" focused; and, on Debts, the pages that exist open). What was typed is still there on the way back.
4. **Before a letter is typed** it is already useful: every type with its picture and how many, and nothing that pretends to know him (no "suggested"). "Looked at lately" only as the last few he opened on this device.
5. **Results show enough to choose:** the picture of the thing, its name with the matched part marked by weight and not colour alone, its type, whose, its figure in the page's currency. With amounts hidden the figures are masked and typing an amount finds nothing. Searching by amount is not offered.
6. **Nothing found** says so with what was typed, offers to clear, the nearest type if there is one, and "Ask MyPaisa" (the chat). Never a dead end.
7. **1 to 200 records** (`#few`, `#many`, `#none` in the address on Debts; on Assets there are 87 records, and you try 200 and 4 by making your own index longer or shorter for `#many` and `#few`): with 5 or fewer the search stands back or goes, and you say which; long results scroll in their own sheet, never down the page.
8. The picture's own rules hold: `../MA-497/kit/blend.md` and `../MA-496/kit/blend.md`: one rule for the hand; a standing sheet and one over it, never a third; solid plates; at most five labels on the picture.
9. **Motion:** a letter's answer is on screen in the same frame; results reorder by moving, not blinking; nothing loops; a routine move 180 to 350 ms; one main moment up to 900 ms (the picture going to what was chosen). A new letter interrupts cleanly. 60 frames a second; transform and opacity.
10. **Easily viewable and for everyone:** phone text 16 px names, 14 px notes, 17 px figures; laptop 15 and 13; 44 px targets; text 4.5:1, and 3:1 at 25% brightness. A real combobox: `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`; arrows move, Enter opens, Esc clears and then closes, Tab is not trapped; the number found is said once typing rests; focus goes back to where it came from. `#calm` and `#flat` are whole. The search works with the picture gone.
11. Words: plain British English, no em dashes. Tokens only, no new hex. In js: `createElement` and `textContent`, never `innerHTML`; **never a regular expression made from what was typed**; no library, no network, never the text `</script`.

Write only the files your prompt names; never edit `kit/` or the other rounds' folders; no git writes; never open the owner's own app or ports 5173, 8443, 8787; never read `.local/`; leave nothing running.

Check: `ONLY=assets perl -e 'alarm shift; exec @ARGV' 280 node kit/check.cjs 2a 2a/steps-assets.json` (steps: `press`, `shot`, `wait`, `key`, `hover`, `contrast`, and `["type", "text"]`; `kit/check.cjs`'s head says how). Pictures land in `shots/2a/`: look at them with your own eyes, on three devices, light and dark, at rest, while typing and settled. Load the skill `impeccable:impeccable` (Operate mode) and `micro-interaction` if they help; these rules win.

`python3 kit/build.py 2a` also builds `2a-mortgage`, `2a-homeloan` and `2a-card`, the debts' own pages, so that `D.to(id)` opens a real page and its way back returns to your Debts. For an asset, the page is what the other half of this round is drawing: end at the record near on the picture, its card up, Open focused.

**Done means** both pages build, the check says `clean` for each, and you have looked at the pictures. Report (under 400 words): in two plain sentences what it is like to use; best at and gives up; how each of rule 2's ways is answered; what to press to show it off, in order, with selectors; what the server must send that it does not; `#many`, `#few`, hidden amounts, no 3D; what is not finished.
