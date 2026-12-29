/** What Debts says aloud (MA-496): the walker's month, and what ended in it. An amount that is hidden is "hidden". */
import { maskedMoney } from '#lib/privacy/mask.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import { sumAt } from '../facts.ts';
import type { MonthNo } from '../parts.ts';
import { endsWord, sayMonth } from './months.ts';
import type { Walk } from './walk.svelte.ts';

export const spoken = (fig: Fig, hidden: boolean): string =>
	hidden
		? 'hidden'
		: `${fig.pre ?? ''}${maskedMoney(fig.amount, fig.currency, false, { whole: true })}${fig.post ?? ''}`;

/** "Mar 2027: Phone plan is paid off. £313,670 left." */
export function told(walk: Walk, month: MonthNo, hidden: boolean): string {
	const n = month - walk.today;
	if (n <= 0) return `Today, ${spoken(walk.page.summary.hero.total, hidden)} owed.`;
	const stop = walk.stops.find((s) => s.t === month);
	const free = walk.last !== undefined && month >= walk.last.t && walk.loans.every((l) => l.ends !== null);
	return [
		`${sayMonth(month)}:`,
		stop && `${endsWord(stop.who)}.`,
		free ? 'Debt-free.' : `${spoken(sumAt(walk.page, n).fig, hidden)} left.`
	]
		.filter(Boolean)
		.join(' ');
}

/** What the loans of a month give back once they have ended: "It frees £125 a month." */
function gives(walk: Walk, month: MonthNo, hidden: boolean): string {
	const ends = walk.page.drawn.ends?.find((e) => walk.today + 1 + e.at === month);
	if (!ends?.frees) return '';
	return `${ends.ids.length > 1 ? 'Together they free' : 'It frees'} ${spoken(ends.frees, hidden)} a month.`;
}

/** What is said as a month is settled on: what ended in it, what is left, and what that frees. */
export const heard = (walk: Walk, month: MonthNo, hidden: boolean): string =>
	`${told(walk, month, hidden)} ${gives(walk, month, hidden)}`.trim();
