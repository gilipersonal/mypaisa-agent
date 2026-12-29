// MA-496: the canvases of the two boards, their captions (the boards' names) and the words beside them.
//   node canvases.cjs      prints every caption, in order
const cap = (t) => t[0].toUpperCase() + t.slice(1), at = (page, press = [], more) => ({ page, press, ...more });
/* the household as it stands on Wed 2 Dec, unless a moment needs another one (household.cjs) */
const both = (page, desk, hand, more) => ({ desk: at(page, desk, { house: 'late', ...more }), hand: at(page, hand || desk, { house: 'late', ...more }) });
/* ---- the moments: the page, what is pressed to get there on a laptop (desk) and on a phone (hand). [what, times] is a press more than once. A page is taken with
   Reduce Motion on, so that it stands still at once; `live` ones are taken without it, since a page behind a sheet settles back only then ---- */
const HALF = '.d-hd .fg', LIVE = { live: true };
const M = {
	today: both('debts', []),
	walked: both('debts', [['[data-do=next]', 2]]),
	front: both('debts', ['[data-pick=car]'], [HALF, '[data-pick=car]']),
	near: both('debts', ['.sky-tag', '[data-pick=home_loan_1]'], ['.sky-tag', ['[data-do=next]', 5]]),
	clear: both('debts', ['[data-pick=mortgage]']),
	every: both('debts', ['.d-every .p-more'], null, LIVE), coming: both('debts', ['.d-coming .p-more'], null, LIVE), whose: both('debts', ['[data-who=Mashu]'], null, LIVE), facts: both('debts', ['[data-raft]'], null, LIVE),
	hide: both('debts', [], null, { hash: 'hide' }), many: both('debts', [], null, { hash: 'many' }), few: both('debts', [], null, { hash: 'few' }), none: both('debts', [], null, { hash: 'none' }),
	flat: both('debts', [], null, { hash: 'flat' }), wait: both('debts', [], null, { wait: true }),

	mortgage: both('mortgage', []), fixed: both('mortgage', ['[data-stop="1"]']), inside: both('mortgage', ['.m-look']), payments: both('mortgage', ['.p-all'], null, LIVE), yours: both('mortgage', [['[data-stop="1"]', 2]]), mhide: both('mortgage', [], null, { hash: 'hide' }), mflat: both('mortgage', [], null, { hash: 'flat' }), mwait: both('mortgage', [], null, { wait: true }),
	home: both('homeloan', []), month: both('homeloan', [['[data-step=next]', 12]]), interest: both('homeloan', ['[data-interest]']), payoff: both('homeloan', ['[data-all]']), hhide: both('homeloan', [], null, { hash: 'hide' }),
	ends: both('homeloan', [], null, { hash: 'loan=home_loan_1' }), noend: both('homeloan', [], null, { hash: 'loan=home_loan_1', house: 'noend' }),
	paid: both('card', []), statement: both('card', ['[data-front="0"][data-day="0"]']), next: both('card', ['[data-go="1"]']), back: both('card', ['.k-card']), chide: both('card', [], null, { hash: 'hide' })
};

/* ---- one canvas ---- */
const WHERE = { desk: 'Laptop 1440', phone: 'Phone 390', iphone: 'iPhone' }, SHORT = { desk: 'l', phone: 'p', iphone: 'i' };
let n = 0;
const one = (moment, device, name, theme, more) => ({ fid: `t-${SHORT[device]}-${moment}-${theme}`, moment, m: M[moment][device === 'desk' ? 'desk' : 'hand'], device, theme, cap: `${++n} · ${WHERE[device]} · ${name} · ${cap(theme)}`, ...more });
/* day and night of one moment share a number */
const pair = (moment, device, name, more) => { const a = one(moment, device, name, 'light', more); n--; return [a, one(moment, device, name, 'dark', more)]; };
/* only the picture and its card; the page under it has not changed. A window is drawn over the page it opens on */
const SKY = { crop: '.d-stage, .m-hero, .x-stage, .k-stage' }, PAGE = {}, WINDOW = { screen: true };

