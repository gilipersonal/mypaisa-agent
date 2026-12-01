/** The day's ECB reference rates behind every converted figure the stub shows (MA-213). Pounds to rupees is the figure
 * set's own (`household.json`, clock.fx: £1 = ₹112.50, the ECB reference cross-rate of Fri 23 Oct). Dollars and euros
 * are the rates the picked boards convert at on the same day, "£1 = ₹112.50 · $1.30 · €1.17" (MA-279's options builder:
 * $1.30 from team-india-v5.json's usd_gbp, €1.17 its own), which the household figure set does not hold yet. The api's
 * rates (MA-44, the ECB fetch) replace these behind the same seam. */
import { convert, type Rates } from '#lib/formatting/fx.ts';
import type { Currency, Decimal } from '#lib/formatting/money.ts';

/** The ECB reference day the boards' rates are for. */
export const RATE_DAY = '2026-10-23';

export function stubRates(gbpInr: number): Rates {
	return { day: RATE_DAY, perPound: { GBP: '1', INR: String(gbpInr), USD: '1.30', EUR: '1.17' } };
}

/** A currency's name in a sentence: "in rupees", "the dollars of each year", "a euro rate". */
export const MONEY_WORDS: Readonly<Record<Currency, { many: string; one: string }>> = {
	GBP: { many: 'pounds', one: 'pound' },
	INR: { many: 'rupees', one: 'rupee' },
	USD: { many: 'dollars', one: 'dollar' },
	EUR: { many: 'euros', one: 'euro' }
};

/** A number as a plain decimal string, never in exponent form, so it can be converted exactly. */
export function plain(n: number): Decimal {
	const s = String(n);
	return /e/i.test(s) ? n.toFixed(10) : s;
}

/** An amount of one currency in another at the day's rates, rounded once to the whole unit (`#lib/formatting/fx.ts`):
 * an engine total in pounds converted as the boards convert it, £444,951 at €1.17 to €520,593. */
export function inCurrency(n: number, from: Currency, to: Currency, rates: Rates): number {
	return Number(convert(plain(n), from, to, rates));
}
