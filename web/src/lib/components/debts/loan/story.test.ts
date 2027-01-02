// MA-505: what a debt's own page says at every place of its island, for every debt the backend writes a made-up page of, in
// every state a card can be in, shown and hidden.
import { describe, expect, it } from 'vitest';
import type { Fig } from '#lib/wealth/overview.ts';
import { CASES } from '../card/made-up.ts';
import { storyOf as cardOf } from '../card/story.ts';
import { spoken } from '../card/days.ts';
import type { HoldPart } from '../hold/subject.ts';
import { storyOf as clearOf } from '../level/clear.ts';
import { storyOf as openOf } from '../level/open.ts';
import { CLEARED, PLANNED, WALKED } from '../level/samples.ts';
import { SAMPLES } from '../samples/samples.ts';
import { caseOf, EVERY } from './golden.ts';
import { HARD } from './hard.ts';
import { carLoan } from './made-up.ts';
import type { DrawnSheet } from './picture.ts';
import { storyOf as loanOf } from './repays.ts';
import {
	altPair,
	capital,
	longestOf,
	mainAt,
	paymentsAct,
	statPair,
	type Act,
	type Move,
	type Story,
	type Tale
} from './story.ts';
import { NEAR, told } from './told.ts';

const { mortgage, homeloan, balance, card, cleared } = SAMPLES;
const ALL: readonly (readonly [string, DrawnSheet])[] = [
	...EVERY,
	...HARD.map(([name, sheet]) => [`hard ${name}`, sheet] as const),
	...Object.entries({ mortgage, homeloan, balance, cleared, PLANNED, CLEARED, WALKED }),
	['a short loan', carLoan()],
	['a short loan with no rate', carLoan(false)],
	['the card', card],
	...Object.entries(CASES).map(([name, sheet]) => [`card ${name}`, sheet] as const)
];
/** Every place of a short dial, and of a long one the ends, today and some between. */
function placesOf({ now, last }: Story): number[] {
	const step = Math.max(1, Math.floor(last / 24));
	const some = Array.from({ length: Math.floor(last / step) + 1 }, (_, i) => i * step);
	return [...new Set([0, 1, now - 1, now, now + 1, last - 1, last, ...some])].filter((p) => p >= 0 && p <= last);
}
function figsOf(value: unknown, out: Fig[] = []): Fig[] {
	JSON.stringify(value, (_, v: unknown) => {
		if (typeof v === 'object' && v && 'amount' in v && 'currency' in v) out.push(v as Fig);
		return v;
	});
	return out;
}
const key = ({ amount, currency }: Fig) => `${amount.replace(/^-/, '')} ${currency}`;
const placed = (move: Move | undefined | null, { last }: Story): boolean =>
	typeof move !== 'object' || move === null || !('place' in move) || (move.place >= 0 && move.place <= last);
const moves = (tale: Tale | null): Act[] => [...(tale?.acts ?? [])];

