/** The made-up households the page is tested on (MA-496): the sample whole, and what is left of it with some debts gone.
 * For the tests only. */
import type { DebtOnPage } from '#lib/wealth/debt-drawn.ts';
import { SAMPLES } from '../samples/samples.ts';
import type { RangePage } from './walk.svelte.ts';

export const WHOLE: RangePage = SAMPLES.debts;

/** The sample with these debts alone, or each of them changed; the run-off, its ends and its lists follow. */
export function only(keep: (d: DebtOnPage) => boolean, change: (d: DebtOnPage) => DebtOnPage = (d) => d): RangePage {
	const debts = WHOLE.drawn.debts.filter(keep).map(change);
	const ids = new Set(debts.map((d) => d.id));
	const last = Math.max(0, ...debts.map((d) => (d.at ?? -1) + 1));
	const { ends, months, ...drawn } = WHOLE.drawn;
	const { runoff, card, ...summary } = WHOLE.summary;
	return {
		...WHOLE,
		drawn: {
			...drawn,
			debts,
			loans: debts.filter((d) => d.kind !== 'credit_card').length,
			ends: (ends ?? []).map((e) => ({ ...e, ids: e.ids.filter((id) => ids.has(id)) })).filter((e) => e.ids.length > 0),
			...(months && { months: months.slice(0, last) })
		},
		summary: {
			...summary,
			runoff: { ...runoff, months: runoff.months.slice(0, last) },
			...(card && ids.has('card') && { card })
		},
		groups: WHOLE.groups
			.map((g) => ({ ...g, rows: g.rows.filter((r) => ids.has(r.id)) }))
			.filter((g) => g.rows.length > 0),
		comingUp: WHOLE.comingUp.filter((r) => ids.has(r.id))
	};
}

/** A loan nobody has said the end of: no month, no payment. */
export function endless(d: DebtOnPage): DebtOnPage {
	const { at: _at, pay: _pay, lefts: _lefts, ...rest } = d;
	return { ...rest, end: { how: 'none', say: [{ text: 'No end date is on record.' }] } };
}
/** One with a date to clear it by and no payment. */
export function dated(d: DebtOnPage): DebtOnPage {
	const { pay: _pay, lefts: _lefts, ...rest } = d;
	return rest;
}
/** Every debt three times over. */
export function threefold(): RangePage {
	const { drawn } = WHOLE;
	const again = [0, 1, 2].map((n) => (id: string) => (n === 0 ? id : `${id}-${String(n)}`));
	return {
		...WHOLE,
		drawn: {
			...drawn,
			loans: drawn.loans * 3,
			debts: drawn.debts.flatMap((d) => again.map((id) => ({ ...d, id: id(d.id) }))),
			...(drawn.ends && {
				ends: drawn.ends.map((e) => ({
					...e,
					gone: e.gone * 3,
					ids: e.ids.flatMap((was) => again.map((id) => id(was)))
				}))
			})
		},
		groups: WHOLE.groups.map((g) => ({
			...g,
			rows: g.rows.flatMap((r) => again.map((id) => ({ ...r, id: id(r.id) })))
		}))
	};
}
