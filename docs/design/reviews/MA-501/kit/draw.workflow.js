// The prompts the designers were given on 29 Dec 2026, as a Workflow script. Kept so that a new session can start the lanes that are left (kit/lanes.md).
export const meta = {
  name: 'asset-page-and-search-designs',
  description: 'Draw three live designs of an asset page (MA-501) and two of search on Assets and Debts (MA-502), then finish each with fresh eyes',
  phases: [
    { title: 'Draw', detail: 'one lane per part of each option, all at once' },
    { title: 'Finish', detail: 'a fresh designer joins, tries, looks at and finishes each option' },
  ],
}
const ROOT = '<the checkout>' // put the worktree's full path here before running it
const DIR = ROOT + '/docs/design/reviews/MA-501'
const BASE = `You are one designer of several working at the same time in the git checkout ${ROOT}. Always \`cd ${DIR}\` first: every path below is from there (../MA-496 and ../MA-497 are its neighbours). Write nothing outside the files named as yours. No git writes. `
const PAGE = BASE + 'Read kit/brief.md whole first, then kit/apple.md and ../MA-496/kit/steer.md, then look at every picture in kit/look/ with the Read tool. '
const FIND = BASE + 'Read kit/search.md whole first, then kit/apple.md, then look at every picture in kit/look/ with the Read tool. '

const facts = agent(PAGE + `
You are the lane that writes **Facts**, the facts round the picture, for all three options: kit/facts.js and kit/facts.css (this once you do own these two files in kit/, and kit/facts-steps.json). Its contract is in kit/brief.md, "The facts round the picture". Three designers are waiting for it: FIRST, within your first minutes, write a working kit/facts.js with the whole contract answering for all fifteen records (plain nodes are fine), and only then make it beautiful. Never change a name in the contract; adding one is fine.
- It runs after ../MA-496/1d.js (window.D) and ../MA-497/kit/sheet.js and uses them: D's words, amounts, hiding, chips, stats, events, details, pencils, pop-ups. Its look is the debt page's lower half (../MA-496/1d/mortgage.js and .css, 1d.css; pictures kit/look/debt-laptop-1440-the-mortgage-*.png): the full-colour strip of facts, Events, Key details, files.
- It is an adapter: kit/records.json holds fifteen kinds of record in slightly different forms (values, quarters, payouts, premiums, and for account and pension the app's own document in .app with curve, returns, ledger, inside). Read ../MA-489/all/brief.md, ../MA-489/all/records.py and the app's code in web/src/lib/components/records/ for what each means. F.story must be right for every one of them: stops true, parts from the ground up (a home: what is owed on it as the dark ground part, then what is yours; a deposit: what was put in, then the interest of each quarter; an account or a pension: money in, then growth, only where the record allows it; one figure: one part), shape 'dated', 'fixed' or 'one'.
- Lose no fact that today's page has: compare with ../MA-489/all/frame.js and the app's document. The working of the yearly return opens over the page (../../app-v1 and web/src/lib/components have today's; keep its content: payments in, out, the value now, the rate that makes them meet). Payments: a few rows, the rest in the pop-up that scrolls, by year.
- To see it, make your own trial page: zf.css, zf.js, zf/<page>.html and zf/parts.json (option name 'zf'; build with python3 kit/build.py zf, check with ONLY=home,deposit,account,savings node kit/check.cjs zf kit/facts-steps.json). Delete the zf files and views/zf-*, shots/zf when you are done.
Report (under 300 words): the final contract if you added to it, anything a record could not answer, sizes, what is not verified.`, { label: 'facts', phase: 'Draw' })