describe('MA-505: a debt’s island, place by place', () => {
	it.each(ALL)('MA-505: %s: every place has a name, a figure of the record’s own and whole words', (_, sheet) => {
		const own = new Set([...figsOf(sheet).map(key), key({ amount: '0', currency: sheet.value.currency })]);
		for (const hidden of [false, true]) {
			const story = told(sheet, hidden);
			for (const place of placesOf(story)) {
				const tales = [story.at(place), ...NEAR.map((part) => story.near(part, place))];
				for (const tale of tales) {
					if (!tale) continue;
					expect(tale.name).not.toBe('');
					expect(tale.fig !== undefined || tale.text !== undefined, tale.name).toBe(true);
					if (!hidden) for (const fig of figsOf(tale)) expect(own, `${tale.name} ${fig.amount}`).toContain(key(fig));
					expect(JSON.stringify(tale)).not.toMatch(/NaN|undefined|Infinity|—/);
				}
			}
		}
	});

	it.each(ALL)('MA-505: %s: no press leads to where there is nothing', (_, sheet) => {
		for (const hidden of [false, true]) {
			const story = told(sheet, hidden);
			for (const place of placesOf(story)) {
				for (const plate of story.plates(place)) {
					expect(plate.say, plate.id).not.toBe('');
					expect(placed(plate.go, story)).toBe(true);
					if (typeof plate.go === 'object' && 'near' in plate.go)
						expect(story.near(plate.go.near, place), `${plate.id} at ${String(place)}`).not.toBeNull();
				}
				for (const part of NEAR) {
					const press = story.press(part);
					expect(placed(press, story)).toBe(true);
					for (const act of moves(story.near(part, place)))
						if (act.does === 'move' && typeof act.move === 'object' && 'near' in act.move)
							expect(story.near(act.move.near, place)).not.toBeNull();
				}
				for (const near of [null, 'pay'] as const) {
					const [on, back] = [story.step(place, 1, near), story.step(place, -1, near)];
					if (on !== null) expect(on > place && on <= story.last).toBe(true);
					if (back !== null) expect(back < place && back >= 0).toBe(true);
				}
			}
			for (const id of ['first', 'last', 'next', 'statement', 'payoff', 'no such row'])
				expect(placed(story.eventAt(id), story), id).toBe(true);
			expect(placed(story.main?.does === 'move' ? story.main.move : null, story)).toBe(true);
		}
	});

	it.each(ALL)('MA-505: %s: its ruler, its range and its day go one way', (_, sheet) => {
		for (const hidden of [false, true]) {
			const story = told(sheet, hidden);
			const { dates, range } = story;
			expect(story.now >= 0 && story.now <= story.last).toBe(true);
			const ats = dates.marks.map(({ at }) => at);
			expect(ats).toEqual(ats.toSorted((a, b) => a - b));
			expect(ats.every((at) => at >= 0 && at <= (dates.to ?? dates.max))).toBe(true);
			if (!story.side) for (const place of placesOf(story)) expect(dates.back(dates.on(place))).toBe(place);
			for (const place of placesOf(story)) {
				const hour = story.hour(place);
				expect(hour >= 0 && hour <= 1).toBe(true);
				expect(Number.isInteger(story.month(place))).toBe(true);
				const left = range?.left(place) ?? 0;
				expect(left >= 0 && left <= 1.0001, String(left)).toBe(true);
			}
		}
	});

	it('MA-505: each way tells only its own kind of record', () => {
		const ask = (sheet: DrawnSheet) => ({ sheet, drawn: sheet.drawn, hidden: false });
		for (const way of [loanOf, openOf, clearOf]) expect(way(ask(card))).toBeNull();
		expect(cardOf(ask(mortgage))).toBeNull();
	});
});

