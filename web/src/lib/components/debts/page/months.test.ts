import { describe, expect, it } from 'vitest';
import { hidePage } from '../hide.ts';
import { dated, endless, only, threefold, WHOLE } from './cases.ts';
import {
	endsWord,
	heightsOf,
	leafOf,
	lengthsOf,
	loansOf,
	marksOf,
	monthOf,
	namesOf,
	nearYears,
	sayMonth,
	sheetsOf,
	shortName,
	stopsOf,
	untilWord,
	walkOf
} from './months.ts';
import type { RangePage } from './walk.svelte.ts';

const TODAY = monthOf('2026-12') - 1;
const setOut = (page: RangePage) => {
	const t = walkOf(page.drawn, page.summary.runoff.months);
	const loans = loansOf(page.drawn, t[0] ?? 0);
	return { t, loans, stops: stopsOf(loans) };
};
const names = (page: RangePage) => setOut(page).loans.map((l) => l.short);

describe('MA-496: the months of the walk', () => {
	it('MA-496: a month is one whole number, read back as it is said', () => {
		expect(sayMonth(monthOf('2027-03'))).toBe('Mar 2027');
		expect(sayMonth(monthOf('2026-12-31') + 1)).toBe('Jan 2027');
		expect(monthOf('2045-10') - monthOf('2026-12')).toBe(226);
	});

	it('MA-496: a day is a leaf of the calendar, the same on any clock', () => {
		expect(leafOf('2026-12-05')).toEqual({ month: 'Dec', day: '5', weekday: 'Sat' });
	});

	it('MA-496: the walk begins today and has every month of the run-off, to the last end', () => {
		const { t, stops } = setOut(WHOLE);
		expect(t[0]).toBe(TODAY);
		expect(t).toHaveLength(WHOLE.summary.runoff.months.length + 1);
		expect(t.at(-1)).toBe(stops.at(-1)?.t);
	});

	it('MA-496: with nothing worked out it runs from the document’s own day to the last date there is', () => {
		const { t } = setOut({
			...only((d) => d.id === 'car_loan_1', dated),
			summary: { ...WHOLE.summary, runoff: { ...WHOLE.summary.runoff, months: [] } }
		});
		expect(t[0]).toBe(monthOf(WHOLE.drawn.today));
		expect(sayMonth(t.at(-1) ?? 0)).toBe('Jul 2030');
	});
});

describe('MA-496: which loans end, and when', () => {
	it('MA-496: they stand in the order they end, the smaller of two first, and a card is none of them', () => {
		expect(names(WHOLE)).toEqual([
			'Phone plan',
			'Harbour',
			'Northgate',
			'Car loan',
			'Lake View',
			'Park Road',
			'Banyan Bank',
			'Car finance',
			'Mortgage'
		]);
	});

	it('MA-496: while amounts are hidden, two that end together stand by name, whichever is the larger', () => {
		const hidden = { ...WHOLE, drawn: hidePage(WHOLE.drawn) };
		const turned = { ...hidden, drawn: { ...hidden.drawn, debts: hidden.drawn.debts.toReversed() } };
		expect(names(hidden)).toEqual(names(turned));
		expect(setOut(hidden).stops.map((s) => s.t)).toEqual(setOut(WHOLE).stops.map((s) => s.t));
	});

	it('MA-496: each ends in the month the api says it is gone', () => {
		const { loans, t } = setOut(WHOLE);
		for (const loan of loans) {
			expect(loan.ends).toBe((t[0] ?? 0) + 1 + (loan.at ?? NaN));
			expect(sayMonth(loan.ends ?? 0)).toBe(loan.end.label);
		}
	});

	it('MA-496: one with no end is last, ends nowhere, and lies level all the way', () => {
		const { loans, stops, t } = setOut(
			only(
				(d) => ['car', 'bnpl_1'].includes(d.id),
				(d) => (d.id === 'bnpl_1' ? endless(d) : d)
			)
		);
		expect(loans.map((l) => [l.id, l.ends === null])).toEqual([
			['car', false],
			['bnpl_1', true]
		]);
		expect(stops).toHaveLength(1);
		const flat = loans.at(-1);
		if (!flat) throw new Error('no loan');
		expect(new Set(lengthsOf(flat, t))).toEqual(new Set([flat.size]));
		expect(untilWord(flat, TODAY)).toBe('No end date on record');
	});

	it('MA-496: a flag stands at each month something ends, named for all that do', () => {
		const { stops } = setOut(WHOLE);
		expect(marksOf(stops).map((m) => m.say)).toEqual([
			'Mar 2027: Phone plan is paid off',
			'Sep 2027: Harbour and Northgate are paid off',
			'Feb 2029: Car loan is paid off',
			'Jan 2030: Lake View and Park Road are paid off',
			'Jul 2030: Banyan Bank and Car finance are paid off',
			'Oct 2045: The mortgage is paid off'
		]);
	});

	it('MA-496: more than three that end together are two and a count', () => {
		const [first] = setOut(threefold()).stops.toReversed();
		expect(endsWord(first?.who ?? [])).toBe('The mortgage, the mortgage and the mortgage are paid off');
		const second = setOut(threefold()).stops[1];
		expect(namesOf(second?.who ?? [])).toBe('Harbour, Harbour and 4 more');
	});

	it('MA-496: the near years are drawn wider only where one end is far beyond the rest', () => {
		const { stops, t } = setOut(WHOLE);
		expect(sayMonth(nearYears(stops, t[0] ?? 0, 0.6)?.t ?? 0)).toBe('Aug 2030');
		expect(nearYears(stops.slice(0, 1), t[0] ?? 0, 0.6)).toBeUndefined();
		expect(nearYears(stops.slice(0, 5), t[0] ?? 0, 0.6)).toBeUndefined();
	});
});

