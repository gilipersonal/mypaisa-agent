# Equally good on the iPhone, in a phone's browser and as the installed app

Arun, 30 Dec 2026: "You have to also take care of the fact that this has to be rendered **equally well on iPhone, mobile UI, and progressive web app**." Every design of this round is held to this list. Say in your report which lines you checked and which you could not.

1. Laptop 1440 wide; a phone's browser at 390 and at 320; the iPhone inside its own bars (402x874); and the installed web app: the page with no browser bars, so its top clears the notch and its foot clears the home bar (`env(safe-area-inset-*)`), and with the keyboard up. Light and dark each.
2. In 3D and in the flat drawing (`#flat`): the flat one is just as recognisable and as handsome, not a lesser page.
3. Readable with the screen at 25% brightness **while it moves**, not only at rest: text 4.5:1 and 3:1 dimmed; large figures 3:1 and 2.4:1; a line or an edge that carries meaning 3:1 and 1.8:1.
4. By finger, mouse, keyboard and screen reader. Targets of 44 px. Nothing that works only by dragging, and nothing that works only by hovering (his earlier app's charts answered only a mouse).
5. Reduce Motion (`#calm`): nothing travels, nothing is lost.
6. Smooth on a mid-range phone: 60 frames a second, an answer within 100 ms, the first picture within 2.5 s; draw only when something moves; at most twice the pixels; when frames come late the picture lowers its own quality by itself (pixels first, then shadows).
7. Amounts hidden, and a viewer's copy: no length, height, count or lit window may give an amount away.
8. Every picture is complete when the 3D file fails to load: the page never waits for it.
