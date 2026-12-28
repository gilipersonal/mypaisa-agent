# What Arun added while the round was being drawn (28 Dec 2026)

"As with other screens, you have now the motion graphics and Claude motion skills, right? Use them as needed in the debt screen also. Make it
like real eye catching, like Monzo like a UI, colorful at the same time conforming to Apple's human interface guidelines. Use the best of all
worlds. You have all the best skills in the world for UX."

This is about your option as it stands, not a new one: keep your idea and take it further. Three things, in this order.

## 1. Lively the way Monzo is

- **Colour does the talking.** Large, saturated, flat fields right to a card's edge; a debt's card, row picture and pop-up all wear its kind's colour. White or navy
  type on it, set big. No beige card with a small coloured mark on it. The kinds' colours stay as the brief gives them.
- **Big friendly figures.** One figure leads each card, in the rounded face (`mp-num-l`, larger where there is room); the label sits close to it and says it plainly.
- **Things feel like objects.** Cards have weight: rounded, whole, clipped cleanly, with one flat shade under them; they lift when touched and go back where they were.
- **Plain, warm words.** "You'll be free of this in Sep 2027", never "maturity"; the calm of a friend, never a joke about money owed.
- **A nudge worth having.** What ends next, and what it frees each month, only where the record has it (`mortgage`'s events, `coming_up`). Never advice, never a projection.

## 2. Moving like a motion designer made it

Load `micro-interaction`, `svg-animation`, `animation-principles` or `accessible-animation` as you need them. Each page has:

- **One signature moment** as it arrives, up to 900 ms, that explains the picture: the thing builds in the order it is read, then stops. The figure counts with it and is readable throughout.
- **One moment you would show a friend:** the drag through the months. Every part answers the finger on the same frame; at each debt's end something small and definite happens once
  (a flag goes up, a chain drops, a ticket is stamped), its name and month said, and the total steps down with it. Let go and it settles; it never snaps back.
- **Continuity:** what you press becomes what opens. A row's own picture grows into its card's, and shrinks back into its row on close (`K.flip`). Nothing fades out here to fade in over there.
- **Follow through:** parts arrive in an order with weight (45 ms apart, eight at most), heavier things slower; a spring settles once, never wobbles.
- Still true: nothing loops; 60 frames a second; transform, opacity, clip-path and dash offset only; interrupted cleanly; `#calm` lands it all at once.

## 3. An app Apple would call well made

`kit/apple.md` holds the detail. What decides it here:

- **Hierarchy first:** in one glance, what is owed; in two, when it ends; the rest after. If your scene competes with the total, the total wins.
- Controls look like the system's own and are where a thumb expects them; 44 pt; pressed, focused and selected all show, by shape as well as colour.
- Text at the system's sizes, sentence case, aligned to one grid; nothing truncated that carries meaning; it holds when type grows.
- Liquid Glass only on the bars that float; drawings, cards and rows are solid.
- One movement a press, brief, choosable: it can always be skipped by tapping on. Motion never the only way a thing is said.
- Dark is designed, not inverted: the scene has its own night.

## What the two sources say themselves (read 28 Dec 2026)

- **Monzo** (monzo.com, "We've had a little makeover"; "How we built the new Home screen"; developer.apple.com, 28 Dec 2026): coral, deep navy and soft white lead, and a wide set of second
  colours brings the energy; its illustration has personality and movement and turns away from flat corporate geometry; parts of the interface are drawn larger than life to make a
  point; the jobs people came for sit first and everything else gives way; the team works from Apple's guidelines daily, so nobody learns a new interface.
- **Apple** (Human Interface Guidelines, Motion): movement has a purpose or is left out; brief and exact beats prominent; none is added to what is done often; it follows the finger and
  goes back the way it came; it can always be interrupted; it is never the only way a thing is said.
- **Together:** the personality goes into colour, drawing and one well-made moment, not into constant movement.
