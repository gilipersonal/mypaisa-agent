// MA-505: nothing is said of a debt that its record does not hold, and the words, the labels, the ruler, the range and the
// island never disagree: held over every debt the backend writes a page of, and over the hard ones (`loan/hard.ts`).
import { describe, expect, it } from 'vitest';
import type { LoanDraw } from '#lib/wealth/debt-drawn.ts';
import { cardWords } from './hold/faces.ts';
import { modelOf } from './hold/look.ts';
import { heldOf, type Held } from './hold/places.ts';
import { knownOf } from './known.ts';
import { EVERY, LOANS } from './loan/golden.ts';
import { HARD, HARD_CARDS, HARD_LOANS, hardOf } from './loan/hard.ts';
import { carLoan } from './loan/made-up.ts';
import type { DrawnSheet } from './loan/picture.ts';
import type { Story } from './loan/story.ts';
import { allAt, NEAR, told, wordsOf } from './loan/told.ts';
import { sayingsOf, wayOf } from './loan/walk.ts';

const ALL: readonly (readonly [string, DrawnSheet])[] = [...EVERY, ...HARD];
const islandOf = (sheet: DrawnSheet): Held => heldOf(sheet.drawn, knownOf(sheet));
const everyPlace = ({ last }: Story): number[] => Array.from({ length: last + 1 }, (_, place) => place);
const loanOf = ({ drawn }: DrawnSheet): LoanDraw => {
	if (drawn.draw.kind !== 'loan') throw new Error('a loan');
	return drawn.draw;
};
const facesOf = (sheet: DrawnSheet) => {
	const { draw } = sheet.drawn;
	if (draw.kind !== 'card') throw new Error('a card');
	return cardWords(sheet.drawn, draw, false, knownOf(sheet));
};
const line = (text: string): string => text.replaceAll(/\s+/g, ' ');

/** Closed with a figure still on its record. */
const KEPT: readonly string[] = [
	'closed_with_balance',
	'closed_mostly_paid',
	'closed_same_month',
	'closed_readings',
	'closed_alone'
];

describe('what is known of a debt', () => {
	it('MA-505: is asked of the record as it was sent, so that a drawing alone says the same as its sheet', () => {
		for (const [name, sheet] of ALL) {
			const [whole, bare] = [knownOf(sheet), knownOf({ drawn: sheet.drawn })];
			// a card closed with no statement has its figure beside the drawing alone
			if (name !== 'closed_bare' && name !== 'closed_alone') expect(bare.over, name).toBe(whole.over);
			if (name !== 'closed_bare') expect(bare.bill, name).toBe(whole.bill);
		}
	});
	it('MA-505: nothing, and less than nothing, is not owed', () => {
		const sheet = hardOf('closed_with_balance');
		const at = (amount: string) => knownOf({ ...sheet, value: { amount, currency: 'GBP' } }).over;
		expect([at('4116'), at('0.01'), at('0'), at('0.00'), at('-35')]).toEqual([
			'left',
			'left',
			'nothing',
			'nothing',
			'nothing'
		]);
	});
	it('MA-505: the island, its words and its ruler have the same places, and the same of it is dark at the last', () => {
		for (const [name, sheet] of ALL) {
			const [story, island] = [told(sheet), islandOf(sheet)];
			expect(story.last, name).toBe(island.dial.last);
			expect(story.now, name).toBe(island.dial.now);
			if (!story.side && story.last > 0) expect(story.dates.max, name).toBe(story.last);
			// a card with no statement has nothing to go nearer to
			if (sheet.drawn.draw.kind === 'card' && !story.side) continue;
			if (!island.left || (!story.side && island.dial.rise === null && knownOf(sheet).over === 'no')) continue;
			const places = story.side ? [0, 1] : [0, story.last];
			for (const place of places)
				expect(story.near('owed', place) !== null, `${name} at ${String(place)}`).toBe(island.left(place) > 0);
		}
	});
});

