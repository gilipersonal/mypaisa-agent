/** Home's two chart cards from the stub household (MA-359; board Web v4 · Home charts, MA-355 c 1a). What we own and
 * owe is worked out from the records, as the Overview's sums are (`sums.ts`): each kind and each loan at the set's one
 * rate, the kinds rounded by largest remainder so they add up to what is owned. Invested against owed is the figure
 * set's own `home_charts` (MA-380: household-v5's base run of Wed 2 Dec, the plan's path, in `future-plans-v5.json`,
 * read through the household's `plansSet`): nothing on it is worked out here but its scale, its shares and its words. The
 * api replaces this; the cards do not change. */
import { convert } from '#lib/formatting/fx.ts';
import { formatMoney, type Decimal } from '#lib/formatting/money.ts';
import type {
	AxisTick,
	DisplayCurrency,
	Fig,
	GridLine,
	GrowthPart,
	InvestedHorizon,
	InvestedOwed,
	OwnOwe,
	PaidRow,
	PathPoint,
	RingPart,
	RingTone,
	YearRow
} from '#lib/wealth/overview.ts';
import { dayLabel, dayParts } from './dates.ts';
import type { HomeCharts } from './figures-v5.ts';
import type { RecordCurrency, Share, StubAsset, StubDebt, StubHousehold } from './household.ts';
import { MONEY_WORDS, plain } from './rates.ts';
import { HOUSEHOLD, toGbp, weight, type View } from './sums.ts';

type KindId = 'property' | 'pensions' | 'investments' | 'deposits' | 'cash';
/** The kinds round the ring, in the board's order, each with its chart colour. */
const KINDS: readonly { id: KindId; label: string; tone: RingTone }[] = [
	{ id: 'property', label: 'Property', tone: 'c1' },
	{ id: 'pensions', label: 'Pensions', tone: 'c2' },
	{ id: 'investments', label: 'Investments', tone: 'c4' },
	{ id: 'deposits', label: 'Deposits', tone: 'c5' },
	{ id: 'cash', label: 'Cash', tone: 'c3' }
];
const CASH = new Set(['cash', 'savings_account', 'current_account']);
/** The board's short name for a loan, where the part before " · " would not tell two loans apart. */
const SHORT_LOAN: Record<string, string> = { hdfc: 'HDFC loan' };
const MONTHS: Record<string, string> = {
	Jan: 'January',
	Feb: 'February',
	Mar: 'March',
	Apr: 'April',
	May: 'May',
	Jun: 'June',
	Jul: 'July',
	Aug: 'August',
	Sep: 'September',
	Oct: 'October',
	Nov: 'November',
	Dec: 'December'
};
const HORIZONS = [5, 10, 20, 30] as const;
const FOOT =
	'On the Projection’s plan path: your records, plans and assumptions, with no market swings. Future pounds, not today’s money.';
/** Each part's name, and the run's own words for what it holds. */
const PART_LABEL = { held: 'Held today', saved: 'Saved from income', growth: 'Growth and interest' } as const;
const PART_KEY = { held: 'held_today', saved: 'saved_from_income', growth: 'growth_and_interest' } as const;

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
const whole = (n: number) => String(Math.round(n));
const fig = (n: number, currency: RecordCurrency): Fig => ({ amount: whole(n), currency });
const pounds = (n: number) => formatMoney(whole(n), 'GBP', { whole: true });

/** A share as a row writes it: one decimal, and never "0.0%" for something that is there. */
export function shareText(share: number): string {
	const tenths = Math.round(share * 1000) / 10;
	return share > 0 && tenths === 0 ? 'under 0.1%' : `${tenths.toFixed(1)}%`;
}

/** "March 2029" from "Mar 2029", for a screen reader. */
export function longMonth(label: string): string {
	const [month = '', year = ''] = label.split(' ');
	return `${MONTHS[month] ?? month} ${year}`;
}

/** The kinds that are property: a home, a flat, and a flat still being built (MA-380: household-v5's). */
const PROPERTY = new Set(['property', 'property_under_construction']);

/** The kinds that are deposits whatever fields a record carries (MA-383): a fixed deposit with no maturity day recorded
 * and a tenancy deposit are deposits, never investments. Other kinds with a maturity day are deposits too. */
const DEPOSITS = new Set(['fixed_deposit', 'rent_deposit', 'fixed_saver', 'recurring_deposit', 'kvp', 'mis', 'ppf']);

