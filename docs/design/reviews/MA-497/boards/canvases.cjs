// MA-497: the canvases of the two boards, their captions (the boards' names) and the words beside them.
//   node canvases.cjs      prints every caption, in order
const cap = (t) => t[0].toUpperCase() + t.slice(1), at = (page, press = [], more) => ({ page, press, ...more });
/* a sheet's body stands with this at its top */
const top = (what) => ({ scroll: what });
const HALF = '[data-h=half]', FULL = '[data-h=full]';

/* ---- the moments: the page, what is pressed to get there on a laptop (desk) and on a phone (hand). [what, key, times] is a key. A page is taken with Reduce Motion
   on, so that it stands still at once; `live` ones are taken without it, since a page behind a sheet settles back only then ---- */
const both = (page, desk, hand, more) => ({ desk: at(page, desk, more), hand: at(page, hand || desk, more) });
const M = {
	today: both('home', []),
	far: both('home', [['[data-sun]', 'PageUp', 9]]),
	clear: both('home', [['[data-sun]', 'End']]),
	front: both('home', ['[data-kind=pensions]'], [HALF, '[data-kind=pensions]']),
	loan: both('home', ['[data-loans]', '[data-loan=mortgage]'], [HALF, '[data-loans]', '[data-loan=mortgage]'], { live: true }),
	payouts: { desk: at('home', ['[data-boat="2027-05-25"]']), hand: at('home', [FULL, '[data-boat="2027-05-25"]'], top('.h-pay')) },
	every: both('home', ['[data-allpay]', '[data-payout=fixed_deposit_3]'], [HALF, '[data-allpay]', '[data-payout=fixed_deposit_3]'], { live: true }),
	whose: both('home', ['[data-view="member:mashu"]'], [FULL, '[data-view="member:mashu"]']),
	hide: both('home', ['hide']), nothing: both('home', [], null, { house: 'clear' }), none: both('home', [], null, { house: 'empty' }),
	flat: both('home', [], null, { flat: true }), wait: both('home', [], null, { wait: true }),

	opens: both('assets', []),
	turning: both('assets', ['[data-kind=investments]'], null, { turning: 270, live: true }),
	near: both('assets', ['[data-kind=deposits]'], ['[data-kind=deposits]', HALF]),
	record: both('assets', ['[data-row=home]'], [HALF, '[data-row=home]']),
	list: both('assets', ['[data-kind=investments]', '[data-all]'], ['[data-kind=investments]', FULL]),
	tag: both('assets', ['[data-soon=fixed]'], ['[data-soon=fixed]', HALF]),
	trail: { desk: at('assets', ['[data-seg=deposits]', '[data-layer=in]']), hand: at('assets', ['[data-kind=deposits]', FULL, '[data-more=cut]', '[data-layer=in]'], { live: true }) },
	member: both('assets', ['[data-f=Akash]'], [HALF, '[data-f=Akash]']),
	day: both('assets', ['[data-kind=deposits]', '[data-row=saver]'], ['[data-kind=deposits]', HALF, '[data-row=saver]']),
	due: both('assets', [], [FULL, '[data-more=due]'], { live: true }),
	hidden: both('assets', ['hide']), few: both('assets', [], [HALF], { house: 'few' }), bare: both('assets', [], null, { house: 'empty' }),
	drawn: both('assets', [], null, { flat: true }), reading: both('assets', [], null, { wait: true })
};

/* ---- one canvas ---- */
const WHERE = { desk: 'Laptop 1440', phone: 'Phone 390', iphone: 'iPhone' }, SHORT = { desk: 'l', phone: 'p', iphone: 'i' };
let n = 0;
const one = (moment, device, name, theme, more) => ({ fid: `t-${SHORT[device]}-${moment}-${theme}`, moment, m: M[moment][device === 'desk' ? 'desk' : 'hand'], device, theme, cap: `${++n} · ${WHERE[device]} · ${name} · ${cap(theme)}`, ...more });
/* day and night of one moment share a number */
const pair = (moment, device, name, more) => { const a = one(moment, device, name, 'light', more); n--; return [a, one(moment, device, name, 'dark', more)]; };
/* only the picture and its card; the page under it has not changed. A window is drawn over the page it opens on */
const SKY = { crop: '.h-sky, .s-stage' }, WINDOW = { screen: true };

