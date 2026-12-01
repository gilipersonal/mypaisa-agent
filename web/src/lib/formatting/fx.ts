/** Money from one currency into another at the day's ECB reference rates (MA-213, ARCHITECTURE §5.3): pounds, rupees,
 * dollars and euros, the four a member can read every figure in. Amounts and rates are decimal strings; a conversion is
 * one fraction of whole numbers (bigint), rounded once, half away from zero, so a figure is never rounded twice and no
 * float is involved. No `Intl` (MA-165): both doors convert to the same penny. */
import { currencySymbol, isDecimal, type Currency, type Decimal } from './money.ts';

/** The day's reference rates: how much of each currency one pound buys, as the ECB publishes them (each currency against
 * the euro, crossed through it for the pound). */
export interface Rates {
	/** The ECB reference day the rates are for, ISO: "2026-10-23". */
	day: string;
	/** Units of each currency to £1, as decimal strings: GBP "1", INR "112.5", USD "1.30", EUR "1.17". */
	perPound: Readonly<Record<Currency, Decimal>>;
}

interface Fraction {
	n: bigint;
	d: bigint;
}

function fraction(value: Decimal): Fraction {
	if (!isDecimal(value)) throw new TypeError(`not a decimal amount: ${JSON.stringify(value)}`);
	const [whole = '0', part = ''] = value.replace('-', '').split('.');
	const n = BigInt(whole + part);
	return { n: value.startsWith('-') ? -n : n, d: 10n ** BigInt(part.length) };
}

function rateOf(rates: Rates, currency: Currency): Fraction {
	const rate = fraction(rates.perPound[currency]);
	if (rate.n <= 0n) throw new RangeError(`no rate for ${currency}`);
	return rate;
}

/** `amount` of `from` in `to` at the day's rates, rounded once to `places` decimals (whole units unless asked). */
export function convert(amount: Decimal, from: Currency, to: Currency, rates: Rates, places = 0): Decimal {
	const a = fraction(amount);
	const t = rateOf(rates, to);
	const f = rateOf(rates, from);
	// amount × (to a pound) ÷ (from a pound), as one fraction scaled to the places kept
	const num = a.n * t.n * f.d * 10n ** BigInt(places);
	const den = a.d * t.d * f.n;
	const negative = num < 0n;
	const units = (2n * (negative ? -num : num) + den) / (2n * den);
	const digits = units.toString().padStart(places + 1, '0');
	const body = places > 0 ? `${digits.slice(0, -places)}.${digits.slice(-places)}` : digits;
	return negative && units !== 0n ? `-${body}` : body;
}

/** An amount as the member reads it: in their currency at the day's rates, whole, or as it came while the rates are
 * not yet read. A chat card's figure is the engine's, in pounds; this is how the door shows it in rupees, dollars or
 * euros (MA-213). */
export function shownIn<M extends { amount: Decimal; currency: Currency }>(
	money: M,
	to: Currency,
	rates: Rates | undefined
): M {
	if (!rates || money.currency === to) return money;
	return { ...money, amount: convert(money.amount, money.currency, to, rates), currency: to };
}

/** What a pound buys, to two places at least: "₹112.50", "$1.30". */
export function rateText(to: Currency, rates: Rates): string {
	const [whole = '0', part = ''] = rates.perPound[to].split('.');
	return `${currencySymbol(to)}${whole}.${part.padEnd(2, '0')}`;
}

/** The rate as the hero and the menus write it: "£1 = ₹112.50", "£1 = $1.30". */
export function ratePair(to: Currency, rates: Rates): string {
	return `${currencySymbol('GBP')}1 = ${rateText(to, rates)}`;
}
