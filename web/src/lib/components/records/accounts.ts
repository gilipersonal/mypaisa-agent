import { keptCount } from '#lib/components/lists/paging.ts';
import { MASK } from '#lib/privacy/mask.ts';
import type { AccountGroup, AccountRow, LedgerRow, LedgerSection } from '#lib/wealth/records.ts';
import type { Bit } from '#lib/wealth/curve.ts';

/** An investment account's payments, balances and parts, and the list of every account (MA-459; board Web v4 ·
 * Investment account, 1a): which rows show before the reader asks, and what a pencil is called. Every figure is the
 * api's; nothing here adds one up. */

export type LedgerTab = 'payments' | 'balances';

/** The tab shown: the one asked for, or the payments when there are any. */
export function tabOf(section: LedgerSection, asked: LedgerTab | undefined): LedgerTab {
	if (!section.payments) return 'balances';
	return asked ?? 'payments';
}

/** The rows a tab shows on the page (MA-465): the payments' folded runs, or the newest balances, as the api counts
 * them. */
export function firstOf(section: LedgerSection, tab: LedgerTab): LedgerRow[] {
	if (tab === 'payments') return section.payments?.runs ?? [];
	return section.balances.rows.slice(0, section.balances.first);
}

/** The words of a sentence without its amounts, for a name read aloud: a control's name never carries an amount. */
export function wordsOf(bits: readonly Bit[]): string {
	return bits
		.map((b) => b.text ?? '')
		.join('')
		.trim();
}

/** What a row's two pencils are called: "Correct the amount of the payment of Tue 17 Jun 2025", and its date's. */
export function pencilNames(row: LedgerRow, tab: LedgerTab): { amount: string; day: string } {
	const what = tab === 'payments' ? `the payment of ${wordsOf(row.note)}` : `the balance of ${wordsOf(row.title)}`;
	return { amount: `Correct the amount of ${what}`, day: `Correct the date of ${what}` };
}

export function fieldsOf(row: LedgerRow): string[] {
	return row.edits ? [row.edits.amount.field, row.edits.day.field] : [];
}

/** The accounts shown on the page: every one of five or fewer, else three (MA-465), or one for each owner when there
 * are more owners than that. Each owner's group gives a row in turn, so nobody's accounts are left out because another
 * holds many; the groups and their rows keep their order. */
export function firstAccounts(groups: readonly AccountGroup[]): AccountRow[][] {
	const count = Math.max(keptCount(groups.reduce((n, g) => n + g.rows.length, 0)), groups.length);
	const take = groups.map(() => 0);
	const longest = Math.max(0, ...groups.map((g) => g.rows.length));
	let left = count;
	for (let i = 0; i < longest; i++) {
		groups.forEach((g, k) => {
			if (left === 0 || g.rows.length <= i) return;
			take[k] = i + 1;
			left--;
		});
	}
	return groups.map((g, k) => g.rows.slice(0, take[k]));
}

/** Words that stand for something not on record or not known: drawn quietly, never as a figure. */
export function notKnown(text: string | undefined): boolean {
	return text?.startsWith('Not ') ?? false;
}

/** How many units a part holds: they give its value away with the day's price, so they hide with the amounts. */
export function unitsText(units: string, hidden: boolean): string {
	return hidden ? MASK : units;
}
