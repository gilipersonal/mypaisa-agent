import { describe, expect, it } from 'vitest';
import { dotted, phrasesOf } from './phrases.ts';

const gbp = (amount: string) => ({ fig: { amount, currency: 'GBP' } }) as const;

describe('MA-496: the second line of a sheet', () => {
	it('MA-496: is broken between its phrases, never inside one, and no dot is left at a line’s end', () => {
		expect(phrasesOf([{ text: 'Ends Jul 2030 · On its original plan' }])).toEqual([
			[{ text: 'Ends Jul 2030' }],
			[{ text: 'On its original plan' }]
		]);
	});

	it('MA-496: keeps an amount with the words it belongs to', () => {
		expect(phrasesOf([gbp('500'), { text: ' paid · ' }, gbp('20'), { text: ' interest' }])).toEqual([
			[gbp('500'), { text: ' paid' }],
			[gbp('20'), { text: ' interest' }]
		]);
		expect(phrasesOf([{ text: '' }])).toEqual([]);
	});

	it('MA-496: a name breaks after its dot, never inside its kind', () => {
		expect(dotted('Home loan · HDFC Bank')).toBe('Home\u00a0loan\u00a0· HDFC Bank');
		expect(dotted('Loan from a friend')).toBe('Loan from a friend');
	});
});
