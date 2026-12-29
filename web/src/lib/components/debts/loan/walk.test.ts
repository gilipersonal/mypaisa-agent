import { describe, expect, it } from 'vitest';
import { SAMPLES } from '../samples/samples.ts';
import type { LoanDraw } from '#lib/wealth/debt-drawn.ts';
import { carLoan } from './made-up.ts';
import type { DrawnSheet } from './picture.ts';
import { linesOf, monthNo, opened, placeOf, sayingsOf, wayOf } from './walk.ts';

const loan = (sheet: DrawnSheet) => sheet as DrawnSheet & { drawn: { draw: LoanDraw } };
const mortgage = loan(SAMPLES.mortgage);
const { draw } = mortgage.drawn;
const rows = draw.months ?? [];
const way = wayOf(mortgage, mortgage.drawn, false);
const says = sayingsOf(mortgage, mortgage.drawn, way);
const words = (bits: readonly { text?: string; fig?: { amount: string } }[]) =>
	bits.map((b) => b.fig?.amount ?? b.text ?? '').join('');

describe('MA-496: the way through a loan that repays', () => {
	it('MA-496: a day and a month are the same whole number, and years follow on', () => {
		expect(monthNo('2026-12')).toBe(monthNo('2026-12-31'));
		expect(monthNo('2027-01') - monthNo('2026-12')).toBe(1);
	});

	it('MA-496: starts in the month before the first payment, at what was borrowed, and ends at nothing', () => {
		expect(way.first).toBe(monthNo('2021-06'));
		expect(way.v[0]).toBe(1);
		expect(way.last).toBe(monthNo('2045-10'));
		expect(way.v.at(-1)).toBe(0);
		expect(way.t).toHaveLength(rows.length + 1);
		expect(way.past).toBe(true);
	});

	it('MA-496: today stands on the last payment made, and each payment made has its notch', () => {
		expect(way.now).toBe(monthNo('2026-12'));
		expect(way.paid).toHaveLength(draw.soFar?.payments ?? 0);
		expect(way.paid.at(-1)).toBe(way.now);
	});

	it('MA-496: stops at the moments that matter, in order, and never at two in one month', () => {
		expect(way.stops.map((s) => s.id)).toEqual(['start', 'overpaid', 'today', 'fixed', 'end']);
		expect(new Set(way.stops.map((s) => s.t)).size).toBe(way.stops.length);
		expect(way.stops.find((s) => s.id === 'fixed')?.rings).toEqual(['fixed', 'rate', 'then']);
	});

	it('MA-496: the first plan goes on to its own later end', () => {
		expect(way.plan?.end).toBe('Jun 2046');
		expect(way.plan?.t.at(-1)).toBe(monthNo('2046-06'));
		expect(way.plan?.v.at(-1)).toBe(0);
	});

	it('MA-496: hidden, no height tells an amount: one level, down at the end, and no plan', () => {
		const shut = wayOf(mortgage, mortgage.drawn, true);
		expect(new Set(shut.v.slice(0, -1))).toEqual(new Set([1]));
		expect(shut.v.at(-1)).toBe(0);
		expect(shut.plan).toBeUndefined();
		expect(shut.t).toEqual(way.t);
	});

	it('MA-496: a month out of the way is the nearest one on it', () => {
		expect(placeOf(way, way.first - 5)).toBe(0);
		expect(placeOf(way, way.last + 5)).toBe(rows.length);
	});
});