/* ---- the words beside them: every section begins with the story ---- */
const W = {
	story: '<b>MA-497.</b> Picked by Arun, 29 Dec 2026: 3a, The turning islands, for Home and Assets.',
	ring: '<b>The ring.</b> Five islands, one for each kind of thing we own, turn like a carousel: a swipe or an arrow brings the next one to the front, a press goes nearer, back goes away.',
	size: '<b>True sizes.</b> On Home the land of an island and the top of a stone are drawn to one scale in pounds. On Assets a thing’s size is its amount against the largest on its island.',
	picker: '<b>The picker</b> is the same five on one line, in one plane and to one scale. It is a row of tabs, so a keyboard and a screen reader turn the ring too.',
	stones: '<b>What is owed is stone.</b> A loan against a home hangs under Property; every other loan lies on the ground.',
	sun: '<b>The sun goes along the months.</b> Dragged, or moved by the arrow keys, it takes the light, the total and the stones with it. A mark on its way is a month when a loan ends.',
	sheet: '<b>The sheet</b> stands at three heights: its first line, half and full. It follows the finger. On a laptop the same content is a card at the right of the picture.',
	second: '<b>A second sheet</b> opens over the first, never a third: from the bottom on a phone, a window on a laptop. The close button, Esc, a pull down or a press outside puts it away.',
	boats: '<b>A deposit is a boat with a leaf of the calendar for a sail.</b> The higher it rides, the longer the wait. Once its day has come it is at the quay and its leaf has turned over to what came in.',
	whose: '<b>Whose.</b> A press on a person or a country leaves only their part of every island, and the total is theirs. A joint record counts by its shares.',
	near: '<b>Nearer.</b> One island fills the sky and its records stand on it. The plates name at most five on a laptop and three on a phone; the card or sheet lists the rest.',
	find: '<b>Finding.</b> A press on a tag, a person or a country leaves what fits in colour and says how many fit. Clear puts them all back.',
	trail: '<b>How it got here.</b> Each layer is an amount, its height on one scale. What was withdrawn or lost is a bite out of the corner. A press on a layer says what is in it.',
	hide: '<b>Amounts hidden.</b> Every island, thing and stone is one size, the bars go or are all one length, and nothing left on the page gives an amount or a share away.',
	few: '<b>Fewer records.</b> The same page with six: each island still stands on its own ground, and nothing is said twice to fill the space.',
	none: '<b>Nothing on record.</b> The sky, one bare rock and what to do next.',
	owed: '<b>Nothing owed.</b> No stones, no months to slide along and no sun on its way.',
	flat: '<b>Without 3D.</b> The same islands, drawn. This is what shows first on every visit, and it stays where the browser has no 3D, where less data is asked for, or where the graphics are lost.',
	wait: '<b>Loading.</b> The sky is there at once. Each figure’s shape stands where the figure will be, and the page’s own headings are already real. No island is drawn before its figures.',
	still: '<b>The islands are a still picture here.</b> In the app they are drawn live and turn under the finger, with the shadows and the sun moving.'
};
const HIDE = 'amounts hidden';

