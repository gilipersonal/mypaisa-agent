/** The day's ECB reference rates behind every converted figure the stub shows (MA-213, MA-380): the scenes' clock
 * (`scenes-v5.json`, made up for the figure set: £1 = ₹110.18 · $1.2485 · €1.17, the rates of the Tue 1 Dec close). The
 * api's rates (MA-44, the ECB fetch) replace these behind the same seam. */
import { convert, type Rates } from '#lib/formatting/fx.ts';
import type { Currency, Decimal } from '#lib/formatting/money.ts';
import { SCENES, type ScenesClock } from './figures-v5.ts';

/** The ECB reference day the stub's rates are for: the scenes' rate day. */
export const RATE_DAY = SCENES.clock.rate_day;

/** The four rates of a clock, as decimal strings, with its rate day. */
export function stubRates(clock: ScenesClock): Rates {
	return {
		day: clock.rate_day,
		perPound: {
			GBP: '1',
			INR: plain(clock.gbp_inr),
			USD: plain(clock.usd_per_gbp),
			EUR: plain(clock.eur_per_gbp)
		}
	};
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
 * an engine total in pounds converted as the boards convert it, £859,224 at €1.17 to €1,005,292. */
export function inCurrency(n: number, from: Currency, to: Currency, rates: Rates): number {
	return Number(convert(plain(n), from, to, rates));
}