/* ---- the words beside them: every section begins with the story ---- */
const W = {
	story: '<b>MA-496.</b> Picked by Arun, 29 Dec 2026: 1d, The range and the islands, for Debts and each debt’s own page.',
	range: '<b>The range is a true graph.</b> Its height at a month is what is still owed after it, drawn from zero on one scale. Each loan is one sheet of coloured paper in it.',
	isles: '<b>The islands say what a loan is for,</b> never how much: they are all one size. A chain holds each to the month its loan ends.',
	walk: '<b>The walker</b> goes along the ridge under the finger, month by month, and the total goes down with it. Arrow keys, two buttons and a spoken slider do the same.',
	free: '<b>When a loan ends</b> its chain lets go, its sheet of paper folds flat and its island rises free. Walked back, it is caught again.',
	hand: '<b>One rule for the hand.</b> A swipe or an arrow goes to the next loan to end, a press goes nearer, back goes away.',
	picker: '<b>The picker</b> is the same islands on one line. It is a row of tabs, and each says what is left in the month the walker stands in.',
	scale: '<b>Near to one loan,</b> its sheet is lifted out as a mountain of its own, and the page says how many times larger it is drawn.',
	sheet: '<b>The sheet</b> stands at three heights: its first line, half and full. On a laptop the same content is a card at the right of the picture.',
	second: '<b>A second sheet</b> opens over the first, never a third: from the bottom on a phone, a window on a laptop. The close button, Esc, a pull down or a press outside puts it away.',
	raft: '<b>A card is not a loan.</b> It has no end, so it is no part of the range: it lies on a raft of its own in the sea.',
	hide: '<b>Amounts hidden.</b> Every sheet is as thick as the next and level to its last month. Only the dates are true, and the page says so.',
	many: '<b>25 debts</b> are the household’s own loans, named again with a number, to show that the picker scrolls and the page keeps its height.',
	few: '<b>Two debts.</b> The same page: the range is drawn to its own height, and nothing is said twice to fill the space.',
	none: '<b>Nothing owed.</b> The sun on calm water, and what to do next.',
	mort: '<b>One mountain,</b> from the first day to the sea, with the house over its far end. A notch is a payment, a flag is the overpayment, a lamp is the end of the fixed rate.',
	plan: '<b>The dashes are the first plan.</b> The gap between them and the paper is what the overpayment saved.',
	paid: '<b>66 payments come to £101,126,</b> of which £59,206 was interest and £41,920 came off the loan: the exact payments added up, then rounded.',
	inside: '<b>Look inside</b> cuts the mountain open at the walker’s month: off the loan, interest paid, interest to come and the loan left, all on the mountain’s own scale.',
	level: '<b>Interest only.</b> Nothing comes off this loan before Jan 2030, so it is a high plain that ends in a cliff. A light stands for each payment of interest.',
	peak: '<b>The dashed peak</b> is what the bank has sanctioned and not paid out yet. The flat stands in its scaffolding until the loan is cleared.',
	mist: '<b>Mist lies where nothing is on record.</b> What comes off each month is not known, so it is drawn level; each missing fact is a press from being added.',
	wave: '<b>A statement is a wave</b> as high as what it asks, over its own days. Paid, it goes down and the boat rides on calm water.',
	day: '<b>The paid day.</b> The drawing names Fri 20 Nov, which is the day it was due. The build says “paid in full” and names a day only when a dated payment gives one.',
	late: '<b>Not in yet.</b> The next statement’s day was Tue 1 Dec and today is Wed 2 Dec. What it asks is not guessed.',
	turn: '<b>A press turns the card over;</b> it leans under the finger before that.',
	flat: '<b>Without 3D.</b> The range is paper either way; the islands are drawn flat. This shows first on every visit, and it stays where the browser has no 3D, where less data is asked for, or where the graphics are lost.',
	wait: '<b>Loading was drawn for the board;</b> the live drawing has no such state. The sea is there at once, each figure’s shape stands where the figure will be, and the page’s own headings are already real. No range is drawn before its figures.',
	still: '<b>The picture stands still here.</b> In the app the walker, the islands and the chains move under the finger.'
};
const HIDE = 'amounts hidden';

