// MA-496: the canvases of the four boards, their captions (the boards' names) and the words beside them.
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const M = {}, at = (page, press = [], more) => ({ page, press, ...more });

/* ---- each look's moments: the page, what is pressed to get there ---- */
const NEXT = '[data-next]', SLIDE = ['.d-line [role=slider]', 'PageUp'], TRAIN = '.ln-train', times = (n, x) => Array.from({ length: n }, () => x);
Object.assign(M, {
	'1b-debts': at('debts', [], { arrives: true }), '1b-month': at('debts', [SLIDE]), '1b-ends': at('debts', [NEXT]), '1b-free': at('debts', times(6, NEXT)), '1b-press': at('debts', ['.d-hit[data-debt=hdfc]']), '1b-plastic': at('debts', ['.d-float']),
	'1b-who': at('debts', ['[data-by=who]']), '1b-member': at('debts', ['[data-by=who]', '[data-who=Akash]']), '1b-all': at('debts', ['.d-debts .i-more']), '1b-up': at('debts', ['[data-host=nextmore] .i-more']), '1b-how': at('debts', ['[data-host=how]']),
	'1c-debts': at('debts', [], { arrives: true }), '1c-month': at('debts', [[TRAIN, 'PageUp']]), '1c-ends': at('debts', ['.tkt.on .tkt-ride:visible'], { slow: 1700 }), '1c-free': at('debts', [[TRAIN, 'End']], { slow: 1700 }), '1c-press': at('debts', ['.bd-row:visible >> nth=2']), '1c-press-phone': at('debts', ['.tkt:not(.on) .tkt-edge:visible >> nth=1']),
	'1c-back': at('debts', ['.tkt.on .tkt-tb:visible']), '1c-who': at('debts', ['.tk-seg:visible button:last-child']), '1c-member': at('debts', ['.mb-all:visible']), '1c-up': at('debts', ['.cs']), '1c-plastic': at('debts', ['[data-host=card] .tk-i']),
	'1b-mortgage': at('mortgage', [], { arrives: true }), '1b-m-year': at('mortgage', ["[data-year='2024']"]), '1b-m-fixed': at('mortgage', ["button.m-tag:has-text('Fixed')"]), '1b-m-end': at('mortgage', ["button.m-tag:has-text('Oct')"]), '1b-m-paid': at('mortgage', ["[data-year='2024']", '.m-see']), '1b-m-all': at('mortgage', ['.m-all']), '1b-m-details': at('mortgage', ['.i-door']), '1b-m-fix': at('mortgage', ['button.ed']),
	'1c-mortgage': at('mortgage', [], { arrives: true }), '1c-m-month': at('mortgage', ['.rc-stop[data-id=overpaid]'], { slow: 1700 }), '1c-m-fixed': at('mortgage', ['.rc-stop[data-id=fixed]'], { slow: 1700 }), '1c-m-end': at('mortgage', [['.mg-train', 'End']], { slow: 1700 }), '1c-m-paid': at('mortgage', ['.rc-yr >> nth=3']), '1c-m-all': at('mortgage', ['.rc-more']), '1c-m-details': at('mortgage', ['.rc-small button >> nth=2']), '1c-m-fix': at('mortgage', [".tk-f[aria-label^='Correct']"]),
	'1b-homeloan': at('homeloan', [], { arrives: true }), '1b-l-half': at('homeloan', ["[data-half='1']"]), '1b-l-open': at('homeloan', ["button.m-tag:has-text('Jan 2030')"]), '1b-l-one': at('homeloan', ['.m-how']), '1b-l-details': at('homeloan', ['.i-door:has-text("etails")']),
	'1c-homeloan': at('homeloan', [], { arrives: true }), '1c-l-half': at('homeloan', ['.rc-yr >> nth=1'], { slow: 1500 }), '1c-l-open': at('homeloan', ['.rc-stop[data-id=end]'], { slow: 2000 }), '1c-l-one': at('homeloan', ['.rc-small button >> nth=0']), '1c-l-details': at('homeloan', ['.rc-small button >> nth=2']),
	'1b-card': at('card', [], { arrives: true }), '1b-c-held': at('card', ["[data-date='0']"]), '1b-c-paid': at('card', ["[data-date='0']", '[data-step=next]']), '1b-c-next': at('card', ["[data-date='2']"]), '1b-c-details': at('card', ['.i-door']),
	'1c-card': at('card', [], { arrives: true }), '1c-c-held': at('card', ['.cd-bar .tk-seg button:first-child']), '1c-c-paid': at('card', ['.cd-bar .tk-seg button:first-child', '.cd-bar .tk-seg button:last-child']), '1c-c-next': at('card', ['.cd-tb']), '1c-c-details': at('card', ['.rc-small button >> nth=2'])
});
for (const l of ['1b', '1c']) {
	for (const p of ['debts', 'mortgage', 'homeloan', 'card']) M[`${l}-${p}-hide`] = at(p, ['hide']);
	for (const h of ['two', 'many', 'none']) M[`${l}-${h}`] = at('debts', [], { house: h, arrives: true });
	for (const h of ['thin', 'bare']) M[`${l}-${h}`] = at('homeloan', [], { house: h, arrives: true });
}
/* where a drawing has no words of its own for a loan with no end date on record, the board has them; the drawings need the same:
   1c drew the household's own payoff month, and 1b an Events heading over nothing */