describe('MA-505: a loan that repays', () => {
	const story = told(mortgage);
	const { now, last } = story;
	const line = (tale: Tale | null) => spoken(tale?.line ?? [], false);

	it('MA-505: today, a month gone, one to come, the first and the last each say which they are', () => {
		expect(story.at(now).name).toBe('Left to pay today · Dec 2026');
		expect(story.at(now).fig).toEqual(mortgage.value);
		expect(story.at(now - 12).name).toBe('Left then · Dec 2025');
		expect(story.at(now + 12).name).toBe('Left by then · Dec 2027');
		expect(story.at(0).name).toBe('Borrowed by Jul 2021');
		expect(story.at(last).name).toBe('Nothing left · Oct 2045');
		expect(line(story.at(last))).toMatch(/^The chain lets go\. /);
		expect(story.at(now).pairs?.map((p) => p.label)).toEqual(['Paid off', 'Paid in interest']);
		expect(story.at(now + 12).pairs?.map((p) => p.label)).toEqual(['Paid off by then', 'In interest by then']);
		expect(story.at(0).pairs?.map((p) => p.label)).toEqual(['To pay in all', 'Of it, interest']);
	});

	it('MA-505: “Look inside” is the payment the api sends, its parts never worked out', () => {
		const { draw } = mortgage.drawn;
		const pay = draw.kind === 'loan' ? draw.months?.[now - 1]?.pay : undefined;
		const tale = story.near('pay', now);
		expect(pay, 'the sample has one').toBeDefined();
		expect(tale?.fig).toEqual(pay?.fig);
		expect(tale?.pairs).toEqual([
			{ label: 'Off the loan', fig: pay?.off, bed: 'off', y: pay?.offY },
			{ label: 'Interest', fig: pay?.interest, bed: 'interest', y: pay?.interestY }
		]);
		expect(tale?.name).toBe('Payment 66 of 66 · Dec 2026');
		expect(tale?.sums?.map((s) => s.label)).toEqual(['Paid so far', 'Still to pay']);
		expect(story.near('pay', now + 1)?.name).toMatch(/^Payment 67, still to come · Jan 2027$/);
		expect(story.near('pay', 0)?.name, 'the nearest payment').toMatch(/^Payment 1 of 66/);
		expect(line(story.near('pay', monthOfOver(story)))).toContain('on top that all came off the loan');
		expect(story.rings(now, 'pay')).toEqual(['payment']);
	});

	it('MA-505: a payment whose rate is not on record is not split', () => {
		const car = carLoan(false);
		const own = structuredClone(car);
		const { draw } = own.drawn;
		const first = draw.months?.[0];
		if (first) first.pay = { fig: { amount: '250', currency: 'GBP' } };
		const tale = told(own).near('pay', 1);
		expect(tale?.pairs).toEqual([]);
		expect(line(tale)).toContain('its rate is not');
		expect(told(car).main, 'nothing to look into').toMatchObject({ text: 'Turn to Apr 2027' });
	});

	it('MA-505: near to the stone and to the green ground, each is told with its own facts', () => {
		expect(story.near('owed', now)?.pairs?.map((p) => p.label)).toEqual(['Interest still to come', 'Ends']);
		const own = story.near('own', now);
		expect(own?.pairs?.map((p) => p.label)).toEqual([
			'By its first plan',
			'Below the first plan',
			'The first plan ended'
		]);
		expect(story.near('owed', last), 'nothing is owed there').toBeNull();
		expect(story.near('own', 0)).toBeNull();
		expect(story.near('undrawn', now)).toBeNull();
		expect(story.near('thing', now)?.name).toBe('What it bought');
		expect(story.rings(now, 'owed')).toEqual(['interest']);
		expect(story.rings(now, 'own')).toEqual(['repaid', 'below']);
	});

	it('MA-505: the chain and the key lead to the last payment, and there the way is back to today', () => {
		expect([story.press('chain'), story.press('key')]).toEqual([{ place: last }, { place: last }]);
		expect(story.press('ring')).toEqual({ near: 'pay' });
		expect(story.press('owed')).toBeNull();
		expect(story.plates(last)).toMatchObject([{ id: 'own', go: { place: now } }]);
		expect(story.plates(now).map((p) => p.id)).toEqual(['own', 'owed', 'ring', 'chain']);
	});

	it('MA-505 QA2-d5: the button that turns to an end leads back to today from there, and goes where that is today', () => {
		for (const [name, sheet] of ALL) {
			const story = told(sheet);
			for (const place of placesOf(story)) {
				const act = mainAt(story, place);
				if (act?.does !== 'move' || typeof act.move !== 'object' || !('place' in act.move)) continue;
				expect(act.move.place, `${name}: “${act.text}” at ${String(place)}`).not.toBe(place);
			}
		}
		const car = told(carLoan(false));
		expect(mainAt(car, car.now)).toBe(car.main);
		expect(mainAt(car, car.last)).toMatchObject({ text: 'Back to today', move: { place: car.now } });
		expect(mainAt({ ...car, now: car.last }, car.last)).toBeNull();
	});

	it('MA-505 QA2-d2: what its payments leave for its last month is said today and on the day, and never elsewhere', () => {
		for (const id of ['date_sooner', 'payoff_sooner']) {
			const sheet = caseOf(id);
			const { lump, label } = sheet.drawn.end;
			if (!lump || !label) throw new Error(`${id} leaves nothing`);
			const story = told(sheet);
			const said = (place: number) =>
				story
					.at(place)
					.pairs?.filter((p) => p.fig?.amount === lump.amount)
					.map((p) => p.label);
			expect(said(story.now), id).toEqual([`Left to clear in ${label}`]);
			expect(said(story.last), id).toEqual(['Cleared at once']);
			expect(said(story.now + 1), id).toEqual([]);
			const gone = structuredClone(sheet);
			Object.assign(gone.drawn.end, { how: 'payoff', recorded: 'Jun 2026' });
			expect(JSON.stringify(told(gone).at(story.now))).not.toContain('Left to clear');
		}
		expect(JSON.stringify(told(mortgage).at(told(mortgage).now))).not.toContain('Left to clear');
	});

	it('MA-505: an event’s row turns to its month, and the month rings its row', () => {
		expect(story.eventAt('first')).toEqual({ place: 0 });
		const at = story.eventAt('overpaid');
		expect(at).toEqual({ place: monthOfOver(story) });
		expect(story.rings(monthOfOver(story), null)).toContain('overpaid');
		expect(story.rings(now, null)).toEqual(['last']);
		expect(story.rings(now + 1, null)).toEqual(['next']);
		expect(story.rings(3, null)).toEqual([]);
		expect(story.eventAt('no such row')).toBeUndefined();
	});

	it('MA-505: on and back go by what matters, or by payments while one is looked into', () => {
		expect(story.step(now, 1, 'pay')).toBe(now + 1);
		expect(story.step(last, 1, 'pay')).toBeNull();
		expect(story.step(now, -1, null)).toBe(monthOfOver(story));
		expect(story.step(last, 1, null)).toBeNull();
		expect(story.step(0, -1, null)).toBeNull();
	});

	it('MA-505: hidden, no height is an amount: one level until the day it is free', () => {
		const shut = told(mortgage, true);
		const before = placesOf(shut).filter((place) => place < last);
		expect(new Set(before.map((place) => shut.range?.left(place)))).toEqual(new Set([0.5]));
		expect(shut.range?.left(last)).toBe(0);
		expect(shut.range?.plan).toBeUndefined();
		expect(spoken(shut.at(now).line ?? [], true)).toContain('the line between them is not drawn');
		const level = told(homeloan, true);
		expect(level.near('pay', level.now)?.pairs?.every((p) => p.y === undefined)).toBe(true);
	});

	it('MA-505: the range falls evenly between two months, and never past an end', () => {
		const [a = 0, b = 0] = [story.range?.left(10), story.range?.left(11)];
		expect(story.range?.left(10.5)).toBeCloseTo((a + b) / 2, 9);
		expect(story.range?.left(-4)).toBe(1);
		expect(story.range?.left(last + 9)).toBe(0);
	});
});
/** The place of the sample's one overpayment. */
function monthOfOver(story: Story): number {
	const move = story.eventAt('overpaid');
	return typeof move === 'object' && 'place' in move ? move.place : -1;
}

