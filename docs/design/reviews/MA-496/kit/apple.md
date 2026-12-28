# What Apple's guidelines say that bears on this round (read at source, 27 Dec 2026)

- A drawing nobody has seen before is taught: animate each part once, in turn, as Apple introduces the Activity rings (HIG, Charting data).
- Nothing critical is behind a press; a small part gets a larger hit area; touching areas of colour are separated; bars and steps start at zero (HIG, Charts).
- A lit state changes its outline or weight as well as its tint, 3:1 against what is beside it (WCAG 2.2, 1.4.11).
- The most important row first; aligned; rows grow when type grows. Dense is fine, small is not: 17 pt text by default, 11 pt at the least (HIG, Layout, 9 Sep 2026; Typography). Our own floor is 13 px.
- Liquid Glass stays out of the content: drawings, rows and tags are solid (HIG, Materials).
- A tag always shows its word, and reads in greyscale (Differentiate Without Color). Pressable: 44 pt, 28 at the least.
- One brief movement a press, and it can be interrupted; none is added to something done often (HIG, Motion). Choose it by meaning (HIG, SF Symbols): bounce
  once for "that happened"; draw on for an arrow arriving; replace for ▲ turning into ▼; breathe, pulse and rotate are for work in progress, never for a settled figure.
- Colour is never the only sign: arrow, words, sign. One colour, one meaning (HIG, Color; WCAG 1.4.1).
- Only the figure that matters rolls (WWDC23, 10028), in fixed-width digits; under Reduce Motion it fades or simply stands. A screen reader hears the final figure once.
- The arrow shows direction and the words carry the judgement: "£1,200 less owed than last month". No subjective words ("soaring").
- No success buzz for a market move: notification haptics report a task's outcome (HIG, Playing haptics).
- New in 2026: Layout and Branding revised on 9 Sep (accent colour judiciously; brand colour belongs in the content); iOS 27 lets the owner set how clear Liquid Glass is;
  SF Symbols 8 needs iOS 27, so a symbol of its own needs a fallback on 26. Nothing new found for number transitions or Swift Charts.