describe('MA-496: the paper', () => {
	it('MA-496: the last to end lies at the bottom, and all of it stands as high as what is owed', () => {
		const { loans, t } = setOut(WHOLE);
		const sheets = sheetsOf(loans, t);
		expect(sheets[0]?.id).toBe('mortgage');
		expect(sheets.at(-1)?.id).toBe('bnpl_1');
		const tall = heightsOf(sheets, t);
		// its scale is the api's: what matters is that it is as much higher than the mortgage as all of it is more
		expect((tall[0] ?? 0) / (sheets[0]?.v[0] ?? 1)).toBeCloseTo(319303 / 223080, 2);
		expect(tall.at(-1)).toBe(0);
		for (const [i, h] of tall.entries()) if (i > 0) expect(h).toBeLessThanOrEqual((tall[i - 1] ?? 0) + 1e-9);
	});

	it('MA-496: hidden, every sheet is as thick as the next and level to its end, so no length says an amount', () => {
		const { loans, t } = setOut({ ...WHOLE, drawn: hidePage(WHOLE.drawn) });
		for (const s of sheetsOf(loans, t)) expect(new Set(s.v)).toEqual(new Set([1, 0]));
	});

	it('MA-496: a sheet of which a member has no part is not theirs', () => {
		const { loans, t } = setOut(WHOLE);
		expect(sheetsOf(loans, t, (l) => (l.id === 'mortgage' ? 0.5 : 0)).map((s) => s.id)).toEqual(['mortgage']);
	});
});

describe('MA-496: what a loan is called and when it is said to end', () => {
	it('MA-496: its place, else who it is with, else what it is', () => {
		expect(shortName({ kind: 'home_loan', title: 'Home loan', by: 'Lotus Bank (Lake View, pre-EMI)' })).toBe(
			'Lake View'
		);
		expect(shortName({ kind: 'personal_loan', title: 'Personal loan', by: 'Harbour' })).toBe('Harbour');
		expect(shortName({ kind: 'personal_loan', title: 'Personal loan' })).toBe('Personal loan');
		expect(shortName({ kind: 'mortgage', title: 'Mortgage', by: 'Willow' })).toBe('Mortgage');
	});

	it('MA-496: brackets that only say how it is paid are not its place, as on Home’s stones', () => {
		const loan = (by: string) => shortName({ kind: 'home_loan', title: 'Home loan', by });
		expect(loan('Banyan (pre-EMI)')).toBe('Banyan');
		expect(loan('Banyan (5-year fixed, interest-only)')).toBe('Banyan');
		expect(loan('Lotus (interest only, Lake View)')).toBe('Lake View');
		expect(loan('Lotus (Fixedby Lane)')).toBe('Fixedby Lane');
	});

	it('MA-496: a payoff is a plan, a schedule ends, and past its month it is paid off', () => {
		const { loans } = setOut(WHOLE);
		const of = (id: string) => loans.find((l) => l.id === id);
		const [phone, park] = [of('bnpl_1'), of('home_loan_1')];
		if (!phone || !park) throw new Error('the sample changed');
		expect(untilWord(phone, TODAY)).toBe('Ends Mar 2027');
		expect(untilWord(park, TODAY)).toBe('To be paid off Jan 2030');
		expect(untilWord(phone, phone.ends ?? 0)).toBe('Paid off Mar 2027');
	});
});