M['1c-bare'].mend = () => {
	const all = (s) => [...document.querySelectorAll('#rec ' + s)], svg = document.querySelector('#rec .box svg'), g = [...svg.children].filter((n) => n.tagName === 'g');
	all('.hl-tag').forEach((n) => n.remove()); g.find((n) => /^translate/.test(n.getAttribute('transform') || '')).remove(); /* the month, the years, the house */
	const over = g.filter((n) => /a\)$/.test(n.getAttribute('clip-path') || '')), under = g.find((n) => /b\)$/.test(n.getAttribute('clip-path') || ''));
	over[0].remove(); over[1].firstElementChild.lastElementChild.remove(); [...under.children].filter((n) => /color-mix/.test(n.getAttribute('style'))).forEach((n) => n.remove()); /* the sun, the flag, the sun in the lake */
	svg.setAttribute('aria-label', 'A railway stands level at what is owed. There is no end date on record, so it has no end.');
	const say = (n, w) => { n.textContent = w; }; say(document.querySelector('#rec .tk-say b'), 'No end date on record'); say(document.querySelector('#rec .tk-say span'), 'The line gets its end once there is one');
	const st = document.querySelector('#rec .tkt-st').children; document.querySelector('#rec .rc-stub').setAttribute('aria-label', 'Next payment'); st[2].remove(); ['Next payment', 'Not on record', 'add it with Update'].forEach((w, i) => say(st[i], w));
	const key = document.querySelector('#rec .hl-key'); say(key, 'Height is what is left.');
};
M['1b-bare'].mend = () => { const n = [...document.querySelectorAll('#rec *')].find((x) => !x.childElementCount && x.textContent.trim() === 'Events'); let s = n; while (s.parentElement.textContent.trim() === 'Events') s = s.parentElement; const doors = s.nextElementSibling; s.remove(); if (doors) doors.style.marginTop = '14px'; };
M['1b-many-all'] = at('debts', ['.d-debts .i-more'], { house: 'many' }); M['1c-many-all'] = at('debts', ['.bd-all:visible, .hand-more:visible'], { house: 'many' });

/* ---- one canvas ---- */
const WHERE = { desk: 'Laptop 1440', short: 'Laptop 1440, 780 tall', tablet: 'Tablet 768', phone: 'Phone 390', iphone: 'iPhone' }, SHORT = { desk: 'l', short: 's', tablet: 't', phone: 'p', iphone: 'i' };
let n = 0, look = '1b';
const fids = {}, id = (moment, device, theme) => { const s = `${look === '1b' ? 'b' : 'c'}-${SHORT[device]}-${moment.slice(3)}-${theme}`; fids[s] = (fids[s] || 0) + 1; return s + (fids[s] > 1 ? fids[s] : ''); };
const one = (moment, device, name, theme, more) => ({ fid: id(`${look}-${moment}`, device, theme), look, moment: `${look}-${moment}`, device, theme, cap: `${++n} · ${WHERE[device]} · ${name} · ${cap(theme)}`, ...more });
const both = (moment, device, name, more) => { const a = one(moment, device, name, 'light', { twin: true, ...more }); n--; return [a, one(moment, device, name, 'dark', { twin: true, ...more })]; };
const say = (name, words) => ({ fid: id(`${look}-words${n + 1}`, 'desk', 'x'), cap: `${++n} · ${name}`, words });
/* only the part of the page that changed; a pop-up in the window it opens in */
const REC = { crop: '#rec' }, POP = { screen: true };

