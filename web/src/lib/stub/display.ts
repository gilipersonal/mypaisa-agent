/** The stub household's sums in the currency the member reads them in, and the splits that add up to them (MA-486): the
 * twin of the second half of the backend's `wealth/totals.py`. In pounds they are `totals` (`sums.ts`). In any other
 * currency each total is the one Assets and Debts show of the same records, to the unit, never the rounded pounds
 * converted, which put a rupee total up to about 60 rupees out. Worked out exactly (`exact.ts`): only whole figures
 * leave here. */
import { convert, type Rates } from '#lib/formatting/fx.ts';
import type { DisplayCurrency } from '#lib/wealth/overview.ts';
import type { RecordCurrency, Share, StubHousehold } from './household.ts';
import {
	ZERO,
	exactOf,
	exactWeight,
	inHeadOf,
	largestRemainderOf,
	poundsOf,
	ratioOf,
	roundOf,
	times,
	total,
	wholeOf,
	type Exact
} from './exact.ts';
import { HOUSEHOLD, liquidityOf, totals, type Liquidity, type MemberNet, type Totals, type View } from './sums.ts';

/** The view's part of one record: an exact amount of the record's own currency. */
export interface Weighed {
	ccy: RecordCurrency;
	part: Exact;
}

/** A record's part in `view`. */
export const weighed = (amount: number, ccy: RecordCurrency, owners: readonly Share[], view: View): Weighed => ({
	ccy,
	part: times(exactOf(amount), exactWeight(owners, view))
});

const sumOf = (values: readonly bigint[]) => values.reduce((a, b) => a + b, 0n);

/** `items` in `currency`, unrounded: a record kept in it counts as it is, any other through the pound. */
export const countedOf = (items: readonly Weighed[], currency: DisplayCurrency, rates: Rates): Exact =>
	total(items.map((x) => inHeadOf(x.part, x.ccy, currency, rates)));

/** `items` as one whole figure, as Assets and Debts total them (`totalIn`): in pounds and rupees the records' own sum,
 * rounded once; in dollars and euros their pound sum, rounded once, then converted, rounded once. */
export function totalOf(items: readonly Weighed[], currency: DisplayCurrency, rates: Rates): bigint {
	if (currency === 'GBP' || currency === 'INR') return roundOf(countedOf(items, currency, rates));
	const pounds = roundOf(total(items.map((x) => poundsOf(x.part, x.ccy, rates))));
	return BigInt(convert(String(pounds), 'GBP', currency, rates));
}

const assetsIn = (h: StubHousehold, view: View) => h.assets.map((a) => weighed(a.value, a.ccy, a.owners, view));
const debtsIn = (h: StubHousehold, view: View) => h.debts.map((d) => weighed(d.balance, d.ccy, d.owners, view));

/** What `view` owns, in `currency`, as the Assets page says it (`memberTotal`): the household's total, or a member's
 * part of it, split over every member by largest remainder. In pounds a member's is their records' own sum, as `totals`
 * has it. */
export function ownedIn(h: StubHousehold, view: View, currency: DisplayCurrency): bigint {
	if (view === HOUSEHOLD || currency === 'GBP') return totalOf(assetsIn(h, view), currency, h.rates);
	const split = largestRemainderOf(
		h.members.map((m) => countedOf(assetsIn(h, m.id), currency, h.rates)),
		ownedIn(h, HOUSEHOLD, currency)
	);
	return split[h.members.findIndex((m) => m.id === view)] ?? 0n;
}

/** Net worth by member in `currency`: each one's part of `own`, as Assets says it, less their part of `owe`, as Debts
 * does. The last takes the unit a split in dollars or euros can leave, so they add up to net worth. */
function membersIn(
	h: StubHousehold,
	listed: readonly MemberNet[],
	currency: DisplayCurrency,
	own: bigint,
	owe: bigint
): MemberNet[] {
	const split = (of: typeof assetsIn, whole: bigint) =>
		largestRemainderOf(
			listed.map((m) => countedOf(of(h, m.id), currency, h.rates)),
			whole
		);
	const owes = split(debtsIn, owe);
	const nets = split(assetsIn, own).map((n, i) => n - (owes[i] ?? 0n));
	const left = own - owe - sumOf(nets);
	return listed.map((m, i) => ({ ...m, net: Number((nets[i] ?? 0n) + (i === listed.length - 1 ? left : 0n)) }));
}

