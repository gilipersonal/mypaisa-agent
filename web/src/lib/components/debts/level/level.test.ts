// MA-496: what a loan that does not fall is drawn from, what is said on the way, and where things stand in its picture.
import { describe, expect, it } from 'vitest';
import type { DebtDrawn, LoanDraw } from '#lib/wealth/debt-drawn.ts';
import type { SheetSection } from '#lib/wealth/records.ts';
import { caseOf } from '../loan/golden.ts';
import { SAMPLES } from '../samples/samples.ts';
import { spoken } from '../card/days.ts';
import { fieldOf } from './missing.ts';
import { CLEARED, PLANNED, WALKED } from './samples.ts';
import { dayWords, monthNo, monthWords, walkOf, type LoanDrawn } from './walk.ts';
import { lineAt, thingOf } from './words.ts';

const of = (sheet: { drawn: DebtDrawn }): LoanDrawn => sheet.drawn as LoanDrawn;
const HOME = of(SAMPLES.homeloan);
const OPEN = of(SAMPLES.balance);
const planned = of(PLANNED);
const cleared = of(CLEARED);
const walked = of(WALKED);
const JAN_2030 = monthNo('2030-01');
const having = (drawn: LoanDrawn, draw: Partial<LoanDraw>): LoanDrawn => ({
	...drawn,
	draw: { ...drawn.draw, ...draw }
});
const said = (drawn: LoanDrawn, at: number) => {
	const line = lineAt(drawn, walkOf(drawn), at);
	return [spoken(line.title, false), spoken(line.say, false)];
};

describe('MA-496: the months of a loan that does not fall', () => {
	it('MA-496: months and days are read as dates, never as a moment in the machine’s time zone', () => {
		expect(monthNo('2030-01')).toBe(monthNo('2030-01-31'));
		expect(monthWords(JAN_2030)).toBe('Jan 2030');
		expect(monthWords(JAN_2030 - 1)).toBe('Dec 2029');
		expect(dayWords('2027-01-01')).toBe('Fri 1 Jan');
	});

	it('MA-496: it is level to its last month, and there all of it goes at once', () => {
		const walk = walkOf(HOME);
		expect(walk.end).toBe(JAN_2030);
		expect(walk.t).toHaveLength(38);
		expect(walk.v.at(-1)).toBe(0);
		expect(new Set(walk.v.slice(0, -1))).toEqual(new Set([HOME.draw.leftY]));
		expect(walk.months).toHaveLength(37);
	});

	it('MA-496: with no months on record the end alone makes it, and a payment this month is a step', () => {
		const walk = walkOf(planned);
		expect(monthWords(walk.end ?? 0)).toBe('Sep 2027');
		expect(walk.t).toHaveLength(10);
		expect(walk.v).toEqual([...Array<number>(9).fill(planned.draw.leftY), 0]);
		const soon = having(HOME, { months: (HOME.draw.months ?? []).map((m, i) => (i ? m : { ...m, month: '2026-12' })) });
		expect(walkOf(soon).now, 'it begins the month before').toBe(monthNo('2026-11'));
		const { month: _month, ...noMonth } = planned.end;
		expect(walkOf({ ...planned, end: noMonth }).end, 'and with no end it has none').toBeNull();
		const { month: _end, ...ofMonths } = HOME.end;
		expect(walkOf({ ...having(HOME, {}), end: ofMonths }).end, 'the last month says it').toBe(JAN_2030);
	});

	it('MA-496: an open loan has no end', () => {
		const walk = walkOf(OPEN);
		expect(walk.end).toBeNull();
		expect(new Set(walk.v).size).toBe(1);
	});

	it('MA-496: hidden, every one is as high as any other, and only the dates are true', () => {
		for (const one of [HOME, planned]) {
			const walk = walkOf(one, true);
			expect(walk.end).toBe(walkOf(one).end);
			expect(new Set(walk.v)).toEqual(new Set([1, 0]));
		}
		expect(new Set(walkOf(walked, true).v), 'nor is it told that the past is known').toEqual(new Set([0]));
	});

	it('MA-496: a cleared loan is flat ground, or the way down that is on record', () => {
		expect(new Set(walkOf(cleared).v)).toEqual(new Set([0]));
		const walk = walkOf(walked);
		expect(walk.v[0], 'from what was borrowed').toBe(1);
		expect(walk.v.at(-1)).toBe(0);
		expect(walk.t.at(-1), 'and no further than today').toBe(monthNo('2026-12'));
		expect(walkOf(having(walked, { topIs: 'today' })).v[0], 'or from the first that is known').toBe(0.75);
		expect(walkOf(having(walked, { years: walked.draw.years?.slice(3) ?? [] })).v.every((y) => y === 0)).toBe(true);
		const months = (HOME.draw.months ?? []).slice(-6);
		const byMonth = walkOf(having(cleared, { months }));
		expect(byMonth.t).toHaveLength(7);
		expect(byMonth.months).toHaveLength(6);
	});
});