const A = () => agent(PAGE + `
**Your option is 1a, The climb.** It is the debt page's own idea turned the other way up: a debt's mountain falls to the sea; **an asset's land rises to today**, and the thing you own stands on its island over the top. You own 1a.css, 1a.js, 1a/* and nothing else.
- **The land** is cut paper, the true graph: from the first day on record at the left to today at the right, its height at a date the value, from zero, its sheets the parts (F.story.parts: for a home the dark sheet is what is still owed on it and the coloured one what is yours; for a deposit what was put in and the interest on top; for the account the money put in and what it grew). Between two dated values nothing is known: the paper goes there in one straight fold or a step, and says so. Start from ../MA-496/1d/ridge.js: use it as it is, or copy it into 1a/ and change it for a land that rises.
- **The thing** is that record's own thing from the Assets islands (../MA-497/3a's models called with one record; for homes also Models.debt), large, on its own island in the sky over the high ground at the right, live 3D, chained by a light chain to the day it is worth what it says. It must be beautiful, bigger and closer than on the debt page.
- **The walker** with the lantern goes along the land under your finger or by the buttons, date by date; the card tells that date (value, what was paid in or owed, what it had grown). Flags stand where something happened. "Next" (a swipe of the sky, the arrows) goes to the next stop.
- **Where the record's own terms fix what comes** (the deposit), the land goes on past today as pale, uncut paper with a dashed edge, up to the last day, where the island is moored; walking there frees it: "Yours on 5 Feb 2029, ₹3,09,680". For the account and the home the land ends at today, at a sea or a cliff of sky: nothing is claimed after it.
- **savings has one figure**: no graph can be drawn, so none is. The island floats on calm water at the height of its share of all the cash (the record has that: context), the other accounts as three quiet islands behind if that helps, a low sun, the one date said plainly ("On 16 Apr 2026, 8 months ago"), and the one useful act: Update.
- The one moment to show a friend: arriving, the island comes down from the middle to its place while the land unfolds under it left to right and the figure climbs with it.`, { label: '1a the climb', phase: 'Draw' })

const B1 = () => agent(PAGE + `
**You draw the 3D of option 1b, The island through time.** There is no paper graph in 1b: the thing itself, on its own island, large, IS the page, and it changes, truly, with the date. Another designer builds the pages round it at the same time; the contract between you is this. You own 1b/grow.js, 1b/flat.js, 1b/grow-*.json and nothing else.
The idea: **the island's rim is a dial of dates.** Turn the island with a finger and time turns with it: the first day at one side, today at the front when you arrive, and, only where the record's terms fix them, the days to come. At each stop a small, true object stands on the rim (a surveyor's stake for a valuation, a signpost for the day it was bought, a milestone stone for a quarter's interest, one marker a year for the account's 43 payments), and the thing in the middle is what it was that day.
What changes, by kind, always in true proportion to a figure in the record: home, a house on its plot that is larger by its value at each valuation (its volume the value; the part still owed a darker storey or footing of the same house, from the ground up), with the garden and trees of its age; deposit, a lock-tower or stack that gains one course each quarter, the courses to come standing as pale outlines up to the last day, when its gate opens; account, an orchard or terraced garden whose trees' size are its four holdings and whose ground is the money put in, year by year; savings, one still pool with its boat or jar, one mark on its bank, nothing turning but the light. Begin from ../MA-497/3a (stuff.js light and materials, land.js, kept.js, grown.js: the thing must be recognisably the one from the Assets islands) and go closer and finer: this is seen at 500 px, not 60. Matt, faceted, warm light, soft shadow, a night of its own with lit windows. Under 30,000 triangles; draws only when something moves; 60 frames a second.
\`\`\`
var g = Grow({ host, record: K.data, story: F.story, night, calm })     fills the host; transparent ground (the page draws the sky)
g.stops [{ id, say, m, done }]  g.go(stop id | position between stops, ms) -> promise   g.here
g.turn(+1|-1) to the next stop   g.near(part id | null, ms) goes nearer to a part (g.parts [{ id, say, tone }])   g.look(angle, ms)
g.at(id) -> { x, y, front } px in the host, for a label   g.foot() { x, y, r }   g.fit({ top, right, bottom, left })  g.night(on)  g.hide(on)  g.light(ids|null)  g.arrive(ms) -> promise  g.free()
g.on('move'|'stop'|'part'|'frame', f)     move: { pos, from, to, t } on every frame of a turn
\`\`\`
Drag sideways turns it one to one, throws with its speed, settles on a stop with one soft spring (touch-action pan-y; under 8 px is a press). Hidden amounts: one size, no courses counted. With no 3D (#flat) 1b/flat.js draws the same island and rim as a handsome layered svg with the same contract. First write a rough grow.js that honours the whole contract so the page's designer can work with it, then make it beautiful, home first. Picture it with EXTRA=MA-501/1b/grow.js node kit/model.cjs if you expose a Models.<name>, or on the option's page (python3 kit/build.py 1b). Report (under 300 words): what each kind shows and which figure each length is; triangles; frame times; what the other eleven kinds would be; anything unfinished.`, { label: '1b island (3D)', phase: 'Draw' })