function web() {
	n = 0; const four = (m, name) => [...pair(m, 'desk', name), ...pair(m, 'phone', name)];
	/* the rest: the laptop in one light and the phone in the other, turn and turn about */
	let k = 0; const two = (m, name, more) => { const [a, b] = k++ % 2 ? ['dark', 'light'] : ['light', 'dark']; return [one(m, 'desk', name, a, more || SKY), one(m, 'phone', name, b)]; };
	return [
		{ id: 't1', title: 'Home, today', lead: 'Five islands in one sky, the largest in front, with what is owed hanging under it.', notes: [W.story, W.ring, W.size, W.stones, W.picker, W.sheet, W.still], frames: four('today', 'Home, today') },
		{ id: 't2', title: 'Home, the months run', lead: 'The sun is dragged along the months: the stones shrink and go, and in the last month nothing is owed.', notes: [W.story, W.sun], frames: [...two('far', 'Home, moved on to Dec 2035'), ...two('clear', 'Home, all paid off in Oct 2045')] },
		{ id: 't3', title: 'Home, one island and one loan', lead: 'The ring turned to another island, and a loan opened from what is owed.', notes: [W.story, W.ring, W.second], frames: [...two('front', 'Home, Pensions in front'), ...two('loan', 'Home, a loan open', WINDOW)] },
		{ id: 't4', title: 'Home, payouts and whose it is', lead: 'What pays out next, every payout, and one person’s part of it all.', notes: [W.story, W.boats, W.whose], frames: [...two('payouts', 'Home, payouts with a leaf turned over', { crop: '.h-pay' }), ...two('every', 'Home, every payout and one opened', WINDOW), ...two('whose', 'Home, Mashu’s part')] },
		{ id: 't5', title: 'Home, amounts hidden, nothing owed, nothing on record', lead: 'The same page when it may not say amounts, when no loan is left, and before anything is added.', notes: [W.story, W.hide, W.owed, W.none], frames: [...two('hide', `Home, ${HIDE}`), ...two('nothing', 'Home, nothing owed'), ...two('none', 'Home, nothing on record')] },
		{ id: 't6', title: 'Assets, as it opens', lead: 'One island fills the sky with its records standing on it, and the other four wait on the ring.', notes: [W.story, W.near, W.size, W.picker, W.sheet], frames: four('opens', 'Assets, Property in front') },
		{ id: 't7', title: 'Assets, the ring, an island and a record', lead: 'A press or a swipe turns the ring; another goes nearer, to one record.', notes: [W.story, W.ring, W.near], frames: [...two('turning', 'Assets, the ring turning to Investments'), ...two('near', 'Assets, Deposits near'), ...two('record', 'Assets, one record')] },
		{ id: 't8', title: 'Assets, finding one', lead: 'The whole list, a tag and a member: three ways to the same record.', notes: [W.story, W.find], frames: [...two('list', 'Assets, the list open over the page'), ...two('tag', 'Assets, the tag Fixed term picked'), ...two('member', 'Assets, by member')] },
		{ id: 't9', title: 'Assets, how it got here, and a deposit’s day', lead: 'What was put in, what it grew to, and the day a deposit pays.', notes: [W.story, W.trail, '<b>A deposit’s day</b> is on its plate, in its tag and, with what it will pay, in its own lines.'], frames: [...two('trail', 'Assets, How it got here at Put in', { crop: '.s-under' }), ...two('day', 'Assets, a deposit’s day')] },
		{ id: 't10', title: 'Assets, amounts hidden, few records, nothing on record', lead: 'The same page when it may not say amounts, with six records, and before anything is added.', notes: [W.story, W.hide, W.few, W.none], frames: [...two('hidden', `Assets, ${HIDE}`), ...two('few', 'Assets, 6 records'), ...two('bare', 'Assets, nothing on record')] },
		{ id: 't11', title: 'Without 3D, and loading', lead: 'What shows before the 3D picture, or in its place, and what shows before the figures.', notes: [W.story, W.flat, W.wait], frames: [...two('flat', 'Home, drawn without 3D'), ...two('drawn', 'Assets, drawn without 3D'), ...two('wait', 'Home, loading'), ...two('reading', 'Assets, loading')] }
	];
}
function phone() {
	n = 0; const day = (m, name) => pair(m, 'iphone', name); let k = 0; const turn = (m, name) => [one(m, 'iphone', name, k++ % 2 ? 'light' : 'dark')];
	return [
		{ id: 't1', title: 'Home, today', lead: 'The whole screen is the picture, and a sheet stands over its foot.', notes: [W.story, '<b>Boards only.</b> The iPhone app is not built until Arun says.', W.ring, W.size, W.stones, W.sheet, W.still], frames: [...day('today', 'Home, today'), ...day('front', 'Home, Pensions in front')] },
		{ id: 't2', title: 'Home, the months run', lead: 'The sun is dragged along the months: the stones shrink and go, and in the last month nothing is owed.', notes: [W.story, W.sun], frames: [...day('far', 'Home, moved on to Dec 2035'), ...turn('clear', 'Home, all paid off in Oct 2045')] },
		{ id: 't3', title: 'Home, a loan, payouts and whose it is', lead: 'A second sheet for what was pressed, and one person’s part of it all.', notes: [W.story, W.second, W.boats, W.whose], frames: [...day('loan', 'Home, a loan open'), ...day('payouts', 'Home, payouts with a leaf turned over'), ...turn('every', 'Home, every payout and one opened'), ...turn('whose', 'Home, Mashu’s part')] },
		{ id: 't4', title: 'Home, amounts hidden, nothing owed, nothing on record', lead: 'The same screen when it may not say amounts, when no loan is left, and before anything is added.', notes: [W.story, W.hide, W.owed, W.none], frames: [...day('hide', `Home, ${HIDE}`), ...turn('nothing', 'Home, nothing owed'), ...turn('none', 'Home, nothing on record')] },
		{ id: 't5', title: 'Assets, the ring, an island and a record', lead: 'One island fills the sky; a swipe turns to the next, a press goes nearer.', notes: [W.story, '<b>Reached from Home.</b> The iPhone’s tab bar has no Assets tab, so Home stays lit.', W.near, W.ring], frames: [...day('opens', 'Assets, Property in front'), ...turn('turning', 'Assets, the ring turning to Investments'), ...day('near', 'Assets, Deposits near'), ...day('record', 'Assets, one record')] },
		{ id: 't6', title: 'Assets, finding one', lead: 'The whole list, a tag and a member: three ways to the same record.', notes: [W.story, W.find], frames: [...day('list', 'Assets, the list open over the page'), ...turn('tag', 'Assets, the tag Fixed term picked'), ...turn('member', 'Assets, by member')] },
		{ id: 't7', title: 'Assets, how it got here, and a deposit’s day', lead: 'What was put in, what it grew to, and the days the deposits pay.', notes: [W.story, W.trail, '<b>A deposit’s day</b> is on its plate, in its tag and, with what it will pay, in its own lines.'], frames: [...day('trail', 'Assets, How it got here at Put in'), ...turn('day', 'Assets, a deposit’s day'), ...turn('due', 'Assets, what matures next')] },
		{ id: 't8', title: 'Assets, amounts hidden, few records, nothing on record', lead: 'The same screen when it may not say amounts, with six records, and before anything is added.', notes: [W.story, W.hide, W.few, W.none], frames: [...day('hidden', `Assets, ${HIDE}`), ...turn('few', 'Assets, 6 records'), ...turn('bare', 'Assets, nothing on record')] },
		{ id: 't9', title: 'Without 3D, and loading', lead: 'What shows before the 3D picture, or in its place, and what shows before the figures.', notes: [W.story, W.flat, W.wait], frames: [...turn('flat', 'Home, drawn without 3D'), ...turn('drawn', 'Assets, drawn without 3D'), ...turn('wait', 'Home, loading'), ...turn('reading', 'Assets, loading')] }
	];
}
const YES = 'Arun, 29 Dec 2026, asked “Shall I build Home and Assets like this?”: <b>“Yes build it”</b>. These boards are the spec.';
const MADE = 'Each canvas is the live drawing in docs/design/reviews/MA-497, stopped at the moment its caption names; its words and figures are real text and the islands are a still picture. Every name and figure is made up.';
const file = (folder, name, title, first, sections) => ({ folder, name, title, pick: '3a', keys: 'MA-497', intro: [`<b>${first}</b> ${YES}`, MADE], sections });
const boards = [
	file('app-v1', 'Web v7 · Home and Assets, islands 3a', 'Home and Assets 3a: The turning islands', 'MA-497, the pick 3a: Home and Assets on a laptop and in a phone’s browser.', web()),
	file('ios-v1', 'iPhone v7 · Home and Assets, islands 3a', 'Home and Assets 3a on the iPhone: The turning islands', 'MA-497, the pick 3a, inside the iPhone.', phone())
];
module.exports = { boards };
if (require.main === module) boards.forEach((f) => { console.log(`\n${f.folder}/${f.name}.dc.html`); f.sections.forEach((s) => s.frames.forEach((c) => console.log(c.cap))); });
