# MA-497: Home and Assets, in the world of the floating islands

## The request

Arun, 28 Dec 2026, on picking Debts: "Also, while this has been done, think of revolutionizing the home screen and asset screen also based on the concepts that you have used in the
[debt] screen. I like this concept. Aesthetically pleasing, surreal looks, and 3D motion graphics, animations. You have all the necessary skills. Use them to the best and make it really good. At
the same time, is to be accessible. Come up with the best design using all the best of your skills, UX, UI, and every other skills that you have."

And on the Debts pick, for the switch between the two looks: "For all screens, UI, mobile, dashboard, laptops, everything."

## What is wrong today

Lifted from the running web app with the made-up household (`kit/capture.cjs`, pictures in `kit/today/`):

| Page | Laptop | Phone's browser | What is wrong |
| --- | --- | --- | --- |
| Home | 1,864 px | 3,460 px | nine loans shown three times; a hole in the navy card; a ring, five bars and a list say one thing three ways |
| Assets | 2,030 px | 2,541 px | the five kinds listed twice; a hole of about 560 px at the left; the tags are hidden until a kind is opened |

## The options

Three ways to draw the islands' side, of which he picks one, and the Tickets side the switch turns it into. Each is two live pages, Home and Assets, on a laptop, in a phone's browser and on an
iPhone, light and dark. The page is drawn from the server's own documents (`kit/docs.py`, from `backend/tests/golden`), all names changed to the boards'.

- **2a, The archipelago.** Five great islands in one deep sky, one for each kind; what is owed is stones on chains far below.
- **2b, One living island.** The household is one island in real 3D that is turned by hand; on Assets it lifts apart into its quarters.
- **2c, The house in the sky.** A tall house cut open like a doll's house, a floor for each kind, moored to what is owed.
- **2d, Tickets in.** The other side of the switch: Home is a station hall, Assets the wallets of engraved tickets. Paired with whichever of the three he picks.

An asset's own page is not in this round: he picked it on 27 Dec (MA-489).

2b uses three.js r169 (MIT), taken from this Mac into `kit/vendor/`, which git ignores. If it is picked, adding it to the web app is part of what he approves.

## The pick, and what follows

Arun tried the four live on 28 Dec 2026 and chose no single one: "For home and assets, I need a **blend of 2A and 2B**." Then: "[Do] the designs carefully and make them aesthetically really beautiful. For iPhone, the sheets that come out from the bottom
are really cool. They should be implemented. The UI should be accessible and easily viewable. Use all your skills to better the UI and create a blend of 2A and 2B. I like the way how things can be moved around as a carousel. At the same time, the other aesthetics should be taken care of."

- 2c is not taken further. Nor is 2d, Tickets in: on 29 Dec 2026 Arun dropped the tickets of Debts ("Tickets doesn't look good"), and the switch between looks went with them.
- The blend is **3a, The turning islands** (`kit/blend.md`): 2a's five islands and their charm, in 2b's real 3D, on a ring that turns like a carousel; one rule for the hand (swipe for the next, press to go nearer, back to go away); sheets from the bottom on a phone.
- It is drawn for Arun's pick before any code. It uses three.js r169 (MIT), so adding it to the web app is part of what that pick would approve.
- Shown live at https://claude.ai/artifact/KNJWCFoHvQgHzevht35rsS (private), version 1798520142-6e61, 29 Dec 2026: "Home and Assets: the turning islands". It took the place of the four first drafts there; they stay in this folder and in the artifact's first version.
- **Picked: 3a, 29 Dec 2026.** Asked "Shall I build Home and Assets like this?", Arun said "Yes build it". It covers the boards, both pages in the web app, three.js, and the figures the server must send (`build-plan.md`); not the iPhone app's own screens, nor a merge. For the build: three.js r169 is loaded only with the 3D picture (165 KB compressed), with the same picture drawn flat where there is no 3D; the iPhone's tab bar has no Assets tab, so Assets is reached from Home; and the server must send each person's and each country's split across the five kinds, what is already paid of each loan, how far through its term each deposit is, and the sums of a filtered list.
- Known: at 320 px wide it is tight. Not tried on a real phone, in Safari or with a screen reader.
