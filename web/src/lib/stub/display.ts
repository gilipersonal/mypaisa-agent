/** The stub household's sums in the currency the member reads them in, the one rule for a figure that more than one page
 * shows (MA-488), and the splits that add up to it (MA-486): the twin of the backend's `wealth/totals.py`. The
 * household's total of what is owned, or owed, is `totalOf` its records: never the rounded pounds converted, which put a
 * rupee total up to about 60 rupees out. A member's is their part of that total (`memberShares`), so their own view, and
 * their line in every list by member, say one figure on Home, Assets and Debts, in every currency. Net worth is what is
 * owned less what is owed. Worked out exactly (`exact.ts`): only whole figures leave here. */
import { convert, type Rates } from '#lib/formatting/fx.ts';
import type { DisplayCurrency } from '#lib/wealth/overview.ts';
import type { RecordCurrency, Share, StubAsset, StubDebt, StubHousehold } from './household.ts';
import {
	ZERO,
	exact,
	exactOf,
	exactWeight,
	inHeadOf,
	largestRemainderOf,
	minus,
	plus,
	poundsOf,
	ratioOf,
	roundOf,
	times,
	total,
	wholeOf,
	type Exact
} from './exact.ts';
import { HOUSEHOLD, liquidityOf, weight, type Liquidity, type MemberNet, type Totals, type View } from './sums.ts';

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

/** `items` as one whole figure, the one rule for a total: in pounds and rupees the records' own sum, rounded once; in
 * dollars and euros their pound sum, rounded once, then converted, rounded once. */
export function totalOf(items: readonly Weighed[], currency: DisplayCurrency, rates: Rates): bigint {
	if (currency === 'GBP' || currency === 'INR') return roundOf(countedOf(items, currency, rates));
	const pounds = roundOf(total(items.map((x) => poundsOf(x.part, x.ccy, rates))));
	return BigInt(convert(String(pounds), 'GBP', currency, rates));
}

/* ---------- one figure, wherever it is shown (MA-488) ---------- */

/** What a sum reads of a record, and of the household it is in. */
type Owned = Pick<StubAsset | StubDebt, 'ccy' | 'owners'>;
type Household = Pick<StubHousehold, 'members' | 'rates'>;
/** A household and its records, whole or as it was before one of them changed. */
type Owning = Household & Pick<StubHousehold, 'assets'>;
type Owing = Household & Pick<StubHousehold, 'debts'>;

/** The `records` that count in `view`, each at the view's part of its `worth`. */
const weighIn = <T extends Owned>(records: readonly T[], view: View, worth: (record: T) => number): Weighed[] =>
	records.filter((r) => weight(r.owners, view) > 0).map((r) => weighed(worth(r), r.ccy, r.owners, view));

/** Each member's part of the household's total of `records`, by their id: the one figure that is theirs on every page,
 * in their own view and in every list by member. The household's total is shared out over every member in their order, a
 * viewer too, so the parts add up to it, nobody is given a unit of someone else's, and one who has nothing reads
 * nothing. An owner the household no longer lists has their part as well, or the rest would be given it. `worth` is what
 * is added up of a record, in its own currency: its value, its balance, its payment. */
export function memberShares<T extends Owned>(
	h: Household,
	records: readonly T[],
	currency: DisplayCurrency,
	worth: (record: T) => number
): Map<string, bigint> {
	const ids = [...new Set([...h.members.map((m) => m.id), ...records.flatMap((r) => r.owners.map(([id]) => id))])];
	const parts = shareOut(
		ids.map((id) => countedOf(weighIn(records, id, worth), currency, h.rates)),
		totalOf(weighIn(records, HOUSEHOLD, worth), currency, h.rates),
		currency
	);
	return new Map(ids.map((id, i) => [id, parts[i] ?? 0n]));
}

/** What `view` has of `records`, whole: the household's total, or the member's part of it. */
export function figureIn<T extends Owned>(
	h: Household,
	records: readonly T[],
	view: View,
	currency: DisplayCurrency,
	worth: (record: T) => number
): bigint {
	if (view === HOUSEHOLD) return totalOf(weighIn(records, view, worth), currency, h.rates);
	return memberShares(h, records, currency, worth).get(view) ?? 0n;
}

const valueOf = (a: StubAsset) => a.value;
const balanceOf = (d: StubDebt) => d.balance;

/** What `view` owns, in `currency`, on every page. */
export const ownedIn = (h: Owning, view: View, currency: DisplayCurrency): bigint =>
	figureIn(h, h.assets, view, currency, valueOf);

/** What `view` owes, in `currency`, on every page. */
export const owedIn = (h: Owing, view: View, currency: DisplayCurrency): bigint =>
	figureIn(h, h.debts, view, currency, balanceOf);

/** What the `records` that are `there` have of `view`'s figure of them all, the others having the rest; in rupees theirs
 * is rounded on its own. */