describe('a loan that is over', () => {
	it('MA-505 R1-f501: closed with a balance, it is told as it was last known, and never as paid off', () => {
		for (const id of KEPT) {
			const sheet = hardOf(id);
			for (const hidden of [false, true]) {
				const story = told(sheet, hidden);
				expect(story.at(story.last).name, id).toMatch(/^Last on record/);
				expect(story.at(story.last).fig, id).toEqual(sheet.value);
				expect(
					story.at(story.last).pairs?.some((p) => p.label.includes('all of it')),
					id
				).toBe(false);
				for (const place of everyPlace(story)) {
					expect(allAt(story, place), `${id} at ${String(place)}`).not.toMatch(
						/let go|lets go|nothing owed|nothing left|nothing holds|all of it\b|all yours|paid off(?! it)/i
					);
					expect(story.press('coil')).toBeNull();
				}
				expect(story.dates.marks.map((m) => m.sub)).not.toContain('paid off');
				expect(story.near('owed', story.last)?.fig, id).toEqual(sheet.value);
				expect(wordsOf(story.near('thing', story.last)), id).not.toMatch(/all yours|nothing owed/i);
			}
			const island = islandOf(sheet);
			expect([island.dial.rise, island.coil, island.chained], id).toEqual([null, false, true]);
			expect(
				island.signs.some(({ sign }) => sign === 'gate'),
				id
			).toBe(false);
			const share = island.left?.(island.dial.last) ?? 1;
			expect(share, id).toBeCloseTo(
				id === 'closed_alone' ? 1 : Number(sheet.value.amount) / Number(loanOf(sheet).top.amount),
				2
			);
		}
	});
	it('MA-505 R1-f501: what its last payment left is carried on through the months with no row', () => {
		const sheet = hardOf('closed_with_balance');
		const story = told(sheet);
		const rows = loanOf(sheet).months ?? [];
		expect(story.last).toBeGreaterThan(rows.length);
		const left = rows.at(-1)?.left;
		for (let place = rows.length; place < story.last; place++) expect(story.at(place).fig).toEqual(left);
		expect(line(wordsOf(story.at(rows.length + 1)))).toContain('Its last payment on record was in Jun 2026.');
		expect(story.at(rows.length).name).toBe('The last payment on record · Jun 2026');
		expect(story.plates(rows.length + 1).find((p) => p.id === 'owed')).toMatchObject({ text: 'Left then', fig: left });
	});
	it('MA-505 R1-f501: paid to nothing it still says so, and its chain lies on the grass', () => {
		const over = LOANS.filter(([, sheet]) => loanOf(sheet).way === 'clear');
		expect(over.length).toBeGreaterThan(1);
		for (const [name, sheet] of [...over, ['paid_readings', hardOf('paid_readings')] as const]) {
			const story = told(sheet);
			expect(story.at(story.last).name, name).toMatch(/^Nothing owed today/);
			expect(story.at(story.last).fig?.amount, name).toBe('0');
			expect(islandOf(sheet).coil, name).toBe(true);
			expect(story.near('owed', story.last), name).toBeNull();
		}
	});
	it('MA-505 R1-f504: each day it was read is a place that is told, to the keys and a reader as well', () => {
		const sheet = hardOf('paid_readings');
		const story = told(sheet);
		const reads = loanOf(sheet).reads ?? [];
		expect(reads.length).toBeGreaterThan(1);
		expect([story.still, story.now]).toEqual([false, story.last]);
		expect(story.at(0)).toMatchObject({ name: 'Left to pay on 4 May 2026', fig: { amount: '9000' } });
		expect(story.at(1)).toMatchObject({ name: 'Left to pay on 7 Sep 2026', fig: { amount: '7400' } });
		expect(story.plates(1)).toMatchObject([{ id: 'owed', text: 'Left that day', fig: { amount: '7400' } }]);
		expect(story.plates(story.last).map((p) => p.id)).toEqual(['own', 'coil']);
		expect(story.press('coil')).toEqual({ place: story.last - 1 });
		expect([story.step(0, 1, null), story.step(0, -1, null), story.step(1, 1, 'owed')]).toEqual([1, null, null]);
		expect(story.dates.marks.map((m) => m.short)).toContain('7 Sep 2026');
		expect(islandOf(sheet).left?.(1)).toBeCloseTo(0.8222, 4);
	});
	it('MA-505 R1-f504: with nothing read on the day it was cleared, that end is a place of both as well', () => {
		const sheet = structuredClone(hardOf('paid_readings'));
		const draw = loanOf(sheet);
		if (draw.reads) draw.reads = draw.reads.slice(0, 2);
		const story = told(sheet);
		expect([story.last, islandOf(sheet).dial.last]).toEqual([2, 2]);
		expect(story.at(2).name).toBe('Nothing owed today');
		expect(islandOf(sheet).left?.(2)).toBe(0);
	});
	it('MA-505 R1-f508: the last payment rings its own row at the month its row turns to, and not a month before', () => {
		const over = LOANS.filter(([, s]) => loanOf(s).way === 'clear' && (loanOf(s).months ?? []).length > 0);
		expect(over.length).toBeGreaterThan(0);
		for (const [name, sheet] of over) {
			const story = told(sheet);
			const move = story.eventAt('last');
			if (typeof move !== 'object' || !('place' in move)) continue;
			expect(story.rings(move.place, null), name).toEqual(['last', 'ends']);
			expect(story.rings(move.place - 1, null), name).toEqual([]);
			const coil = story.press('coil');
			const month = told(sheet).at(typeof coil === 'object' && coil && 'place' in coil ? coil.place : -1).name;
			expect(story.plates(story.last).find((p) => p.id === 'coil')?.say, name).toContain(
				month.replace('Left then · ', '')
			);
		}
	});
});