export function kindOf(asset: StubAsset): KindId {
	if (PROPERTY.has(asset.kind)) return 'property';
	if (asset.unlocks_at !== undefined) return 'pensions';
	if (DEPOSITS.has(asset.kind) || asset.matures) return 'deposits';
	if (CASH.has(asset.kind)) return 'cash';
	return 'investments';
}

function kindNote(id: KindId, held: readonly { a: StubAsset; w: number }[]): string {
	const n = held.length;
	if (id === 'property') {
		const half = held.every((x) => x.w === 0.5) ? ', half each' : '';
		return `${String(n)} ${n === 1 ? 'home' : 'homes'}${half}`;
	}
	if (id === 'pensions') {
		const ages = [...new Set(held.map((x) => x.a.unlocks_at))];
		return ages.length === 1 ? `${String(n)}, locked until ${String(ages[0])}` : `${String(n)} pensions`;
	}
	if (id === 'investments') return n === 1 ? '1 fund or share' : `${String(n)} funds and shares`;
	if (id === 'deposits') return n === 1 ? '1 fixed term' : `${String(n)} fixed terms`;
	return n === 1 ? '1 account or pot' : `${String(n)} accounts and pots`;
}

function loanNote(debt: StubDebt, w: Exact): string {
	const end = debt.ends ? dayParts(debt.ends) : undefined;
	const ends = end ? `ends ${end.month} ${end.year}` : 'no end date';
	if (compare(w, ONE) === 0) return ends.charAt(0).toUpperCase() + ends.slice(1);
	return `${compare(w, HALF) === 0 ? 'Half' : `${String(roundOf(times(w, HUNDRED)))}%`} · ${ends}`;
}

