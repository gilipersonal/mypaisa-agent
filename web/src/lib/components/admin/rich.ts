/** Words as the Admin center's dialogs say them: plain words, amounts Hide amounts masks, a word in bold (the step
 * MyPaisa moves to) and a queue's name in a monospace face. */
import type { Amt, Words } from '#lib/api/admin.ts';
import { formatMoney } from '#lib/formatting/money.ts';

export type RichPart = string | Amt | { b: string } | { mono: string };
export type Rich = readonly RichPart[];

export function isAmt(p: RichPart): p is Amt {
	return typeof p === 'object' && 'amount' in p;
}

/** Plain words, as a screen reader or a check's lead reads them, with every amount written out or hidden. */
export function plain(words: Rich | Words, hidden: boolean): string {
	return words
		.map((p) => {
			if (typeof p === 'string') return p;
			if ('b' in p) return p.b;
			if ('mono' in p) return p.mono;
			return hidden ? 'hidden' : money(p);
		})
		.join('');
}

/** "$18", "$9.42", "£3", "£3.20": Claude's dollars and AWS's pounds. */
export function money(a: Amt): string {
	return formatMoney(a.amount, a.currency, { whole: !a.cents });
}

export const usd = (n: number, cents = false): Amt => ({
	amount: cents ? n.toFixed(2) : String(Math.round(n)),
	currency: 'USD',
	...(cents ? { cents } : {})
});

export const gbp = (n: number): Amt =>
	Number.isInteger(n) ? { amount: String(n), currency: 'GBP' } : { amount: n.toFixed(2), currency: 'GBP', cents: true };
