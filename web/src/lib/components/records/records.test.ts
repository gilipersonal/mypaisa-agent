import { describe, expect, it } from 'vitest';
import { areaPath, labelSide, linePath } from './chart.ts';
import { assetsView } from './filters.svelte.ts';
import { pieces, spoken } from './mask.ts';
import { listWords } from './words.ts';

describe('amounts hidden on Assets and Debts', () => {
	it('MA-217 AC4: each amount in a sentence is a block, while a rate, a unit price, a share and a date stay', () => {
		const text =
			'UK and India, in pounds at £1 = ₹112.50 (ECB, Fri 23 Oct). Paid in £4,089 and −₹10,000; ₹6 lakh, £400k.';
		expect(
			pieces(text, true)
				.filter((p) => p.hide)
				.map((p) => p.text)
		).toEqual(['£4,089', '−₹10,000', '₹6 lakh', '£400k']);
		expect(spoken('6,437.512 units × ₹87.30, the NAV', true, ['6,437.512'])).toBe('hidden units × ₹87.30, the NAV');
		expect(pieces('XIRR 10.7% · 22.2% on what went in', true)).toEqual([
			{ text: 'XIRR 10.7% · 22.2% on what went in', hide: false }
		]);
	});

	it('MA-217 AC4: nothing is hidden while amounts are shown', () => {
		expect(pieces('£415,000', false)).toEqual([{ text: '£415,000', hide: false }]);
	});
});

describe('the record charts', () => {
	it('MA-217 AC2: a line and its area on the 100 by 100 box, and steps that hold each value', () => {
		expect(
			linePath([
				[0, 0],
				[1, 1]
			])
		).toBe('M0.00 100.00 L100.00 0.00');
		expect(
			linePath(
				[
					[0, 0],
					[0.5, 0.5]
				],
				true
			)
		).toBe('M0.00 100.00 L50.00 100.00 L50.00 50.00');
		expect(
			areaPath([
				[0, 0.5],
				[1, 1]
			])
		).toBe('M0.00 50.00 L100.00 0.00 L100.00 100.00 L0.00 100.00 Z');
		expect([linePath([]), areaPath([])]).toEqual(['', '']);
		expect([labelSide(0.95), labelSide(0.05), labelSide(0.5)]).toEqual(['al', 'ar', '']);
	});
});

describe('the Assets filters, kept for the visit', () => {
	it('MA-217 AC1: set, cleared, and a kind opened under More', () => {
		assetsView.set({ country: 'IN' });
		expect([assetsView.filters.country, assetsView.filtered]).toEqual(['IN', true]);
		assetsView.clear();
		expect(assetsView.filtered).toBe(false);
		assetsView.toggle('investments');
		expect(assetsView.opened.has('investments')).toBe(true);
		assetsView.toggle('investments');
		expect(assetsView.opened.has('investments')).toBe(false);
		expect([listWords([]), listWords(['A']), listWords(['A', 'B', 'C'])]).toEqual(['', 'A', 'A, B and C']);
	});
});