describe('MA-505: a loan that does not fall', () => {
	const story = told(homeloan);
	it('MA-505: says that nothing comes off it, and what is not drawn yet', () => {
		expect(spoken(story.at(story.now).line ?? [], false)).toContain('Nothing comes off the loan itself until Jan 2030');
		expect(spoken(story.at(story.now).short ?? [], false)).toContain('Nothing comes off it before the last month');
		expect(story.near('undrawn', story.now)?.name).toBe('Not drawn yet');
		expect(story.near('own', story.now)).toBeNull();
		expect(story.plates(story.now).map((p) => p.id)).toContain('undrawn');
		expect(story.rings(story.now, 'undrawn')).toEqual(['sanctioned']);
	});

	it('MA-505: with no payment on record it is one nobody has measured, and its planned payoff is said', () => {
		const planned = told(PLANNED);
		expect(planned.still).toBe(true);
		expect(planned.at(0).pairs?.find((p) => p.label === 'Ends')?.text).toBe('Sep 2027');
		expect(
			planned.plates(0).map((p) => p.id),
			'its end is no gap'
		).not.toContain('ends');
	});
});

describe('MA-505: a loan nobody has measured', () => {
	const story = told(balance);
	it('MA-505: each empty place in the ground says what it would bring, and leads to the next', () => {
		const ids = story.plates(0).map((p) => p.id);
		expect(ids).toContain('payment');
		for (const id of ids) {
			const tale = story.near(id as HoldPart, 0);
			expect(tale?.text).toBe('Not on record');
			expect(story.rings(0, id as HoldPart)).toEqual([id]);
		}
		expect(story.near('rate', 0)?.acts?.at(-1)).toMatchObject({ does: 'move' });
	});

	it('MA-505: one opens the pencil where the record has one, and the chat where it has none', () => {
		const first = (id: HoldPart) => story.near(id, 0)?.acts?.[0];
		expect(first('ends')).toMatchObject({ does: 'fill', field: 'ends' });
		expect(first('payment')).toMatchObject({ does: 'chat', words: `${balance.title}: the payment is ` });
	});

	it('MA-505: a viewer is told who can add it, and is given no button', () => {
		const seen = told({ ...balance, admin: false });
		const tale = seen.near('payment', 0);
		expect(spoken(tale?.line ?? [], false)).toContain('An admin can add it.');
		expect(moves(tale).every((act) => act.does === 'move')).toBe(true);
		expect(seen.main).toBeNull();
	});

	it('MA-505: read on two days it is turned from one to the other, and nothing is said of the time between', () => {
		const { drawn } = balance;
		const { draw } = drawn;
		if (draw.kind !== 'loan') throw new Error('the sample is a loan');
		const reads = [
			{ day: '2026-06-01', left: { amount: '8000', currency: 'GBP' as const }, leftY: 1 },
			{ day: '2026-12-01', left: balance.value, leftY: 0.8 }
		];
		const two = told({ ...balance, drawn: { ...drawn, draw: { ...draw, reads } } });
		expect([two.now, two.last, two.still]).toEqual([1, 1, false]);
		expect(two.at(0)).toMatchObject({ name: 'Left to pay on 1 Jun 2026', fig: reads[0]?.left, pairs: [] });
		expect(spoken(two.at(0).line ?? [], false)).toContain('not on record');
		expect([two.step(1, -1, null), two.step(1, 1, null), two.step(1, -1, 'rate')]).toEqual([0, null, null]);
		expect(two.dates.marks.map((m) => m.short)).toEqual(['1 Jun 2026', '1 Dec 2026']);
	});
});

