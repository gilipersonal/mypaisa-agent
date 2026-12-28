import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import StepsCases from './steps-cases.svelte';
import { deposit, matured, monthly, payouts, policy, ppf, type TermSheet } from './steps-samples.ts';

const draw = (sheet: TermSheet, more: { lit?: string; tried?: number; masked?: boolean } = {}): string =>
	render(StepsCases, { props: { sheet, ...more } }).body;
const labels = (html: string): (string | undefined)[] => [...html.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1]);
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

	it('MA-489: its years are buttons of 44 px, or one place up through them all (R1-f307)', () => {
		for (const n of [8, 12]) {
			const html = draw(deposit(n));
			expect(count(html, 'data-key="year:')).toBe(n / 4);
			expect(count(html, 'height:44px;bottom:')).toBe(n / 4);
			expect(html).not.toContain('aria-orientation="vertical"');
		}
		for (const n of [16, 20, 60]) {
			const html = draw(deposit(n), { lit: 'year:2' });
			expect(html).not.toContain('data-key="year:');
			const slider = /<div class="st-scrub"[^>]*aria-orientation="vertical"[^>]*>/.exec(html)?.[0] ?? '';
			expect(slider).toContain('The deposit, year by year');
			expect(slider).toContain(`aria-valuemax="${String(n / 4)}"`);
			expect(slider).toContain('aria-valuenow="3" aria-valuetext="Year 3 of the deposit"');
			expect(Number(/height:([\d.]+)px/.exec(slider)?.[1])).toBeGreaterThan(44);
		}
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

	it('MA-489: a premium a month is counted by the premium, on a slab and a leaf a year (R1-f304)', () => {
		const html = draw(monthly(72));
		expect(count(html, 'data-part="premium"')).toBe(6);
		expect(count(html, 'class="term-lf')).toBe(7);
		expect(words(html)).toContain('72 premiums');
		expect(words(html)).toContain('The premiums to pay, by year');
		expect(words(draw(monthly(72), { lit: 'day:11' }))).toContain('60 premiums');
		// inside a year: the premium that is lit is paid, and its year's slab waits for the last
		const one = draw(monthly(72), { lit: 'day:0' });
		expect(words(one)).toContain('71 premiums');
		expect(one).not.toContain('transform: translate(calc(');
		expect(words(draw(monthly(72), { lit: 'end' }))).toContain('Nothing left to pay');
	});

	it('MA-489: says "if given up" only when the record does, whatever the policy is (R1-f302)', () => {
		for (const scheme of ['endowment', 'ulip', 'other'] as const) {
			expect(words(draw(policy(7, { scheme })))).not.toContain('given up');
			expect(words(draw(policy(7, { scheme, givenUp: true })))).toContain('if given up today');
		}
	});

	it('MA-489: says how long ago one matured in words that agree, the first month too (R1-f305)', () => {
		const at = (day: string, since: number) => {
			const html = draw(matured(true, day, since));
			return [words(html), labels(html).find((l) => l?.startsWith('Matured'))];
		};
		expect(at('2026-11-28', 0)).toEqual([
			expect.stringContaining('Less than a month ago'),
			'Matured 2026-11-28, less than a month ago'
		]);
		expect(at('2026-11-02', 1)).toEqual([expect.stringContaining('1 month ago'), 'Matured 2026-11-02, 1 month ago']);
		expect(at('2026-12-02', 0)).toEqual([expect.not.stringContaining('ago'), 'Matured 2026-12-02, today']);
	});

	it('says plainly when what it pays is not on record', () => {
		const { draw: term, says, facts, ...picture } = policy(0).picture;
		const { endY, ...open } = term;
		expect([endY, says, facts]).not.toContain(undefined);
		const text = words(draw({ ...policy(0), picture: { ...picture, draw: open } }));
		expect(text).toContain('At maturity not on record');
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
