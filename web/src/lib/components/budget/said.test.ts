import { describe, expect, it } from 'vitest';
import { MEMBERS } from '#lib/stub/oracle.ts';
import { dropAmounts, figId, figText, saidText } from './said.ts';

const gbp = (amount: string, pre?: string) => ({ fig: { amount, currency: 'GBP' as const, ...(pre ? { pre } : {}) } });

describe('MA-96 AC5: words with amounts on the Budget page, in privacy mode', () => {
	it('keeps the words and drops the amounts, with no separator left dangling', () => {
		const [one, two] = MEMBERS.map((m) => m.name);
		expect(
			dropAmounts([
				{ text: `expected: ${one ?? ''} ` },
				gbp('4250'),
				{ text: ` · ${two ?? ''} ` },
				gbp('3750'),
				{ text: ' · Pune rent ' },
				gbp('160')
			])
		).toBe(`expected: ${one ?? ''} · ${two ?? ''} · Pune rent`);
		expect(dropAmounts([{ text: 'Parag Parikh Flexi Cap · ' }, gbp('10000')])).toBe('Parag Parikh Flexi Cap');
		expect(dropAmounts([{ text: '▲ ' }, gbp('436'), { text: ' above plan' }])).toBe('▲ above plan');
		expect(dropAmounts([gbp('690'), { text: ' a month to Dec 2028' }])).toBe('a month to Dec 2028');
		expect(dropAmounts([{ text: 'the lines above, added · ' }, gbp('2636'), { text: ' before the pot' }])).toBe(
			'the lines above, added · before the pot'
		);
		expect(
			dropAmounts([{ text: 'Mortgage ' }, gbp('1456'), { text: ' · ' }, gbp('2'), { text: ' · HDFC ' }, gbp('3')])
		).toBe('Mortgage · HDFC');
		expect(dropAmounts([{ text: 'from ' }, gbp('1'), { text: ', and then' }])).toBe('from, and then');
	});

	it('folds a long run of separators in linear time (CodeQL js/redos)', () => {
		const run = ' · '.repeat(50_000);
		const started = performance.now();
		expect(dropAmounts([{ text: `· a${run}b ·` }])).toBe('a · b');
		expect(performance.now() - started).toBeLessThan(1000);
	});

	it('writes the amounts in, or masks them, for a menu row or a screen reader', () => {
		expect(saidText([{ text: 'planned surplus ' }, gbp('1946')], false)).toBe('planned surplus £1,946');
		expect(saidText([{ text: 'planned surplus ' }, gbp('1946')], true)).toBe('planned surplus');
		expect(figText({ amount: '2682', currency: 'GBP', pre: '−' }, true)).toBe('−£••••');
		expect(figText({ amount: '5', currency: 'GBP', post: ' a month' }, false)).toBe('£5 a month');
		expect(saidText([{}], false)).toBe('');
	});

	it('gives each figure’s button an id focus can go back to', () => {
		expect(figId('plan:Family support, India')).toBe('bud-fig-plan-family-support-india');
	});
});
