import { describe, expect, it } from 'vitest';
import { SCENES } from './figures-v5.ts';
import { inCurrency, MONEY_WORDS, plain, RATE_DAY, stubRates } from './rates.ts';

describe('the stub’s rates', () => {
	it('MA-380 AC1: are the scenes’ clock: four rates as decimal strings, and their day', () => {
		const { clock } = SCENES;
		expect(stubRates(clock)).toEqual({
			day: clock.rate_day,
			perPound: {
				GBP: '1',
				INR: String(clock.gbp_inr),
				USD: String(clock.usd_per_gbp),
				EUR: String(clock.eur_per_gbp)
			}
		});
		expect(RATE_DAY).toBe(clock.rate_day);
		expect(stubRates({ ...clock, gbp_inr: 101.25, rate_day: '2027-01-01' })).toMatchObject({
			day: '2027-01-01',
			perPound: { INR: '101.25' }
		});
	});

	it('MA-213 AC4: converts an engine total once, exactly, from a number the stub summed', () => {
		const rates = stubRates({ ...SCENES.clock, gbp_inr: 112.5, usd_per_gbp: 1.3, eur_per_gbp: 1.17 });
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
