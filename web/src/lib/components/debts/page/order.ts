/** The orders the list of every debt takes (MA-496). They arrange what the api sent and work out no figure. */
import type { DebtOnPage } from '#lib/wealth/debt-drawn.ts';
import { fullName, isCard } from './months.ts';

export type ListOrder = 'largest' | 'ends' | 'name';

export const ORDERS: readonly { id: ListOrder; title: string }[] = [
	{ id: 'largest', title: 'Largest' },
	{ id: 'ends', title: 'Ends first' },
	{ id: 'name', title: 'Name' }
];

/** The orders on offer, and the one in use: hidden amounts leave no order by size to choose, nor one that says it is. */
export function ordersOf(chosen: ListOrder, hidden: boolean): { all: typeof ORDERS; now: ListOrder } {
	if (!hidden) return { all: ORDERS, now: chosen };
	return { all: ORDERS.filter((o) => o.id !== 'largest'), now: chosen === 'largest' ? 'ends' : chosen };
}

/** `debts` as they came is the first order: the largest first, or by end while amounts are hidden. One with no end is last. */
export function orderBy(debts: readonly DebtOnPage[], order: ListOrder): DebtOnPage[] {
	if (order === 'largest') return [...debts];
	if (order === 'name') return debts.toSorted((a, b) => fullName(a).localeCompare(fullName(b), 'en-GB'));
	return debts.toSorted((a, b) => (a.end.month ?? '9999').localeCompare(b.end.month ?? '9999'));
}

/** When one ends, whether or not it is a loan of the range. */
export function untilOf(debt: DebtOnPage): string {
	if (isCard(debt)) return 'A card has no end date';
	if (debt.end.how === 'clear') return 'Cleared';
	if (debt.end.label === undefined) return 'No end date on record';
	return `${debt.end.how === 'payoff' ? 'To be paid off' : 'Ends'} ${debt.end.label}`;
}