describe('MA-505: a loan that is over', () => {
	it('MA-505: owes nothing, and is turned back to where the chain still held it', () => {
		const story = told(cleared);
		const end = story.step(story.now, -1, null) ?? 0;
		expect(story.at(story.now).name).toMatch(/^Nothing owed today · /);
		expect(story.at(story.now).fig?.amount).toBe('0');
		expect(story.plates(story.now).map((p) => p.id)).toEqual(['own', 'coil']);
		expect(story.press('coil')).toEqual(story.plates(story.now)[1]?.go);
		expect(story.press('thing')).toBeNull();
		expect(story.at(end).name).toMatch(/^(The last payment|Left then|Nothing owed) · /);
		expect(story.at(0).name).toMatch(/^Borrowed by /);
		expect(story.plates(1).map((p) => p.id)).toContain('owed');
		expect(story.near('owed', story.now), 'none of it is owed').toBeNull();
		expect(story.near('owed', 1)?.name).toMatch(/^Still owed · /);
		expect(story.near('own', story.now)?.sums?.[0]?.label).toBe('Paid in all');
		expect(story.near('own', 2)?.sums?.[0]?.label).toBe('Paid by then');
		expect(story.rings(0, null)).toEqual(['first']);
		expect(story.rings(story.now, null)).toContain('ends');
	});

	it('MA-505: with no past on record it is one place, and says so', () => {
		const story = told(CLEARED);
		expect(story.still).toBe(true);
		expect(story.at(0).name).toBe('Nothing owed today');
		expect(story.near('own', 0)?.name).toBe('Paid off');
		expect(story.near('owed', 0)).toBeNull();
		expect(story.range).toBeNull();
		expect(story.dates.blank).toBe(true);
	});
});