const B2 = () => agent(PAGE + `
**You build the pages of option 1b, The island through time.** There is no paper graph in 1b: the thing itself, on its own island, large, IS the page, and it changes, truly, with the date. Another designer models the island at the same time (1b/grow.js, 1b/flat.js, not yours); you own 1b.css, 1b.js, 1b/*.html, 1b/parts.json, 1b/home.*, 1b/deposit.*, 1b/account.*, 1b/savings.*, 1b/stub.js, 1b/steps-*.json. The contract between you:
\`\`\`
var g = Grow({ host, record: K.data, story: F.story, night, calm })     fills the host; transparent ground (you draw the sky)
g.stops [{ id, say, m, done }]  g.go(stop id | position, ms) -> promise   g.here
g.turn(+1|-1) to the next stop   g.near(part id | null, ms)  (g.parts [{ id, say, tone }])   g.look(angle, ms)
g.at(id) -> { x, y, front } px in the host, for a label   g.foot() { x, y, r }   g.fit({ top, right, bottom, left })  g.night(on)  g.hide(on)  g.light(ids|null)  g.arrive(ms) -> promise  g.free()
g.on('move'|'stop'|'part'|'frame', f)
\`\`\`
Write 1b/stub.js that stands in for Grow until the real file is there (it steps aside by itself), so you never wait.
The idea: **the island's rim is a dial of dates; turn the island with a finger and time turns with it.** The scene is the whole first screen: a big sky whose hour and season are the date's (early light on the first day, noon today, gold for days still to come; a designed night), the island large in the middle, slightly left on a laptop. The figure is huge and lives IN the sky, behind or beside the thing, rolling as time turns, always on a quiet ground and never crossed by the drawing. Round it, only what belongs to the date in front: its name, its one sentence, two or three pairs. A slim ruler of dates under the island is the same dial as a slider, with ticks for what happened. **Turning to a side tells one thing**; a press on a part (the darker storey: what is owed; a tree: a holding) goes nearer and tells that part. Under the scene, or in the standing sheet on a phone, the facts (F.strip, F.events, F.history, F.inside, F.returns, F.whatif, F.details, F.files), laid out so that nothing is said twice and nothing is blank. savings: one date, so no dial and no ruler: the still island, its share of all the cash, and the one date said plainly with Update.
The one moment to show a friend: turning a deposit on past today, each course setting itself on the tower with its date and amount, until the last day, when it opens.`, { label: '1b pages', phase: 'Draw' })

const C1 = () => agent(PAGE + `
**You draw the 3D of option 1c, Cut open.** The asset is a piece of land and the page cuts it open like a cake, so that you see what its money is made of. Another designer builds the pages round it at the same time; the contract between you is this. You own 1c/cut.js, 1c/flat.js, 1c/cut-*.json and nothing else.
The idea: the record's thing (its thing from the Assets islands) stands on top of a block of ground; the front quarter of the block is cut away, or the block opens in two halves, and **the layers in the cut are the money, bottom to top, each as thick as its figure, from zero, on one scale**: home, what is still owed (dark rock at the bottom), what was yours when it was bought, then what each valuation added; deposit, what was put in, then a thin bright seam for each quarter's interest, and above it, only outlined, the seams still to come up to the last day; account, the money put in, year by year, and the growth on top; savings, one calm layer of water with a clear surface. A layer can be **lifted out** like a drawer or a slice, showing its top face; the thing on top rises with it and comes down again. Rock, soil, roots, water, seams of colour: geological and a little surreal, matt and faceted, beautiful at 500 px, in 3a's light (../MA-497/3a/stuff.js, land.js for the ground, kept.js, grown.js, ../MA-496/1d/things.js for the things), with a night of its own where the seams glow softly. Under 30,000 triangles; draws only when something moves; 60 frames a second.
\`\`\`
var c = Cut({ host, record: K.data, story: F.story, night, calm })     fills the host; transparent ground (the page draws the sky)
c.layers [{ id, say, tone, v, from, to, m, done, owed }]   c.open(ms) c.close(ms)   c.lift(layer id | null, ms) -> promise   c.lifted
c.group('parts'|'years'|'all', ms)  how finely it is cut    c.look(angle, ms)   c.near(id | null, ms)
c.at(id) -> { x, y, top, bottom, side } px in the host, for a label or a bracket   c.scale(v) px of height for an amount   c.fit({ top, right, bottom, left })  c.night(on)  c.hide(on)  c.light(ids|null)  c.arrive(ms) -> promise  c.free()
c.on('layer'|'move'|'frame', f)
\`\`\`
Drag up and down through the cut goes layer by layer (where the page would scroll, on a phone, use a sideways turn and presses instead; touch-action pan-y; under 8 px is a press); drag sideways turns it a little each way. Hidden amounts: every layer the same thickness and no count. With no 3D (#flat) 1c/flat.js draws the same cut as a handsome layered svg with the same contract. First write a rough cut.js that honours the whole contract so the page's designer can work with it, then make it beautiful, home first. Picture it on the option's page (python3 kit/build.py 1c) or through kit/model.cjs. Report (under 300 words): what each kind shows and which figure each length is; triangles; frame times; what the other eleven kinds would be; anything unfinished.`, { label: '1c cut (3D)', phase: 'Draw' })

