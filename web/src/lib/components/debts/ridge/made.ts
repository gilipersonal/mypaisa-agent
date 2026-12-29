/** Ranges to try the picture on (MA-496): the made-up household's loans as a page would hand them over, once or several
 * times over, and one of straight sheets, on which every sum can be checked by hand. For tests; nothing that ships uses it. */
import type { RidgeMark, RidgeSheet } from '../parts.ts';
import { SAMPLES } from '../samples/samples.ts';
import { pick, type LayInput } from './lay.ts';

/** Dec 2026, counted as `MonthNo` counts. */
export const TODAY = 2026 * 12 + 11;

const input = (sheets: RidgeSheet[], months: number, more: Partial<LayInput>): LayInput => {
	const t = Array.from({ length: months }, (_, i) => TODAY + i);
	const marks = sheets.map((s): RidgeMark => {
		const last = s.v.findLastIndex((q) => q > 0) + 1;
		return { id: s.id, t: TODAY + last, kind: 'end', tone: s.tone, say: `${s.id} ends` };
	});
	return { t, sheets, now: TODAY, marks, hidden: false, width: 390, height: 520, ...more };
};

export function household(times = 1, more: Partial<LayInput> = {}): LayInput {
	const seen = new Map<string, number>();
	const loans = SAMPLES.debts.drawn.debts.filter((d) => d.lefts?.length);
	const all = Array.from({ length: times }, (_, n) => loans.map((d) => ({ d, id: n ? `${d.id}-${String(n)}` : d.id })));
	const months = Math.max(...loans.map((d) => d.lefts?.length ?? 0)) + 2;
	const sheets = all.flat().map(({ d, id }): RidgeSheet => {
		const nth = seen.get(d.tone) ?? 0;
		seen.set(d.tone, nth + 1);
		const v = [d.size, ...(d.lefts ?? [])];
		return { id, tone: d.tone, nth, v: Array.from({ length: months }, (_, i) => pick(v, i)) };
	});
	const length = (s: RidgeSheet): number => s.v.findLastIndex((q) => q > 0);
	sheets.sort((a, b) => length(b) - length(a) || pick(b.v, 0) - pick(a.v, 0));
	return input(sheets, months, more);
}

/** Three sheets that go down in straight lines: over 40, 40 and 20 months. */
export function straight(more: Partial<LayInput> = {}): LayInput {
	const down = (from: number, months: number): number[] =>
		Array.from({ length: 41 }, (_, i) => Math.max(0, from * (1 - i / months)));
	return input(
		[
			{ id: 'house', tone: 'c2', nth: 0, v: down(0.6, 40) },
			{ id: 'flat', tone: 'c5', nth: 0, v: down(0.3, 40) },
			{ id: 'car', tone: 'c4', nth: 0, v: down(0.1, 20) }
		],
		41,
		more
	);
}

/** Paid off, not paid down: two of one kind and one of another stand level to the same month and are gone in it, over a
 * thin one that is paid by the month and ends later. */
export function payoffs(more: Partial<LayInput> = {}): LayInput {
	const level = (v: number): number[] => Array.from({ length: 61 }, (_, i) => (i < 51 ? v : 0));
	return input(
		[
			{ id: 'car', tone: 'c4', nth: 0, v: Array.from({ length: 61 }, (_, i) => 0.07 * (1 - i / 60)) },
			{ id: 'jaipur', tone: 'c5', nth: 0, v: level(0.5) },
			{ id: 'lotus', tone: 'c5', nth: 1, v: level(0.26) },
			{ id: 'willow', tone: 'c3', nth: 0, v: level(0.1) }
		],
		61,
		more
	);
}
