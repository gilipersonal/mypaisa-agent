/** MA-309: what deleting a record or a plan item moves, worked out from the stub household (board Web v4 · Delete and
 * restore, g1 and gclose): the totals with and without it, the debts' monthly payments, invested against owed today,
 * and the Projection's middle path, whose stored run is shifted by what the record would have added or taken away.
 * Every figure comes from the records and the figure set; no name and no figure is written here. */
import { monthsBetween } from './dates.ts';
import type { StubAsset, StubDebt, StubDeleted, StubHousehold, StubPlanItem } from './household.ts';
import { HOUSEHOLD, toGbp, totals, type Totals } from './sums.ts';

/** Everything owned but property and land, as Home's Invested against owed counts it. */
const PROPERTY = new Set(['property', 'property_under_construction', 'land']);

/** The household's records with one taken away (a delete) or put back (a restore), as `totals` reads them. */
function viewOf(h: StubHousehold, assets: readonly StubAsset[], debts: readonly StubDebt[]): StubHousehold {
	return { assets, debts, rates: h.rates, members: h.members } as unknown as StubHousehold;
}

/** The totals without one record, as a delete leaves them. */
export function totalsLess(h: StubHousehold, id: string): Totals {
	return totals(
		viewOf(
			h,
			h.assets.filter((a) => a.id !== id),
			h.debts.filter((d) => d.id !== id)
		),
		HOUSEHOLD
	);
}

/** The totals with a deleted or closed record counted again, as a restore or an Undo leaves them. */
export function totalsWith(h: StubHousehold, record: StubAsset | StubDebt, kind: 'asset' | 'debt'): Totals {
	return totals(
		kind === 'asset'
			? viewOf(h, [...h.assets, record as StubAsset], h.debts)
			: viewOf(h, h.assets, [...h.debts, record as StubDebt]),
		HOUSEHOLD
	);
}

/** The debts' monthly payments in pounds, rounded once: what the household pays its loans each month. */
export function monthlyPayments(h: StubHousehold, debts: readonly StubDebt[] = h.debts): number {
	return Math.round(debts.reduce((all, d) => all + toGbp(d.payment ?? 0, d.ccy, h.rates), 0));
}

/** Invested (everything owned but property) less what is owed, today, in whole pounds. */
export function investedGap(h: StubHousehold, assets = h.assets, debts = h.debts): number {
	const invested = assets
		.filter((a) => !PROPERTY.has(a.kind))
		.reduce((all, a) => all + toGbp(a.value, a.ccy, h.rates), 0);
	const owed = debts.reduce((all, d) => all + toGbp(d.balance, d.ccy, h.rates), 0);
	return Math.round(invested) - Math.round(owed);
}

/** "7 loans and a card": the debts as a total names them. */
export function debtWords(debts: readonly Pick<StubDebt, 'kind'>[]): string {
	const cards = debts.filter((d) => d.kind === 'credit_card').length;
	const loans = debts.length - cards;
	const n = (k: number, one: string, many: string) => (k === 1 ? `a ${one}` : `${String(k)} ${many}`);
	if (loans === 0) return cards === 0 ? 'nothing' : n(cards, 'card', 'cards');
	if (cards === 0) return n(loans, 'loan', 'loans');
	return `${n(loans, 'loan', 'loans')} and ${n(cards, 'card', 'cards')}`;
}

/** The payments a debt has left, from its next one to its end; none when the record holds no schedule. */
export function paymentsLeft(h: StubHousehold, d: StubDebt): number | undefined {
	if (!d.payment || !d.ends) return undefined;
	const left =
		monthsBetween(h.today, d.ends) + (Number(d.ends.slice(8, 10) || '1') >= Number(h.today.slice(8, 10)) ? 1 : 0);
	return Math.max(0, left);
}

/** What a deleted debt adds to the middle path by the end of `year`, in pounds: its balance stops counting at once,
 * and each payment it would have taken from then to its end is kept as cash (g1: "28 payments, £9,703, kept as cash"). */
function debtShift(h: StubHousehold, d: StubDebt, year: number): number {
	const balance = toGbp(d.balance, d.ccy, h.rates);
	const left = paymentsLeft(h, d);
	if (left === undefined || left === 0 || !d.payment) return balance;
	const all = toGbp(d.payment * left, d.ccy, h.rates);
	const months = Math.min(left, Math.max(0, monthsBetween(h.today, `${String(year)}-12-01`)));
	return balance + (all - balance) * (months / left);
}

/** What a deleted plan item no longer adds or takes from the middle path by the end of `year`, in pounds. */
function planShift(h: StubHousehold, p: StubPlanItem, year: number): number {
	const from = Number(p.when.slice(0, 4));
	if (year < from) return 0;
	const until = p.repeat ? Math.min(year, Number((p.until ?? p.when).slice(0, 4))) : from;
	const times = until - from + 1;
	return -toGbp(p.amount, p.ccy, h.rates) * times;
}

/** How far everything deleted moves the stored run's middle path by the end of `year`, in pounds of that year: a deleted
 * asset takes its value away, a deleted debt adds its balance and the payments it would have taken, and a deleted plan
 * item takes back what it would have added or spent. */
export function deletedShift(h: StubHousehold, year: number): number {
	return h.deleted.reduce((all, gone) => all + shiftFor(h, gone, year), 0);
}

/** What one record or plan item moves the middle path by at the end of `year`: as `deletedShift` counts it. */
export function shiftFor(h: StubHousehold, gone: Pick<StubDeleted, 'id' | 'kind' | 'record'>, year: number): number {
	if (gone.kind === 'debt' && gone.record) return debtShift(h, gone.record as StubDebt, year);
	if (gone.kind === 'asset' && gone.record) return -toGbp((gone.record as StubAsset).value, gone.record.ccy, h.rates);
	const item = h.plansSet.plan_items.find((p) => p.id === gone.id);
	return item ? planShift(h, item, year) : 0;
}

/** The run's middle path at the end of `year` in pounds of that year, with everything deleted taken out and `extra`
 * moved too, rounded to the thousand as the engine shows it; the stored figure while nothing moves it. */
export function middlePath(h: StubHousehold, year: number, extra = 0): number {
	const row = h.plansSet.base.fan.find((r) => r.year === year);
	if (!row) return 0;
	return lifted(row.p50, deletedShift(h, year) + extra);
}

/** A stored figure moved by `shift`, rounded to the thousand; unmoved, as stored. */
export function lifted(value: number, shift: number): number {
	return shift === 0 ? value : Math.round((value + shift) / 1000) * 1000;
}

/** The milestones of a deleted record leave the Projection with it ("Car loan · Close Brothers paid off"). */
export function deletedNames(h: StubHousehold): string[] {
	return h.deleted.flatMap((d) => (d.record ? [d.record.name] : []));
}
