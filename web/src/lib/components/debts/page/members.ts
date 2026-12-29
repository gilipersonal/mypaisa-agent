/** Whose the debts are (MA-496): each member of the api's own table with the paper that is theirs. A member's part of a
 * joint debt is the api's; a length times that part is a length, never an amount. */
import type { ChartPart, OweRow, PartsChart } from '#lib/wealth/records.ts';
import type { RidgeSheet } from '../parts.ts';
import { heightsOf, sheetsOf, type Loan } from './months.ts';
import type { RangePage, Walk } from './walk.svelte.ts';

export interface Member {
	row: OweRow;
	/** Their part of the summary: their debts, each with its figure, and the way to their view. None owe nothing. */
	part?: ChartPart;
	sheets: RidgeSheet[];
}

const byMember = (chart: PartsChart | undefined) => chart?.switches.find((s) => s.id === 'member')?.parts ?? [];

/** How much of a loan is one member's: their share, or all of it where it is theirs alone. */
export function partOf(loan: Pick<Loan, 'owners' | 'shares'>, id: string): number {
	if (loan.shares) return loan.shares.find((s) => s.id === id)?.part ?? 0;
	return loan.owners.length === 1 && loan.owners[0] === id ? 1 : 0;
}

export function membersOf(page: RangePage, walk: Pick<Walk, 'loans' | 't'>): Member[] {
	const parts = byMember(page.summary.chart);
	return (page.summary.byMember?.rows ?? [])
		.filter((row) => !row.total)
		.map((row) => {
			const part = parts.find((p) => p.label === row.label);
			return {
				row,
				...(part && { part }),
				sheets: part ? sheetsOf(walk.loans, walk.t, (loan) => partOf(loan, part.id)) : []
			};
		});
}

/** The highest any one of them stands, so that they are drawn on one scale. */
export const highest = (members: readonly Member[], walk: Pick<Walk, 't'>): number =>
	Math.max(0, ...members.flatMap((m) => heightsOf(m.sheets, walk.t))) || 1;

/** Whether anything is owed, a card's balance with the loans. */
export const owes = (m: Pick<Member, 'row'>): boolean => /[1-9]/.test(m.row.owes.amount);

/** What is said of one with no loan. A card is not a loan, and may still be owed; and beside a hidden amount nothing is
 * said of how much it is. */
export const calm = (m: Pick<Member, 'row'>, hidden: boolean): string =>
	hidden || owes(m) ? 'no loan: calm water' : 'owes nothing: calm water';
