/** Look-ups by id over the two debt documents (MA-496): a fact is read where the api wrote it, and never
 * repeated in `drawn`. No sum of money is made here, and no figure or date is read out of words. */
import type { DebtDrawn, DebtOnPage, DebtsDrawn, MonthEnds } from '#lib/wealth/debt-drawn.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { DatedRow, DebtsPage, ListRow, RecordSheet, Stat } from '#lib/wealth/records.ts';

/** What is owed at a month of the run-off, `0` being today: its figure, the other currency's, its month and its note. */
export function sumAt(page: DebtsPage, at: number): { fig: Fig; alt?: Fig; label?: string; note?: string } {
	const month = at > 0 ? page.summary.runoff.months[at - 1] : undefined;
	if (!month) {
		const { total, alt } = page.summary.hero;
		return { fig: total, ...(alt && { alt }) };
	}
	return {
		fig: month.left,
		label: month.label,
		...(month.alt && { alt: month.alt }),
		...(month.note !== undefined && { note: month.note })
	};
}

/** What is left of one debt at a month: absent once it is cleared, and today's for a debt with no run-off of its own. */
export function owedAt(page: DebtsPage & { drawn: DebtsDrawn }, id: string, at: number): Fig | undefined {
	const debt = page.drawn.debts.find((d) => d.id === id);
	if (!debt || at <= 0 || debt.lefts === undefined) return debt?.now;
	return page.summary.runoff.months[at - 1]?.loans.find((l) => l.id === id)?.fig;
}

/** Its length at a month, 0 to 1: 0 once it is cleared. */
export function lengthAt(debt: DebtOnPage, at: number): number {
	if (at <= 0 || debt.lefts === undefined) return debt.size;
	return debt.lefts[at - 1] ?? 0;
}

export function rowOf(page: DebtsPage, id: string): ListRow | undefined {
	return page.groups.flatMap((g) => g.rows).find((r) => r.id === id);
}

export function comingOf(page: DebtsPage, id: string): DatedRow | undefined {
	return page.comingUp.find((r) => r.id === id);
}

export function statOf(sheet: Pick<RecordSheet, 'sections'>, id: string): Stat | undefined {
	for (const s of sheet.sections) if (s.kind === 'stats') return s.stats.find((x) => x.id === id);
	return undefined;
}

export function eventOf(sheet: RecordSheet, id: string): DatedRow | undefined {
	for (const s of sheet.sections) if (s.kind === 'events') return s.rows.find((x) => x.id === id);
	return undefined;
}

/** What a loan is on, and the page that has it: none where the api names no record for it, and then no link is drawn. */
export function homeOf({ on, onId }: DebtDrawn): { name: string; id: string } | undefined {
	return on !== undefined && onId !== undefined ? { name: on, id: onId } : undefined;
}

/** The next month a loan ends in, after the one being read. */
export function nextEnd(drawn: DebtsDrawn, at: number): MonthEnds | undefined {
	return drawn.ends?.find((e) => e.at >= at);
}

/** How many loans have ended by a month. */
export function goneBy(drawn: DebtsDrawn, at: number): number {
	return drawn.ends?.filter((e) => e.at < at).at(-1)?.gone ?? 0;
}

/** The order they are drawn in: the largest first; while amounts are hidden the soonest to end, then by name, so that the
 * order says nothing of an amount. */
export function inOrder(debts: readonly DebtOnPage[], hidden: boolean): DebtOnPage[] {
	if (!hidden) return debts.toSorted((a, b) => b.size - a.size);
	const last = Number.POSITIVE_INFINITY;
	const name = (d: DebtOnPage) => `${d.title} ${d.by ?? ''}`;
	return debts.toSorted(
		(a, b) => (a.at ?? last) - (b.at ?? last) || name(a).localeCompare(name(b), 'en-GB') || a.id.localeCompare(b.id)
	);
}
