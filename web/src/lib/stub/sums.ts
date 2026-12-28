/** The stub household's sums, as the figure set works them out (docs/design/figures/README.md): everything in pounds at
 * the set's one rate, what is owned and owed each rounded once, net worth their difference, and every split rounded so
 * its parts always add up to the total shown. They are `display.ts`'s, which has the one rule for them in every currency
 * (MA-486, MA-488). A stand-in for the engine (MA-191), kept honest by the figure set's own totals in its test. */
import type { Rates } from '#lib/formatting/fx.ts';
import { inDisplay } from './display.ts';
import type { RecordCurrency, Share, StubAsset, StubHousehold } from './household.ts';

/** `household`, or a member's id for that member's share of every record. */
export type View = string;
export const HOUSEHOLD: View = 'household';

export type Liquidity = 'liquid' | 'fixed' | 'locked';

export interface MemberNet {
	id: string;
	name: string;
	net: number;
}

export interface Totals {
	own: number;
	owe: number;
	net: number;
	uk: number;
	ind: number;
	/** India's own rupee sum: what is owned there less what is owed there. */
	indInr: number;
	/** Each member's part of what is owned less their part of what is owed; empty in a member's own view. */
	members: MemberNet[];
	liquid: number;
	fixed: number;
	locked: number;
	nLiquid: number;
	nFixed: number;
	nAssets: number;
	nDebts: number;
}

/** A record's amount in pounds at the day's rate for its currency (MA-213: any of the four). */
export function toGbp(amount: number, ccy: RecordCurrency, rates: Rates): number {
	return ccy === 'GBP' ? amount : amount / Number(rates.perPound[ccy]);
}

/** How much of a record counts in a view: all of it for the household, the member's share in theirs. */
export function weight(owners: readonly Share[], view: View): number {
	if (view === HOUSEHOLD) return 1;
	return (owners.find(([member]) => member === view)?.[1] ?? 0) / 100;
}

/** Whole numbers that add up to `total`: each part rounded down, then the largest remainders take what is left. */
export function largestRemainder(parts: readonly number[], total: number): number[] {
	const floors = parts.map((p) => Math.floor(p));
	let left = total - floors.reduce((a, b) => a + b, 0);
	const order = parts.map((p, i) => ({ i, r: p - Math.floor(p) })).sort((a, b) => b.r - a.r);
	for (const { i } of order) {
		if (left <= 0) break;
		floors[i] = (floors[i] ?? 0) + 1;
		left -= 1;
	}
	return floors;
}

const POLICIES: ReadonlySet<string> = new Set(['endowment', 'ulip']);
const PPF = 'ppf';
/** The fixed terms, counted: "20 pay out at maturity". */
export const fixedWords = (n: number): string => `${String(n)} ${n === 1 ? 'pays' : 'pay'} out at maturity`;

/** Liquid now (a deposit that has matured is: MA-378), paying out on a day (a fixed term), or locked: a home, a pension
 * until an age, or a PPF or a policy, whose money is held to its day by its own rules (MA-491, the backend's
 * `side_of`). */
export function liquidityOf(asset: StubAsset): Liquidity {
	if (asset.liquidity === 'liquid' || asset.liquidity === 'matured') return 'liquid';
	return asset.matures && asset.kind !== PPF && !POLICIES.has(asset.kind) ? 'fixed' : 'locked';
}

/** How many of the locked records are of each sort the cards name; a flat being built is none of them, nor is a deposit
 * with no day on record. */
export function namedOf(locked: readonly StubAsset[]): {
	homes: number;
	pensions: number;
	policies: number;
	ppfs: number;
} {
	const n = (is: (a: StubAsset) => boolean) => locked.filter(is).length;
	return {
		homes: n((a) => a.kind === 'property'),
		pensions: n((a) => a.unlocks_at !== undefined),
		policies: n((a) => POLICIES.has(a.kind)),
		ppfs: n((a) => a.kind === PPF)
	};
}

/** `view`'s sums in pounds, whole: what every share and percentage is of. */
export const totals = (h: StubHousehold, view: View): Totals => inDisplay(h, view, 'GBP');
