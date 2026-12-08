import { describe, expect, it } from 'vitest';
import { convert, ratePair, rateText, shownIn, type Rates } from './fx.ts';
import { formatMoney } from './money.ts';

/** The boards' rates of MA-279's day (fixed figures for the maths): £1 = ₹112.50 · $1.30 · €1.17. */
const RATES: Rates = { day: '2026-10-23', perPound: { GBP: '1', INR: '112.5', USD: '1.30', EUR: '1.17' } };

describe('converting at the day’s rates', () => {
	it('MA-213 AC4: gives the boards’ totals to the penny: £444,951 is ₹5,00,56,988, $578,436 and €520,593', () => {
		expect(convert('444951', 'GBP', 'INR', RATES)).toBe('50056988');
		expect(convert('444951', 'GBP', 'USD', RATES)).toBe('578436');
		expect(convert('444951', 'GBP', 'EUR', RATES)).toBe('520593');
		expect(formatMoney(convert('444951', 'GBP', 'INR', RATES), 'INR', { whole: true })).toBe('₹5,00,56,988');
		expect(formatMoney(convert('444951', 'GBP', 'USD', RATES), 'USD', { whole: true })).toBe('$578,436');
		expect(formatMoney(convert('444951', 'GBP', 'EUR', RATES), 'EUR', { whole: true })).toBe('€520,593');
	});

	it('MA-213 AC4: keeps the pence when asked, from the exact product: £444,951 × 1.17 = €520,592.67', () => {
		expect(convert('444951', 'GBP', 'EUR', RATES, 2)).toBe('520592.67');
		expect(convert('444951', 'GBP', 'USD', RATES, 2)).toBe('578436.30');
		expect(convert('0.01', 'GBP', 'INR', RATES, 2)).toBe('1.13');
	});

	it('MA-213 AC4: crosses two currencies through the pound in one fraction, as the boards’ rupee rows do', () => {
		// Parag Parikh's ₹5,61,995: $6,494 on the Reports board, €5,845 on the consolidated one
		expect(convert('561995', 'INR', 'USD', RATES)).toBe('6494');
		expect(convert('561995', 'INR', 'EUR', RATES)).toBe('5845');
		expect(convert('11000000', 'INR', 'GBP', RATES)).toBe('97778');
		expect(convert('520593', 'EUR', 'GBP', RATES)).toBe('444951');
	});

	it('MA-213 AC4: rounds once, half away from zero, where a float would land short', () => {
		// 1.005 × 1 is 1.00499999… as a float
		expect(convert('1.005', 'GBP', 'GBP', RATES, 2)).toBe('1.01');
		expect(convert('-1.005', 'GBP', 'GBP', RATES, 2)).toBe('-1.01');
		// £1 at ₹112.50 is exactly ₹112.5: half rounds up, and down for a debt
		expect(convert('1', 'GBP', 'INR', RATES)).toBe('113');
		expect(convert('-1', 'GBP', 'INR', RATES)).toBe('-113');
		// 0.1 + 0.2 is not 0.3 in floats; here it is
		expect(convert('0.3', 'GBP', 'USD', RATES, 2)).toBe('0.39');
		expect(convert('9007199254740993', 'GBP', 'EUR', RATES)).toBe('10538423128046962');
	});

	it('never shows a minus on a converted zero', () => {
		expect(convert('-0.001', 'GBP', 'EUR', RATES)).toBe('0');
		expect(convert('0', 'INR', 'USD', RATES, 2)).toBe('0.00');
	});

	it('refuses an amount that is not a decimal, and a rate that is missing or not above zero', () => {
		expect(() => convert('1e5', 'GBP', 'EUR', RATES)).toThrow(TypeError);
		expect(() => convert('12,50', 'GBP', 'EUR', RATES)).toThrow(TypeError);
		const broken: Rates = { ...RATES, perPound: { ...RATES.perPound, EUR: '0' } };
		expect(() => convert('100', 'GBP', 'EUR', broken)).toThrow(RangeError);
		const blank: Rates = { ...RATES, perPound: { ...RATES.perPound, USD: '' } };
		expect(() => convert('100', 'GBP', 'USD', blank)).toThrow(TypeError);
	});
});

describe('the rate as it is written', () => {
	it('MA-213 AC2: writes what a pound buys to two places at least', () => {
		expect(ratePair('INR', RATES)).toBe('£1 = ₹112.50');
		expect(ratePair('USD', RATES)).toBe('£1 = $1.30');
		expect(ratePair('EUR', RATES)).toBe('£1 = €1.17');
		expect(rateText('EUR', { ...RATES, perPound: { ...RATES.perPound, EUR: '1.1734' } })).toBe('€1.1734');
		expect(rateText('GBP', RATES)).toBe('£1.00');
	});
});

describe('an engine figure shown in the member’s currency', () => {
	const fig = { amount: '444951', currency: 'GBP' as const, pre: '▲ ' };

	it('MA-213 AC1: is converted at the day’s rates, keeping the words that travel with it', () => {
		expect(shownIn(fig, 'EUR', RATES)).toEqual({ amount: '520593', currency: 'EUR', pre: '▲ ' });
		expect(shownIn(fig, 'INR', RATES)).toEqual({ amount: '50056988', currency: 'INR', pre: '▲ ' });
	});

	it('is left as it came in its own currency, or while the rates are not yet read', () => {
		expect(shownIn(fig, 'GBP', RATES)).toBe(fig);
		expect(shownIn(fig, 'USD', undefined)).toBe(fig);
	});
});