/* ---- the words beside them: every one begins with the story ---- */
const B = {
	story: '<b>MA-496.</b> Picked by Arun, 28 Dec 2026. This look is what opens first; the switch turns it into Tickets.',
	stone: '<b>The stone</b> is what is owed, its face drawn to one scale in pounds. A dashed outline is what was borrowed, where the record knows it.',
	chain: '<b>The chain</b> has a link for each half year left on the Debts page and on a home loan, a link for each year on a mortgage, a link for each day on a card.',
	colour: '<b>A kind has one colour,</b> with its name always beside it: mortgage blue, home loans violet, car loans amber, personal loans green, pay later coral, the card navy.',
	ends: '<b>A debt ending.</b> Its stone sinks, its links fall to the ground and its island floats up and out, 860 ms at most. Its name stays on the ground as “free”. In the last month every island comes back over clear ground and the sun is up.',
	press: '<b>A press.</b> The island comes forward, the rest stand back, its links are counted and its card opens: beside it on a laptop, a sheet from the bottom on a phone. Another press, or Esc, puts it back.',
	many: '<b>More than nine.</b> A laptop draws the eight largest and the one that lasts longest, a phone nine and that one; the picture says how many more are in the list, and “Show all” opens every one.',
	hide: '<b>Amounts hidden.</b> Every stone is one size, no share, height or outline gives an amount away, and the links and dates stay.',
	year: '<b>A year pressed</b> says what came off the loan and what was interest. On the ground, one piece for each year paid.',
	lock: '<b>The lock</b> is the planned payoff month. The loan is interest only, so its stone stays one size until the lock opens and all of it goes at once.',
	thin: '<b>Next to nothing on record.</b> With a payoff month: a stone, a chain and a lock. With a balance alone: the island and its stone, and no chain, because nothing says how long, and no Events heading over nothing.',
	card: '<b>The card is the island.</b> A bill is a stone with a link for each day to the day it is due. Paid in full, the top link snaps and the card floats free.'
}, C = {
	story: '<b>MA-496.</b> The second look, one press away on the switch (Arun, 28 Dec 2026). The same pages and the same document from the server.',
	line: '<b>The line.</b> Along it is time, its width is what is left. Dragging the train makes the total fall month by month; the arrow keys move it a month, Page Up and Page Down a year.',
	colour: B.colour,
	ends: '<b>A debt ending.</b> Its strand drops off the line, its row turns over to “Paid off” and its ticket is stamped. In the last month the line is empty and the train is at the house.',
	press: '<b>One ticket is out,</b> the rest stand behind it in the order they end. A press on an edge, a row or a flag brings its ticket out; a press on the ticket turns it over.',
	many: '<b>More than nine.</b> The board lists nine and the wallet holds nine on a laptop, four on a phone; “All departures” and “more tickets” open every one.',
	hide: '<b>Amounts hidden.</b> Every loan is drawn the same width and the line never narrows; heights are only a picture and the sea on the card stays still. Dates stay.',
	year: '<b>A year pressed</b> opens that year’s payments, in a pop-up that scrolls, with what came off the loan and what was interest.',
	lock: '<b>The planned payoff.</b> The line stays level, because each payment is interest only. In that month the whole of it goes down at once and PAID OFF is stamped.',
	thin: '<b>Next to nothing on record.</b> Height is still what is left, and an arch a year. What is not known is counted once, under Not on record. With no end date the line has no house, no month and no payment: it only stands at what is owed.',
	card: '<b>The sea on the card is what is owed.</b> On the day of the bill it stands high; paid in full, it falls and the bill is stamped. The card turns over.'
};
const MADE = 'Each canvas stands at the moment its caption names, and Play shows what moved. A drag, a rolling figure and the train’s ride are not kept on a still board; the live drawing in docs/design/reviews/MA-496 has them. Every name and figure is made up.';
const SW = {
	one: '<b>MA-496. One choice for the whole app,</b> Islands or Tickets, remembered in this browser. Islands is what opens first. A page with only one look does not show the switch.',
	place: '<b>Its place.</b> At the foot of the side bar from 1024 px, its pictures over their words when the window is 840 px tall or more, in one line when it is shorter. Beside the page’s title from 600 to 1023 px. The last row of the head under 600 px. In the middle of the navigation bar on the iPhone.',
	control: '<b>The control</b> is a radio group named Look with two radios. One Tab stop; an arrow key turns it. The chosen one has a filled picture, a bold word and a 2 px ring of ink, so it never rests on colour alone. Each side is at least 44 px tall.',
	keep: '<b>What it carries.</b> The same page, debt, month and place on the page, light or dark, the keyboard’s focus, and hidden amounts stay hidden.'
};
const TURN = 'One press, half a second at most. The page’s sheets tip away and fold, the other look’s unfold, and each debt’s island travels to its ticket, or back. The main figure can be read throughout. The head, the side bar and the tab bar stay still. The page that arrives does not play its opening again. Where a browser cannot carry one page into the next, it folds, changes and unfolds.';
const CALM = 'With Reduce Motion on, nothing travels. A month, a press and a debt ending land at once, with the same figures and the same words. The switch is one short fade.';
const WAIT = 'Loading and a failed read are the app’s own, unchanged: the page’s soft blocks while it loads, and “This page did not load” with Try again. The picture comes with the page, so it is never drawn half.';
const APP = '<b>MA-496. Boards only.</b> The iPhone app is not built until Arun says.';

