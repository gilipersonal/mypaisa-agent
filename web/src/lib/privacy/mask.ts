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

/** A figure written with no currency sign: digits with their commas and point. */
const FIG = String.raw`\d+(?:,\d+)*(?:\.\d+)?`;
/** Just before a bare figure: the start, or a character that is not part of a word, a number, a time, a date or a sign. */
const LEAD = String.raw`(^|[^\w.,:/£₹$€])`;
/** Just after it: no more digits, and not a time or a date ("09:30", "10/12"). */
const END = String.raw`(?![\d:/]|[.,]\d)`;
/** Verbs that move money, and a balance or a salary named: the figure right after one is an amount. */
const MOVES = String.raw`put|puts|paid|pay|pays|paying|spent|spend|spends|spending|saved|save|saves|saving|invested|invest|invests|investing|deposited|deposit|deposits|depositing|withdrew|withdraw|withdraws|withdrawn|withdrawing|transferred|transfer|transfers|transferring|sent|send|sends|sending|added|add|adds|adding|owe|owes|owed|owing|earned|earn|earns|earning|received|receive|receives|got|cost|costs|costing|worth|balance(?:\s+(?:of|is|was))?|salary(?:\s+(?:of|is|was))?`;
/** Counts after such a verb that are not money: "added 2 holdings", "put 3 years on it". */
const NOT_MONEY = String.raw`(?!\s?%)(?!\s?(?:years?|months?|weeks?|days?|hours?|minutes?|times?|holdings?|records?|accounts?|members?|people|more)\b)`;

/** Bare amounts in a money context, decided narrowly (MA-372): a figure with a scale word ("5 lakh", "18k", "1.1 crore");
 * a figure with its currency in words or as its code, before or after ("200 pounds", "5000.00 GBP", "Rs 500", "INR
 * 1,200"), the word kept; a count of units or shares, a name of up to two capitalised words between ("6,437.512
 * units", "120 Infosys shares"), since units times the price give the amount away (MA-156 1b); a figure right after a
 * verb that moves money or a balance ("put 200", "paid 1,450", "a balance of 5,000"), unless a count follows ("added 2
 * holdings", "3 years"); a figure right before "into" or "onto" ("200 into Monzo"); and a message that is only a figure,
 * as the answer to How much? Anything else stays: "2 holdings", "the 20th", "2026", "09:30", "7.1%", a fund's name. */
const BARE: readonly (readonly [RegExp, string])[] = [
	[new RegExp(String.raw`${LEAD}${FIG}\s?(?:k|lakhs?|lacs?|crores?|cr|million|billion|bn)\b`, 'gi'), '$1#'],
	[new RegExp(String.raw`${LEAD}${FIG}(\s?)(GBP|INR|USD|EUR|pounds?|quid|rupees?|dollars?|euros?)\b`, 'gi'), '$1#$2$3'],
	[new RegExp(String.raw`\b(GBP|INR|USD|EUR|Rs\.?)(\s?)${FIG}${END}`, 'gi'), '$1$2#'],
	[new RegExp(String.raw`${LEAD}${FIG}${END}(?=\s+(?:[A-Z][\w&.'’-]*\s+){0,2}(?:[Uu]nits?|[Ss]hares?)\b)`, 'g'), '$1#'],
	[new RegExp(String.raw`\b(${MOVES})(\s+)${FIG}${END}${NOT_MONEY}`, 'gi'), '$1$2#'],
	[new RegExp(String.raw`${LEAD}${FIG}${END}(?=\s+(?:into|onto)\b)`, 'gi'), '$1#'],
	[new RegExp(String.raw`^\s*${FIG}\s*$`), '#']
];

/** Every amount `maskAmounts` hides, each as `signed` writes it, then every bare one in a money context as `bare`. */
function said(text: string, signed: (symbol: string) => string, bare: string): string {
	let out = text.replace(AMOUNT, (_all, symbol: string) => signed(symbol));
	for (const [pattern, put] of BARE) out = out.replace(pattern, put.replace('#', bare));
	return out;
}

/** Words a member typed, or a quote of them (a draft's technical line, a reply that repeats them): every amount
 * `maskAmounts` hides, and a bare one in a money context too, as the dots alone ("I put •••• into Balanced", h1 board
 * 3: "The typed figure had no sign, so its mask has none"). */
export function maskSaid(text: string, privacy: boolean): string {
	return privacy ? said(text, (symbol) => `${symbol}${MASK}`, MASK) : text;
}

/** The same for what a screen reader hears: "hidden". */
export function hideSaid(text: string, privacy: boolean): string {
	return privacy ? said(text, () => 'hidden', 'hidden') : text;
}