function web() {
	n = 0; const four = (m, name) => [...pair(m, 'desk', name), ...pair(m, 'phone', name)];
	/* the rest: the laptop in one light and the phone in the other, turn and turn about */
	let k = 0; const two = (m, name, more) => { const [a, b] = k++ % 2 ? ['dark', 'light'] : ['light', 'dark']; return [one(m, 'desk', name, a, more || SKY), one(m, 'phone', name, b)]; };
	return [
		{ id: 't1', title: 'Debts, today', lead: 'What is owed is a range of paper that comes down to the sea; what each loan is for floats over it on a chain.', notes: [W.story, W.range, W.isles, W.walk, W.picker, W.raft, W.sheet, W.still], frames: four('today', 'Debts, today') },
		{ id: 't2', title: 'Debts, the walk to debt-free', lead: 'Down the ridge, month by month, letting one loan go after another.', notes: [W.story, W.walk, W.free], frames: [...two('walked', 'Debts, walked to Sep 2027, three loans have ended'), ...two('front', 'Debts, one loan in front'), ...two('clear', 'Debts, debt-free in Oct 2045')] },
		{ id: 't3', title: 'Debts, nearer', lead: 'One loan lifted out of the range, and every loan on one list.', notes: [W.story, W.hand, W.scale, W.second], frames: [...two('near', 'Debts, near to one loan'), ...two('every', 'Debts, every loan open over the page', WINDOW)] },
		{ id: 't4', title: 'Debts, what is coming, whose it is and the card', lead: 'Three presses from the page, each in a second sheet.', notes: [W.story, W.second, W.raft], frames: [...two('coming', 'Debts, Coming up', WINDOW), ...two('whose', 'Debts, whose, Mashu’s part', WINDOW), ...two('facts', 'Debts, the card’s facts', WINDOW)] },
		{ id: 't5', title: 'Debts, amounts hidden, 25 debts, two debts, nothing owed', lead: 'The same page when it may not say amounts, and with more or less to hold.', notes: [W.story, W.hide, W.many, W.few, W.none], frames: [...two('hide', `Debts, ${HIDE}`, PAGE), ...two('many', 'Debts, 25 debts', PAGE), ...two('few', 'Debts, two debts', PAGE), ...two('none', 'Debts, nothing owed', PAGE)] },
		{ id: 't6', title: 'The mortgage, today', lead: 'Its own mountain, from the first day to its last month, and the house at the end of the way down.', notes: [W.story, W.mort, W.plan, W.paid, W.sheet], frames: four('mortgage', 'The mortgage, today') },
		{ id: 't7', title: 'The mortgage, the walk, the inside and every payment', lead: 'At a month, cut open, listed, and at its end.', notes: [W.story, W.inside, W.paid, W.free, W.hide], frames: [...two('fixed', 'The mortgage, at Jun 2028'), ...two('inside', 'The mortgage, looked inside'), ...two('payments', 'The mortgage, all payments', WINDOW), ...two('yours', 'The mortgage, debt-free'), ...two('mhide', `The mortgage, ${HIDE}`)] },
		{ id: 't8', title: 'A home loan that pays interest only', lead: 'A high plain to Jan 2030, then a cliff: all of it is cleared at once.', notes: [W.story, W.level, W.peak, W.hide], frames: [...four('home', 'A home loan, today'), ...two('month', 'A home loan, at Dec 2027'), ...two('interest', 'A home loan, its interest'), ...two('payoff', 'A home loan, at its payoff'), ...two('hhide', `A home loan, ${HIDE}`)] },
		{ id: 't9', title: 'A home loan with little on record', lead: 'A balance and an end date, and a balance alone.', notes: [W.story, W.mist], frames: [...two('ends', 'A home loan, only an end date', PAGE), ...two('noend', 'A home loan, no end date', PAGE)] },
		{ id: 't10', title: 'The credit card', lead: 'On its raft at the foot of the range, with each statement a wave.', notes: [W.story, W.raft, W.wave, W.day, W.late, W.turn, W.hide], frames: [...four('paid', 'The card, paid'), ...two('statement', 'The card, with its statement'), ...two('next', 'The card, the next statement not in yet'), ...two('back', 'The card, turned over'), ...two('chide', `The card, ${HIDE}`)] },
		{ id: 't11', title: 'Without 3D, and loading', lead: 'What shows before the 3D islands, or in their place, and what shows before the figures.', notes: [W.story, W.flat, W.wait], frames: [...two('flat', 'Debts, drawn without 3D'), ...two('mflat', 'The mortgage, drawn without 3D'), ...two('wait', 'Debts, loading', PAGE), ...two('mwait', 'The mortgage, loading', PAGE)] }
	];
}
function phone() {
	n = 0; const day = (m, name) => pair(m, 'iphone', name); let k = 0; const turn = (m, name) => [one(m, 'iphone', name, k++ % 2 ? 'light' : 'dark')];
	return [
		{ id: 't1', title: 'Debts, today', lead: 'The whole screen is the picture, and a sheet stands over its foot.', notes: [W.story, '<b>Boards only.</b> The iPhone app is not built until Arun says.', '<b>Reached from Home.</b> The iPhone’s tab bar has no Debts tab, so Home stays lit.', W.range, W.isles, W.sheet, W.still], frames: day('today', 'Debts, today') },
		{ id: 't2', title: 'Debts, the walk to debt-free', lead: 'Down the ridge, month by month, letting one loan go after another.', notes: [W.story, W.walk, W.free], frames: [...day('walked', 'Debts, walked to Sep 2027, three loans have ended'), ...turn('front', 'Debts, one loan in front'), ...day('clear', 'Debts, debt-free in Oct 2045')] },
		{ id: 't3', title: 'Debts, nearer', lead: 'One loan lifted out of the range, and every loan on one list.', notes: [W.story, W.hand, W.scale, W.second], frames: [...day('near', 'Debts, near to one loan'), ...day('every', 'Debts, every loan open over the page')] },
		{ id: 't4', title: 'Debts, what is coming, whose it is and the card', lead: 'Three presses from the page, each in a second sheet.', notes: [W.story, W.second, W.raft], frames: [...turn('coming', 'Debts, Coming up'), ...turn('whose', 'Debts, whose, Mashu’s part'), ...turn('facts', 'Debts, the card’s facts')] },
		{ id: 't5', title: 'Debts, amounts hidden, 25 debts, two debts, nothing owed', lead: 'The same screen when it may not say amounts, and with more or less to hold.', notes: [W.story, W.hide, W.many, W.few, W.none], frames: [...day('hide', `Debts, ${HIDE}`), ...turn('many', 'Debts, 25 debts'), ...turn('few', 'Debts, two debts'), ...turn('none', 'Debts, nothing owed')] },
		{ id: 't6', title: 'The mortgage', lead: 'Its own mountain, from the first day to its last month, and the house at the end of the way down.', notes: [W.story, W.mort, W.plan, W.inside, W.paid, W.hide], frames: [...day('mortgage', 'The mortgage, today'), ...turn('fixed', 'The mortgage, at Jun 2028'), ...day('inside', 'The mortgage, looked inside'), ...turn('payments', 'The mortgage, all payments'), ...turn('yours', 'The mortgage, debt-free'), ...turn('mhide', `The mortgage, ${HIDE}`)] },
		{ id: 't7', title: 'A home loan that pays interest only', lead: 'A high plain to Jan 2030, then a cliff: all of it is cleared at once.', notes: [W.story, W.level, W.peak, W.hide], frames: [...day('home', 'A home loan, today'), ...turn('month', 'A home loan, at Dec 2027'), ...turn('interest', 'A home loan, its interest'), ...turn('payoff', 'A home loan, at its payoff'), ...turn('hhide', `A home loan, ${HIDE}`)] },
		{ id: 't8', title: 'A home loan with little on record', lead: 'A balance and an end date, and a balance alone.', notes: [W.story, W.mist], frames: [...turn('ends', 'A home loan, only an end date'), ...turn('noend', 'A home loan, no end date')] },
		{ id: 't9', title: 'The credit card', lead: 'On its raft at the foot of the range, with each statement a wave.', notes: [W.story, W.raft, W.wave, W.day, W.late, W.turn, W.hide], frames: [...day('paid', 'The card, paid'), ...day('statement', 'The card, with its statement'), ...turn('next', 'The card, the next statement not in yet'), ...turn('back', 'The card, turned over'), ...turn('chide', `The card, ${HIDE}`)] },
		{ id: 't10', title: 'Without 3D, and loading', lead: 'What shows before the 3D islands, or in their place, and what shows before the figures.', notes: [W.story, W.flat, W.wait], frames: [...turn('flat', 'Debts, drawn without 3D'), ...turn('mflat', 'The mortgage, drawn without 3D'), ...turn('wait', 'Debts, loading'), ...turn('mwait', 'The mortgage, loading')] }
	];
}
const YES = 'Arun, 29 Dec 2026: <b>“Build debts”</b>. These boards are the spec.';
const MADE = 'Each canvas is the live drawing in docs/design/reviews/MA-496, stopped at the moment its caption names. The page’s words and figures are real text; the range, its islands and the card on its raft are a still picture. Every name and figure is made up.';
const file = (folder, name, title, first, sections) => ({ folder, name, title, pick: '1d', keys: 'MA-496', intro: [`<b>${first}</b> ${YES}`, MADE], sections });
const boards = [
	file('app-v1', 'Web v7 · Debts, range and islands 1d', 'Debts 1d: The range and the islands', 'MA-496, the pick 1d: Debts, a mortgage, a home loan and a credit card on a laptop and in a phone’s browser.', web()),
	file('ios-v1', 'iPhone v7 · Debts, range and islands 1d', 'Debts 1d on the iPhone: The range and the islands', 'MA-496, the pick 1d, inside the iPhone.', phone())
];
module.exports = { boards };
if (require.main === module) boards.forEach((f) => { console.log(`\n${f.folder}/${f.name}.dc.html`); f.sections.forEach((s) => s.frames.forEach((c) => console.log(c.cap))); });