/* ---- the names both looks share ---- */
const T = (b, c) => (look === '1b' ? b : c), W = () => (look === '1b' ? B : C), SKY = () => (look === '1b' ? { crop: '.d-sky' } : { crop: '.sta', till: '.wal' });
const HIDE = 'amounts hidden', PRESSED = () => T('Banyan Bank’s island pressed', 'Northgate’s row pressed');

function web(l) {
	look = l; n = 0; const w = W(), id0 = l === '1b' ? 'b' : 'c', sky = SKY(), rest = (p, name) => [...both(p, 'desk', name), ...both(p, 'phone', name)];
	return [
		{ id: id0 + '1', title: 'Debts', lead: T('Every debt is the thing it bought, on an island in the sky, chained to a stone the size of what is owed.', 'Every debt is an engraved ticket to the month without it. One line runs to October 2045.'), notes: [w.story, T(w.stone, w.line), T(w.chain, w.press), w.colour], frames: rest('debts', 'Debts, today') },
		{ id: id0 + '2', title: 'The months run', lead: T('The slider under the ground runs the months, and the dark button goes to the next debt to end.', 'The train is dragged along the line, and “See it paid off” rides to where that debt ends.'), notes: [w.story, w.ends], frames: [
			one('month', 'desk', 'Debts, moved on to Nov 2027', 'light', sky), one('month', 'phone', 'Debts, moved on to Nov 2027', 'dark', sky), one('ends', 'desk', 'Debts, the phone plan ending in Mar 2027', 'dark', sky), one('ends', 'phone', 'Debts, the phone plan ending in Mar 2027', 'light', sky),
			...both('free', 'desk', T('Debts, all free in Oct 2045', 'Debts, all paid in Oct 2045'), sky), one('free', 'phone', T('Debts, all free in Oct 2045', 'Debts, all paid in Oct 2045'), 'light', sky)] },
		{ id: id0 + '3', title: 'A debt pressed', lead: T('Its card says whose it is, its payment, its end and its share.', 'Its ticket comes out of the wallet and its strand is outlined on the line.'), notes: [w.story, w.press], frames: [
			...both('press', 'desk', `Debts, ${PRESSED()}`, sky), T(one('press', 'phone', 'Debts, Banyan Bank’s island pressed', 'dark', POP), one('press-phone', 'phone', 'Debts, a ticket’s edge pressed', 'dark', { crop: '.wal' })),
			...T([], [one('back', 'desk', 'Debts, a ticket turned over', 'light', { crop: '.wal' }), one('back', 'phone', 'Debts, a ticket turned over', 'light', { crop: '.wal' })]), one('plastic', 'desk', 'Debts, the Harbour card pressed', 'light', POP)] },
		{ id: id0 + '4', title: 'By member, and the full lists', lead: 'A joint debt counts half to each. A long list opens in a pop-up that scrolls.', notes: [w.story, T('<b>By loan or by member.</b> One switch over the same list. A member’s press lights their own islands and opens their debts.', '<b>By member.</b> The buttons over the departures show one member’s loans; the others go quiet on the line.')], frames: [
			one('who', 'desk', 'Debts, By member', 'light', T({ crop: '.d-debts' }, { crop: '.sta', till: '.mem' })), one('who', 'phone', 'Debts, By member', 'dark', T({ crop: '.d-debts' }, { crop: '.wal' })), one('member', 'phone', T('Debts, Akash pressed', 'Debts, a month and interest left by member'), 'light', { ...POP, down: 60, at: T('.d-debts', '.mem') }),
			...T([one('all', 'desk', 'Debts, every debt in its pop-up', 'dark', POP), one('all', 'phone', 'Debts, every debt in its pop-up', 'light', POP), one('how', 'desk', 'Debts, how it adds up', 'light', POP)], []), one('up', 'desk', T('Debts, everything coming up', 'Debts, a payment coming up pressed'), T('light', 'dark'), POP)] },
		{ id: id0 + '5', title: 'Few debts, many, none, and amounts hidden', lead: 'The same page with 2 debts, with 25, with nothing owed, and with Hide amounts on.', notes: [w.story, w.many, w.hide], frames: [
			one('two', 'desk', 'Debts, 2 debts', 'light', REC), one('two', 'phone', 'Debts, 2 debts', 'dark', REC), one('many', 'desk', 'Debts, 25 debts', 'dark', REC), one('many', 'phone', 'Debts, 25 debts', 'light', REC), one('many-all', 'desk', 'Debts, 25 debts, all of them open', 'light', POP),
			one('none', 'desk', 'Debts, nothing owed', 'light', REC), one('none', 'phone', 'Debts, nothing owed', 'dark', REC), one('debts-hide', 'desk', `Debts, ${HIDE}`, 'light', REC), one('debts-hide', 'phone', `Debts, ${HIDE}`, 'dark', REC)] },
		{ id: id0 + '6', title: 'A mortgage', lead: T('One island close up. Its stone is what is left, its pieces on the ground are the years paid.', 'The train comes down a viaduct whose height is what is left, an arch a year.'), notes: [w.story, w.year], frames: rest('mortgage', 'Mortgage, today') },
		{ id: id0 + '7', title: 'A mortgage, every other state', lead: 'A year read, the last payment, the pop-ups, and amounts hidden.', notes: [w.story, w.year, '<b>A detail corrects itself</b> behind its pencil, one at a time, and the change is kept in the log.'], frames: [
			one(T('m-year', 'm-month'), 'desk', T('Mortgage, the year 2024 pressed', 'Mortgage, back at Mar 2024, overpaid'), 'light', REC), one(T('m-year', 'm-month'), 'phone', T('Mortgage, the year 2024 pressed', 'Mortgage, back at Mar 2024, overpaid'), 'dark', REC), one('m-fixed', 'desk', 'Mortgage, moved on to where the fixed rate ends', 'dark', REC),
			one('m-end', 'desk', 'Mortgage, the last payment in Oct 2045', 'light', REC), one('m-end', 'phone', 'Mortgage, the last payment in Oct 2045', 'dark', REC), one('m-paid', 'desk', T('Mortgage, the payments of 2024', 'Mortgage, the year 2024 pressed'), 'dark', POP), one('m-paid', 'phone', T('Mortgage, the payments of 2024', 'Mortgage, the year 2024 pressed'), 'light', POP),
			one('m-all', 'desk', 'Mortgage, all 66 payments', 'light', POP), one('m-details', 'desk', 'Mortgage, key details', 'light', POP), one('m-fix', 'phone', 'Mortgage, the rate corrected', 'dark', POP), one('mortgage-hide', 'desk', `Mortgage, ${HIDE}`, 'dark', REC), one('mortgage-hide', 'phone', `Mortgage, ${HIDE}`, 'light', REC)] },
		{ id: id0 + '8', title: 'A home loan with one balance on record', lead: T('A flat still in scaffolding. The block of air round the stone is what is not drawn yet.', 'A half-built tower: its solid floors are what is drawn, its pencil ones are not yet.'), notes: [w.story, w.lock], frames: rest('homeloan', 'Home loan, today') },
		{ id: id0 + '9', title: 'A home loan, every other state', lead: T('A half year read, the lock open, and a loan with next to nothing on record.', 'A year on, the payoff, and a loan with next to nothing on record.'), notes: [w.story, w.lock, w.thin], frames: [
			one('l-half', 'desk', T('Home loan, the second half of 2027 pressed', 'Home loan, the year 2028 pressed'), 'dark', REC), one('l-half', 'phone', T('Home loan, the second half of 2027 pressed', 'Home loan, the year 2028 pressed'), 'light', REC), ...both('l-open', 'desk', T('Home loan, the lock open in Jan 2030', 'Home loan, paid off in Jan 2030'), REC), one('l-open', 'phone', T('Home loan, the lock open in Jan 2030', 'Home loan, paid off in Jan 2030'), 'dark', REC),
			one('l-one', 'desk', 'Home loan, why there is no chart', 'light', POP), one('l-details', 'desk', 'Home loan, key details', 'dark', POP), one('l-details', 'phone', 'Home loan, key details', 'light', POP), one('homeloan-hide', 'desk', `Home loan, ${HIDE}`, 'light', REC), one('homeloan-hide', 'phone', `Home loan, ${HIDE}`, 'dark', REC),
			one('thin', 'desk', 'A loan with a balance and a payoff month', 'light', REC), one('thin', 'phone', 'A loan with a balance and a payoff month', 'dark', REC), one('bare', 'desk', 'A loan with nothing but a balance', 'dark', REC), one('bare', 'phone', 'A loan with nothing but a balance', 'light', REC)] },
		{ id: id0 + '10', title: 'The credit card', lead: T('The card itself is the island, with its harbour on top.', 'An engraved card over its last bill.'), notes: [w.story, w.card], frames: rest('card', 'Harbour card, paid in full') },
		{ id: id0 + '11', title: 'The credit card, every other state', lead: 'The bill, the next one, what is on record, and amounts hidden.', notes: [w.story, w.card, '<b>No end date and no pencil:</b> a card’s balance, due date and minimum come from its statements.'], frames: [
			...both('c-held', 'desk', T('Harbour card, held by its £1,458 bill', 'Harbour card, its £1,458 bill to pay'), REC), one('c-held', 'phone', T('Harbour card, held by its £1,458 bill', 'Harbour card, its £1,458 bill to pay'), 'dark', REC), one('c-paid', 'desk', 'Harbour card, the bill just paid', 'light', REC),
			one('c-next', 'desk', T('Harbour card, the next statement', 'Harbour card, turned over'), 'dark', REC), one('c-next', 'phone', T('Harbour card, the next statement', 'Harbour card, turned over'), 'light', REC), one('c-details', 'phone', 'Harbour card, key details', 'dark', POP), one('card-hide', 'desk', `Harbour card, ${HIDE}`, 'light', REC), one('card-hide', 'phone', `Harbour card, ${HIDE}`, 'dark', REC)] },
		{ id: id0 + '12', title: 'The switch between the two looks', lead: `Here with ${T('Islands', 'Tickets')} chosen. It is the same control in the same place on every page.`, notes: [SW.one, SW.place, SW.control, SW.keep], frames: [...switches(), say('The change, in words', TURN), say('Reduce Motion, in words', CALM), say('Loading and a failed read, in words', WAIT)] }
	];
}
const FOCUS = { mark: [['.look-o[aria-checked=true]', 'focus']] }, HELD = { mark: [['.look-o[aria-checked=false]', 'held']] };
function switches() {
	const side = { crop: '.look-side', till: '.side-foot', side: true, pad: [18, 90, 20, 0] }, row = { crop: '.mp-pagehead', pad: [0, 16, 0, 24], screen: true }, other = T('Tickets', 'Islands');
	return [...both('debts', 'desk', 'The switch at the foot of the side bar', side), one('debts', 'desk', 'The switch with the keyboard’s focus', 'light', { ...side, ...FOCUS }), one('debts', 'desk', 'The switch with the keyboard’s focus', 'dark', { ...side, ...FOCUS }), one('debts', 'desk', `The switch, ${other} held down`, 'light', { ...side, ...HELD }),
		one('debts', 'short', 'The switch in one line', 'light', { ...side, screen: true }), ...both('debts', 'tablet', 'The switch beside the title', row), ...both('debts', 'phone', 'The switch as the head’s last row', row), one('debts', 'phone', 'The switch with the keyboard’s focus', 'light', { ...row, ...FOCUS }), one('debts', 'phone', `The switch, ${other} held down`, 'dark', { ...row, ...HELD })]
		.map((f) => { const x = M[f.moment]; const key = f.moment + '-still'; M[key] = { ...x, arrives: false }; return { ...f, moment: key }; });
}

