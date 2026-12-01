/** Privacy mode (ARCHITECTURE §13): every amount on every screen and notification is hidden behind a fixed mask, so
 * neither the figure nor its length shows. The mask keeps the currency, so the screen still reads. */
import { formatMoney, type Currency, type Decimal, type MoneyOptions } from '#lib/formatting/money.ts';

export const MASK = '••••';

export function maskedMoney(amount: Decimal, currency: Currency, privacy: boolean, options: MoneyOptions = {}): string {
	if (!privacy) return formatMoney(amount, currency, options);
	const symbol = formatMoney('0', currency, { whole: true }).replace(/[\d\s.,]/g, '');
	return `${symbol}${MASK}`;
}

/** The mask for an amount already written out ("£512,778", "−₹4.6 lakh", "£400k"): its currency sign, then the dots, one
 * length whatever the figure (MA-95). A figure with no sign, as a number of units that gives a value away, is the dots
 * alone. */
export function maskWritten(written: string): string {
	return `${/[£₹$€]/.exec(written)?.[0] ?? ''}${MASK}`;
}

/** An amount written into a sentence: an optional sign, a currency symbol, digits with their commas and point, and the
 * scale word after them, so "about ₹4.87 crore" hides the scale as well as the digits (MA-95, the security read's S1). */
const AMOUNT = /[−+-]?([£₹$€])\s?\d+(?:,\d+)*(?:\.\d+)?(?:\s?(?:k|m|bn|million|billion|L|Cr|lakh|crore)\b)?/g;

/** Words the agent or the engine wrote, with every amount in them behind the mask: "Put £•••• in Monzo savings". */
export function maskAmounts(text: string, privacy: boolean): string {
	return privacy ? text.replace(AMOUNT, (_all, symbol: string) => `${symbol}${MASK}`) : text;
}

/** The same for what a screen reader hears: an amount is "hidden", never read out. */
export function hideAmounts(text: string, privacy: boolean): string {
	return privacy ? text.replace(AMOUNT, 'hidden') : text;
}