function whose(h: StubHousehold, view: View) {
	if (view === HOUSEHOLD) return { own: 'We own', owe: 'We owe', what: 'what we own', owes: 'what we owe' };
	if (view === h.me) return { own: 'I own', owe: 'I owe', what: 'what I own', owes: 'what I owe' };
	const name = h.member(view)?.name ?? view;
	return { own: `${name} owns`, owe: `${name} owes`, what: `what ${name} owns`, owes: `what ${name} owes` };
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** A record's name before its lender: "Barclaycard", "Mortgage". */
const shortName = (name: string) => name.replace(/ · .*$/, '');

/** `a` of `b`, and nothing of nothing. */
export function ratio(a: number, b: number): number {
	return b === 0 ? 0 : a / b;
}

/** An amount exactly: a fraction of whole numbers in lowest terms, its denominator above 0. MA-388 (the parity gate,
 * `docs/backend/home-slice-design.md` §6): every figure the own-and-owe card rounds, every remainder it shares out and
 * every order it sorts by is worked out on these, as the backend's Decimal works them out, never on binary floats, so a
 * float artefact is never the stub's answer. Two kinds whose rupees both end in .58 tie, and the tie goes to the kind
 * listed first. The shares and arcs the ring draws stay floats: they are drawn, never rounded. */
interface Exact {
	n: bigint;
	d: bigint;
}

function gcd(a: bigint, b: bigint): bigint {
	let [x, y] = [a < 0n ? -a : a, b < 0n ? -b : b];
	while (y !== 0n) [x, y] = [y, x % y];
	return x;
}

/** `n` over `d` in lowest terms, the sign on the numerator. `d` is never 0: `ratioOf` answers nothing of nothing. */
function exact(n: bigint, d = 1n): Exact {
	const g = gcd(n, d) * (d < 0n ? -1n : 1n);
	return { n: n / g, d: d / g };
}

const ZERO = exact(0n);
const ONE = exact(1n);
const HALF = exact(1n, 2n);
const HUNDRED = exact(100n);
const THOUSAND = exact(1000n);

/** A number or a decimal string as the decimal it is written as (`plain`): 110.18 is 11018/100, never the binary float
 * nearest it, as the backend reads the same figure from the same file. */
function exactOf(value: number | Decimal): Exact {
	const text = typeof value === 'number' ? plain(value) : value;
	const parts = /^(-?)(\d+)(?:\.(\d+))?$/.exec(text);
	if (!parts) throw new RangeError(`not a finite amount: ${text}`);
	const [, sign, whole = '0', tail = ''] = parts;
	const n = BigInt(whole + tail);
	return exact(sign === '-' ? -n : n, 10n ** BigInt(tail.length));
}

const plus = (a: Exact, b: Exact) => exact(a.n * b.d + b.n * a.d, a.d * b.d);
const times = (a: Exact, b: Exact) => exact(a.n * b.n, a.d * b.d);
const total = (values: readonly Exact[]) => values.reduce(plus, ZERO);
/** `a` of `b`, and nothing of nothing (`ratio`, exactly). */
const ratioOf = (a: Exact, b: Exact) => (b.n === 0n ? ZERO : exact(a.n * b.d, a.d * b.n));
/** -1, 0 or 1 as `a` is below, at or above `b`. */
function compare(a: Exact, b: Exact): number {
	const diff = a.n * b.d - b.n * a.d;
	return diff < 0n ? -1 : diff > 0n ? 1 : 0;
}

/** `Math.floor`, exactly. */
function floorOf(a: Exact): bigint {
	const q = a.n / a.d; // truncates towards zero
	return q * a.d > a.n ? q - 1n : q;
}

/** `Math.round`, exactly: the nearest whole number, a half rounded up (2.5 is 3, -2.5 is -2), as `js_round`. */
const roundOf = (a: Exact) => floorOf(exact(2n * a.n + a.d, 2n * a.d));

/** `largestRemainder` (`sums.ts`), exactly: each part rounded down, then the largest remainders take one each of what
 * is left, a tie in the order the parts came (the sort is stable), as the backend's `largest_remainder`. */
function largestRemainderOf(parts: readonly Exact[], whole: bigint): bigint[] {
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
function exactShareText(share: Exact): string {
	const tenths = roundOf(times(share, THOUSAND));
	if (share.n > 0n && tenths === 0n) return 'under 0.1%';
	const size = tenths < 0n ? -tenths : tenths;
	return `${tenths < 0n ? '-' : ''}${String(size / 10n)}.${String(size % 10n)}%`;
}

/** `weight` (`sums.ts`), exactly: all of a record for the household, the member's share of it in theirs. */
function exactWeight(owners: readonly Share[], view: View): Exact {
	if (view === HOUSEHOLD) return ONE;
	const share = owners.find(([member]) => member === view)?.[1] ?? 0;
	return ratioOf(exactOf(share), HUNDRED);
}

const exactFig = (n: Exact, currency: RecordCurrency): Fig => ({ amount: String(roundOf(n)), currency });

/** What we own by kind and what we owe by loan, one ring on one scale, in the currency the member reads totals in. */
export function buildOwnOwe(h: StubHousehold, view: View, currency: DisplayCurrency): OwnOwe {
	const known = view === HOUSEHOLD || h.member(view) !== undefined ? view : HOUSEHOLD;
	const words = whose(h, known);
	// In pounds and rupees each record is taken in that money, a rupee record as its rupees; in dollars and euros
	// (MA-213) each is its pounds at the day's rate, and the totals are the pound totals converted, as Home's are. Every
	// figure is worked out exactly (MA-388); the floats are only the shares and arcs the ring draws.
	const native = currency === 'GBP' || currency === 'INR';
	const perPound = (ccy: RecordCurrency) => exactOf(h.rates.perPound[ccy]);
	const gbpOf = (value: number, ccy: RecordCurrency) =>
		ccy === 'GBP' ? exactOf(value) : ratioOf(exactOf(value), perPound(ccy));
	const shownOf = (value: number, ccy: RecordCurrency) =>
		ccy === currency ? exactOf(value) : times(gbpOf(value, ccy), perPound(currency));
	/** A record's part in the view: its pounds (`gbp` drawn, `pounds` exact) and its amount as the card counts it. */
	const weigh = (owners: readonly Share[], value: number, ccy: RecordCurrency) => {
		const w = weight(owners, known);
		const we = exactWeight(owners, known);
		return {
			w,
			we,
			gbp: toGbp(value, ccy, h.rates) * w,
			pounds: times(gbpOf(value, ccy), we),
			counted: times(shownOf(value, ccy), we)
		};
	};

	const held = h.assets.map((a) => ({ a, ...weigh(a.owners, a.value, a.ccy) })).filter((x) => x.w > 0);
	const owing = h.debts.map((d) => ({ d, ...weigh(d.owners, d.balance, d.ccy) })).filter((x) => x.w > 0);
	const live = owing.filter((x) => x.d.balance > 0);
	const ownGbp = sum(held.map((x) => x.gbp));
	const oweGbp = sum(live.map((x) => x.gbp));
	const ownPounds = total(held.map((x) => x.pounds));
	const owePounds = total(live.map((x) => x.pounds));
	/** A whole figure: in pounds and rupees the records' own sum, rounded once; in dollars and euros their pound sum,
	 * rounded once, then converted, rounded once. */
	const wholeOf = (items: readonly { pounds: Exact; counted: Exact }[], pounds: Exact): bigint =>
		native
			? roundOf(total(items.map((x) => x.counted)))
			: BigInt(convert(String(roundOf(pounds)), 'GBP', currency, h.rates));
	const ownShown = wholeOf(held, ownPounds);
	const oweShown = wholeOf(live, owePounds);
	const key = 'Outer ring: what is owned, by kind. Inner ring: what is owed, on the same scale.';

	if (held.length === 0 && owing.length === 0) {
		return {
			state: 'empty',
			aside: 'No records yet',
			ownLabel: words.own,
			oweLabel: words.owe,
			ofOwn: `of ${words.what}`,
			own: fig(0, currency),
			owe: fig(0, currency),
			oweShare: 0,
			oweShareText: '0%',
			kinds: [],
			loans: [],
			paid: [],
			nothingOwed: true,
			key,
			aria: 'Nothing owned or owed is on record yet'
		};
	}

	const scale = Math.max(ownGbp, oweGbp);
	const groups = KINDS.map((k) => ({ k, items: held.filter((x) => kindOf(x.a) === k.id) })).filter(
		(g) => g.items.length > 0
	);
	const shown = largestRemainderOf(
		groups.map((g) => total(g.items.map((x) => x.counted))),
		ownShown
	);
	let at = 0;
	const kinds: RingPart[] = groups.map((g, i) => {
		const gbp = sum(g.items.map((x) => x.gbp));
		const share = ratio(gbp, ownGbp);
		const part: RingPart = {
			id: g.k.id,
			label: g.k.label,
			note: kindNote(g.k.id, g.items),
			fig: { amount: String(shown[i] ?? 0n), currency },
			share,
			shareText: exactShareText(ratioOf(total(g.items.map((x) => x.pounds)), ownPounds)),
			from: at,
			arc: ratio(gbp, scale),
			tone: g.k.tone,
			href: '/assets'
		};
		at += part.arc;
		return part;
	});

	at = 0;
	// A loan goes by its name before its lender, unless another loan the view owes goes by the same: then its whole name.
	const short = live.map((x) => SHORT_LOAN[x.d.id] ?? shortName(x.d.name));
	const labelOf = (d: StubDebt) => {
		const own = SHORT_LOAN[d.id] ?? shortName(d.name);
		return short.filter((n) => n === own).length > 1 ? d.name : own;
	};
	const loans: RingPart[] = [...live]
		.sort((a, b) => compare(b.pounds, a.pounds))
		.map(({ d, we, gbp, pounds, counted }) => {
			const share = ratio(gbp, oweGbp);
			// In pounds a loan held in another currency keeps its own, its pounds beside it (the board's).
			const own = currency === 'GBP' && d.ccy !== 'GBP';
			const part: RingPart = {
				id: d.id,
				label: labelOf(d),
				note: loanNote(d, we),
				fig: own ? exactFig(times(exactOf(d.balance), we), d.ccy) : exactFig(counted, currency),
				...(own ? { alt: exactFig(pounds, 'GBP') } : {}),
				share,
				shareText: exactShareText(ratioOf(pounds, owePounds)),
				from: at,
				arc: ratio(gbp, scale),
				tone: 'owed',
				href: '/debts'
			};
			at += part.arc;
			return part;
		});

	const nothingOwed = loans.length === 0;
	const paid: PaidRow[] = nothingOwed
		? []
		: owing
				.filter((x) => x.d.balance === 0)
				.map(({ d }) => ({
					id: d.id,
					label: shortName(d.name),
					note: d.statement ? `Paid ${d.statement.paid} on ${dayLabel(d.statement.due)}` : 'Nothing owed',
					fig: fig(0, currency)
				}));
	const oweShare = ratio(oweGbp, ownGbp);
	const oweShareText = `${String(roundOf(times(ratioOf(owePounds, ownPounds), HUNDRED)))}%`;
	const ownAria = `${capital(words.what)}, by kind: ${kinds.map((k) => `${k.label} ${k.shareText}`).join(', ')}.`;
	const oweAria = nothingOwed
		? ' Nothing is owed.'
		: ` ${capital(words.owes)} is ${oweShareText} of ${words.what}: ${loans.map((l) => `${l.label} ${l.shareText} of it`).join(', ')}.`;
	return {
		state: 'ready',
		aside: nothingOwed ? 'Nothing is owed' : `${oweShareText} of ${words.what} is owed`,
		ownLabel: words.own,
		oweLabel: words.owe,
		ofOwn: `of ${words.what}`,
		own: { amount: String(ownShown), currency },
		owe: { amount: String(oweShown), currency },
		oweShare,
		oweShareText,
		kinds,
		loans,
		paid,
		nothingOwed,
		key: nothingOwed ? 'Outer ring: what is owned, by kind. Nothing is owed, so the inner ring is empty.' : key,
		aria: `${ownAria}${oweAria}`
	};
}

/** The top of the plot: a little over the highest figure, at two significant figures. */
export function plotMax(highest: number): number {
	const room = highest * 1.1;
	if (room <= 0) return 1;
	const step = 10 ** (Math.floor(Math.log10(room)) - 1);
	return Math.ceil(room / step) * step;
}

/** The gridlines: the step of 1, 2, 3 or 5 (times a power of ten) nearest a third of the top, below the top. */
export function gridSteps(max: number): number[] {
	const target = max / 3;
	const power = 10 ** Math.floor(Math.log10(target));
	const candidates = [1, 2, 3, 5, 10].map((m) => m * power);
	const step = candidates.reduce((best, c) => (Math.abs(c - target) < Math.abs(best - target) ? c : best));
	const lines: number[] = [];
	for (let k = 1; k * step < max; k += 1) lines.push(k * step);
	return lines;
}

function point(label: string, long: string, invested: number, owed: number): PathPoint {
	return {
		label,
		long,
		invested: String(invested),
		owed: String(owed),
		gap: String(Math.abs(invested - owed)),
		ahead: invested >= owed
	};
}

function pathOf(set: HomeCharts): PathPoint[] {
	return [
		point('Today', 'Today', set.today.invested, set.today.owed),
		...set.months.map((m) => point(m.month, longMonth(m.month), m.invested, m.owed))
	];
}

function gapRow(p: PathPoint): YearRow {
	return {
		label: p.label,
		long: p.long,
		invested: fig(Number(p.invested), 'GBP'),
		owed: fig(Number(p.owed), 'GBP'),
		gap: fig(Number(p.gap), 'GBP'),
		ahead: p.ahead
	};
}

/** A part's amount, its share of what is invested by the horizon ("−6%" for a part that took away), and its width on
 * the bar: the parts that added, on one scale; a part that took away has none. */
function growthParts(set: HomeCharts['horizons'][string], words: HomeCharts['parts']): GrowthPart[] {
	const pc = (n: number) => `${n < 0 ? '−' : ''}${String(Math.abs(Math.round((n / set.invested) * 100)))}%`;
	const adds = sum([set.held_today, set.saved_from_income, set.growth_and_interest].filter((n) => n > 0));
	const part = (id: GrowthPart['id'], n: number, tone: GrowthPart['tone']): GrowthPart => ({
		id,
		label: PART_LABEL[id],
		about: capital(words[PART_KEY[id]].replaceAll("'", '’')),
		fig: { ...fig(Math.abs(n), 'GBP'), ...(n < 0 ? { pre: '−' } : {}) },
		shareText: pc(n),
		bar: n > 0 ? ratio(n, adds) : 0,
		tone
	});
	return [
		part('held', set.held_today, 'g0'),
		part('saved', set.saved_from_income, 'g1'),
		part('growth', set.growth_and_interest, 'g2')
	];
}

function horizon(
	charts: HomeCharts,
	path: readonly PathPoint[],
	years: (typeof HORIZONS)[number],
	crossing: number
): InvestedHorizon {
	const set = charts.horizons[String(years)];
	if (!set) throw new Error(`the run has no ${String(years)}-year horizon`);
	const last = path.findIndex((p) => p.label === set.to);
	const drawn = path.slice(0, last + 1);
	const max = plotMax(Math.max(...drawn.map((p) => Math.max(Number(p.invested), Number(p.owed)))));
	const lines: GridLine[] = gridSteps(max).map((n) => ({
		amount: String(n),
		label: formatMoney(String(n), 'GBP', { compact: true })
	}));
	const middle = Number(charts.months[0]?.month.slice(-4) ?? 0) + Math.ceil(years / 2);
	const midIndex = path.findIndex((p) => p.label === `Dec ${String(middle - 1)}`);
	const axis: AxisTick[] = [
		{ label: 'Today', at: 0 },
		{ label: String(middle), at: midIndex / last },
		{ label: set.to, at: 1 }
	];
	const { invested } = set;
	const parts = growthParts(set, charts.parts);
	const growth = parts.find((p) => p.id === 'growth');
	const first = drawn[0];
	const end = drawn.at(-1);
	const cross = path[crossing];
	return {
		years,
		to: set.to,
		points: drawn.length,
		max: String(max),
		lines,
		axis,
		crossingLabel: crossing > 0 && crossing / last >= 0.12,
		growthShare: growth?.shareText ?? '0%',
		invested: fig(invested, 'GBP'),
		parts,
		aria:
			`Invested against owed, today to ${set.to}. Invested, everything we own except property, goes from ` +
			`${pounds(Number(first?.invested))} to ${pounds(Number(end?.invested))}. What we owe goes from ` +
			`${pounds(Number(first?.owed))} to ${pounds(Number(end?.owed))}.` +
			(cross && crossing > 0 && crossing <= last ? ` Invested passes owed in ${cross.long}.` : ''),
		partsAria: `Where the growth comes from, by ${set.to}: ${parts.map((p) => `${p.label} ${p.shareText}`).join(', ')}.`,
		rows: drawn.filter((p, i) => i === 0 || p.label.startsWith('Dec ')).map(gapRow)
	};
}

/** What is invested (everything owned but property, a flat being built included) and what is owed today, in whole
 * pounds, from the records. */
export function investedToday(h: StubHousehold): { invested: number; owed: number } {
	return {
		invested: Math.round(sum(h.assets.filter((a) => !PROPERTY.has(a.kind)).map((a) => toGbp(a.value, a.ccy, h.rates)))),
		owed: Math.round(sum(h.debts.map((d) => toGbp(d.balance, d.ccy, h.rates))))
	};
}

/** Invested against owed, and where the growth comes from, from the figure set's run. The run is the household's and in
 * pounds: a member's view, rupees, dollars and euros say so rather than split or convert what the run does not hold (the
 * board draws no time card in rupees: the set has no rate per month). */
export function buildInvestedOwed(h: StubHousehold, view: View, currency: DisplayCurrency): InvestedOwed {
	const charts = h.plansSet.home_charts;
	const path = pathOf(charts);
	const crossing = charts.crossing ? path.findIndex((p) => p.label === charts.crossing?.month) : -1;
	const gap = charts.today.invested - charts.today.owed;
	const ahead = gap >= 0;
	// Ahead today with no crossing: invested is past owed already, and stays so while every month of the path is ahead.
	const stays = path.every((p) => p.ahead);
	const notes: string[] = [];
	if (view !== HOUSEHOLD && h.member(view) !== undefined) {
		notes.push(
			'The household’s figures: the plan’s run keeps one cash figure for the whole household, so this card is not split by member.'
		);
	}
	if (currency !== 'GBP') {
		const words = MONEY_WORDS[currency];
		notes.push(
			`In pounds: the run holds no ${words.one} rate for each month ahead, so its lines are not shown in ${words.many}.`
		);
	}
	const now = investedToday(h);
	const changed = now.invested !== charts.today.invested || now.owed !== charts.today.owed;
	const state = h.empty ? 'empty' : now.owed === 0 ? 'nothing-owed' : 'ready';
	return {
		state,
		currency: 'GBP',
		path,
		...(crossing > 0 && charts.crossing
			? { crossing: { index: crossing, label: charts.crossing.month, long: longMonth(charts.crossing.month) } }
			: {}),
		headline:
			crossing <= 0 && ahead
				? {
						already: 'Ahead today',
						text: stays
							? 'what we have invested stays ahead of what we owe on the plan’s path. Today it is'
							: 'what we have invested is ahead of what we owe. Today it is',
						fig: fig(gap, 'GBP'),
						after: 'ahead.'
					}
				: {
						text: 'when what we have invested passes what we owe. Today it is',
						fig: fig(Math.abs(gap), 'GBP'),
						after: ahead ? 'ahead.' : 'behind.'
					},
		horizons: HORIZONS.map((y) => horizon(charts, path, y, crossing)),
		notes,
		...(h.lastChange && changed
			? {
					stale: {
						title: 'Before the latest change',
						text: `These lines are the plan’s run of ${charts.when}. The records have changed since: ${pounds(now.invested)} invested and ${pounds(now.owed)} owed today. The next run brings the lines up to date.`
					}
				}
			: {}),
		foot: FOOT
	};
}