function phone(l) {
	look = l; n = 0; const w = W(), id0 = l === '1b' ? 'bi' : 'ci', PIC = { down: 118, at: T('.d-scene', '.sta-ln') }, LOW = { down: 'end' }, WAL = { down: 118, at: T('.d-debts', '.wal') }, PAGE = { down: 118, at: T('.m-pic', '.rc-pic') };
	return [
		{ id: id0 + '1', title: 'Debts', lead: 'The same page under the iPhone’s own bars, with the switch in the middle of the navigation bar.', notes: [APP, T(w.stone, w.line), T(w.chain, w.press), w.colour], frames: [...both('debts', 'iphone', 'Debts, today'), one('debts', 'iphone', 'Debts, further down', 'light', WAL), one('debts', 'iphone', 'Debts, at its foot', 'dark', LOW)].map((f, i) => (i > 1 ? { ...f, moment: f.moment + '-still' } : f)) },
		{ id: id0 + '2', title: 'The months run', lead: T('The slider under the ground runs the months, and the dark button goes to the next debt to end.', 'The train is dragged along the line, and “See it paid off” rides to where that debt ends.'), notes: [APP, w.ends], frames: [one('month', 'iphone', 'Debts, moved on to Nov 2027', 'dark', PIC), one('ends', 'iphone', 'Debts, the phone plan ending in Mar 2027', 'light', T(PIC, WAL)), ...both('free', 'iphone', T('Debts, all free in Oct 2045', 'Debts, all paid in Oct 2045'), PIC)] },
		{ id: id0 + '3', title: 'A debt pressed, and by member', lead: T('What opens rises from the bottom, inside the iPhone’s own corners.', 'The ticket comes out of the wallet; what opens rises from the bottom.'), notes: [APP, w.press], frames: [...(l === '1b' ? both('press', 'iphone', 'Debts, Banyan Bank’s island pressed') : [...both('press-phone', 'iphone', 'Debts, a ticket’s edge pressed', WAL), one('back', 'iphone', 'Debts, a ticket turned over', 'light', WAL)]), one('who', 'iphone', 'Debts, By member', 'light', WAL), one('member', 'iphone', T('Debts, Akash pressed', 'Debts, a month and interest left by member'), 'dark'), ...T([one('all', 'iphone', 'Debts, every debt in its sheet', 'light')], [one('up', 'iphone', 'Debts, a payment coming up pressed', 'light')])] },
		{ id: id0 + '4', title: 'Few debts, many, none, and amounts hidden', lead: 'The same page with 2 debts, with 25, with nothing owed, and with Hide amounts on.', notes: [APP, w.many, w.hide], frames: [one('two', 'iphone', 'Debts, 2 debts', 'light'), one('many', 'iphone', 'Debts, 25 debts', 'dark'), one('many-all', 'iphone', 'Debts, 25 debts, all of them open', 'light'), one('none', 'iphone', 'Debts, nothing owed', 'dark'), ...both('debts-hide', 'iphone', `Debts, ${HIDE}`)] },
		{ id: id0 + '5', title: 'A mortgage', lead: T('One island close up.', 'The train comes down a viaduct whose height is what is left.'), notes: [APP, w.year], frames: [...both('mortgage', 'iphone', 'Mortgage, today'), one('mortgage-still', 'iphone', 'Mortgage, at its foot', 'light', LOW), one(T('m-year', 'm-month'), 'iphone', T('Mortgage, the year 2024 pressed', 'Mortgage, back at Mar 2024, overpaid'), 'dark', PAGE), one('m-end', 'iphone', 'Mortgage, the last payment in Oct 2045', 'light', PAGE), one('m-paid', 'iphone', T('Mortgage, the payments of 2024', 'Mortgage, the year 2024 pressed'), 'dark'), one('m-details', 'iphone', 'Mortgage, key details', 'light'), one('mortgage-hide', 'iphone', `Mortgage, ${HIDE}`, 'dark')] },
		{ id: id0 + '6', title: 'A home loan with one balance on record', lead: T('The lock is the planned payoff month.', 'The whole line goes down in the payoff month.'), notes: [APP, w.lock, w.thin], frames: [...both('homeloan', 'iphone', 'Home loan, today'), one('homeloan-still', 'iphone', 'Home loan, at its foot', 'dark', LOW), ...both('l-open', 'iphone', T('Home loan, the lock open in Jan 2030', 'Home loan, paid off in Jan 2030'), PAGE), one('l-details', 'iphone', 'Home loan, key details', 'dark'), one('thin', 'iphone', 'A loan with a balance and a payoff month', 'light'), one('bare', 'iphone', 'A loan with nothing but a balance', 'dark'), one('homeloan-hide', 'iphone', `Home loan, ${HIDE}`, 'light')] },
		{ id: id0 + '7', title: 'The credit card', lead: T('The card itself is the island.', 'An engraved card over its last bill.'), notes: [APP, w.card], frames: [...both('card', 'iphone', 'Harbour card, paid in full'), ...both('c-held', 'iphone', T('Harbour card, held by its £1,458 bill', 'Harbour card, its £1,458 bill to pay')), one('c-next', 'iphone', T('Harbour card, the next statement', 'Harbour card, turned over'), 'light'), one('c-details', 'iphone', 'Harbour card, key details', 'light'), one('card-hide', 'iphone', `Harbour card, ${HIDE}`, 'dark')] },
		{ id: id0 + '8', title: 'The switch between the two looks', lead: `Here with ${T('Islands', 'Tickets')} chosen, on the bar’s own glass.`, notes: [APP, SW.one, SW.place, SW.control, SW.keep], frames: [one('card-still', 'iphone', 'The switch with the keyboard’s focus', 'light', FOCUS), one('card-still', 'iphone', 'The switch with the keyboard’s focus', 'dark', FOCUS), one('card-still', 'iphone', `The switch, ${T('Tickets', 'Islands')} held down`, 'light', HELD), say('The change, in words', TURN), say('Reduce Motion, in words', CALM), say('Loading and a failed read, in words', WAIT)] }
	];
}
for (const l of ['1b', '1c']) for (const p of ['debts', 'mortgage', 'homeloan', 'card']) M[`${l}-${p}-still`] = at(p);