export function partOf<T extends Owned>(
	h: Household,
	records: readonly T[],
	view: View,
	currency: DisplayCurrency,
	worth: (record: T) => number,
	there: (record: T) => boolean
): bigint {
	const parts = [false, true].map((kept) => {
		const those = records.filter((r) => there(r) === kept);
		return countedOf(weighIn(those, view, worth), currency, h.rates);
	});
	return shareHeld(parts, [false, currency === 'INR'], figureIn(h, records, view, currency, worth), currency)[1] ?? 0n;
}

/** What is liquid, on a fixed term and locked, of `whole`: the first two each rounded on its own, and what is locked the
 * rest. With nothing locked there is no rest to take the unit, so the two share the total. */
export const byLiquidity = (parts: readonly Exact[], whole: bigint, currency: DisplayCurrency): bigint[] =>
	shareHeld(parts, [true, true, false], whole, currency);

/** `view`'s sums in the currency the member reads them in, whole. What is owned and owed are the figures Assets and
 * Debts show, and net worth the one less the other. Each split adds up: what is locked is the rest of what is owned, and
 * the United Kingdom the rest of net worth. A country has its part of what is owned less its part of what is owed, and
 * so has a member. Counts and `indInr`, India's own rupee sum, are the same in every currency. */
export function inDisplay(h: Owning & Owing, view: View, currency: DisplayCurrency): Totals {
	const [own, owe] = [ownedIn(h, view, currency), owedIn(h, view, currency)];
	const net = own - owe;
	const counted = <T extends Owned>(records: readonly T[], worth: (r: T) => number) =>
		countedOf(weighIn(records, view, worth), currency, h.rates);

	const netOf = (there: (r: StubAsset | StubDebt) => boolean, ccy: DisplayCurrency) =>
		partOf(h, h.assets, view, ccy, valueOf, there) - partOf(h, h.debts, view, ccy, balanceOf, there);
	/** What a country is worth net, in pounds, unrounded. */
	const netIn = (country: string) =>
		minus(
			counted(
				h.assets.filter((a) => a.country === country),
				valueOf
			),
			counted(
				h.debts.filter((d) => d.country === country),
				balanceOf
			)
		);
	// In pounds net worth itself is what is split, as it was before there was another currency to read it in.
	const ind =
		currency === 'GBP'
			? (shareOut([netIn('UK'), netIn('IN')], net, currency)[1] ?? 0n)
			: netOf((r) => r.country === 'IN', currency);

	const held = h.assets.filter((a) => weight(a.owners, view) > 0);
	const of = (kind: Liquidity) => held.filter((a) => liquidityOf(a) === kind);
	const [liquid = 0n, fixed = 0n, locked = 0n] = byLiquidity(
		[of('liquid'), of('fixed'), of('locked')].map((records) => counted(records, valueOf)),
		own,
		currency
	);
	const members = (): MemberNet[] => {
		const owns = memberShares(h, h.assets, currency, valueOf);
		const owes = memberShares(h, h.debts, currency, balanceOf);
		return h.members.map(({ id, name }) => ({ id, name, net: Number((owns.get(id) ?? 0n) - (owes.get(id) ?? 0n)) }));
	};
	return {
		own: Number(own),
		owe: Number(owe),
		net: Number(net),
		uk: Number(net - ind),
		ind: Number(ind),
		indInr: Number(netOf((r) => r.ccy === 'INR', 'INR')),
		members: view === HOUSEHOLD ? members() : [],
		liquid: Number(liquid),
		fixed: Number(fixed),
		locked: Number(locked),
		nLiquid: of('liquid').length,
		nFixed: of('fixed').length,
		nAssets: held.length,
		nDebts: h.debts.filter((d) => weight(d.owners, view) > 0).length
	};
}

/** Net worth as Home's hero shows it (MA-380 AC4, MA-365), in `currency`: what is owned less what is owed. The
 * Projection's year 0 is this same figure. */
export function netWorth(h: Owning & Owing, currency: DisplayCurrency, view: View = HOUSEHOLD): number {
	return inDisplay(h, view, currency).net;
}

/** `parts` as whole numbers that add up to `whole`, by largest remainder. When `whole` is too far from the parts' own sum
 * for that (a total in dollars is its rounded pounds converted), what is between them is first shared by the size of each
 * part, so it is never given to one that has nothing, and one held the other way (an overdraft, a card in credit) moves
 * no further than the rest. In pounds it is shared as soon as `whole` is not their sum rounded, as the backend's
 * `share_out`. */
export function shareOut(parts: readonly Exact[], whole: bigint, currency: DisplayCurrency): bigint[] {
	const all = total(parts);
	const near = largestRemainderOf(parts, whole);
	const addsUp =
		currency === 'GBP'
			? roundOf(all) === whole
			: sumOf(near) === whole && !parts.some((p, i) => p.n === 0n && near[i] !== 0n);
	const sizes = parts.map((p) => (p.n < 0n ? exact(-p.n, p.d) : p));
	const size = total(sizes);
	if (size.n === 0n || addsUp) return near;
	const between = ratioOf(minus(wholeOf(whole), all), size);
	return largestRemainderOf(
		parts.map((p, i) => plus(p, times(between, sizes[i] ?? ZERO))),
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