describe('MA-496: what is said on the way', () => {
	it('MA-496: today it is the next payment, by its day, and that nothing comes off', () => {
		expect(said(HOME, walkOf(HOME).now)).toEqual([
			'Fri 1 Jan, ₹16,473 of interest',
			'Nothing comes off the loan itself until Jan 2030, when it is all cleared at once.'
		]);
		const { marks: _marks, ...bare } = HOME.draw;
		const { lump: _lump, ...end } = HOME.end;
		expect(said({ ...HOME, draw: bare, end }, walkOf(HOME).now)).toEqual([
			'Jan 2027, ₹16,473 of interest',
			'Nothing comes off the loan itself until Jan 2030.'
		]);
	});

	it('MA-496: on the way it is the payments made and the interest so far; at the end it is free', () => {
		expect(said(HOME, walkOf(HOME).now + 1)[0]).toBe('Jan 2027, 1 payment made');
		expect(said(HOME, walkOf(HOME).now + 3)).toEqual([
			'Mar 2027, 3 payments made',
			'₹49,420 of interest so far. The loan is still as high as today.'
		]);
		expect(said(HOME, JAN_2030)).toEqual([
			'You are free of this in Jan 2030',
			'All ₹23,12,064 is cleared at once and the ₹16,473 a month stops, after ₹6,09,518 of interest.'
		]);
	});

	it('MA-496: with no payment on record it counts the months to go and promises no payment', () => {
		const walk = walkOf(planned);
		expect(said(planned, walk.now)[0]).toBe('You’ll be free of this in Sep 2027');
		expect(said(planned, walk.now + 8)[0]).toBe('Aug 2027, 1 month to go');
		expect(said(planned, walk.now)[1]).toContain('not on record');
		const { lump: _lump, ...end } = planned.end;
		expect(said({ ...planned, end }, walk.end ?? 0)[1]).toBe('Nothing more is owed on it after this month.');
	});

	it('MA-496: paying with no months on record, the payments are still counted', () => {
		const paying = having(planned, { toCome: 9 });
		const walk = walkOf(paying);
		expect(said(paying, walk.now)[0]).toBe('Jan 2027, the next payment');
		expect(said(paying, walk.now + 2)).toEqual(['Feb 2027, 2 payments made', 'The loan is still as high as today.']);
	});

	it('MA-496: an open loan says the api’s words, and a cleared one what was left then', () => {
		expect(said(OPEN, walkOf(OPEN).now)[0]).toBe('No end date is on record');
		const walk = walkOf(walked);
		expect(said(walked, walk.now)).toEqual(['You owe nothing on this', 'Nothing is left to pay on it.']);
		expect(said(walked, monthNo('2024-12'))).toEqual(['2024', '£2,844 paid, and £4,680 left at the end of it.']);
		expect(said(walked, walk.t[0] ?? 0)).toEqual(['Dec 2022', '£9,600 borrowed.']);
		expect(said(having(walked, { topIs: 'today' }), walk.t[0] ?? 0)[1]).toBe('Before the first year on record.');
		const byMonth = having(cleared, { months: (HOME.draw.months ?? []).slice(-6) });
		expect(said(byMonth, monthNo('2029-09'))).toEqual(['Sep 2029', '₹23,12,064 was left after it.']);
	});

	it('MA-496: the island says what it is, and promises nothing the record does not say was bought', () => {
		const at = (drawn: LoanDrawn, more = 0) => {
			const walk = walkOf(drawn);
			const { name, say } = thingOf(drawn, walk, walk.now + more);
			return `${name}: ${say}`;
		};
		expect(at(HOME)).toBe('Flat, Lake View: under construction');
		expect(at(HOME, 37)).toBe('Flat, Lake View: free of this in Jan 2030');
		expect(at({ ...HOME, beingBuilt: false })).toBe('Flat, Lake View: yours in Jan 2030');
		expect(at(planned)).toBe('Personal loan: ends Sep 2027');
		expect(at(OPEN)).toBe('Personal loan: no end date on record');
		expect(at(cleared)).toBe('The car: all yours');
		expect(at(walked, -12)).toBe('The car: yours in 2026');
		expect(at({ ...cleared, kind: 'personal_loan' })).toBe('Car loan: nothing owed');
		expect(at({ ...walked, kind: 'personal_loan' }, -12)).toBe('Car loan: nothing owed from 2026');
	});
});

describe('MA-505: what fills an empty place in the ground', () => {
	const stats = (...ids: string[]): SheetSection => ({
		kind: 'stats',
		title: '',
		aside: '',
		cols: 2,
		stats: ids.map((id) => ({ id, label: id, text: '', note: '', edit: { field: id } as never }))
	});
	it('MA-505: an end date can be added wherever none is on record, also where the api says so among the figures', () => {
		expect(fieldOf(SAMPLES.balance, 'ends')).toBe('ends');
		expect(fieldOf(caseOf('nothing_known'), 'ends')).toBe('ends');
		expect(fieldOf({ sections: [stats('rate')] }, 'rate')).toBe('rate');
		expect(
			fieldOf({ sections: [stats('rate')] }, 'payment'),
			'it has no pencil, so it is said in the chat'
		).toBeUndefined();
	});
});