describe('an open loan', () => {
	it('MA-505 R1-f502: the rate is asked for only where it is not on record, by the island and by its words alike', () => {
		for (const [name, sheet] of ALL.filter(([, s]) => s.drawn.draw.kind === 'loan' && loanOf(s).way === 'open')) {
			const [story, island] = [told(sheet), islandOf(sheet)];
			const { rate, payment } = knownOf(sheet);
			expect(island.gaps.includes('rate'), name).toBe(!rate);
			expect(island.gaps.includes('payment'), name).toBe(!payment);
			for (const gap of ['rate', 'payment', 'ends'] as const)
				expect(story.near(gap, story.last) !== null, `${name} ${gap}`).toBe(island.gaps.includes(gap));
			expect(new Set(story.plates(story.last).flatMap((p) => (p.part === 'owed' ? [] : [p.part]))), name).toEqual(
				new Set(island.gaps)
			);
		}
		expect(islandOf(hardOf('rate_no_payment')).gaps).toEqual(['payment', 'ends']);
		expect(islandOf(hardOf('rate_readings')).gaps).toEqual(['payment', 'ends']);
		expect(islandOf(hardOf('under_interest_open')).gaps).toEqual(['ends']);
	});
});

describe('a payment', () => {
	it('MA-505 R1-f505: under its interest it says so, and never that a rate on record is missing', () => {
		const under = told(hardOf('under_interest'));
		const pay = wordsOf(under.near('pay', 1));
		expect(pay).toContain('It does not cover the interest, so nothing comes off the loan.');
		expect(pay).not.toContain('not on record');
		for (const [name, sheet] of ALL)
			if (knownOf(sheet).rate) expect(allAt(told(sheet), 1), name).not.toContain('its rate is not');
		expect(wordsOf(told(hardOf('no_rate_payoff')).near('pay', 1))).toContain('its rate is not');
	});
	it('MA-505 QA-d2: the one looked into is at the month the island turns to', () => {
		for (const [name, sheet] of ALL) {
			const story = told(sheet);
			for (const place of everyPlace(story)) {
				const tale = story.near('pay', place);
				if (!tale) continue;
				const at = story.lies?.('pay', place) ?? place;
				expect(story.near('pay', at), name).toMatchObject({ name: tale.name });
				expect(islandOf(sheet).post(at), `${name} at ${String(at)}`).not.toBeNull();
			}
		}
		const [, later] = LOANS.find(([name]) => name === 'v5 car_loan_1') ?? [];
		const story = later && told(later);
		expect([story?.now, story?.lies?.('pay', 0), story?.lies?.('owed', 0)]).toEqual([0, 1, null]);
	});
	it('MA-505 R1-f511: behind its first plan a loan is above it, and no amount is under nothing', () => {
		const sheet = hardOf('behind_plan');
		const story = told(sheet);
		const pairs = everyPlace(story).flatMap((place) => story.near('own', place)?.pairs ?? []);
		const beside = pairs.filter((p) => p.label.endsWith(' the first plan'));
		expect(new Set(beside.map((p) => p.label))).toEqual(new Set(['Above the first plan']));
		expect(beside.every((p) => !p.fig?.amount.startsWith('-'))).toBe(true);
		const { drawn } = sheet;
		const loan = { ...drawn, draw: loanOf(sheet) };
		const way = wayOf(sheet, loan, false);
		const said = way.t.map((t) => JSON.stringify(sayingsOf(sheet, loan, way)(t).line));
		expect(said.some((text) => text.includes(' above the first plan.'))).toBe(true);
		expect(said.join(' ')).not.toMatch(/below the first plan|"-\d/);
		const shut = told(sheet, true)
			.near('own', story.now + 3)
			?.pairs?.map((p) => p.label);
		expect(shut, 'hidden, neither side is told').toContain('From the first plan');
	});
	it('MA-505 R1-f510: the day a loan was taken is only said to be by the month of its first payment', () => {
		const paid = ALL.filter(([, s]) => s.drawn.draw.kind === 'loan' && told(s).eventAt('first'));
		expect(paid.length).toBeGreaterThan(3);
		for (const [name, sheet] of paid) {
			const story = told(sheet);
			const first = loanOf(sheet).months?.[0]?.label ?? '';
			expect(story.at(0).name, name).toBe(`Borrowed by ${first}`);
			expect(story.dates.marks[0], name).toMatchObject({ short: 'Borrowed', sub: `by ${first}` });
			expect(story.near('owed', 0)?.name, name).toBe('Still owed at the start');
			expect(islandOf(sheet).stops.find((stop) => stop.at === 0)?.short, name).toMatch(/^by /);
		}
	});
	it('MA-505 QA-d5: a phone says that what comes off is not on record, as a laptop does', () => {
		for (const [name, sheet] of LOANS) {
			if (loanOf(sheet).way !== 'level') continue;
			const story = told(sheet);
			const [long, short] = [story.at(story.now).line, story.at(story.now).short].map((bits) =>
				(bits ?? []).map((bit) => bit.text ?? '').join('')
			);
			expect(short?.includes('not on record'), name).toBe(long?.includes('What comes off each month is not on record'));
			if (short?.includes('Nothing comes off it')) expect(loanOf(sheet).toCome, name).toBeGreaterThan(0);
		}
	});
});

describe('a card', () => {
	const cards = ALL.filter(([, sheet]) => sheet.drawn.draw.kind === 'card');
	it('MA-505 R1-f503: it is paid in full only where its statement asked for something and nothing of it is left', () => {
		for (const [name, sheet] of cards) {
			const { bill } = knownOf(sheet);
			for (const hidden of [false, true]) {
				const story = told(sheet, hidden);
				const all = [0, 1].map((side) => allAt(story, side)).join(' ');
				expect(
					/paid in full/i.test(all.replaceAll(/statement’s [\d.]* ?was paid in full/g, '')),
					`${name} ${all}`
				).toBe(bill === 'paid');
				expect(/still owed/i.test(all), name).toBe(bill === 'owed');
			}
			expect(facesOf(sheet).back?.foot?.startsWith('Paid in full') ?? false, name).toBe(bill === 'paid');
			expect(Boolean(facesOf(sheet).back?.tick), name).toBe(bill === 'paid' || bill === 'nothing');
		}
	});
	it('MA-505 R1-f503: a statement for nothing has nothing to pay, whatever was spent since', () => {
		for (const id of ['for_nothing', 'for_nothing_spent'] as const) {
			const sheet = hardOf(id);
			const story = told(sheet);
			for (const side of [0, 1]) {
				expect(story.plates(side)[1], id).toMatchObject({ id: 'own', text: 'Nothing to pay' });
				expect(story.near('owed', side), id).toBeNull();
				expect(wordsOf(story.at(side)), id).not.toMatch(/minimum|days left/i);
				expect(islandOf(sheet).left?.(side), id).toBe(0);
			}
			expect(facesOf(sheet).back, id).toMatchObject({ foot: 'Nothing to pay', tick: true });
			expect(story.range, id).toBeNull();
		}
		expect(told(hardOf('for_nothing_spent')).at(0)).toMatchObject({
			name: 'Owed today · 24 Dec',
			fig: { amount: '85' }
		});
	});
	it('MA-505 R1-f503: closed with a figure on it, a card says what was last on record and no more', () => {
		for (const [id, left] of [
			['closed_owing', '75'],
			['closed_owing_part', '75']
		] as const) {
			const sheet = hardOf(id);
			const story = told(sheet);
			expect(story.at(0), id).toMatchObject({ name: 'Last on record', fig: sheet.value });
			expect(story.plates(0)[1], id).toMatchObject({ id: 'owed', text: 'Last on record', fig: { amount: left } });
			expect(facesOf(sheet).front, id).toEqual({ head: 'Last on record', figure: '£75' });
			expect(facesOf(sheet).back?.foot, id).toMatch(/was due Mon 21 Dec$/i);
			expect(islandOf(sheet).left?.(0), id).toBeGreaterThan(0.7);
		}
		expect(facesOf(hardOf('closed_bare')).front).toEqual({ head: 'Last on record', figure: '£40' });
		expect(islandOf(hardOf('closed_bare')).left?.(0)).toBe(1);
		expect(facesOf(hardOf('closed_clear')).front).toMatchObject({ head: 'Owed today', figure: '£0', tick: true });
	});
	it('MA-505 R1-f506: each side is a place of the ruler that leads back to it', () => {
		for (const [name, sheet] of cards) {
			const { dates, side } = told(sheet);
			if (!side) continue;
			expect(dates.back(dates.on(1)), name).toBe(1);
			// both sides of a statement of today lie on today, where the slider says the side in hand
			if (dates.today > 0) expect(dates.back(dates.on(0)), name).toBe(0);
			else expect(name).toMatch(/^today/);
		}
	});
	it('MA-505 R1-f205 R1-f506 QA-d4: every arrow key goes by its direction, down to the statement and up to today', () => {
		for (const [name, sheet] of cards) {
			const { dates, side } = told(sheet);
			const to = (key: string) => dates.key?.(key);
			const sides = side ? [1, 1, 1, 1, 0, 0, 0, 0] : Array.from({ length: 8 }, () => undefined);
			expect(
				['ArrowLeft', 'ArrowDown', 'PageDown', 'Home', 'ArrowRight', 'ArrowUp', 'PageUp', 'End'].map(to),
				name
			).toEqual(sides);
			expect(to('Tab') ?? null, name).toBeNull();
		}
		expect(told(hardOf('closed_with_balance')).dates.key, 'a loan’s go along the ruler').toBeUndefined();
	});
	it('MA-505 R1-f509: paid on a day nobody knows, no fall is drawn, and none part paid on one', () => {
		for (const [name, sheet] of cards) {
			const { draw } = sheet.drawn;
			if (draw.kind !== 'card' || !draw.statement) continue;
			const { bill } = knownOf(sheet);
			const { range } = told(sheet);
			const some = draw.statement.leftY !== undefined && draw.statement.leftY < 1;
			const unknown = bill === 'nothing' || ((bill === 'paid' || some) && draw.statement.paidDay === undefined);
			expect(range === null, name).toBe(unknown || draw.statement.day === sheet.drawn.today);
			if (range && bill === 'paid') expect([range.left(0), range.left(range.to)], name).toEqual([1, 0]);
		}
		expect(told(hardOf('no_day')).range).toBeNull();
	});
});

describe('what the picture is called', () => {
	it('MA-505 R1-f512: a card is a card, and a loan a loan', () => {
		for (const [name, sheet] of ALL)
			expect(told(sheet).noun, name).toBe(sheet.drawn.draw.kind === 'card' ? 'the card' : 'the loan');
	});
	it('MA-505: an island knows what its sheet knows, and one drawn alone asks its drawing', () => {
		const sheet = hardOf('rate_no_payment');
		expect(modelOf(sheet.drawn, undefined, knownOf(sheet)).held.gaps).not.toContain('rate');
		expect(modelOf(sheet.drawn).held.gaps).toContain('rate');
		expect(HARD_LOANS.length + HARD_CARDS.length).toBe(HARD.length);
		expect(NEAR.length).toBeGreaterThan(10);
		expect(told(carLoan()).noun).toBe('the loan');
	});
});
