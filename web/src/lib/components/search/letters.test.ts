// MA-502: what is typed, as words that are only ever compared.
import { describe, expect, it } from 'vitest';
import { askedWords, cut, pieces, plain, queryOf, slipped, takenFor } from './letters.ts';

describe('MA-502: a word as it is compared', () => {
	it('MA-502: small letters, no accents, no plural, and short words as they are', () => {
		expect(['Policies', 'DEPOSITS', 'café', 'ISAs', 'gas', 'bus', 'Access', 'ties'].map(plain)).toEqual([
			'policy', 'deposit', 'cafe', 'isa', 'gas', 'bus', 'access', 'tie'
		]); // prettier-ignore
	});

	it('MA-502: a text’s words, each where it stands; whose it is loses its s', () => {
		expect(cut('Akash’s FD @7.3%')).toEqual([
			{ w: 'akash', at: 0, n: 5 },
			{ w: 's', at: 6, n: 1 },
			{ w: 'fd', at: 8, n: 2 },
			{ w: '7.3', at: 12, n: 3 }
		]);
	});

	it('MA-502: words that say nothing are left out, unless there are no others', () => {
		expect(askedWords('which of my deposits end in 2027', 2026)).toEqual(['deposit', '2027']);
		expect(askedWords('in the', 2026)).toEqual(['in', 'the']);
		expect(askedWords('', 2026)).toEqual([]);
	});

	it('MA-502: this year and next year are their numbers', () => {
		expect(askedWords('maturing this year', 2026)).toEqual(['2026']);
		expect(askedWords('deposits next year', 2026)).toEqual(['deposit', '2027']);
		expect(askedWords('next', 2026)).toEqual(['next']);
	});
});

describe('MA-502: one slip', () => {
	it('MA-502: a letter wrong, missing, too many, or two the wrong way round, in a word or its beginning', () => {
		for (const typed of ['pention', 'pensin', 'pensiion', 'pesnion', 'pention'])
			expect(slipped(typed, 'pension')).toBe(true);
		expect(slipped('mortga', 'mortgage')).toBe(true);
		expect(slipped('moftg', 'mortgage')).toBe(true);
		expect(slipped('mrtga', 'mortgage')).toBe(true);
		expect(slipped('pnxion', 'pension')).toBe(false);
		expect(slipped('house', 'flat')).toBe(false);
	});

	it('MA-502: it is allowed only where no word begins as it was typed, from four letters, and never in a number', () => {
		const vocab = ['pension', 'flat', '2027', 'an'];
		expect(queryOf('pens', vocab)).toEqual({ w: 'pens' });
		expect(queryOf('pention', vocab)).toEqual({ w: 'pention', like: ['pension'] });
		expect(queryOf('flt', vocab)).toEqual({ w: 'flt' });
		expect(queryOf('2037', vocab)).toEqual({ w: '2037' });
		expect(queryOf('zebra', vocab)).toEqual({ w: 'zebra' });
		expect(takenFor({ w: 'pention', like: ['pensioner', 'pension'] })).toBe('pension');
		expect(takenFor({ w: 'flat' })).toBe('flat');
	});
});

describe('MA-502: the letters that answer', () => {
	it('MA-502: are apart from the rest, a slip’s whole word with them', () => {
		expect(pieces('Flat, Hill View', [{ w: 'hi' }])).toEqual([
			{ text: 'Flat, ', hit: false },
			{ text: 'Hi', hit: true },
			{ text: 'll View', hit: false }
		]);
		expect(pieces('Pension', [{ w: 'pention', like: ['pension'] }])).toEqual([{ text: 'Pension', hit: true }]);
		expect(pieces('Flat', [])).toEqual([{ text: 'Flat', hit: false }]);
	});
});