const YES = 'Arun, 28 Dec 2026: <b>“I’ll go with 1B”</b>, with a switch that turns the pages into 1C, “for all screens, UI, mobile, dashboard, laptops, everything”.';
const file = (folder, name, l, title, first, sections) => ({ folder, name, title, pick: l, keys: 'MA-496', intro: [`<b>${first}</b> ${YES} These boards are the spec.`, MADE], sections });
const boards = [
	file('app-v1', 'Web v7 · Debts islands 1b', '1b', 'Debts 1b: Floating islands', 'MA-496, the pick 1b: Debts and every debt’s own page.', web('1b')),
	file('app-v1', 'Web v7 · Debts tickets 1c', '1c', 'Debts 1c: Tickets out', 'MA-496, the look the switch turns to.', web('1c')),
	file('ios-v1', 'iPhone v7 · Debts islands 1b', '1b', 'Debts 1b on the iPhone: Floating islands', 'MA-496, the pick 1b, inside the iPhone.', phone('1b')),
	file('ios-v1', 'iPhone v7 · Debts tickets 1c', '1c', 'Debts 1c on the iPhone: Tickets out', 'MA-496, the look the switch turns to, inside the iPhone.', phone('1c'))
];
/* a moment that is not there is found now, not in the middle of a build */
boards.forEach((f) => f.sections.forEach((s) => s.frames.forEach((c) => { if (c.moment && !M[c.moment]) throw new Error(`${f.name}: no moment ${c.moment}`); })));
module.exports = { boards, M };
if (require.main === module) boards.forEach((f) => { console.log(`\n${f.folder}/${f.name}.dc.html`); f.sections.forEach((s) => s.frames.forEach((c) => console.log(c.cap))); });
