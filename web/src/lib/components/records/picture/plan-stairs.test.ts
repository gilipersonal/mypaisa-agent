import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import Cases from './graph-cases.svelte';
import { fund } from './graph-samples.ts';
import { monthLit, monthOf, stairAt, stairsOf, worthAt, yearsOf } from './plan-stairs.ts';

const draw = (count: number, more: { lit?: string; tried?: number; masked?: boolean } = {}): string =>
	render(Cases, { props: { sheet: fund(count), ...more } }).body;
const words = (html: string): string => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
/** What is seen, and what a screen reader hears. */
const told = (html: string): string =>
	[words(html), ...[...html.matchAll(/aria-(?:label|valuetext)="([^"]*)"/g)].map((m) => m[1])].join(' | ');
const months = fund(30).picture.draw.months;

describe('MA-489 1a: a monthly fund’s stairs', () => {
	it('has a stair a payment, as high as the api says, and a line through each month’s middle', () => {
		expect(stairAt(months, 9, false)).toBe(months[9]?.inY);
		expect(worthAt(months, 9.5)).toBeCloseTo(months[9]?.y ?? 0, 9);
		expect(worthAt(months, 10)).toBeCloseTo(((months[9]?.y ?? 0) + (months[10]?.y ?? 0)) / 2, 9);
		expect(stairsOf(months, false).put.split('L').length).toBe(2 * 3 * months.length);
	});

	it('hidden, only counts the payments: no line, no gain, and stairs that rise alike', () => {
		const other = months.map((m) => ({ ...m, inY: m.inY / 3, y: m.y / 5 }));
		expect(stairsOf(months, true)).toEqual(stairsOf(other, true));
		expect(stairsOf(months, true).worth).toBe('');
		expect(stairsOf(months, true).edge).toBe('');
	});

	it('draws nothing for no months', () => {
		expect(stairsOf([], false)).toEqual({ put: '', won: '', lost: '', worth: '', edge: '' });
	});

	it('names no more than six years, and the first month’s', () => {
		expect(yearsOf(months).map((y) => y.year)).toEqual(['2024', '2025', '2026']);
		const long = yearsOf(fund(240).picture.draw.months);
		expect(long).toHaveLength(20);
		expect(long.filter((y) => y.named).length).toBeLessThanOrEqual(6);
	});

	it('finds the month under a finger, and refuses a key that is none', () => {
		expect([monthOf(-1, 30), monthOf(0.5, 30), monthOf(2, 30)]).toEqual([0, 15, 29]);
		expect(monthLit('month:7', 30)).toBe(7);
		for (const key of [undefined, 'gain', 'month:30', 'month:-1', 'month:x']) expect(monthLit(key, 30)).toBeUndefined();
	});
});

describe('MA-489 1a: a monthly fund drawn', () => {
	it('says what went in, what it is worth, and the month a finger is on', () => {
		expect(words(draw(30))).toContain('₹3,00,000');
		expect(words(draw(30))).toContain('₹3,30,000');
		expect(words(draw(30, { lit: 'month:4' }))).toContain('Month 5');
	});

	it('is read month by month by the keyboard, in words', () => {
		const html = draw(30, { lit: 'month:4' });
		expect(html).toContain('role="slider"');
		expect(html).toContain('aria-valuemax="30"');
		expect(html).toContain('aria-valuenow="5"');
	});

	it('says What if where the end says Now, at the figure tried', () => {
		const text = words(draw(30, { tried: 0 }));
		expect(text).toContain('What if');
		expect(text).toContain('₹2,40,000');
	});

	it('with amounts hidden, says none, to the eye or the ear', () => {
		const html = draw(30, { masked: true, lit: 'month:4' });
		expect(told(html)).not.toMatch(/3,?00,?000|3,?30,?000|50,?000|55,?000/);
		expect(told(html)).toContain('Month 5');
		// MA-489 (R1-f306): the months are counted, not the payments: one may have been missed
		expect(html).toContain('aria-valuetext="Month 5: month 5 of 30"');
		expect(told(html)).not.toContain('payment');
		expect(words(html)).toContain('Month 5');
	});
});