const C2 = () => agent(PAGE + `
**You build the pages of option 1c, Cut open.** The asset is a piece of land and the page cuts it open like a cake, so that you see what its money is made of. Another designer models the cut at the same time (1c/cut.js, 1c/flat.js, not yours); you own 1c.css, 1c.js, 1c/*.html, 1c/parts.json, 1c/home.*, 1c/deposit.*, 1c/account.*, 1c/savings.*, 1c/stub.js, 1c/steps-*.json. The contract between you:
\`\`\`
var c = Cut({ host, record: K.data, story: F.story, night, calm })     fills the host; transparent ground (you draw the sky)
c.layers [{ id, say, tone, v, from, to, m, done, owed }]   c.open(ms) c.close(ms)   c.lift(layer id | null, ms) -> promise   c.lifted
c.group('parts'|'years'|'all', ms)   c.look(angle, ms)   c.near(id | null, ms)
c.at(id) -> { x, y, top, bottom, side } px in the host, for a label or a bracket   c.scale(v)   c.fit({ top, right, bottom, left })  c.night(on)  c.hide(on)  c.light(ids|null)  c.arrive(ms) -> promise  c.free()
c.on('layer'|'move'|'frame', f)
\`\`\`
Write 1c/stub.js that stands in for Cut until the real file is there (it steps aside by itself), so you never wait.
The idea: a sky, the block of ground with the thing on it, cut open to show its layers; **the facts sit beside the layer they belong to**, joined to it by a bracket as tall as the layer: at the top the value, then each layer's name, amount and date in its own colour, on solid plates, like the notes on a fine cutaway drawing (at most five at once; the rest when you go nearer). Press a layer, or go through them with a finger, the arrows or the slider: it slides out, everything else stands back, and its story is told (what it is, when, how much, what share). "By parts" and "by year" cut it more or less finely. What if moves the top layer's thickness live. Under the scene, or in the standing sheet on a phone, the facts (F.strip, F.events, F.history, F.inside, F.returns, F.whatif, F.details, F.files), laid out so that nothing is said twice and nothing is blank. savings: one layer, so nothing to cut finely: the calm water, its share of all the cash beside the other accounts, and the one date said plainly with Update.
The one moment to show a friend: arriving, the whole island is closed, then the front swings open and the layers settle one after another from the ground up while the figure adds itself up with them.`, { label: '1c pages', phase: 'Draw' })

const S1 = () => agent(FIND + `
**Your option is 2a, Ask the picture.** The search lives in the picture and the picture answers. You own 2a.css, 2a.js, 2a/* and nothing else.
A glass capsule stands at the top of the picture on a laptop ("Find an asset", with the "/" key shown) and just above the tab bar at the thumb on a phone. A press opens it where it stands; the picture stays in view and quietens. **With each letter the world itself changes:** on Assets the islands that hold a match come forward and rise, their matching things lit and named, the others sink back into the mist with their count at 0; on Debts the matching loans' islands rise on their chains and their sheets of paper brighten, the rest stand back. The number that match and what they come to are said (only where the page's own figures give that sum). Under the capsule a short list of the best answers, types first; on a phone it is the standing sheet that fills with them, above the keyboard. Before a letter is typed, the islands or the kinds of debt themselves are the choices, with their counts. Choosing a type turns the ring to that island and goes near; choosing a record flies to that very thing and brings its card up with Open focused. Clearing lets everything come back.
The one moment to show a friend: typing "2027" and seeing exactly the things that end that year rise out of the mist.`, { label: '2a ask the picture', phase: 'Draw' })