describe('MA-505: a credit card', () => {
	const story = (name: keyof typeof CASES, hidden = false) => told(CASES[name], hidden);
	it('MA-505: its front is today and its back the last statement, however often it is turned', () => {
		const clear = story('clear');
		expect(clear.at(0).name).toBe('Owed today · 2 Dec');
		for (const place of [1, 3, -1, -5]) expect(clear.at(place).name).toBe('On the last statement · Sun 1 Nov');
		expect(clear.at(4)).toEqual(clear.at(0));
		expect(clear.plates(0).map((p) => [p.id, p.text])).toEqual([
			['turn', 'Turn it over'],
			['own', 'Paid in full']
		]);
		expect(clear.plates(1)[1]).toMatchObject({ id: 'owed', text: 'Owed then' });
		expect([clear.press('thing'), clear.press('turn'), clear.press('own')]).toEqual(['turn', 'turn', null]);
		expect(clear.main).toMatchObject({ text: 'Turn it over', move: 'turn' });
		expect([clear.eventAt('statement'), clear.eventAt('paid')]).toEqual([{ place: 1 }, { place: 0 }]);
		expect([clear.rings(1, null), clear.rings(0, null)]).toEqual([['statement', 'minimum'], ['paid']]);
	});

	it('MA-505: while it is owed, the least, the day and the days left stand by the figure', () => {
		const owed = story('owed');
		expect(owed.at(0).pairs?.slice(0, 3)).toEqual([
			{ label: 'Minimum', fig: { amount: '25', currency: 'GBP' } },
			{ label: 'Due', text: '13 Dec', note: 'Sunday' },
			{ label: 'Days left', text: '11', note: 'from today' }
		]);
		expect(owed.plates(0)[1]).toMatchObject({ id: 'owed', text: 'Still owed' });
		expect(owed.rings(0, null)).toEqual(['next']);
		expect(story('late').at(0).pairs).toContainEqual({ label: 'Days late', text: '12', note: 'on 2 Dec' });
		expect(story('noDue').at(0).pairs).toContainEqual({ label: 'Due', text: 'No day', note: 'on record' });
	});

	it('MA-505: part paid, both what is paid and what is left are told', () => {
		const part = story('part');
		expect(part.near('owed', 0)?.fig?.amount).toBe('458');
		expect(part.near('owed', 1)?.fig?.amount).toBe('1458');
		expect(part.near('own', 0)?.name).toBe('Paid of it so far');
		expect(part.at(1).pairs).toContainEqual({ label: 'Left of it', fig: expect.anything() as Fig, bed: 'left' });
		expect(spoken(story('part', true).at(1).line ?? [], true)).not.toContain('green for what is paid');
	});

	it('MA-505: paid on a day of record says the day; in credit it is never less than nothing', () => {
		expect(story('paidDay').plates(0)[1]).toMatchObject({ sub: 'Wed 18 Nov' });
		expect(story('paidDay').at(0).pairs).toContainEqual(
			expect.objectContaining({ label: 'Last statement', note: 'paid Wed 18 Nov' })
		);
		expect(story('credit').at(0)).toMatchObject({ name: 'In credit today · 2 Dec', fig: { amount: '40' } });
	});

	it('MA-505: with no statement there is nothing to turn over, and the ruler has no past', () => {
		for (const name of ['none', 'first', 'balance'] as const) {
			const one = story(name);
			expect([one.still, one.side, one.main]).toEqual([true, undefined, null]);
			expect(one.plates(0)).toEqual([]);
			expect(one.near('owed', 0)).toBeNull();
			expect(one.eventAt('statement')).toBeUndefined();
			expect(one.range).toBeNull();
			expect(one.dates.blank).toBe(true);
		}
	});

	it('MA-505: the ruler’s days lead to the side they belong to', () => {
		const { dates, range } = story('paidDay');
		expect(dates.back(0)).toBe(1);
		expect(dates.back(dates.today)).toBe(0);
		expect([dates.on(0), dates.on(1), dates.on(2), dates.on(-1)]).toEqual([dates.today, 0, dates.today, 0]);
		expect(range?.left(0)).toBe(1);
		expect(range?.left(dates.today)).toBe(0);
		expect(story('owed', true).range?.left(0)).toBe(0.5);
	});
});

describe('MA-505: the small parts of a story', () => {
	const gbp = (amount: string): Fig => ({ amount, currency: 'GBP' });
	it('MA-505: the longest figure, the other currency and a figure with its note', () => {
		expect(longestOf([gbp('10'), gbp('1000')], gbp('1'))).toEqual(gbp('1000'));
		expect(longestOf([], gbp('1'))).toEqual(gbp('1'));
		expect(altPair({ alt: { amount: '5', currency: 'INR' } })).toMatchObject([{ label: 'In rupees' }]);
		expect(altPair({ alt: gbp('5') })).toMatchObject([{ label: 'In pounds' }]);
		const stat = { id: 'minimum', label: 'Minimum', note: 'due Fri 20 Nov', fig: gbp('25') };
		expect(statPair(stat, 'Minimum then', 'off')).toEqual([
			{ label: 'Minimum then', fig: gbp('25'), note: 'due Fri 20 Nov', bed: 'off' }
		]);
		expect(statPair(undefined, 'Paid')).toEqual([]);
		expect(capital('yours in Oct 2045')).toBe('Yours in Oct 2045');
	});
	it('MA-505: every payment opens only where there are payments on record', () => {
		expect(paymentsAct({ sheet: mortgage })).toEqual([{ does: 'payments', text: 'Show all 66 payments' }]);
		expect(paymentsAct({ sheet: balance })).toEqual([]);
	});
});
