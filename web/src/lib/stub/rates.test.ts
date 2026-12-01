import { describe, expect, it } from 'vitest';
import { inCurrency, MONEY_WORDS, plain, stubRates } from './rates.ts';

describe('the stub’s rates', () => {
	it('MA-213 AC4: converts an engine total once, exactly, from a number the stub summed', () => {
		const rates = stubRates(112.5);
		expect(inCurrency(444951, 'GBP', 'EUR', rates)).toBe(520593);
		expect(inCurrency(444951, 'GBP', 'USD', rates)).toBe(578436);
		expect(inCurrency(444951, 'GBP', 'INR', rates)).toBe(50056988);
		expect(inCurrency(4995.511111111111, 'GBP', 'USD', rates)).toBe(6494);
	});

	it('writes any number as a plain decimal, never in exponent form', () => {
		expect(plain(1234.5)).toBe('1234.5');
		expect(plain(1e-7)).toBe('0.0000001000');
	});

	it('names each currency in a sentence', () => {
		expect(Object.values(MONEY_WORDS).map((w) => w.many)).toEqual(['pounds', 'rupees', 'dollars', 'euros']);
	});
});
