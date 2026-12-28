import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import Cases from './graph-cases.svelte';
import { shares, uncosted, type HeldSheet } from './graph-samples.ts';
import {
	blocksOf,
	countOf,
	cut,
	eachText,
	gainOf,
	HIDDEN,
	hiddenHeights,
	putOf,
	stackOf,
	worthOf
} from './holding-block.ts';

const draw = (sheet: HeldSheet, more: { lit?: string; tried?: number; masked?: boolean } = {}): string =>
	render(Cases, { props: { sheet, ...more } }).body;
const words = (html: string): string => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
/** What is seen, and what a screen reader hears. */
const told = (html: string): string =>
	[words(html), ...[...html.matchAll(/aria-(?:label|valuetext)="([^"]*)"/g)].map((m) => m[1])].join(' | ');
const styles = (html: string): string => [...html.matchAll(/style="([^"]*)"/g)].map((m) => m[1]).join('|');

describe('MA-489 1a: shares cut into blocks', () => {
	it.each([
		[1, 0.2, 5],
		[7, 1, 7],
		[25, 1, 25],
		[174, 10, 18],
		[220, 10, 22],
		[6437.512, 500, 13],
		[0.4983, 0.05, 10],
		[1.6, 0.2, 8]
	])('%d shares are blocks of %d, %i of them', (n, each, count) => {
		const got = blocksOf(n);
		expect(got.each).toBeCloseTo(each, 9);
		expect(got.cols).toHaveLength(count);
		expect(got.cols.reduce((a, b) => a + b, 0) * got.each).toBeCloseTo(n, 5);
	});

	it.each([1e-6, 0.003, 3, 26, 999, 1_234_567, 9e9])('draws at most 25 blocks of %d', (n) => {
		expect(blocksOf(n).cols.length).toBeLessThanOrEqual(25);
	});

	it('says how many a block stands for, and reads the count from its words', () => {
		expect(eachText(blocksOf(220))).toBe('10 to a block');
		expect(eachText(blocksOf(12))).toBe('a block each');
		expect(eachText(HIDDEN)).toBeUndefined();
		expect(countOf('1,240.5')).toBe(1240.5);
		expect(countOf('••••')).toBeUndefined();
	});

	it('stacks a gain over what went in, and a loss under it', () => {
		expect(stackOf(0.7, 0.5, 0.13)).toMatchObject({ low: 0.5, high: 0.7, fell: false, tight: false });
		expect(stackOf(0.4, 0.5, 0.13)).toMatchObject({ low: 0.4, high: 0.5, fell: true });
		expect(stackOf(0.55, 0.5, 0.13).tight).toBe(true);
		expect(cut(0.25, 0.75)).toBe('inset(25.000% 0 25.000% 0)');
	});

	it('takes its words from the page: at rest the record’s own, at a stop the stop’s', () => {
		const sheet = shares();
		const stop = sheet.trail?.whatIf?.stops[0];
		expect(gainOf(sheet, undefined)).toEqual({ fig: { amount: '88000', currency: 'INR', pre: '▲ ' }, up: true });
		expect(gainOf(sheet, stop)?.up).toBe(false);
		expect(worthOf(sheet, stop).amount).toBe('154000');
		expect(putOf(sheet)?.amount).toBe('220000');
	});
});

describe('MA-489 1a: shares drawn', () => {
	it('says the price, the price paid, what went in, the gain and how many', () => {
		const text = words(draw(shares()));
		for (const said of ['₹1,400.00', '₹1,000.00', '₹2,20,000', '▲ ₹88,000', '₹3,08,000', '220 shares', '10 to a block'])
			expect(text).toContain(said);
	});

	it('draws a loss as one', () => {
		const html = draw(shares(false));
		expect(words(html)).toContain('▼ ₹44,000');
		expect(html).toContain('is-fell');
	});

	it('moves to the heights a What if sends, and says its figures', () => {
		const html = draw(shares(), { tried: 0 });
		expect(html).toContain(cut(0, 0.35));
		expect(words(html)).toContain('₹1,54,000');
		expect(html).not.toBe(draw(shares()));
	});

	it('draws no paid line, gain or cost that is not on record', () => {
		const text = words(draw(uncosted()));
		expect(text).toContain('NAV');
		expect(text).toContain('0.4983 units');
		expect(text).not.toMatch(/Paid|gain|went in|loss/);
	});

	it('with amounts hidden, says no count or amount and draws every holding alike', () => {
		const [a, b] = [shares(), shares()];
		b.picture.draw = { ...b.picture.draw, held: '3', priceY: 0.9, putY: 0.1 };
		const html = draw(a, { masked: true });
		expect(words(html)).toContain('Not to scale while hidden');
		expect(told(html)).not.toMatch(/220|1,?400|88,?000|1,?000/);
		expect(styles(draw(b, { masked: true }))).toBe(styles(html));
		expect(hiddenHeights(false, true).paid).toBeUndefined();
	});
});