const S2 = () => agent(FIND + `
**Your option is 2b, One place to look.** The search is a place of its own that opens over the page, the same on Assets and Debts and quick as thought; the picture is where it takes you. You own 2b.css, 2b.js, 2b/* and nothing else.
In each page's head, in the same place, a wide field "Find an asset, a type, a bank, a year" on a laptop; on a phone a full-width field at the top of the standing sheet, near the thumb. It opens a tall sheet from the bottom on a phone and a panel over the picture on a laptop. **Before a letter is typed: a wall of full-colour tiles, one for each type** (Property, Deposits, Pensions, Investments, Cash; or Mortgage, Home loans, Car loans and so on), each with its own small 3D picture, its count and its total, then quick ways in as chips that come from the records themselves (matures this year, locked, can be sold, UK, India, each person, each bank), and the last few looked at on this device. **Typing** turns the tiles into results that slide to their places: the best answer large, with its picture, figure and two facts, then the rest grouped by type, compact rows with picture, name, whose, figure; chips above narrow what is found (type, whose, country, when it ends) and show counts, never a zero. A chosen type opens to its records in the same sheet, with a sort (largest, soonest, name) and "See it on the picture"; a chosen record's picture grows from its row into the big island as the sheet drops away.
The one moment to show a friend: pressing a result and watching its little picture fly out of the list and become the island.`, { label: '2b one place', phase: 'Draw' })

const finish = (opt, idea, own, search) => (search ? FIND : PAGE) + `
**You finish option ${opt}, ${idea}.** Other designers have just drawn it (their reports are below: claims, not proof). You did not draw it, so you see it fresh. You now own all its files: ${own}. Kit files stay as they are.
1. Build it, run its checks, and look at EVERY page at every device with your own eyes, light and dark, at rest, mid-move and settled, and at #calm, #flat, and amounts hidden. Compare each with the best of kit/look/: is it as beautiful, as finished, as clear? Join what does not join (a stand-in still in use, a hook not called, an empty box, two scales, labels that collide or cover the thing, text cut off, a hole in the page, something said twice).
2. Try it as Arun would: what is the first thing he presses, what happens, can he get back? Is the figure the largest thing and readable from the first frame? Is anything on it untrue to kit/records.json? Any instruction he must read to use it?
3. Fix everything in batches, biggest first: beauty and clarity before small faults. Then the check must say clean for each page. No more than five looks.
4. Write ${opt}/show.json for the page he will pick from: { "name": "...", "line": "one plain sentence, what it is", "best": "...", "gives": "...", "pages": { "<page>": { "try": ["three to five short plain lines: press this, see that"] } } }. Plain words, no jargon, no em dashes.
Report (under 400 words): what you changed; what it is like now in two plain sentences; heights on the laptop${search ? '' : ' and blank blocks'}; which pages are strongest and weakest, honestly; what the real build needs from the server; anything not finished or not verified.

The designers' reports:
`
const own = (o) => `${o}.css, ${o}.js, ${o}/*`
const option = async (opt, idea, lanes, search) => {
  const drawn = await parallel(lanes)
  const f = search ? null : await facts.catch(() => null)
  const said = drawn.map((d, i) => `--- lane ${i + 1}\n${d || '(this lane ended without a report: check its files)'}`).join('\n') + (f ? `\n--- the Facts lane (kit/facts.js)\n${f}` : '')
  log(`${opt} is drawn; a fresh designer finishes it`)
  const done = await agent(finish(opt, idea, own(opt), search) + said, { label: `finish ${opt}`, phase: 'Finish' })
  return { opt, idea, drawn, done }
}
const all = await parallel([
  () => option('1a', 'The climb', [A]),
  () => option('1b', 'The island through time', [B1, B2]),
  () => option('1c', 'Cut open', [C1, C2]),
  () => option('2a', 'Ask the picture', [S1], true),
  () => option('2b', 'One place to look', [S2], true),
])
return { facts: await facts.catch((e) => String(e)), all }