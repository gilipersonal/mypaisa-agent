// MA-502: what is typed, as words that are only ever compared.
import { describe, expect, it } from 'vitest';
import { askedWords, cut, joined, pieces, plain, queryOf, slipped, takenFor } from './letters.ts';

const asked = (text: string) => askedWords(text, 2026).map((x) => x.w);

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
		expect(asked('which of my deposits end in 2027')).toEqual(['deposit', '2027']);
		expect(asked('in the')).toEqual(['in', 'the']);
		expect(asked('')).toEqual([]);
	});

	it('MA-502: this year and next year are their numbers', () => {
		expect(asked('maturing this year')).toEqual(['2026']);
		expect(asked('deposits next year')).toEqual(['deposit', '2027']);
		expect(asked('next')).toEqual(['next']);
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
		const here = ['pension', 'flat', '2027', 'an'];
		const vocab = { here, meant: here, known: [] };
		expect(queryOf('pens', vocab)).toEqual({ w: 'pens' });
		expect(queryOf('pention', vocab)).toEqual({ w: 'pention', like: ['pension'] });
		expect(queryOf('flt', vocab)).toEqual({ w: 'flt' });
		expect(queryOf('2037', vocab)).toEqual({ w: '2037' });
		expect(queryOf('zebra', vocab)).toEqual({ w: 'zebra' });
		// a word the app knows is what it says, and so is the beginning of one
		expect(queryOf('pention', { ...vocab, known: ['pention'] })).toEqual({ w: 'pention' });
		expect(queryOf('penti', { ...vocab, known: ['pention'] })).toEqual({ w: 'penti' });
		// in four letters the first is right, or the two are the wrong way round
		expect(queryOf('slat', vocab)).toEqual({ w: 'slat' });
		expect(queryOf('lfat', vocab)).toEqual({ w: 'lfat', like: ['flat'] });
		expect(queryOf('flit', vocab)).toEqual({ w: 'flit', like: ['flat'] });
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

describe('MA-502: letters and signs', () => {
	it('MA-502 QA2-s7: letters that only a sign parts are one name, however they are spaced', () => {
		for (const typed of ['l&t', 'L & T', 'l and t', 'l+t', ' l &t ']) expect(asked(typed), typed).toEqual(['l&t']);
		expect(asked('l&')).toEqual(['l&']);
		expect(asked('s.b.i.')).toEqual(['sbi']);
		expect(asked('m&s shares')).toEqual(['m&s', 'share']);
	});

	it('MA-502 QA2-s7: a letter split from a longer word at a sign begins no word, and one typed alone still does', () => {
		expect(asked('t-bill')).toEqual(['bill']);
		expect(asked('at&t')).toEqual(['at&t']);
		expect(asked('mani’s')).toEqual(['mani']);
		expect(asked('larsen & t')).toEqual(['larsen', 't']);
		expect(asked('l')).toEqual(['l']);
		expect(asked('pre-emi')).toEqual(['pre', 'emi']);
	});

	it('MA-502 QA2-s7: a name of joined words is known by their first letters, and marked whole', () => {
		const names = (text: string) => joined(text).map((x) => x.w);
		expect(names('Larsen & Toubro')).toEqual(['l&t']);
		expect(names('Stocks and shares')).toEqual(['s&s']);
		expect(names('AT&T Inc')).toEqual(['a&t', 'at&t']);
		expect(names('Home, Elm Street')).toEqual([]);
		const marked = (text: string, w: string) =>
			pieces(text, [{ w }])
				.filter((p) => p.hit)
				.map((p) => p.text);
		expect(marked('Larsen & Toubro Ltd', 'l&t')).toEqual(['Larsen & Toubro']);
		expect(marked('Larsen & Toubro Ltd', 'l')).toEqual(['L', 'L']);
	});
});
