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
