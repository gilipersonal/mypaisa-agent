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
/** Just before a bare figure: the start, or a character that is not part of a word, a number, a time, a date, a sign or
 * an id ("MA-372"). Group 1, so the figure's own place is known. */
const LEAD = String.raw`(^|[^\w.,:/£₹$€-])`;
/** Just after it: no more digits, no letter glued on ("3rd", "5yrs"), and not a time or a date ("09:30", "10/12"). */
const END = String.raw`(?![\d:/A-Za-z]|[.,]\d)`;
/** Verbs that move money, and a balance or a salary named: the figure right after one is an amount. A noun that only
 * looks like one ("Fixed Deposit 4yrs") is not in the list (MA-372 R1-f3). */
const MOVES = String.raw`put\s+in|put|puts|paid\s+in|pay\s+in|pays\s+in|paying\s+in|paid|pay|pays|paying|spent|spend|spends|spending|saved|save|saves|saving|invested|invest|invests|investing|deposited|depositing|withdrew|withdraw|withdraws|withdrawn|withdrawing|transferred|transfer|transfers|transferring|sent|send|sends|sending|added|add|adds|adding|bought|buy|buys|buying|sold|sell|sells|selling|owe|owes|owed|owing|earned|earn|earns|earning|received|receive|receives|got|cost|costs|costing|worth|balance(?:\s+(?:of|is|was))?|salary(?:\s+(?:of|is|was))?`;
/** A month after a figure: "paid 3 Dec" is a day, not money (R1-f4). */
const MONTHS = String.raw`jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?`;
/** Counts after such a verb that are not money: "added 2 holdings", "put 3 years on it", "send 2 reminders". */
const COUNTS = String.raw`years?|yrs?|months?|weeks?|days?|hours?|minutes?|times?|holdings?|records?|accounts?|members?|people|more|reminders?|alerts?|pings?|notifications?|messages?|files?|items?|questions?|cards?|plans?|goals?|loans?|kids?|children`;
const NOT_MONEY = String.raw`(?!\s?%)(?!\s?(?:${COUNTS}|${MONTHS})\b)`;

/** Bare amounts in a money context, decided narrowly (MA-372). In each pattern group 1 is what stands before the figure
 * and group 2 the words hidden: a figure with a scale word ("5 lakh", "18k", "1.1 crore"); a figure with its currency in
 * words or as its code, before or after ("200 pounds", "20000 rs", "5000.00 GBP", "Rs 500", "INR 1,200"), the word
 * kept; a count of units or shares, a name of up to two capitalised words between ("6,437.512 units", "120 Infosys
 * shares"), since units times the price give the amount away (MA-156 1b); a figure right after a verb that moves money
 * or a balance ("put 200", "paid in 20000", "bought 1,450", "a balance of 5,000"), unless a count or a month follows
 * ("added 2 holdings", "3 years", "paid 3 Dec"); a figure right before "into" or "onto" ("200 into Monzo"), or before
 * "in" and a capitalised place ("5000 in Monzo"). Anything else stays: "2 holdings", "the 20th", "2026", "09:30",
 * "7.1%", "MA-372", a fund's name. A figure the chat itself read as an amount comes as a span (`Span`). */
const BARE: readonly RegExp[] = [
	new RegExp(String.raw`${LEAD}(${FIG}\s?(?:k|lakhs?|lacs?|crores?|cr|million|billion|bn))\b`, 'gi'),
	new RegExp(String.raw`${LEAD}(${FIG})(?=\s?(?:GBP|INR|USD|EUR|pounds?|quid|rupees?|rs|dollars?|euros?)\b)`, 'gi'),
	new RegExp(String.raw`(\b(?:GBP|INR|USD|EUR|Rs\.?)\s?)(${FIG})${END}`, 'gi'),
	new RegExp(String.raw`${LEAD}(${FIG})${END}(?=\s+(?:[A-Z][\w&.'’-]*\s+){0,2}(?:[Uu]nits?|[Ss]hares?)\b)`, 'g'),
	new RegExp(String.raw`(\b(?:${MOVES})\s+)(${FIG})${END}${NOT_MONEY}`, 'gi'),
	new RegExp(String.raw`${LEAD}(${FIG})${END}(?=\s+(?:into|onto)\b)`, 'gi'),
	new RegExp(String.raw`${LEAD}(${FIG})${END}(?=\s+in\s+[A-Z])`, 'g')
];

/** A stretch of a member's own message the chat read as an amount (MA-372 R1-f2): `from` and `to` count UTF-16 code
 * units, as a string's indexes do, `to` past the last. The real stream and the fake carry it on the member's message as
 * `amounts`, so each door hides exactly that, with privacy on. */
