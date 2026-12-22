/** A record's whole history from the stub (MA-464), as the api composes it (`backend/.../wealth/history.py`): one list,
 * newest first, under its calendar years. The stub household keeps no file, so no row carries a mark. */
import type { Fig } from '#lib/wealth/overview.ts';
import type { Bit } from '#lib/wealth/curve.ts';
import type { History, HistoryRow } from '#lib/wealth/records.ts';
import { dayLabel } from './dates.ts';

/** "No file is linked to these yet", under a history of payments on record. */
export const NO_FILE: Bit[] = [{ text: 'No file is linked to these yet' }];

export function historyRow(id: string, day: string, what: string, fig: Fig): HistoryRow {
	return { id, day: dayLabel(day), on: dayLabel(day, true), what, fig };
}

export function historyOf(
	rows: HistoryRow[],
	said: (rows: readonly HistoryRow[]) => Bit[],
	parts: Omit<History, 'years'>
): History {
	const years: History['years'] = [];
	for (const row of rows) {
		const label = row.on.slice(-4);
		const held = years.at(-1);
		if (held?.label === label) held.rows.push(row);
		else years.push({ label, said: [], rows: [row] });
	}
	return { ...parts, years: years.map((y) => ({ ...y, said: said(y.rows) })) };
}