describe('MA-496: what a month says', () => {
	it('MA-496: every month reads the api’s own row, none of it worked out', () => {
		rows.forEach((row, i) => {
			const said = says(way.first + i + 1);
			if (said.t !== way.now) expect(said.fig).toEqual(row.left);
			expect(said.paid?.total).toEqual(row.paid);
			expect(said.paid?.parts.map((p) => p.fig)).toEqual([row.off, row.interest]);
		});
	});

	it('MA-496: today is the record’s figure, the next payment and how many were made', () => {
		const said = says(way.now);
		expect([said.name, said.note]).toEqual(['Today', 'left to pay']);
		expect(said.fig).toEqual(mortgage.value);
		expect(said.paid?.label).toBe('Paid so far');
		expect(words(said.line)).toContain('66 payments made.');
		expect(said.still?.total).toEqual(rows[65]?.still);
	});

	it('MA-496: a note that ends itself is given no second full stop', () => {
		const asked = structuredClone(mortgage);
		for (const s of asked.sections)
			if (s.kind === 'events') for (const r of s.rows) if (r.id === 'next') r.note = 'was January’s EMI paid?';
		const said = sayingsOf(asked, asked.drawn, way)(way.now);
		expect(words(said.line)).toContain('was January’s EMI paid? 66 payments made.');
	});

	it('MA-496: before the first payment nothing is paid: what was borrowed and all there is to pay', () => {
		const said = says(way.first);
		expect([said.name, said.note]).toEqual(['The start', 'borrowed']);
		expect(said.fig).toEqual(draw.top);
		expect(said.paid?.label).toBe('To pay in all, to Oct 2045');
		expect(said.paid?.total).toEqual(draw.all);
		expect(said.still).toBeUndefined();
	});

	it('MA-496: a month walked, a month to come and the end each say which they are', () => {
		expect(words(says(monthNo('2025-04')).line)).toBe('Payment 46 of 66 made. 5243 below the first plan.');
		expect(says(monthNo('2025-04')).paid?.label).toBe('Paid by then');
		expect(words(says(monthNo('2030-01')).line)).toMatch(/^Payment 103, still to come\./);
		expect(says(monthNo('2030-01')).paid?.label).toBe('Paid by then, on this plan');
		const end = says(way.last);
		expect(end.note).toBe('left to pay');
		expect(words(end.line)).toBe(
			'Its last payment is in Oct 2045. The first plan said Jun 2046. Home, Northgate is all yours.'
		);
		expect(end.still).toBeUndefined();
	});

	it('MA-496: an overpayment says what it did, and the end of the fixed rate what comes then', () => {
		expect(words(says(monthNo('2024-03')).line)).toMatch(/^Overpaid · Fri 1 Mar 2024, 5000: /);
		expect(words(says(monthNo('2028-06')).line)).toMatch(/^Fixed rate ends · Fri 30 Jun 2028\. Then variable: /);
	});

	it('MA-496: the card keeps the lines its longest sentence takes, three at most, and no empty ones', () => {
		expect(linesOf([[{ text: 'Its last payment is in Apr 2027.' }]])).toBe(1);
		expect(linesOf([[{ text: 'a'.repeat(40) }, { fig: { amount: '1', currency: 'GBP' } }], []])).toBe(2);
		expect(linesOf([[{ text: 'a'.repeat(400) }]])).toBe(3);
		expect(linesOf([])).toBe(1);
	});

	it('MA-496: the cut before the first payment is all still to come', () => {
		const before = opened({ off: 0.1, interest: 0.2, interestLeft: 0.3, left: 0.4 });
		expect(before.left).toBeCloseTo(0.5);
		expect(before.toCome).toBeCloseTo(0.5);
	});
});

describe('MA-496: a loan whose past is not on record', () => {
	it('MA-496: starts today at what is left, with nothing walked, no notch and no start to go back to', () => {
		const car = carLoan();
		const its = wayOf(car, car.drawn, false);
		expect([its.first, its.now, its.past]).toEqual([monthNo('2026-12'), monthNo('2026-12'), false]);
		expect(its.paid).toEqual([]);
		expect(its.stops.map((s) => s.id)).toEqual(['today', 'end']);
		const said = sayingsOf(car, car.drawn, its);
		expect(said(its.now).fig.amount).toBe('960');
		expect(said(its.now).paid?.total.amount).toBe('1000');
		expect(said(its.now + 1).paid?.label).toBe('Paid by then, from today');
		expect(words(said(its.last).line)).toBe('Its last payment is in Apr 2027.');
	});

	it('MA-496: with no rate on record it says what is paid and never splits it', () => {
		const car = carLoan(false);
		const its = wayOf(car, car.drawn, false);
		const said = sayingsOf(car, car.drawn, its);
		for (const t of its.t) {
			expect(said(t).paid?.parts).toEqual([]);
			expect(said(t).still).toBeUndefined();
		}
		expect(words(said(its.now + 2).sub)).toBe('500 paid');
	});
});
