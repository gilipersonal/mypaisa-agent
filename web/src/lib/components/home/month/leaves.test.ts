// MA-481: the calendar leaves' plain sums: days shared and dated from their own text, the leaves that flip past, and how
// large an amount is set. The gate runs this file on Kolkata's and St John's clocks too.
import { describe, expect, it } from 'vitest';
import type { Payout } from '#lib/wealth/home.ts';
import { ONE_PX, aboutOf, daysOf, flipsOf, isDayPaid, leafSaid, nextSaid, saysOnce, sizesOf } from './leaves.ts';

const fig = { amount: '100', currency: 'GBP' } as const;
const payout = (id: string, on: string, days: number, more: Partial<Payout> = {}): Payout => ({
	id,
	name: id,
	href: `/assets/${id}`,
	gets: fig,
	whose: 'Akash',
	day: on,
	soFar: fig,
	on,
	days,
	wait: 'in a while',
	place: id,
	...more
});
const first = <T>(all: readonly T[]): T => {
	const [one] = all;
	if (one === undefined) throw new Error('none');
	return one;
};
const day = (on: string, days: number, more: Partial<Payout> = {}) => first(daysOf([payout('a', on, days, more)]));

describe('MA-481 AC1: a day is one leaf', () => {
	it('MA-481 AC1: payouts of one day share it, and the days keep the api’s order', () => {
		const days = daysOf([
			payout('a', '2027-03-12', 78),
			payout('b', '2027-03-12', 78),
			payout('c', '2027-03-18', 84),
			payout('d', '2027-03-19', 85)
		]);
		expect(days.map((d) => [d.on, d.rows.map((r) => r.id).join('')])).toEqual([
			['2027-03-12', 'ab'],
			['2027-03-18', 'c'],
			['2027-03-19', 'd']
		]);
	});

	it('MA-481 AC1: the date is the text’s own, and the year is left off in the household’s current one', () => {
		expect(day('2027-03-01', 67).leaf).toEqual({ month: 'Mar', day: '1', year: '2027' });
		expect(day('2026-12-31', 7).leaf).toEqual({ month: 'Dec', day: '31' });
		// today is 31 Dec 2026: the day after is another year, and one gone by is this one
		expect(day('2027-01-01', 1).leaf).toEqual({ month: 'Jan', day: '1', year: '2027' });
		expect(day('2026-12-12', -19).leaf).toEqual({ month: 'Dec', day: '12' });
	});

	it('MA-481 AC1: the leaves that flip past start at today and stop short of the day, more of them the further it is', () => {
		const names = (on: string, days: number) =>
			flipsOf(day(on, days)).map((l) => `${l.day} ${l.month} ${l.year ?? ''}`);
		expect(names('2027-03-12', 78)).toEqual(['24 Dec ', '1 Feb 2027']);
		expect(names('2027-06-03', 161)).toHaveLength(3);
		expect(names('2036-01-01', 3295)).toHaveLength(5);
		expect(names('2026-12-25', 1)).toEqual(['24 Dec ']);
		expect(names('2026-12-24', 0)).toEqual([]);
		expect(names('2026-12-12', -12)).toEqual([]);
	});

	it('MA-481 AC1: what a day’s payouts have in common is said once, and only when it is all in common', () => {
		const two = (more: Partial<Payout>) =>
			first(
				daysOf([
					payout('a', '2027-03-12', 78, { what: '1 yr deposit' }),
					payout('b', '2027-03-12', 78, { what: '1 yr deposit', ...more })
				])
			);
		expect(saysOnce(two({}))).toBe(true);
		expect(saysOnce(two({ whose: 'Mani' }))).toBe(false);
		expect(saysOnce(two({ note: 'sum assured' }))).toBe(false);
		expect(saysOnce(day('2027-03-12', 78))).toBe(false);
	});

	it('MA-481 AC1: the quiet line leaves out what it has not got', () => {
		expect(aboutOf(payout('a', '2027-03-12', 78, { what: 'Policy', note: 'sum assured' }))).toBe(
			'Policy · sum assured'
		);
		expect(aboutOf(payout('a', '2027-03-12', 78, { note: 'sum assured' }))).toBe('sum assured');
		expect(aboutOf(payout('a', '2027-03-12', 78))).toBe('');
	});
});

describe('MA-481 AC2: what a leaf says', () => {
	it('MA-483 AC1: paid by the month shown, or how soon, and what it opens', () => {
		const d = day('2027-03-12', 78, { day: '12 Mar 2027', wait: 'in 11 weeks', atMonth: 3 });
		const at = { next: false, by: 'Mar 2027' };
		expect(leafSaid(d, { ...at, paid: true })).toBe('12 Mar 2027, paid by Mar 2027. About this payout');
		expect(leafSaid(d, { ...at, paid: false, next: true })).toBe(
			'12 Mar 2027, the next to pay out, in 11 weeks. About this payout'
		);
		const two = first(daysOf([payout('a', '2027-03-12', 78), payout('b', '2027-03-12', 78)]));
		expect(leafSaid(two, { ...at, paid: false })).toBe('2027-03-12, in a while. About the 2 payouts');
		expect([isDayPaid(d, 0), isDayPaid(d, 2), isDayPaid(d, 3)]).toEqual([false, false, true]);
	});

	it('MA-481 AC2: the next day in a sentence', () => {
		expect(nextSaid(payout('a', '2027-03-12', 78, { day: '12 Mar 2027' }))).toBe('is 12 Mar 2027');
		expect(nextSaid(payout('a', '2026-12-12', -12, { day: 'Was due 12 Dec 2026' }))).toBe('was due 12 Dec 2026');
	});
});

describe('MA-481 AC5: how large an amount is set', () => {
	const of = (...shares: (number | undefined)[]) =>
		sizesOf(shares.map((share, i) => payout(String(i), '2027-03-12', 78, share === undefined ? {} : { share })));

	it('MA-481 AC5: from 15 to 23 px by its share of the largest, and quiet under a twentieth of it', () => {
		expect([...(of(0.6, 0.3, 0.03, 0.02)?.values() ?? [])]).toEqual([
			{ px: 23, small: false, part: 0.6 },
			{ px: 19, small: false, part: 0.3 },
			{ px: 15.4, small: false, part: 0.03 },
			{ px: 15.3, small: true, part: 0.02 }
		]);
	});

	it('MA-481 AC5: any share missing, or nothing to share, gives no sizes at all', () => {
		expect(of(0.6, undefined)).toBeUndefined();
		expect(of(undefined, undefined)).toBeUndefined();
		expect(of(0, 0)).toBeUndefined();
		expect(ONE_PX).toBeGreaterThanOrEqual(15);
	});
});
