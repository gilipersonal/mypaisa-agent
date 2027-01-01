// What is left of the round, as a Workflow script: one fresh designer for each option, all at once. Every option already runs; nobody draws it again.
// Put the worktree's full path in ROOT, then Workflow({ scriptPath: '<this file>' }).
export const meta = {
  name: 'finish-asset-page-and-search',
  description: 'Finish the five live designs of MA-501 and MA-502 with fresh eyes, one designer each, all at once',
  phases: [{ title: 'Finish', detail: 'try it, look at every picture, fix, write show.json' }],
}
const ROOT = '<the checkout>'
const DIR = ROOT + '/docs/design/reviews/MA-501'
const LEFT = {
  '1a': ['The climb', 'The account is the weakest: its tree is a plain brown ball on a wide bare island (1a/thing.js); give it the charm the home has. The home: the dark "still owed" block stands only at the last day and reads as a wall; say more plainly that what was owed before is not on record. On a phone the caption under the land meets the sheet. No report was written by its designer.'],
  '1b': ['The island through time', 'Pale bands cross the sky behind the words at the right on a laptop: give the words one quiet ground, no stripes. The plates "Yours" and "Owed on it" cover the house: set them clear of it. While it waits 1b.js calls K.flat() on every frame, each opening a WebGL context: use g.flat. At 320 px the island is tiny. g.at("in") means the part; a number means the stop. No report was written by the designer of its pages.'],
  '1c': ['Cut open', 'Nothing is known broken. The deposit: the outlined seams overlap the topsoil, and three quarters of interest are a thin line beside the principal: make them easy to see and press without untrue heights. Hidden amounts: parts and years can still be counted. The picture leaves much empty sky at the right under the card on a laptop. Frame times need measuring on a quiet machine. flat What if is untried.'],
  '2a': ['Ask the picture', 'Its designer had just found three faults, not fixed: on a tablet the ring’s plates run into the picker; on Debts a plate can slip under the sheet on small phones; hiding amounts while the search is open was not proved. Result rows wear a flat small mark where 2b shows the real thing: use the 3D picture. Check that every way in kit/search.md rule 2 finds what it should, on both pages.'],
  '2b': ['One place to look', 'On a laptop the open panel leaves an empty strip under the chips and under the best answer: let it end where its content ends. On a phone the field stands at the top of a tall sheet: check it against Apple’s guidelines and the thumb. Debts was still being checked: go through all of kit/search.md on it.'],
}
const own = (o) => `${o}.css, ${o}.js, ${o}/*`
const finish = (o) => {
  const search = o[0] === '2'
  return `You are one of five designers working at the same time in the git checkout ${ROOT}. Always \`cd ${DIR}\` first; every path is from there. No git writes. Read ${search ? 'kit/search.md' : 'kit/brief.md'} whole first, then kit/apple.md${search ? '' : ' and ../MA-496/kit/steer.md'}, kit/lanes.md (what the designers said and where each stopped) and every picture in kit/look/.

**You finish option ${o}, ${LEFT[o][0]}.** It exists and runs, and its check says clean. **Do not start it again and do not throw away its drawing:** read its code, then make it finished. You own ${own(o)} and nothing else.

What is known to be left: ${LEFT[o][1]}

1. Build it (python3 kit/build.py ${o}), run its steps, and look at EVERY page on every device with your own eyes, light and dark, at rest, mid-move and settled, and at #calm, #flat, and amounts hidden. Compare with the best of kit/look/: is it as beautiful, as finished, as clear? Join what does not join.
2. Try it as Arun would: what does he press first, what happens, can he get back? Is the figure the largest thing and readable from the first frame? Is anything untrue to ${search ? 'the records' : 'kit/records.json'}? Any instruction he must read to use it?
3. Fix in batches, biggest first: beauty and clarity before small faults. Then the check must say clean for each page. No more than five looks.
4. Write ${o}/show.json for the page he picks from: { "name": "...", "line": "one plain sentence, what it is", "best": "...", "gives": "...", "pages": { "<page>": { "try": ["three to five short plain lines: press this, see that"] } } }, pages ${search ? 'assets and debts' : 'home, deposit, account, savings'}. Plain words, no jargon, no em dashes.
Your scripts will be read by CodeQL when this is merged: no innerHTML from data, no .replace that strips tags or takes only the first match, no regular expression made from input, no TABLE[key](...) call.
Report (under 400 words): what you changed; what it is like now in two plain sentences; heights on the laptop; the strongest and the weakest page, honestly; what the real build needs from the server; anything not finished or not verified.`
}
const done = await parallel(Object.keys(LEFT).map((o) => () => agent(finish(o), { label: 'finish ' + o, phase: 'Finish' })))
return Object.keys(LEFT).map((o, i) => ({ option: o, report: done[i] }))
