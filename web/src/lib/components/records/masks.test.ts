import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { MASK, maskWritten } from '#lib/privacy/mask.ts';
import type { MaskCase } from './mask-cases.ts';
import MaskCases from './MaskCases.svelte';

/** Removes every match, again and again until none is left, so nothing a removal joins back together survives. */
function stripAll(s: string, pattern: RegExp): string {
	let out = s;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(pattern, '');
	}
	return out;
}
/** What a member's browser gets: the rendered markup without Svelte's hydration comments. */
const html = (c: MaskCase, on = true) => stripAll(render(MaskCases, { props: { on, c } }).body, /<!--[^>]*-->/g);
/** The words on the screen, without the markup. */
const text = (c: MaskCase, on = true) =>
	stripAll(html(c, on), /<[^>]+>/g)
		.replace(/\s+/g, ' ')
		.trim();

describe('MA-95 AC3: every hidden amount is its currency then the dots, one length whatever the figure', () => {
	it('a hidden £512 and a hidden £512,778 render the same text at the same width, on Assets and Debts', () => {
		const small = html({ kind: 'records', fig: { amount: '512', currency: 'GBP' } });
		const large = html({ kind: 'records', fig: { amount: '512778', currency: 'GBP' } });
		expect(small).toBe(large);
		expect(small).not.toMatch(/width|mp-mask|512/);
		expect(text({ kind: 'records', fig: { amount: '512', currency: 'GBP' } })).toBe(`£${MASK}`);
	});

	it('a rupee figure shows ₹••••, and the words after an amount stay', () => {
		expect(text({ kind: 'records', fig: { amount: '460000', currency: 'INR', post: ' a year' } })).toBe(
			`₹${MASK} a year`
		);
	});

	it('the Admin center, Audit and a stepper read the same way, in their own currency', () => {
		const admin = (amount: string) => html({ kind: 'admin', amt: { amount, currency: 'USD' } });
		expect(admin('18')).toBe(admin('160000'));
		expect(text({ kind: 'admin', amt: { amount: '3', currency: 'GBP' } })).toBe(`£${MASK}`);
		const audit = (amount: string) => html({ kind: 'audit', m: { amount, currency: 'INR' } });
		expect(audit('5')).toBe(audit('46000000'));
		expect(text({ kind: 'audit', m: { amount: '5', currency: 'INR' } })).toBe(`₹${MASK}`);
		const stepper = (value: number) => html({ kind: 'stepper', value, sign: '$' });
		expect(stepper(9)).toBe(stepper(16000));
		expect(text({ kind: 'stepper', value: 160, sign: '$' })).toContain(`$${MASK}`);
	});

	it('amounts inside words are masked in place, each the same length, and units are the dots alone', () => {
		const words = html({ kind: 'words', text: 'Paid in, ₹10,000 a month' });
		expect(words).toMatch(new RegExp(`aria-hidden="true">\\s*Paid in, ₹${MASK} a month\\s*<`));
		expect(html({ kind: 'words', text: 'Paid in, ₹1 a month' })).toBe(words);
		expect(text({ kind: 'words', text: '24.0506 units at £3', secrets: ['24.0506'] })).toContain(
			`${MASK} units at £${MASK}`
		);
	});

	it('aria says hidden: a screen reader never hears the figure', () => {
		const cases: MaskCase[] = [
			{ kind: 'records', fig: { amount: '512', currency: 'GBP' } },
			{ kind: 'admin', amt: { amount: '18', currency: 'USD' } },
			{ kind: 'audit', m: { amount: '415000', currency: 'GBP' } },
			{ kind: 'stepper', value: 160, sign: '£' }
		];
		for (const c of cases) expect(html(c)).toMatch(/role="img" aria-label="hidden"/);
		expect(html({ kind: 'words', text: 'Put £5,000 in' })).toMatch(/class="sr-only">Put hidden in</);
	});

	it('with amounts shown, every figure is written out', () => {
		expect(text({ kind: 'records', fig: { amount: '512778', currency: 'GBP' } }, false)).toBe('£512,778');
		expect(text({ kind: 'audit', m: { amount: '460000', currency: 'INR' } }, false)).toBe('₹4,60,000');
		expect(html({ kind: 'admin', amt: { amount: '18', currency: 'USD' } }, false)).not.toMatch(/hidden/);
	});
});

describe('MA-95 AC3: the boards’ .mp-mask draws the same text, whatever its span holds', () => {
	const css = readFileSync(fileURLToPath(new URL('../../styles/tokens.css', import.meta.url)), 'utf8');
	it('reads £•••• by default and the currency each data-ccy names, at the width of that text alone', () => {
		expect(css).toContain(`.mp-mask::before { content: "£${MASK}";`);
		const signs: readonly (readonly [string, string])[] = [
			['INR', '₹'],
			['USD', '$'],
			['EUR', '€']
		];
		for (const [ccy, sign] of signs) {
			expect(css).toContain(
				`.mp-mask[data-ccy="${ccy}"]::before, .mp-mask.mp-ccy-${ccy.toLowerCase()}::before { content: "${sign}${MASK}"; }`
			);
		}
		const rule = /\.mp-mask \{([^}]*)\}/.exec(css)?.[1] ?? '';
		expect(rule).toMatch(/width: auto !important; min-width: 0 !important;/);
		expect(rule).toMatch(/grid-auto-columns: 0;/);
		expect(rule).toMatch(/background: none !important;/);
	});
});

describe('MA-95 AC3: a figure already written out is masked by its own sign', () => {
	it('keeps the currency and drops the figure and its length', () => {
		expect(maskWritten('£400k')).toBe(`£${MASK}`);
		expect(maskWritten('−₹4.6 lakh')).toBe(`₹${MASK}`);
		expect(maskWritten('$9.42')).toBe(maskWritten('$16,000'));
		expect(maskWritten('€12')).toBe(`€${MASK}`);
		expect(maskWritten('24.0506')).toBe(MASK);
	});
});