/** `view`'s sums in the currency the member reads them in, whole. In pounds they are `totals`. In any other, each total
 * is worked out from the records, as Assets and Debts work out theirs, and each split still adds up to it: what is locked
 * is the rest of what is owned, and the United Kingdom and the last member the rest of net worth. A country or a member
 * has their part of what is owned less their part of what is owed. Counts and `indInr` are the same in every currency. */
export function inDisplay(h: StubHousehold, view: View, currency: DisplayCurrency): Totals {
	const t = totals(h, view);
	if (currency === 'GBP') return t;
	const { rates } = h;
	const own = ownedIn(h, view, currency);
	const owe = totalOf(debtsIn(h, view), currency, rates);
	const net = own - owe;

	const indiaOf = (records: readonly { country: string }[], items: readonly Weighed[], whole: bigint): bigint => {
		const from = (india: boolean) => items.filter((_, i) => (records[i]?.country === 'IN') === india);
		const parts = [countedOf(from(false), currency, rates), countedOf(from(true), currency, rates)];
		return shareHeld(parts, [false, currency === 'INR'], whole, currency)[1] ?? 0n;
	};
	const ind = indiaOf(h.assets, assetsIn(h, view), own) - indiaOf(h.debts, debtsIn(h, view), owe);

	const of = (kind: Liquidity) =>
		roundOf(
			countedOf(
				h.assets.filter((a) => liquidityOf(a) === kind).map((a) => weighed(a.value, a.ccy, a.owners, view)),
				currency,
				rates
			)
		);
	const [liquid, fixed] = [of('liquid'), of('fixed')];
	return {
		...t,
		own: Number(own),
		owe: Number(owe),
		net: Number(net),
		ind: Number(ind),
		uk: Number(net - ind),
		liquid: Number(liquid),
		fixed: Number(fixed),
		locked: Number(own - liquid - fixed),
		members: membersIn(h, t.members, currency, own, owe)
	};
}

/** Net worth as Home's hero shows it (MA-380 AC4, MA-365), in `currency`: what is owned less what is owed. The
 * Projection's year 0 is this same figure. */
export function netWorth(h: StubHousehold, currency: DisplayCurrency, view: View = HOUSEHOLD): number {
	return inDisplay(h, view, currency).net;
}

/** `parts` as whole numbers that add up to `whole`, by largest remainder, as Assets and Debts split theirs. When `whole`
 * is too far from the parts' own sum for that (a total in dollars is its rounded pounds converted), each part first takes
 * its share of it, so what is left over is never given to a part that has nothing. In pounds each part takes its share as
 * soon as `whole` is not their sum rounded, as the backend's `share_out`. */
export function shareOut(parts: readonly Exact[], whole: bigint, currency: DisplayCurrency): bigint[] {
	const all = total(parts);
	const near = largestRemainderOf(parts, whole);
	const addsUp =
		currency === 'GBP'
			? roundOf(all) === whole
			: sumOf(near) === whole && !parts.some((p, i) => p.n === 0n && near[i] !== 0n);
	if (all.n === 0n || addsUp) return near;
	return largestRemainderOf(
		parts.map((p) => ratioOf(times(p, wholeOf(whole)), all)),
		whole
	);
}

/** `shareOut`, with the parts that are `held` each rounded on its own and the others sharing what is left: a record kept
 * in the page's currency reads its own balance, and a converted one takes the unit the rounding leaves. With nothing else
 * to share it, every part does. */
export function shareHeld(
	parts: readonly Exact[],
	held: readonly boolean[],
	whole: bigint,
	currency: DisplayCurrency
): bigint[] {
	const alone = parts.map((p, i) => (held[i] ? roundOf(p) : 0n));
	const others = parts.map((p, i) => (held[i] ? ZERO : p));
	const rest = whole - sumOf(alone);
	if (rest < 0n || others.every((p) => p.n === 0n)) return shareOut(parts, whole, currency);
	return shareOut(others, rest, currency).map((n, i) => n + (alone[i] ?? 0n));
}
