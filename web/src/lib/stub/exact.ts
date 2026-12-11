/** Amounts worked out exactly (MA-388, lifted from `home-charts.ts` by MA-217): a fraction of whole numbers in lowest
 * terms, its denominator above 0. The parity gate (`docs/backend/home-slice-design.md` §6) holds the stub to the
 * backend's Decimal, so every figure a page rounds, every remainder it shares out and every order it sorts by is worked
 * out on these, never on binary floats, and a float artefact is never the stub's answer: two kinds whose rupees both end
 * in .58 tie, and the tie goes to the kind listed first; a pound record whose rupees end in exactly .5 rounds up. The
 * shares and arcs a chart draws stay floats: they are drawn, never rounded. */
import type { Rates } from '#lib/formatting/fx.ts';
import type { Decimal } from '#lib/formatting/money.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { RecordCurrency, Share } from './household.ts';
import { plain } from './rates.ts';
import { HOUSEHOLD, type View } from './sums.ts';

export interface Exact {
	n: bigint;
	d: bigint;
}

function gcd(a: bigint, b: bigint): bigint {
	let [x, y] = [a < 0n ? -a : a, b < 0n ? -b : b];
	while (y !== 0n) [x, y] = [y, x % y];
	return x;
}

/** `n` over `d` in lowest terms, the sign on the numerator. `d` is never 0: `ratioOf` answers nothing of nothing. */
export function exact(n: bigint, d = 1n): Exact {
	const g = gcd(n, d) * (d < 0n ? -1n : 1n);
	return { n: n / g, d: d / g };
}

export const ZERO = exact(0n);
export const ONE = exact(1n);
export const HALF = exact(1n, 2n);
export const HUNDRED = exact(100n);
export const THOUSAND = exact(1000n);

/** A number or a decimal string as the decimal it is written as (`plain`): 110.18 is 11018/100, never the binary float
 * nearest it, as the backend reads the same figure from the same file. */
export function exactOf(value: number | Decimal): Exact {
	const text = typeof value === 'number' ? plain(value) : value;
	const parts = /^(-?)(\d+)(?:\.(\d+))?$/.exec(text);
	if (!parts) throw new RangeError(`not a finite amount: ${text}`);
	const [, sign, whole = '0', tail = ''] = parts;
	const n = BigInt(whole + tail);
	return exact(sign === '-' ? -n : n, 10n ** BigInt(tail.length));
}

export const plus = (a: Exact, b: Exact): Exact => exact(a.n * b.d + b.n * a.d, a.d * b.d);
export const minus = (a: Exact, b: Exact): Exact => exact(a.n * b.d - b.n * a.d, a.d * b.d);
export const times = (a: Exact, b: Exact): Exact => exact(a.n * b.n, a.d * b.d);
export const total = (values: readonly Exact[]): Exact => values.reduce(plus, ZERO);
/** `a` of `b`, and nothing of nothing (`ratio`, exactly). */
export const ratioOf = (a: Exact, b: Exact): Exact => (b.n === 0n ? ZERO : exact(a.n * b.d, a.d * b.n));
/** -1, 0 or 1 as `a` is below, at or above `b`. */
export function compare(a: Exact, b: Exact): number {
	const diff = a.n * b.d - b.n * a.d;
	return diff < 0n ? -1 : diff > 0n ? 1 : 0;
}

/** `Math.floor`, exactly. */
export function floorOf(a: Exact): bigint {
	const q = a.n / a.d; // truncates towards zero
	return q * a.d > a.n ? q - 1n : q;
}

/** `Math.round`, exactly: the nearest whole number, a half rounded up (2.5 is 3, -2.5 is -2), as `js_round`. */
export const roundOf = (a: Exact): bigint => floorOf(exact(2n * a.n + a.d, 2n * a.d));

/** A whole number as an exact one. */
export const wholeOf = (n: bigint): Exact => exact(n);

/** The float nearest an exact amount, for what is drawn (a share, an arc), never for what is rounded. */
export const toNumber = (a: Exact): number => Number(a.n) / Number(a.d);

/** `largestRemainder` (`sums.ts`), exactly: each part rounded down, then the largest remainders take one each of what
 * is left, a tie in the order the parts came (the sort is stable), as the backend's `largest_remainder`. */
export function largestRemainderOf(parts: readonly Exact[], whole: bigint): bigint[] {
	const floors = parts.map(floorOf);
	let left = whole - floors.reduce((a, b) => a + b, 0n);
	const order = parts.map((p, i) => ({ i, r: plus(p, exact(-(floors[i] ?? 0n))) })).sort((a, b) => compare(b.r, a.r));
	for (const { i } of order) {
		if (left <= 0n) break;
		floors[i] = (floors[i] ?? 0n) + 1n;
		left -= 1n;
	}
	return floors;
}

/** `shareText`, from the exact share: one decimal, and never "0.0%" for something that is there. */
export function exactShareText(share: Exact): string {
	const tenths = roundOf(times(share, THOUSAND));
	if (share.n > 0n && tenths === 0n) return 'under 0.1%';
	return `${tenthsText(tenths)}%`;
}

/** A whole number of tenths as its decimal, one place always shown: 741 is "74.1", 1000 is "100.0" (`tenths_text`). */
export function tenthsText(tenths: bigint): string {
	const size = tenths < 0n ? -tenths : tenths;
	return `${tenths < 0n ? '-' : ''}${String(size / 10n)}.${String(size % 10n)}`;
}

/** A share as a percentage to one place, a half rounded up, "0.0%" for nothing: "58.8%". */
export const pctText = (share: Exact): string => `${tenthsText(roundOf(times(share, THOUSAND)))}%`;

/** A stored rate (a fraction) as the boards write it, as a percentage to two places, a half rounded up, trailing zeros
 * dropped: 0.071 is "7.1%", 0.06 is "6%", 0.07125 is "7.13%" (`rate_pct_text`). */
export function ratePctText(rate: number | Exact): string {
	const pct = times(typeof rate === 'number' ? exactOf(rate) : rate, HUNDRED);
	const cents = roundOf(times(pct, HUNDRED));
	const size = cents < 0n ? -cents : cents;
	const tail = String(size % 100n)
		.padStart(2, '0')
		.replace(/0+$/, '');
	return `${cents < 0n ? '-' : ''}${String(size / 100n)}${tail ? `.${tail}` : ''}%`;
}

/** `weight` (`sums.ts`), exactly: all of a record for the household, the member's share of it in theirs. */
export function exactWeight(owners: readonly Share[], view: View): Exact {
	if (view === HOUSEHOLD) return ONE;
	const share = owners.find(([member]) => member === view)?.[1] ?? 0;
	return ratioOf(exactOf(share), HUNDRED);
}

export const exactFig = (n: Exact, currency: RecordCurrency, pre?: string): Fig => ({
	amount: String(roundOf(n)),
	currency,
	...(pre ? { pre } : {})
});

/** An amount of a record's own currency in pounds, exactly, at the day's rate. */
export function poundsOf(value: Exact, ccy: RecordCurrency, rates: Rates): Exact {
	return ccy === 'GBP' ? value : ratioOf(value, exactOf(rates.perPound[ccy]));
}

/** An amount of a record's own currency in the head's, exactly: as it is, or through the pound (`inHead`). */
export function inHeadOf(value: Exact, ccy: RecordCurrency, head: RecordCurrency, rates: Rates): Exact {
	return ccy === head ? value : times(poundsOf(value, ccy, rates), exactOf(rates.perPound[head]));
}
