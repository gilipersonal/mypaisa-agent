import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import StepsCases from './steps-cases.svelte';
import { deposit, matured, payouts, policy, ppf, type TermSheet } from './steps-samples.ts';

const draw = (sheet: TermSheet, more: { lit?: string; tried?: number; masked?: boolean } = {}): string =>
	render(StepsCases, { props: { sheet, ...more } }).body;
const count = (html: string, part: string): number => html.split(part).length - 1;
/** What is seen, with no tag in it. */
const words = (html: string): string => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
/** Every length and place a drawing has, in the order they come. */
const places = (html: string): string => [...html.matchAll(/style="([^"]*)"/g)].map((m) => m[1]).join('|');

const ALL: readonly [string, TermSheet][] = [
	['a deposit', deposit(12)],
	['a deposit of a year', deposit(4)],
	['an MIS', payouts(60, 20)],
	['a policy', policy(7)],
	['a PPF', ppf(5)],
	['a matured certificate', matured(true)]
];

describe('MA-489 1a: a deposit’s stairs', () => {
	it.each([1, 4, 5, 12, 40])('draws every one of %i quarters', (n) => {
		expect(count(draw(deposit(n)), 'data-part="step:')).toBe(n);
	});

	it('says what was put in, what it lands on, and the days gone and left', () => {
		const text = words(draw(deposit(12)));
		expect(text).toContain('₹4,00,000');
		expect(text).toContain('₹5,07,297');
		expect(text).toContain('267 days gone');
		expect(text).toContain('829 days left');
		expect(text).toContain('10 Mar 2029');
	});

	it('opens a thin step with what it adds', () => {
		expect(draw(deposit(12))).not.toContain('stair-open');
		expect(draw(deposit(12), { lit: 'step:5' })).toContain('stair-open');
	});

	it('keeps a line at the record’s own while a rate is tried', () => {
		const text = words(draw(deposit(12), { tried: 2 }));
		expect(text).toContain('on record');
		expect(text).toContain('₹5,37,956');
	});
});

describe('MA-489 1a: an MIS’s calendar', () => {
	it.each([
		[60, 20],
		[120, 0],
		[12, 12]
	])('hangs a leaf for each of %i payouts, %i torn off', (n, paid) => {
		const html = draw(payouts(n, paid));
		expect(count(html, 'of 12 payouts paid')).toBe(n / 12);
		expect(html.includes('The next payout')).toBe(paid < n);
	});

	it('shows what each year has paid, from its own sentence', () => {
		const text = words(draw(payouts(60, 20)));
		expect(text).toContain('₹22,200');
		expect(text).toContain('₹14,800');
	});
});

describe('MA-489 1a: a policy, a PPF and a matured certificate', () => {
	it('piles the premiums still to pay, and says what is left after the lit one', () => {
		const html = draw(policy(7));
		expect(count(html, 'data-part="premium"')).toBe(7);
		expect(words(html)).toContain('₹1,68,000');
		expect(words(draw(policy(7), { lit: 'day:4' }))).toContain('₹48,000');
		expect(words(draw(policy(7), { lit: 'end' }))).toContain('Nothing left to pay');
	});

	it('says plainly when what it pays is not on record', () => {
		const { draw: term, says, facts, ...picture } = policy(0).picture;
		const { endY, ...open } = term;
		expect([endY, says, facts]).not.toContain(undefined);
		const text = words(draw({ ...policy(0), picture: { ...picture, draw: open } }));
		expect(text).toContain('amount not on record');
	});

	it('shuts the trunk until its day, with an interest a year and no amount for one', () => {
		const html = draw(ppf(5));
		expect(count(html, 'data-part="credit"')).toBe(5);
		expect(words(html)).toContain('31 Mar 2031');
		expect(html).not.toContain('is-open');
		expect(draw(ppf(5), { lit: 'open' })).toContain('is-open');
	});

	it('asks where the money went only while nobody has said', () => {
		expect(words(draw(matured(true)))).toContain('Where did the money go?');
		expect(words(draw(matured(false)))).not.toContain('Where did the money go?');
		expect(words(draw(matured(true)))).toContain('Not in the totals');
		expect(words(draw(matured(true)))).toContain('17 months ago');
	});
});

describe('MA-489 AC: with amounts hidden', () => {
	it.each(ALL)('%s says no amount, seen or heard, whatever is lit', (_, sheet) => {
		const keys = [undefined, 'in', 'end', 'open', 'year:0', 'step:1', 'day:0'];
		for (const lit of keys) {
			const html = draw(sheet, { masked: true, ...(lit === undefined ? {} : { lit }) });
			expect(html).not.toMatch(/[₹£]\s?\d/);
		}
	});

	it('no length or place gives an amount away', () => {
		const other = policy(7, { nowY: 0.1, coverY: 0.95, endY: 0.6 });
		expect(places(draw(other, { masked: true }))).toBe(places(draw(policy(7), { masked: true })));
		expect(places(draw(other))).not.toBe(places(draw(policy(7))));

		const same = deposit(12);
		const steps = same.picture.draw.steps.map((s, i) => ({ ...s, y: 0.5 + (i * i) / 300 }));
		const skewed = { ...same, picture: { ...same.picture, draw: { ...same.picture.draw, putY: 0.4, steps } } };
		expect(places(draw(skewed, { masked: true }))).toBe(places(draw(same, { masked: true })));
		expect(places(draw(skewed))).not.toBe(places(draw(same)));
	});

	it('a rate tried moves nothing', () => {
		const still = places(draw(deposit(12), { masked: true, tried: 1 }));
		expect(places(draw(deposit(12), { masked: true, tried: 2 }))).toBe(still);
	});
});