export interface Span {
	from: number;
	to: number;
}

/** One piece of words as drawn: plain, or an amount behind its mask (`text` is then the mask, "£••••" or "••••"). */
export interface SaidPart {
	text: string;
	hidden: boolean;
}

/** Every match of a global pattern, from a copy of it, so no `lastIndex` is shared between calls. */
function eachMatch(pattern: RegExp, text: string, fn: (m: RegExpExecArray) => void): void {
	const re = new RegExp(pattern.source, pattern.flags);
	for (let m = re.exec(text); m; m = re.exec(text)) {
		fn(m);
		if (m[0] === '') re.lastIndex += 1;
	}
}

/** The stretches to hide, each with its mask, in order, overlaps joined (the earlier one's mask kept: "₹ 5 lakh"'s
 * rupee sign). A span outside the words is left out. */
function cuts(text: string, spans: readonly Span[]): { from: number; to: number; put: string }[] {
	const found: { from: number; to: number; put: string }[] = [];
	eachMatch(AMOUNT, text, (m) => found.push({ from: m.index, to: m.index + m[0].length, put: `${m[1] ?? ''}${MASK}` }));
	for (const pattern of BARE)
		eachMatch(pattern, text, (m) => {
			const from = m.index + (m[1]?.length ?? 0);
			found.push({ from, to: from + (m[2]?.length ?? 0), put: MASK });
		});
	for (const s of spans)
		if (Number.isInteger(s.from) && Number.isInteger(s.to) && s.from >= 0 && s.from < s.to && s.to <= text.length)
			found.push({ from: s.from, to: s.to, put: MASK });
	found.sort((a, b) => a.from - b.from || b.to - a.to);
	const out: { from: number; to: number; put: string }[] = [];
	for (const c of found) {
		const last = out[out.length - 1];
		if (last && c.from < last.to) last.to = Math.max(last.to, c.to);
		else out.push({ ...c });
	}
	return out;
}

/** Words a member typed, or a quote of them, in pieces: with privacy on, every amount `maskAmounts` hides (its currency
 * kept), every bare one in a money context, and every span the chat read as an amount, as the dots alone ("I put ••••
 * into Balanced", h1 board 3: "The typed figure had no sign, so its mask has none"). A door draws a hidden piece so a
 * screen reader hears "hidden" (the boards' `role="img" aria-label="hidden"`). */
export function saidParts(text: string, privacy: boolean, spans: readonly Span[] = []): SaidPart[] {
	if (!privacy) return text ? [{ text, hidden: false }] : [];
	const parts: SaidPart[] = [];
	let at = 0;
	for (const c of cuts(text, spans)) {
		if (c.from > at) parts.push({ text: text.slice(at, c.from), hidden: false });
		parts.push({ text: c.put, hidden: true });
		at = c.to;
	}
	if (at < text.length) parts.push({ text: text.slice(at), hidden: false });
	return parts;
}

/** The same pieces as one string. */
export function maskSaid(text: string, privacy: boolean, spans: readonly Span[] = []): string {
	return saidParts(text, privacy, spans)
		.map((p) => p.text)
		.join('');
}

/** The same for what a screen reader hears: "hidden". */
export function hideSaid(text: string, privacy: boolean, spans: readonly Span[] = []): string {
	return saidParts(text, privacy, spans)
		.map((p) => (p.hidden ? 'hidden' : p.text))
		.join('');
}

/** Where each figure the chat read stands in the words it read it from (R1-f2): its first place not already taken, at a
 * number's edges (never inside a longer one), letters matched in either case ("5 Lakh"). A figure not found there, or
 * with no digit, gives nothing. */
export function spansOf(text: string, figures: readonly string[]): Span[] {
	const lower = (s: string) => s.replace(/[A-Z]/g, (c) => c.toLowerCase());
	const words = lower(text);
	const digit = (i: number) => /\d/.test(words.charAt(i));
	const out: Span[] = [];
	for (const figure of figures) {
		const f = lower(figure.trim());
		if (!/\d/.test(f)) continue;
		for (let at = words.indexOf(f); at >= 0; at = words.indexOf(f, at + 1)) {
			const to = at + f.length;
			const glued =
				(digit(at - 1) && /\d/.test(f.charAt(0))) ||
				(/[.,]/.test(words.charAt(at - 1)) && digit(at - 2)) ||
				(digit(to) && /\d/.test(f.charAt(f.length - 1))) ||
				(/[.,]/.test(words.charAt(to)) && digit(to + 1));
			if (glued || out.some((s) => s.from < to && at < s.to)) continue;
			out.push({ from: at, to });
			break;
		}
	}
	return out;
}
