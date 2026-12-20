/** The Assets page from the stub household (MA-217; board Web v4 · Assets and debts 1a, with round 2's pick 2c): the
 * list of what is owned in Home's five kinds, largest first, with its three filters, and the summary beside it: what we
 * own, by kind, how each XIRR is worked out, what matures next, and whose and where. Every XIRR wears its method chip
 * (From pay-ins, From valuations or Default), worked out here from the records as the backend works it out
 * (`wealth/returns.py`): the record's dated flows, or a pension's dated valuations, solved by `xirr()`, else the
 * household's default rate; never the figure set's own `growth.rate` (MA-217 S11). Every figure is worked out exactly
 * (`./exact.ts`, MA-217 AC5), each split rounded so it adds up to the total shown, which is Home's ring total. This is
 * the reference the api's goldens are written from; the api's assets read replaces it, and the page does not change. */
import { convert, ratePair } from '#lib/formatting/fx.ts';
import { currencySymbol, formatMoney } from '#lib/formatting/money.ts';
import type { DisplayCurrency, Fig } from '#lib/wealth/overview.ts';
import {
	NO_FILTERS,
	type AssetFilters,
	type AssetsPage,
	type AssetsSummary,
	type ChartPart,
	type DatedRow,
	type FilterMenu,
	type GroupTone,
	type GroupRest,
	type KindBar,
	type KindId,
	type KindPeriod,
	type ListGroup,
	type ListRow,
	type LookRow,
	type MaturesFilter,
	type PartList,
	type PartsChart,
	type RecChip,
	type Split,
	type Stat,
	type WorkingRow,
	type XirrChip,
	type XirrMark,
	type XirrMethods,
	type XirrWorking
} from '#lib/wealth/records.ts';
import { dayLabel, dayParts, shortDay } from './dates.ts';
import {
	compare,
	exactFig,
	exactOf,
	exactShareText,
	exactWeight,
	inHeadOf,
	largestRemainderOf,
	pctText,
	poundsOf,
	ratePctText,
	ratioOf,
	roundOf,
	times,
	toNumber,
	total,
	type Exact
} from './exact.ts';
import { kindOf } from './home-charts.ts';
import type { GrowthFlow as FigureFlow, Share, StubAsset, StubGrowthPolicy, StubHousehold } from './household.ts';
import { xirr, type Solve } from './loans.ts';
import {
	altOf,
	at,
	figureLinesExact,
	ofWords,
	partSwitch,
	splitExact,
	toneAt,
	viewLink,
	type ExactAmounts,
	type ExactSplit
} from './parts.ts';
import { MONEY_WORDS } from './rates.ts';
import {
	BEHIND_DAY,
	COUNTRY_WORD,
	PRICE_DAY,
	HOLDINGS,
	besideFig,
	count,
	fig,
	isAdmin,
	adminName,
	kindWord,
	knownView,
	leadOf,
	listWords,
	nameOf,
	viewWords
} from './record-parts.ts';
import { HOUSEHOLD, liquidityOf, weight, type View } from './sums.ts';

export const KINDS: readonly { id: KindId; label: string; tone: GroupTone }[] = [
	{ id: 'property', label: 'Property', tone: 'c1' },
	{ id: 'pensions', label: 'Pensions', tone: 'c2' },
	{ id: 'investments', label: 'Investments', tone: 'c4' },
	{ id: 'deposits', label: 'Deposits', tone: 'c5' },
	{ id: 'cash', label: 'Cash', tone: 'c3' }
];

/** MA-381 (board Web v5 · Lists 1a): an opened kind shows its eight largest, five under 600 px, then one line for the
 * rest and "Show all", its page of its own. */
export const SHOW_WIDE = 8;
export const SHOW_NARROW = 5;
/** Up to twelve records the page lists them all under their kinds, with nothing to fold (board 7). */
export const FEW = 12;

/** What one and many of a kind are called: "The other 26 deposits", "Search 34 deposits". */
export const KIND_NOUN: Readonly<Record<KindId, { one: string; many: string }>> = {
	property: { one: 'property', many: 'properties' },
	pensions: { one: 'pension', many: 'pensions' },
	investments: { one: 'investment', many: 'investments' },
	deposits: { one: 'deposit', many: 'deposits' },
	cash: { one: 'cash account', many: 'cash accounts' }
};

/** MA-446: what a kind's records are called in the chart's list and panel ("5 homes", "30 funds and shares"). */
export const CHART_NOUN: Readonly<Record<KindId, { one: string; many: string }>> = {
	property: { one: 'home', many: 'homes' },
	pensions: { one: 'pension', many: 'pensions' },
	investments: { one: 'fund or share', many: 'funds and shares' },
	deposits: { one: 'fixed term', many: 'fixed terms' },
	cash: { one: 'account or pot', many: 'accounts and pots' }
};
/** A kind's panel lists its three largest records. */
const LARGEST = 3;
const OWNER_LINE = 'their own, and their share of each joint record';

const NUMBER_WORDS = [
	'No',
	'One',
	'Two',
	'Three',
	'Four',
	'Five',
	'Six',
	'Seven',
	'Eight',
	'Nine',
	'Ten',
	'Eleven',
	'Twelve'
];
const MONTH_LONG = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December'
];

/** What a fixed term pays at maturity, as its growth holds it (MA-380: the record's own figure where its growth has
 * none). */
export function atMaturityOf(a: StubAsset): number | undefined {
	return a.growth?.at_maturity ?? a.at_maturity;
}

/** A record's XIRR as its growth holds it (MA-380): the rate from its dated flows; none for a record that grows at the
 * default rate or has no dated flows. */
export function xirrOf(a: StubAsset): number | undefined {
	if (a.growth) return a.growth.method === 'xirr' && typeof a.growth.rate === 'number' ? a.growth.rate : undefined;
	return typeof a.xirr === 'number' ? a.xirr : undefined;
}

/* ---------- growth: how each record's XIRR comes (MA-217, §12; the backend's `wealth/returns.py` `growth_of`) ---------- */

/** How a record grows, as the household's growth policy names it for its kind; `xirr_or_default` and `valuation_xirr`
 * give way to `default` when there is nothing to solve. */
export type ShownMethod = 'xirr' | 'default' | 'fixed_maturity' | 'valuation_xirr' | 'valuation_cagr' | 'none';
/** The policy's classes. */
type GrowthClass = keyof StubGrowthPolicy['classes'];

/** One dated flow as it is solved: money in is below nothing, money out and the closing value above it. */
export interface Flow {
	day: string;
	amount: number;
	what: 'in' | 'out' | 'value';
	/** A buy or a sell, with units; else a pay-in or a pay-out. */
	units: boolean;
}

/** A dated valuation, oldest first; its note is the statement's (`what`), the newest's the record's `value_note`. */
export interface Valuation {
	day: string;
	amount: number;
	note: string;
}

export interface Growth {
	method: ShownMethod;
	/** The class the policy puts the record's kind in. */
	takes: GrowthClass | undefined;
	/** A yearly rate as a fraction: the solve's, or the household's default; none for the other methods (Q4 a) or for an
	 * XIRR that cannot be solved (Q4 c). */
	rate: number | undefined;
	/** What was solved, the closing figure last. */
	flows: Flow[];
	/** A valuation kind's dated figures, oldest first. */
	valuations: Valuation[];
	/** A valuation kind's one figure with no date (Q1 b): listed, never solved. */
	undated: { amount: number; note: string } | undefined;
	solve: Solve | undefined;
}

const GROWTH_CLASSES: readonly GrowthClass[] = [
	'fixed_maturity',
	'xirr_or_default',
	'valuation_xirr',
	'valuation_cagr',
	'none'
];

/** The class a kind takes under the household's growth policy; none when the policy does not name it. */
function classOf(policy: StubGrowthPolicy | undefined, kind: string): GrowthClass | undefined {
	return policy ? GROWTH_CLASSES.find((c) => policy.classes[c].includes(kind)) : undefined;
}

/** A figure set's flow as day, amount (positive for money put in) and whether units came with it. */
function flowParts(f: FigureFlow): { day: string; amount: number; units: boolean } {
	if (Array.isArray(f)) {
		const [day, amount, units] = f as readonly [string, number, (number | null)?];
		return { day, amount, units: units !== undefined && units !== null };
	}
	const o = f as { date: string; amount: number; units?: number | null };
	return { day: o.date, amount: o.amount, units: o.units !== undefined && o.units !== null };
}

/** The day a record's figure is at: its valuation's (the one a correction replaced, which keeps its day), a matured
 * record's maturity, an XIRR record's growth end, or today. */
export function figureDay(h: StubHousehold, a: StubAsset): string {
	const corrected = h.recordCorrections.some((c) => c.recordId === a.id && c.field === 'value');
	const valued = corrected ? (a.valued_was ?? a.valued) : a.valued;
	if (valued) return valued;
	if (a.liquidity === 'matured' && a.matures) return a.matures;
	if (classOf(h.figures.growth_policy, a.kind) === 'xirr_or_default' && a.growth?.to) return a.growth.to;
	return h.today;
}

/** How a record grows and how its XIRR comes, from its records as the seed stores them (§6.2's table): its dated flows
 * with its value on its day as the last; a valuation kind's dated valuations, the first as money in and the newest as
 * money out (Q4 b); else the household's default rate. */
export function growthOf(h: StubHousehold, a: StubAsset): Growth {
	const policy = h.figures.growth_policy;
	const takes = classOf(policy, a.kind);
	const day = figureDay(h, a);
	const none = { takes, flows: [], valuations: [], undated: undefined, solve: undefined };
	if (takes === 'xirr_or_default') {
		const flows: Flow[] = (a.growth?.flows ?? []).map(flowParts).map((f) => ({
			day: f.day,
			amount: -f.amount,
			what: f.amount > 0 ? 'in' : 'out',
			units: f.units
		}));
		if (flows.length === 0) return { ...none, method: 'default', rate: policy?.default_rate };
		const all: Flow[] = [...flows, { day, amount: a.value, what: 'value', units: false }];
		const solve = xirr(all);
		return { ...none, method: 'xirr', rate: solve.rate ?? undefined, flows: all, solve };
	}
	if (takes === 'valuation_xirr') {
		const earlier = a.earlier_values ?? [];
		const dated: Valuation[] = earlier.flatMap((v) =>
			v.as_of === null ? [] : [{ day: v.as_of, amount: v.value, note: v.what ?? 'a valuation' }]
		);
		dated.push({ day, amount: a.value, note: a.value_note ?? 'a valuation' });
		const valuations = dated
			.map((v, i) => ({ v, i }))
			.sort((x, y) => (x.v.day < y.v.day ? -1 : x.v.day > y.v.day ? 1 : x.i - y.i))
			.map(({ v }) => v);
		const loose = earlier.find((v) => v.as_of === null);
		const undated = loose ? { amount: loose.value, note: loose.what ?? 'a figure with no date' } : undefined;
		const first = valuations[0];
		const newest = valuations.at(-1);
		if (valuations.length < 2 || !first || !newest)
			return { ...none, method: 'default', rate: policy?.default_rate, valuations, undated };
		const flows: Flow[] = [
			{ day: first.day, amount: -first.amount, what: 'in', units: false },
			{ day: newest.day, amount: newest.amount, what: 'value', units: false }
		];
		const solve = xirr(flows);
		return { ...none, method: 'valuation_xirr', rate: solve.rate ?? undefined, flows, valuations, undated, solve };
	}
	return { ...none, method: takes ?? 'none', rate: undefined };
}

/** True when the method is one that shows an XIRR: from pay-ins, from valuations, or the default. */
export const takesXirr = (g: Growth): boolean =>
	g.method === 'xirr' || g.method === 'valuation_xirr' || g.method === 'default';

/** True when an XIRR was asked of the records and they could not give one (Q4 c). */
const unsolved = (g: Growth): boolean => (g.method === 'xirr' || g.method === 'valuation_xirr') && g.rate === undefined;

/** A rate as an XIRR shows it (S13): the household's default as it is set ("6%"); a measured one to one place, a
 * whole one without it ("10.7%", "10%"). */
export function rateShown(g: Growth): string {
	const r = g.rate ?? 0;
	return g.method === 'default' ? ratePctText(r) : `${String(Number((r * 100).toFixed(1)))}%`;
}

const METHOD_WORD = { xirr: 'From pay-ins', valuation_xirr: 'From valuations', default: 'Default' } as const;

/** The method chip as a row wears it (2c): "XIRR 6% · Default", amber; "XIRR 10.7% · From pay-ins"; an XIRR the
 * records cannot give, "XIRR · Not worked out", amber. None for a record that takes no XIRR. */
export function xirrMark(g: Growth): XirrMark | undefined {
	if (g.method !== 'xirr' && g.method !== 'valuation_xirr' && g.method !== 'default') return undefined;
	if (unsolved(g)) return { method: g.method, text: 'XIRR · Not worked out', tone: 'pause' };
	return {
		method: g.method,
		text: `XIRR ${rateShown(g)} · ${METHOD_WORD[g.method]}`,
		tone: g.method === 'default' ? 'pause' : 'neutral'
	};
}

/** A day of the month as a true ordinal: "1st", "2nd", "3rd", "10th", "22nd" (S19). */
export function ordinal(n: number): string {
	const tens = n % 100;
	const end = tens >= 11 && tens <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
	return `${String(n)}${end}`;
}

/** A number as a word in a sentence, "two"; past twelve, its digits. */
export function numberWord(n: number): string {
	return n >= 1 && n <= 12 ? (NUMBER_WORDS[n] ?? String(n)).toLowerCase() : String(n);
}

/** What only an admin may do with an XIRR, said to a member who is not one. */
export const XIRR_LOCK = 'Only an admin adds pay-ins or valuations; ask one in the chat.';
const XIRR_NOTE =
	'Years count 365.25 days. Newton’s method, with bisection if it ever strays. Claude only puts it into words.';
/** S17: the footnote under a pension's XIRR over its valuations (the owner: "Show it, with a footnote"). */
const VALUATIONS_NOTE =
	'Whatever was paid in between the two valuations counts as growth here, so this is the pension’s growth with its contributions in it. Years count 365.25 days; Claude only puts it into words.';
const MONEY_WORD = (ccy: StubAsset['ccy']) => MONEY_WORDS[ccy].one;

/** The offer under a default, or an XIRR not worked out, for an admin: it opens the chat on the record. */
function offerOf(g: Growth, name: string): NonNullable<XirrWorking['offer']> {
	return g.takes === 'valuation_xirr'
		? {
				label: 'Send MyPaisa an earlier statement',
				note: 'Opens the chat: an earlier statement with its date. It comes back as a card to confirm.',
				ask: `Send an earlier statement for ${name}`
			}
		: {
				label: 'Give MyPaisa the past pay-ins',
				note: 'Opens the chat: a statement, the pay-ins with their dates, or an estimate. Each comes back as a card to confirm.',
				ask: `Give the past pay-ins for ${name}`
			};
}

/** Each Newton step to three places, a repeat of the one before left out: "8% → 10.501% → 10.686% → 10.687%". */
function stepsText(steps: readonly number[]): string[] {
	return steps
		.map((s) => `${String(Number((s * 100).toFixed(3)))}%`)
		.filter((s, i, all) => i === 0 || s !== all[i - 1]);
}

/** Years from the first flow, to two places. */
const yearsFrom = (first: string, day: string) =>
	((Date.parse(day) - Date.parse(first)) / (365.25 * 86_400_000)).toFixed(2);

/** How a flow is named in the working: a SIP when it is the SIP's amount on its day, else a pay-in or a pay-out, a buy
 * or a sell. */
function flowWord(a: StubAsset, f: Flow): string {
	const [sipAmount, sipDay] = a.sip ?? [];
	if (f.what === 'in' && -f.amount === sipAmount && Number(f.day.slice(8, 10)) === sipDay) return 'SIP';
	if (f.units) return f.what === 'in' ? 'buy' : 'sell';
	return f.what === 'in' ? 'pay-in' : 'pay-out';
}

/** The working of an XIRR from dated flows (§6.4, From pay-ins): up to six flows one by one, else the first two, the
 * rest in one line, and the last two; then the value at the close. */
function payInsWorking(a: StubAsset, g: Growth): XirrWorking {
	const shown = rateShown(g);
	const closing = g.flows.at(-1);
	const before = g.flows.slice(0, -1);
	const first = g.flows[0]?.day ?? '';
	const row = (f: Flow): WorkingRow => ({
		label: `${dayLabel(f.day, true)} · ${flowWord(a, f)}`,
		fig: fig(Math.abs(f.amount), a.ccy, f.amount < 0 ? '−' : '+'),
		years: yearsFrom(first, f.day)
	});
	let rows: WorkingRow[];
	if (before.length <= 6) rows = before.map(row);
	else {
		const middle = before.slice(2, -2);
		const sips = middle.every((f) => flowWord(a, f) === 'SIP');
		const ins = middle.every((f) => f.amount < 0);
		const outs = middle.every((f) => f.amount > 0);
		rows = [
			...before.slice(0, 2).map(row),
			{
				label: sips
					? `${String(middle.length)} more SIPs, one on each ${ordinal(a.sip?.[1] ?? 1)}`
					: `${String(middle.length)} more pay-ins and pay-outs`,
				fig: fig(
					middle.reduce((s, f) => s + Math.abs(f.amount), 0),
					a.ccy,
					ins ? '−' : outs ? '+' : undefined
				),
				years: '…'
			},
			...before.slice(-2).map(row)
		];
	}
	if (closing) {
		rows.push({
			label: `${dayLabel(closing.day, true)} · value at the close`,
			fig: fig(closing.amount, a.ccy, '+'),
			years: yearsFrom(first, closing.day),
			strong: true
		});
	}
	const steps = stepsText(g.solve?.steps ?? []);
	return {
		title: `XIRR ${shown} a year, from pay-ins`,
		intro: `Every ${MONEY_WORD(a.ccy)} in and out, dated, with today’s value as the last flow. The engine finds the yearly rate at which they net to nothing.`,
		heads: ['Date and flow', 'Amount', 'Years'],
		rows,
		solve: [
			'solve  Σ flow ÷ (1 + r)^years = 0',
			`newton ${steps.join(' → ')}`,
			`check  at r = ${steps.at(-1) ?? ''} the ${String(g.flows.length)} flows net to ${currencySymbol(a.ccy)}0`,
			`shown  ${shown} a year`
		],
		note: XIRR_NOTE
	};
}

/** The working of a pension's XIRR over its dated valuations (§6.4, From valuations): the first as money in, the
 * newest as money out, and a figure with no date listed and left out. */
function valuationsWorking(a: StubAsset, g: Growth): XirrWorking {
	const shown = rateShown(g);
	const first = g.valuations[0];
	const newest = g.valuations.at(-1);
	const rows: WorkingRow[] = [];
	if (first && newest) {
		rows.push(
			{
				label: `${dayLabel(first.day, true)} · ${first.note}`,
				fig: fig(first.amount, a.ccy, '−'),
				years: yearsFrom(first.day, first.day)
			},
			{
				label: `${dayLabel(newest.day, true)} · ${newest.note}`,
				fig: fig(newest.amount, a.ccy, '+'),
				years: yearsFrom(first.day, newest.day)
			}
		);
	}
	if (g.undated)
		rows.push({ label: `No date · ${g.undated.note}`, fig: fig(g.undated.amount, a.ccy), years: 'left out' });
	const steps = stepsText(g.solve?.steps ?? []);
	return {
		title: `XIRR ${shown} a year, from valuations`,
		intro:
			'Each dated valuation, the first as money in and the newest as money out. The engine finds the yearly rate that makes them meet.',
		heads: ['Date and valuation', 'Amount', 'Years'],
		rows,
		solve: [
			'solve  Σ flow ÷ (1 + r)^years = 0',
			`newton ${steps.join(' → ')}`,
			`check  at r = ${steps.at(-1) ?? ''} the ${String(g.flows.length)} valuations net to ${currencySymbol(a.ccy)}0`,
			`shown  ${shown} a year`
		],
		note: VALUATIONS_NOTE
	};
}

/** The working of the household's default (§6.4; a pension's words are decision.md's, S16 and the addendum). */
function defaultWorking(g: Growth): XirrWorking {
	const shown = rateShown(g);
	const pension = g.takes === 'valuation_xirr';
	const one = g.valuations[0];
	return {
		title: `XIRR ${shown} a year, the default`,
		intro: pension
			? `No second dated valuation is on record, so this uses the household’s default growth of ${shown} a year. Send an earlier statement with its date and the real XIRR replaces it.`
			: `No dated pay-ins or pay-outs are on record, so this uses the household’s default growth of ${shown} a year. Add a pay-in with its date and the real XIRR replaces it.`,
		rows: [],
		solve: pension
			? [
					'rule   2 or more dated valuations → XIRR',
					one ? `found  ${String(g.valuations.length)}, ${dayLabel(one.day, true)}` : 'found  none',
					`shown  ${shown} a year, the default`
				]
			: ['rule   dated flows → XIRR over them', 'found  no dated flow on record', `shown  ${shown} a year, the default`]
	};
}

/** The working of an XIRR the records cannot give (Q4 c). */
function unsolvedWorking(g: Growth): XirrWorking {
	return {
		title: 'XIRR not worked out',
		intro:
			g.solve?.reason === 'one_sided'
				? 'The flows on record all go one way, so no XIRR can be worked out.'
				: 'The dated flows on record do not meet at one yearly rate between −99% and 1,000%, so no XIRR is shown.',
		rows: [],
		solve: []
	};
}

/** The method chip on the record (2c): the button that opens its working, with an admin's offer to replace a default
 * (or an XIRR not worked out) through the chat, or the lock line for a member who is not an admin. */
export function xirrChip(h: StubHousehold, a: StubAsset, g: Growth): XirrChip | undefined {
	const mark = xirrMark(g);
	if (!mark) return undefined;
	const name = nameOf(a);
	const asks = g.method === 'default' || unsolved(g);
	const working = unsolved(g)
		? unsolvedWorking(g)
		: g.method === 'xirr'
			? payInsWorking(a, g)
			: g.method === 'valuation_xirr'
				? valuationsWorking(a, g)
				: defaultWorking(g);
	if (asks) {
		if (isAdmin(h)) working.offer = offerOf(g, name);
		else working.lock = XIRR_LOCK;
	}
	return { ...mark, working };
}

/** The kind line's count of each method (§6.4): "1 from pay-ins", "1 from valuations", "29 at the default", and an XIRR
 * the records cannot give, "1 not worked out" (the board's frame of Q4 c). */
export function methodParts(growths: readonly Growth[]): string[] {
	const n = (test: (g: Growth) => boolean) => growths.filter(test).length;
	const parts: [number, string][] = [
		[n((g) => g.method === 'xirr' && !unsolved(g)), 'from pay-ins'],
		[n((g) => g.method === 'valuation_xirr' && !unsolved(g)), 'from valuations'],
		[n((g) => g.method === 'default'), 'at the default'],
		[n(unsolved), 'not worked out']
	];
	return parts.filter(([k]) => k > 0).map(([k, words]) => `${String(k)} ${words}`);
}

/** "How each XIRR is worked out" (§6.4, the summary card): each method's records counted, from pay-ins, from
 * valuations and the default, and what takes none. Absent when no record shown takes an XIRR. */
export function methodsCard(
	h: StubHousehold,
	shown: readonly { a: StubAsset; growth: Growth }[]
): XirrMethods | undefined {
	const takers = shown.filter((x) => takesXirr(x.growth));
	if (takers.length === 0) return undefined;
	const policy = h.figures.growth_policy;
	const by = (m: ShownMethod) => takers.filter((x) => x.growth.method === m);
	const who = (a: StubAsset) => {
		const name = nameOf(a);
		const twin = shown.some((x) => x.a.id !== a.id && nameOf(x.a) === name);
		return twin ? `${h.member(a.owners[0]?.[0] ?? '')?.name ?? ''}’s ${name}` : name;
	};
	const rows: XirrMethods['rows'] = [];
	const payIns = by('xirr');
	const [onePayIn] = payIns;
	if (onePayIn) {
		rows.push({
			method: 'xirr',
			label: 'From pay-ins',
			count: count(payIns.length, 'record'),
			note:
				payIns.length === 1
					? `${nameOf(onePayIn.a)}: XIRR over ${String(onePayIn.growth.flows.length)} dated flows`
					: 'XIRR over each one’s dated flows'
		});
	}
	const valued = by('valuation_xirr');
	const [oneValued] = valued;
	if (oneValued) {
		rows.push({
			method: 'valuation_xirr',
			label: 'From valuations',
			count: count(valued.length, 'record'),
			note:
				valued.length === 1
					? `${who(oneValued.a)}: XIRR over ${String(oneValued.growth.flows.length)} dated valuations`
					: 'XIRR over each one’s dated valuations'
		});
	}
	const defaults = by('default');
	if (defaults.length > 0) {
		const rate = ratePctText(policy?.default_rate ?? 0);
		const kinds = new Map<KindId, StubAsset[]>();
		for (const x of defaults.filter((y) => y.growth.takes === 'xirr_or_default')) {
			const k = kindOf(x.a);
			kinds.set(k, [...(kinds.get(k) ?? []), x.a]);
		}
		const groups = [...kinds.entries()]
			.map(([k, items]) => ({
				n: items.length,
				word: items.length === 1 ? kindWord(items[0]?.kind ?? '') : KIND_NOUN[k].many
			}))
			.sort((x, y) => y.n - x.n || (x.word < y.word ? -1 : x.word > y.word ? 1 : 0))
			.map((g) => (g.n === 1 ? `the ${g.word}` : `${String(g.n)} ${g.word}`));
		const m = defaults.filter((y) => y.growth.takes === 'valuation_xirr').length;
		const pensions = m === 1 ? 'a pension with one valuation' : `${String(m)} pensions with one valuation`;
		rows.push({
			method: 'default',
			label: 'Default',
			count: count(defaults.length, 'record'),
			note:
				groups.length > 0
					? `${rate} a year: ${listWords(groups)} with no dated pay-ins${m > 0 ? `, and ${pensions}` : ''}`
					: `${rate} a year: ${pensions}`
		});
	}
	const rest = shown.length - takers.length;
	return {
		title: 'How each XIRR is worked out',
		aside: `${count(takers.length, 'record')} ${takers.length === 1 ? 'takes' : 'take'} one`,
		rows,
		...(rest > 0
			? {
					foot: `Property grows at its valuations or the household’s ${ratePctText(policy?.property_cagr ?? 0)} CAGR, a deposit by its terms, and cash not at all: ${count(rest, 'record')} ${rest === 1 ? 'takes' : 'take'} no XIRR.`
				}
			: {})
	};
}

/** A day's weekday in full: "Monday". */
const WEEKDAY_LONG: Readonly<Record<string, string>> = {
	Mon: 'Monday',
	Tue: 'Tuesday',
	Wed: 'Wednesday',
	Thu: 'Thursday',
	Fri: 'Friday',
	Sat: 'Saturday',
	Sun: 'Sunday'
};

export function weekdayOf(iso: string): string {
	const short = dayParts(iso).weekday;
	return WEEKDAY_LONG[short] ?? short;
}

/** The shares a record splits into that have a word, as the noun after "Your" and as said of each owner. */
const FRACTIONS: readonly (readonly [percent: number, noun: string, each: string])[] = [
	[50, 'half', 'half'],
	[100 / 3, 'third', 'a third'],
	[25, 'quarter', 'a quarter'],
	[20, 'fifth', 'a fifth'],
	[200 / 3, 'two thirds', 'two thirds'],
	[75, 'three quarters', 'three quarters']
];

const percentText = (p: number) => `${String(Number(p.toFixed(2)))}%`;
const fractionOf = (p: number) => FRACTIONS.find(([f]) => Math.abs(f - p) < 0.01);

/** A member's share of a record as the noun after "Your" or "<name>’s" (MA-380: built from the owners' percentages, so a
 * third reads as a third): "half", "third", "quarter", or its percentage, "74.51%". */
export function shareNoun(percent: number): string {
	return fractionOf(percent)?.[1] ?? percentText(percent);
}

/** A share as said of one owner: "half", "a third", "74.51%". */
export function shareWord(percent: number): string {
	return fractionOf(percent)?.[2] ?? percentText(percent);
}

/** Whose a record is, with its real split (MA-380): "A’s", "A and B, half each", "A, B and C, a
 * third each", "A 74.51% and B 25.49%". Each name is the household's. */
export function whoseSplit(h: StubHousehold, owners: readonly Share[]): string {
	const name = (id: string) => h.member(id)?.name ?? 'Someone';
	if (owners.length <= 1) return `${name(owners[0]?.[0] ?? '')}’s`;
	const words = owners.map(([, pc]) => shareWord(pc));
	const names = listWords(owners.map(([id]) => name(id)));
	if (words.every((w) => w === words[0])) return `${names}, ${words[0] ?? ''} each`;
	return listWords(owners.map(([id, pc]) => `${name(id)} ${shareWord(pc)}`));
}

/** Whose a view's share is, inside a sentence: "your", "<name>’s". */
export function viewOwner(h: StubHousehold, view: View): string {
	return view === h.me ? 'your' : `${h.member(view)?.name ?? view}’s`;
}

/** A view's share of a joint record, at the start of a line: "Your half", "<name>’s third", "Your 74.51%". */
export function viewShare(h: StubHousehold, view: View, owners: readonly Share[]): string {
	const pc = owners.find(([id]) => id === view)?.[1] ?? 0;
	const whose = viewOwner(h, view);
	return `${whose.charAt(0).toUpperCase()}${whose.slice(1)} ${shareNoun(pc)}`;
}

/** The share a view holds of its joint records, in a sentence: "your half" when every one is a half, "<name>’s share of
 * each" when they differ. Empty when the view holds no joint record. */
export function jointShare(h: StubHousehold, view: View, records: readonly { owners: readonly Share[] }[]): string {
	const joint = records.filter((r) => r.owners.length > 1 && weight(r.owners, view) > 0);
	if (joint.length === 0) return '';
	const nouns = [...new Set(joint.map((r) => shareNoun(r.owners.find(([id]) => id === view)?.[1] ?? 0)))];
	return nouns.length === 1 ? `${viewOwner(h, view)} ${nouns[0] ?? ''}` : `${viewOwner(h, view)} share of each`;
}

const FOOT_MATURES =
	'A maturity is a date the records hold. MyPaisa asks on the day what happened: renewed, paid out or moved.';
const MENU_MATURES_FOOT = 'A maturity is a date the records hold: a deposit’s end, or the age a pension unlocks.';

/** A year after a day, and five: the Matures filter's edges. */
function yearsOn(day: string, years: number): string {
	return `${String(Number(day.slice(0, 4)) + years)}${day.slice(4, 10)}`;
}

export function maturesOf(a: StubAsset, today: string): Exclude<MaturesFilter, 'any'> {
	if (a.matures) {
		if (a.matures <= yearsOn(today, 1)) return 'year';
		if (a.matures <= yearsOn(today, 5)) return 'five';
		return 'later';
	}
	return a.unlocks_at !== undefined ? 'later' : 'none';
}

/** A holding's value at the close it is priced at: the price day's, or the close before it while the price day's London
 * prices are late. */
export function valueOf(a: StubAsset, behind: boolean): number {
	const held = HOLDINGS[a.id];
	return behind && held?.listed ? Math.round(a.value - held.move) : a.value;
}

/** The household's records in this view, each with its share, its value in its own currency, in pounds and in the
 * head's (MA-217 AC5: exactly, as the backend's Decimal works them out; `value`, `gbp` and `shown` are the same as floats,
 * for what is drawn), and how it grows. */
export function heldIn(h: StubHousehold, view: View, head: DisplayCurrency, behind: boolean) {
	return h.assets
		.map((a) => {
			const w = weight(a.owners, view);
			const own = times(exactOf(valueOf(a, behind)), exactWeight(a.owners, view));
			const pounds = poundsOf(own, a.ccy, h.rates);
			const counted = inHeadOf(own, a.ccy, head, h.rates);
			return {
				a,
				w,
				own,
				pounds,
				counted,
				value: toNumber(own),
				gbp: toNumber(pounds),
				shown: toNumber(counted),
				growth: growthOf(h, a)
			};
		})
		.filter((x) => x.w > 0);
}

type Held = ReturnType<typeof heldIn>[number];

const sumOf = (items: readonly Held[], key: 'own' | 'pounds' | 'counted'): Exact => total(items.map((x) => x[key]));

/** A whole total in the head's currency (`totalIn`, exactly): in pounds and rupees the records' own amounts added and
 * rounded once; in dollars and euros their pounds added, rounded once, then converted and rounded once, as Home's are. */
function wholeIn(items: readonly Held[], head: DisplayCurrency, h: StubHousehold): bigint {
	if (head === 'GBP' || head === 'INR') return roundOf(sumOf(items, 'counted'));
	return BigInt(convert(String(roundOf(sumOf(items, 'pounds'))), 'GBP', head, h.rates));
}

/** MA-446: the view's whole in the currency beside the page's, pounds or rupees, the records' own amounts in it added
 * and rounded once (`total_in` in pounds and rupees). */
function besideWholeIn(items: readonly Held[], alt: 'GBP' | 'INR', h: StubHousehold): bigint {
	return roundOf(total(items.map((x) => inHeadOf(x.own, x.a.ccy, alt, h.rates))));
}

const figOf = (n: bigint, currency: DisplayCurrency): Fig => ({ amount: String(n), currency });
/** `a` of `b` as the float a bar draws, and nothing of nothing. */
const shareOf = (a: Exact, b: Exact): number => toNumber(ratioOf(a, b));

function matches(x: Held, f: AssetFilters, today: string): boolean {
	return (
		(f.kind === 'all' || kindOf(x.a) === f.kind) &&
		(f.country === 'all' || x.a.country === f.country) &&
		(f.matures === 'any' || maturesOf(x.a, today) === f.matures)
	);
}

/** A row's chip, what needs a look about it; its XIRR wears a chip of its own (2c: "No buy history" gives way to it). */
function chipOf(h: StubHousehold, a: StubAsset, behind: boolean): RecChip | undefined {
	const corrected = [...h.recordCorrections].reverse().find((c) => c.recordId === a.id);
	if (corrected) return { tone: 'add', icon: 'check', text: `Corrected today, ${clock(corrected.at)}` };
	const added = h.addedAt(a.id);
	if (added) return { tone: 'add', icon: 'check', text: `Added today, ${clock(added)}` };
	if (behind && HOLDINGS[a.id]?.listed) return { tone: 'pause', icon: 'clock', text: `${dayLabel(BEHIND_DAY)} close` };
	if (a.valuation_due) {
		return a.valuation_due < h.today
			? { tone: 'pause', icon: 'clock', text: `Valuation overdue since ${shortDay(a.valuation_due)}` }
			: { tone: 'pause', icon: 'clock', text: `Valuation due ${dayLabel(a.valuation_due)}` };
	}
	return undefined;
}

/** "09:41", from the stub's clock. */
export function clock(at: Date): string {
	return `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
}

const MONTH_NAMES = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December'
] as const;

/** A flat being built's handover, when its `expected_possession` is written as a month: "2029-06" (MA-444). */
export const POSSESSION_MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** When a flat being built is handed over (MA-444), from its `expected_possession`: a month written "2029-06" as
 * "June 2029", any other text as the record writes it ("2029"); undefined when the record has none. */
export function handoverOf(a: StubAsset): string | undefined {
	const text = a.expected_possession;
	if (!text) return undefined;
	const month = POSSESSION_MONTH.exec(text);
	return month ? `${MONTH_NAMES[Number(month[2]) - 1] ?? ''} ${month[1] ?? ''}` : text;
}

/** A flat being built's line under its name, on its row and its sheet (MA-444): "Being built · handover June 2029", or
 * "Being built" with no handover on record. */
export function beingBuiltLine(a: StubAsset): string {
	const handover = handoverOf(a);
	return handover ? `Being built · handover ${handover}` : 'Being built';
}

/** The line under a record's name: whose, where, the account, and when it matures or unlocks. The Portfolio card's
 * rows add the record's XIRR (`withXirr`); Assets' rows wear it as a chip instead (2c). A flat being built says so,
 * and when it is handed over, in their place (MA-444). */
export function noteOf(h: StubHousehold, a: StubAsset, view: View, withXirr = true): string {
	if (a.kind === 'property_under_construction') return beingBuiltLine(a);
	const joint = a.owners.length > 1;
	const parts: string[] = [];
	if (view === HOUSEHOLD) parts.push(joint ? 'Joint' : (h.member(a.owners[0]?.[0] ?? '')?.name ?? ''));
	else if (joint) parts.push(viewShare(h, view, a.owners));
	if (a.country === 'IN' || a.kind === 'property') parts.push(COUNTRY_WORD[a.country]);
	if (kindOf(a) === 'investments' && a.country === 'UK' && a.account) parts.push(a.account);
	if (a.unlocks_at !== undefined) parts.push(`unlocks at ${String(a.unlocks_at)}`);
	const xirr = withXirr ? xirrOf(a) : undefined;
	if (xirr !== undefined) parts.push(`XIRR ${(xirr * 100).toFixed(1)}%`);
	if (a.matures) {
		const p = dayParts(a.matures);
		parts.push(maturesOf(a, h.today) === 'year' ? `matures ${dayLabel(a.matures)}` : `matures ${p.month} ${p.year}`);
	}
	const line = parts.filter(Boolean).join(' · ');
	if (line) return line;
	return view === h.me ? 'Yours' : `${h.member(view)?.name ?? ''}’s`;
}

function rowOf(h: StubHousehold, x: Held, view: View, head: DisplayCurrency, behind: boolean): ListRow {
	const chip = chipOf(h, x.a, behind);
	const mark = xirrMark(x.growth);
	return {
		id: x.a.id,
		href: `/assets/${x.a.id}`,
		lead: leadOf(x.a.id, x.a.name),
		name: nameOf(x.a),
		note: noteOf(h, x.a, view, false),
		...(chip ? { chip } : {}),
		...(mark ? { xirr: mark } : {}),
		fig: exactFig(x.own, x.a.ccy),
		...(x.a.ccy === head ? {} : { alt: exactFig(x.counted, head) }),
		...(x.a.matures
			? { when: x.a.matures, period: periodOf(x.a.matures, h.today).id }
			: kindOf(x.a) === 'deposits'
				? { period: NO_DAY.id }
				: {})
	};
}

/** The period a day falls in, seen from today: this month, then the quarters to the end of next year, then the year
 * after, then everything later; a quarter already begun starts at next month. */
export function periodOf(day: string, today: string): { id: string; label: string; short: string } {
	const [ty = 0, tm = 1] = today.split('-').map(Number);
	const [y = 0, m = 1] = day.split('-').map(Number);
	const month = (k: number) => dayParts(`2000-${String(k).padStart(2, '0')}-01`).month;
	if (y < ty || (y === ty && m <= tm)) {
		return {
			id: 'm0',
			label: `This month, ${MONTH_LONG[tm - 1] ?? ''} ${String(ty)}`,
			short: `${month(tm)} ${String(ty)}`
		};
	}
	if (y <= ty + 1) {
		const q = Math.floor((m - 1) / 3);
		const from = y === ty ? Math.max(q * 3 + 1, tm + 1) : q * 3 + 1;
		const to = q * 3 + 3;
		const span = from === to ? month(from) : `${month(from)} to ${month(to)}`;
		return { id: `q${String(y)}-${String(q + 1)}`, label: `${span} ${String(y)}`, short: `${span} ${String(y)}` };
	}
	if (y === ty + 2) return { id: `y${String(y)}`, label: String(y), short: String(y) };
	const later = `${String(ty + 3)} and later`;
	return { id: 'later', label: later, short: later };
}

/** One plain line for a kind, what needs a look first: a valuation overdue, what matures this month; then what is plain
 * about the rest: how many next year, how each XIRR comes (2c: "1 from pay-ins · 29 at the default"), when they unlock,
 * how many in India. The first two parts are the line, and the count of the methods whole when it starts within them.
 * Each item's method is counted from the growth it carries. */
export function kindLine(h: StubHousehold, id: KindId, items: readonly { a: StubAsset; growth?: Growth }[]): string {
	const n = items.length;
	const parts: string[] = [];
	const overdue = items.filter((x) => x.a.valuation_due !== undefined && x.a.valuation_due < h.today);
	const due = items.filter((x) => x.a.valuation_due !== undefined && x.a.valuation_due >= h.today);
	if (overdue.length === 1 && overdue[0]) parts.push(`${nameOf(overdue[0].a)}’s valuation is overdue`);
	else if (overdue.length > 1) parts.push(`${String(overdue.length)} valuations are overdue`);
	else if (due[0]) parts.push(`${nameOf(due[0].a)}’s valuation is due ${dayLabel(due[0].a.valuation_due ?? h.today)}`);
	const month = h.today.slice(0, 7);
	const thisMonth = items.filter((x) => x.a.matures !== undefined && x.a.matures.slice(0, 7) <= month).length;
	if (thisMonth > 0) parts.push(`${String(thisMonth)} ${thisMonth === 1 ? 'matures' : 'mature'} this month`);
	const next = String(Number(h.today.slice(0, 4)) + 1);
	const nextYear = items.filter((x) => x.a.matures?.startsWith(next)).length;
	if (nextYear > 0) parts.push(`${String(nextYear)} in ${next}`);
	const from = parts.length;
	const methods = methodParts(items.flatMap((x) => (x.growth ? [x.growth] : [])));
	parts.push(...methods);
	const ages = [...new Set(items.flatMap((x) => (x.a.unlocks_at === undefined ? [] : [String(x.a.unlocks_at)])))];
	if (ages.length > 0)
		parts.push(ages.length === 1 && n > 1 ? `All unlock at ${ages[0] ?? ''}` : `Unlock at ${listWords(ages)}`);
	if (id === 'cash') parts.push('Ready today');
	const india = items.filter((x) => x.a.country === 'IN').length;
	if (india > 0 && india < n) parts.push(`${String(india)} in India`);
	else if (india > 0) parts.push(n === 1 ? 'In India' : 'All in India');
	// The first two parts; a count of the methods that starts within them is kept whole (the board's "1 from pay-ins ·
	// 29 at the default · 1 not worked out").
	const keep = from < 2 && methods.length > 0 ? Math.max(2, from + methods.length) : 2;
	return parts.slice(0, keep).join(' · ') || (n === 1 ? 'In the UK' : 'All in the UK');
}

/** The joint records a member holds, each at their share of it (MA-380: the real split, so a third reads as a third):
 * "the home is half theirs", "Flat, Tattvam is a third theirs and the Monzo pot half"; past three shares, a count. */
function jointWords(joint: readonly StubAsset[], view: View): string {
	const homes = joint.filter((a) => a.kind === 'property');
	const what = (a: StubAsset) =>
		a.kind === 'property' && homes.length === 1 ? 'the home' : a.kind === 'property' ? nameOf(a) : `the ${nameOf(a)}`;
	const byShare = new Map<string, StubAsset[]>();
	for (const a of joint) {
		const word = shareWord(a.owners.find(([id]) => id === view)?.[1] ?? 0);
		byShare.set(word, [...(byShare.get(word) ?? []), a]);
	}
	if (byShare.size > 3) return `${count(joint.length, 'joint record')}, each at its own share`;
	const said = [...byShare.entries()].map(([word, items], i) => {
		const names = items.length > 3 ? count(items.length, 'record') : listWords(items.map(what));
		const verb = items.length === 1 ? 'is' : 'are';
		return i === 0 ? `${names} ${verb} ${word} theirs` : `${names} ${word}`;
	});
	return listWords(said);
}

function groupsOf(
	h: StubHousehold,
	held: readonly Held[],
	whole: bigint,
	view: View,
	head: DisplayCurrency,
	behind: boolean,
	allPounds: Exact
) {
	const kinds = KINDS.map((k) => ({ k, items: held.filter((x) => kindOf(x.a) === k.id) })).filter(
		(g) => g.items.length > 0
	);
	const totals = largestRemainderOf(
		kinds.map((g) => sumOf(g.items, 'counted')),
		whole
	);
	return kinds.map((g, i): ListGroup => {
		// Largest first in pounds, a tie in the records' order (the sort is stable).
		const items = [...g.items].sort((a, b) => compare(b.pounds, a.pounds));
		const noun = KIND_NOUN[g.k.id];
		const kindTotal = totals[i] ?? 0n;
		const other = (left: number) => `The other ${String(left)} ${left === 1 ? noun.one : noun.many}`;
		/** What the rest come to in the head's currency, so the rows shown and the rest add up to the kind's total. */
		const restOf = (shown: Exact): Fig => {
			const left = kindTotal - roundOf(shown);
			return figOf(left > 0n ? left : 0n, head);
		};
		// The rest after the first rows.
		const restAfter = (shown: number): GroupRest | undefined => {
			const left = items.length - shown;
			if (left <= 0) return undefined;
			return { label: other(left), total: restOf(sumOf(items.slice(0, shown), 'counted')) };
		};
		// S14: the rest a row past the first rows leaves when it is chosen and shown above the fold.
		const restIf = (index: number, shown: number): GroupRest | undefined => {
			const left = items.length - shown - 1;
			if (index < shown || left <= 0) return undefined;
			const row = items[index];
			if (!row) return undefined;
			return { label: other(left), total: restOf(total([sumOf(items.slice(0, shown), 'counted'), row.counted])) };
		};
		const wide = restAfter(SHOW_WIDE);
		const narrow = restAfter(SHOW_NARROW);
		const kindPounds = sumOf(items, 'pounds');
		const share = shareOf(kindPounds, allPounds);
		return {
			id: g.k.id,
			label: `${g.k.label} · ${String(items.length)}`,
			name: g.k.label,
			noun,
			tone: g.k.tone,
			total: figOf(kindTotal, head),
			count: items.length,
			share,
			shareText: exactShareText(ratioOf(kindPounds, allPounds)),
			line: kindLine(h, g.k.id, items),
			rows: items.map((x, at) => {
				const row = rowOf(h, x, view, head, behind);
				const ifWide = restIf(at, SHOW_WIDE);
				const ifNarrow = restIf(at, SHOW_NARROW);
				return ifWide || ifNarrow
					? { ...row, restIf: { ...(ifWide ? { wide: ifWide } : {}), ...(ifNarrow ? { narrow: ifNarrow } : {}) } }
					: row;
			}),
			...(wide || narrow ? { rest: { ...(wide ? { wide } : {}), ...(narrow ? { narrow } : {}) } } : {}),
			...(narrow
				? { all: { label: `Show all ${String(items.length)} ${noun.many}`, href: `/assets/kind/${g.k.id}` } }
				: {})
		};
	});
}

/** The last period on Deposits' page of its own: a deposit with no maturity day recorded (MA-383, the owner, 10 Dec 2026:
 * "A last group, no date"), so the groups still add up to the kind. */
const NO_DAY = { id: 'none', label: 'No maturity day', short: 'No maturity day' } as const;

/** The periods one kind's records mature in, soonest first, each with its count and its total in the head's currency;
 * a deposit with no maturity day is in a last group of its own; the totals add up to the kind's. Absent when none of
 * them has a date. */
function periodsOf(h: StubHousehold, items: readonly Held[], total: bigint, head: DisplayCurrency): KindPeriod[] {
	const dated = items.filter((x) => x.a.matures !== undefined);
	if (dated.length === 0) return [];
	const undated = items.filter((x) => x.a.matures === undefined && kindOf(x.a) === 'deposits');
	const byId = new Map<string, { label: string; short: string; first: string; items: Held[] }>();
	for (const x of dated) {
		const day = x.a.matures ?? h.today;
		const p = periodOf(day, h.today);
		const at = byId.get(p.id) ?? { label: p.label, short: p.short, first: day, items: [] };
		at.items.push(x);
		if (day < at.first) at.first = day;
		byId.set(p.id, at);
	}
	const list = [...byId.entries()].sort((a, b) => a[1].first.localeCompare(b[1].first));
	if (undated.length > 0)
		list.push([NO_DAY.id, { label: NO_DAY.label, short: NO_DAY.short, first: '', items: undated }]);
	const totals = largestRemainderOf(
		list.map(([, p]) => sumOf(p.items, 'counted')),
		total
	);
	return list.map(([id, p], i) => ({
		id,
		label: p.label,
		short: p.short,
		count: p.items.length,
		total: figOf(totals[i] ?? 0n, head),
		share: total === 0n ? 0 : Number(totals[i] ?? 0n) / Number(total)
	}));
}

/** Needs a look: a valuation overdue or due, and the deposits maturing this month. A record at the default XIRR is
 * counted in "How each XIRR is worked out" instead (S5). */
function lookOf(h: StubHousehold, held: readonly Held[], view: View): LookRow[] {
	const rows: LookRow[] = [];
	for (const x of held.filter((y) => y.a.valuation_due !== undefined)) {
		const day = x.a.valuation_due ?? h.today;
		rows.push({
			id: `look-${x.a.id}`,
			icon: 'clock',
			title: nameOf(x.a),
			note: `${day < h.today ? `Valuation overdue since ${dayLabel(day)}` : `Valuation due ${dayLabel(day)}`} · ${noteOf(h, x.a, view)}`,
			to: { record: x.a.id }
		});
	}
	const month = h.today.slice(0, 7);
	const maturing = held
		.filter((x) => x.a.matures?.slice(0, 7) === month && (x.a.matures ?? '') >= h.today)
		.sort((a, b) => (a.a.matures ?? '').localeCompare(b.a.matures ?? ''));
	if (maturing.length > 0) {
		rows.push({
			id: 'look-maturing',
			icon: 'calendar',
			title:
				maturing.length === 1
					? `${nameOf(maturing[0]?.a ?? { id: '', name: '' })} matures this month`
					: `${String(maturing.length)} deposits mature this month`,
			note: `${listWords(maturing.map((x) => `${nameOf(x.a).split(' · ').at(-1) ?? ''} ${dayLabel(x.a.matures ?? h.today)}`))} · MyPaisa asks on the day`,
			to: { kind: 'deposits' }
		});
	}
	return rows;
}

const KIND_LABEL: Record<KindId | 'all', string> = {
	all: 'All kinds',
	property: 'Property',
	pensions: 'Pensions',
	investments: 'Investments',
	deposits: 'Deposits',
	cash: 'Cash'
};
const MATURES_TITLE: Record<MaturesFilter, string> = {
	any: 'Any time',
	year: 'Within a year',
	five: '1 to 5 years',
	later: 'After 5 years',
	none: 'No date'
};
const MATURES_WORDS: Record<MaturesFilter, string> = {
	any: '',
	year: 'matures within a year',
	five: 'matures in 1 to 5 years',
	later: 'matures or unlocks after 5 years',
	none: 'nothing matures or unlocks'
};
const MATURES_BOTH: Record<MaturesFilter, string> = {
	any: '',
	year: 'maturing within a year',
	five: 'maturing in 1 to 5 years',
	later: 'maturing or unlocking after 5 years',
	none: 'with no maturity date'
};

function menus(h: StubHousehold, held: readonly Held[], f: AssetFilters): FilterMenu[] {
	const n = (test: (x: Held) => boolean) => held.filter(test).length;
	const ages = [...new Set(held.filter((x) => x.a.unlocks_at !== undefined).map((x) => x.a.unlocks_at))];
	const pensions = held.filter((x) => x.a.unlocks_at !== undefined).length;
	return [
		{
			id: 'kind',
			label: 'Kind',
			heading: 'Kind',
			value: f.kind,
			...(f.kind === 'all' ? {} : { valueLabel: KIND_LABEL[f.kind] }),
			options: [
				{ id: 'all', title: 'All kinds', count: held.length },
				...KINDS.map((k) => ({ id: k.id, title: k.label, count: n((x) => kindOf(x.a) === k.id) }))
			]
		},
		{
			id: 'country',
			label: 'Country',
			heading: 'Country',
			value: f.country,
			...(f.country === 'all' ? {} : { valueLabel: f.country === 'UK' ? 'UK' : 'India' }),
			options: [
				{ id: 'all', title: 'UK and India', count: held.length },
				{ id: 'UK', title: 'United Kingdom', sub: 'held in pounds', count: n((x) => x.a.country === 'UK') },
				{ id: 'IN', title: 'India', sub: 'held in rupees', count: n((x) => x.a.country === 'IN') }
			],
			footer: 'Where a record is held. Each is counted in its own currency; the totals are in the head’s.'
		},
		{
			id: 'matures',
			label: 'Matures',
			heading: 'Matures or unlocks',
			value: f.matures,
			...(f.matures === 'any' ? {} : { valueLabel: MATURES_TITLE[f.matures] }),
			options: [
				{ id: 'any', title: 'Any time', count: held.length },
				{
					id: 'year',
					title: 'Within a year',
					sub: `by ${dayLabel(yearsOn(h.today, 1), true)}`,
					count: n((x) => maturesOf(x.a, h.today) === 'year')
				},
				{
					id: 'five',
					title: '1 to 5 years',
					sub: `by ${dayLabel(yearsOn(h.today, 5), true)}`,
					count: n((x) => maturesOf(x.a, h.today) === 'five')
				},
				{
					id: 'later',
					title: 'After 5 years',
					sub:
						pensions > 0
							? `${pensions === 2 ? 'the two pensions' : count(pensions, 'pension')}, at ${ages.join(' and ')}`
							: 'nothing yet',
					count: n((x) => maturesOf(x.a, h.today) === 'later')
				},
				{
					id: 'none',
					title: 'No date',
					sub: 'nothing matures or unlocks',
					count: n((x) => maturesOf(x.a, h.today) === 'none')
				}
			],
			footer: MENU_MATURES_FOOT
		}
	];
}

function heroParts(held: readonly Held[], total: bigint, head: DisplayCurrency, filtered: boolean): Stat[] {
	const of = (k: 'liquid' | 'fixed' | 'locked') => held.filter((x) => liquidityOf(x.a) === k);
	const liquid = roundOf(sumOf(of('liquid'), 'counted'));
	const fixed = roundOf(sumOf(of('fixed'), 'counted'));
	const n = (k: 'liquid' | 'fixed' | 'locked') => of(k).length;
	const filteredNote = (k: number) => (k === 0 ? 'none' : k === held.length ? `all ${String(k)}` : count(k, 'record'));
	const locked = of('locked');
	const homes = locked.filter((x) => x.a.kind === 'property').length;
	const pensions = locked.filter((x) => x.a.unlocks_at !== undefined).length;
	const lockedNote =
		[homes > 0 ? count(homes, 'home') : '', pensions > 0 ? count(pensions, 'pension') : '']
			.filter(Boolean)
			.join(', ') || count(locked.length, 'record');
	return [
		{
			id: 'liquid',
			label: 'Liquid now',
			fig: figOf(liquid, head),
			note: filtered ? filteredNote(n('liquid')) : count(n('liquid'), 'record')
		},
		{
			id: 'fixed',
			label: 'Fixed term',
			fig: figOf(fixed, head),
			note: filtered ? filteredNote(n('fixed')) : `${String(n('fixed'))} pay out at maturity`
		},
		{
			id: 'locked',
			label: 'Locked',
			fig: figOf(total - liquid - fixed, head),
			note: filtered ? filteredNote(n('locked')) : lockedNote
		}
	];
}

function maturing(h: StubHousehold, held: readonly Held[], head: DisplayCurrency): DatedRow[] {
	const icon: Record<string, string> = {
		fixed_saver: 'piggy-bank',
		endowment: 'shield',
		ppf: 'landmark',
		fixed_deposit: 'landmark'
	};
	return held
		.filter((x) => x.a.matures)
		.sort((a, b) => (a.a.matures ?? '').localeCompare(b.a.matures ?? ''))
		.map(({ a }) => {
			const day = a.matures ?? h.today;
			const soon = maturesOf(a, h.today) === 'year';
			const who = h.member(a.owners[0]?.[0] ?? '')?.name ?? '';
			const base = { id: a.id, icon: icon[a.kind] ?? 'calendar', title: nameOf(a) };
			const when = soon ? dayLabel(day) : dayLabel(day, true);
			if (a.sum_assured !== undefined) {
				const premium =
					a.premium_year === undefined
						? ''
						: ` · premium ${formatMoney(String(a.premium_year), a.ccy, { whole: true })} a year`;
				return { ...base, note: `${when} · ${who}${premium}`, fig: fig(a.sum_assured, a.ccy), subText: 'sum assured' };
			}
			const atMaturity = atMaturityOf(a);
			if (atMaturity !== undefined) {
				const asks = soon ? 'MyPaisa asks then' : 'outcome still to be asked';
				const beside = besideFig(atMaturity, a.ccy, head, h.rates);
				return {
					...base,
					note: `${when} · ${who} · ${asks}`,
					fig: fig(atMaturity, a.ccy),
					...(beside ? { sub: beside } : { subText: 'at maturity' })
				};
			}
			const rate = a.rate === undefined ? '' : ` · ${ratePctText(a.rate)}`;
			return { ...base, note: `${when} · ${who}${rate}`, fig: fig(a.value, a.ccy), subText: 'today' };
		});
}

function rateLine(h: StubHousehold, head: DisplayCurrency): string {
	return `${ratePair(head === 'GBP' ? 'INR' : head, h.rates)} (ECB, ${dayLabel(h.rates.day)})`;
}

/** Each member's own records and their share of each joint one, in the head's currency, before they are rounded. */
function memberRaw(h: StubHousehold, head: DisplayCurrency, behind: boolean): Exact[] {
	return h.members.map((m) =>
		total(
			h.assets.map((a) =>
				inHeadOf(times(exactOf(valueOf(a, behind)), exactWeight(a.owners, m.id)), a.ccy, head, h.rates)
			)
		)
	);
}

function whose(
	h: StubHousehold,
	view: View,
	held: readonly Held[],
	whole: bigint,
	head: DisplayCurrency,
	behind: boolean
): NonNullable<AssetsSummary['whose']> {
	const members: Split[] = [];
	const ofWhole = (n: bigint) => pctText(ratioOf(exactOf(String(n)), exactOf(String(whole))));
	if (view === HOUSEHOLD) {
		const split = largestRemainderOf(memberRaw(h, head, behind), whole);
		h.members.forEach((m, i) => {
			// "their", never a pronoun picked by a name (MA-380, Q9); a joint record at the member's own share of it.
			members.push({
				label: m.name,
				fig: figOf(split[i] ?? 0n, head),
				note: `${ofWhole(split[i] ?? 0n)} · their own, and their share of each joint record`
			});
		});
	}
	const countries = (['UK', 'IN'] as const).map((c) => held.filter((x) => x.a.country === c));
	const places = largestRemainderOf(
		countries.map((xs) => sumOf(xs, 'counted')),
		whole
	);
	const inr = roundOf(
		sumOf(
			(countries[1] ?? []).filter((x) => x.a.ccy === 'INR'),
			'own'
		)
	);
	const placeSplits: Split[] = (['United Kingdom', 'India'] as const).map((label, i) => ({
		label,
		fig: figOf(places[i] ?? 0n, head),
		note: `${ofWhole(places[i] ?? 0n)} · ${count(countries[i]?.length ?? 0, 'record')}${
			i === 1 && head !== 'INR' && inr > 0n ? ` · ${formatMoney(String(inr), 'INR', { whole: true })}` : ''
		}`
	}));
	const joint = h.assets.filter((a) => a.owners.length > 1 && weight(a.owners, view) > 0);
	return {
		title: view === HOUSEHOLD ? 'Whose and where' : 'Where',
		members,
		places: placeSplits,
		...(view === HOUSEHOLD || joint.length === 0
			? {}
			: {
					foot: `A joint record counts at this member’s share: ${jointWords(joint, view)}. The household’s view shows them whole.`
				})
	};
}

/* ---------- the chart at the top (MA-446, option A; `wealth/assets.py` `assets_chart`) ---------- */

/** The members who own: every one who is not a viewer, with their place in the household's list. */
const ownersOf = (h: StubHousehold) => h.members.map((m, i) => ({ m, i })).filter(({ m }) => m.role !== 'viewer');

/** A record's own amount at a member's share of it, exactly. */
const ownedBy = (x: Held, member: string, behind: boolean): Exact =>
	times(exactOf(valueOf(x.a, behind)), exactWeight(x.a.owners, member));

/** Whose a kind is, in the household's view: each member's own and their share of each joint record. */
function whoseFact(
	h: StubHousehold,
	head: DisplayCurrency,
	items: readonly Held[],
	part: bigint,
	behind: boolean
): PartList {
	const owners = ownersOf(h);
	const amounts = owners.map(({ m }) =>
		total(items.map((x) => inHeadOf(ownedBy(x, m.id, behind), x.a.ccy, head, h.rates)))
	);
	return {
		title: 'Whose',
		kind: 'fact',
		lines: figureLinesExact(
			amounts,
			part,
			owners.map(({ m }) => m.name),
			head
		)
	};
}

/** Where a kind is held: the UK, then India, then any other country in the order the records come. */
function whereFact(items: readonly Held[], part: bigint, head: DisplayCurrency): PartList {
	const countries = [...new Set<string>(['UK', 'IN', ...items.map((x) => x.a.country)])];
	const amounts = countries.map((c) =>
		sumOf(
			items.filter((x) => x.a.country === c),
			'counted'
		)
	);
	const labels = countries.map((c) => (COUNTRY_WORD as Readonly<Record<string, string>>)[c] ?? c);
	return { title: 'Where', kind: 'fact', lines: figureLinesExact(amounts, part, labels, head) };
}

/** A kind's three largest records, each in its own currency and the page's beside it, as its row says them. */
function largestOf(h: StubHousehold, items: readonly Held[], view: View, head: DisplayCurrency): PartList {
	const largest = [...items].sort((a, b) => compare(b.pounds, a.pounds)).slice(0, LARGEST);
	return {
		title: 'Largest first',
		kind: 'rows',
		lines: largest.map((x) => ({
			label: nameOf(x.a),
			note: noteOf(h, x.a, view, false),
			fig: exactFig(x.own, x.a.ccy),
			...(x.a.ccy === head ? {} : { alt: exactFig(x.counted, head) }),
			to: { record: x.a.id }
		}))
	};
}

/** A kind's part: its figure, its share, whose (in the household's view) and where it is, its largest records, and the
 * button to its page. */
function kindPart(
	h: StubHousehold,
	kind: (typeof KINDS)[number],
	items: readonly Held[],
	s: ExactSplit,
	ctx: { view: View; head: DisplayCurrency; of: string; behind: boolean }
): ChartPart {
	const { view, head, of, behind } = ctx;
	const lists: PartList[] = [];
	if (view === HOUSEHOLD) lists.push(whoseFact(h, head, items, s.head, behind));
	lists.push(whereFact(items, s.head, head), largestOf(h, items, view, head));
	const noun = CHART_NOUN[kind.id];
	const counted = `${String(items.length)} ${items.length === 1 ? noun.one : noun.many}`;
	return {
		id: kind.id,
		label: kind.label,
		sub: counted,
		head: `${counted} · ${of}`,
		tone: kind.tone,
		fig: figOf(s.head, head),
		alt: figOf(s.alt, altOf(head)),
		share: toNumber(s.share),
		shareText: exactShareText(s.share),
		lists,
		to: { kind: kind.id },
		open: `Open ${kind.label}`
	};
}

/** Each owner's part, in the household's view: the same figures as Whose and where, each owner's kinds adding up to it,
 * and the button to their view when the asker has it. */
function ownerParts(
	h: StubHousehold,
	every: readonly Held[],
	whole: { head: bigint; alt: bigint },
	head: DisplayCurrency,
	behind: boolean
): ChartPart[] {
	const alt = altOf(head);
	const heads = largestRemainderOf(memberRaw(h, head, behind), whole.head);
	const alts = largestRemainderOf(memberRaw(h, alt, behind), whole.alt);
	const allGbp = sumOf(every, 'pounds');
	const parts: ChartPart[] = [];
	ownersOf(h).forEach(({ m, i }, tone) => {
		const part = at(heads, i);
		if (part <= 0n) return;
		const amounts = KINDS.map((k) =>
			total(
				every.filter((x) => kindOf(x.a) === k.id).map((x) => inHeadOf(ownedBy(x, m.id, behind), x.a.ccy, head, h.rates))
			)
		);
		const share = ratioOf(total(every.map((x) => poundsOf(ownedBy(x, m.id, behind), x.a.ccy, h.rates))), allGbp);
		parts.push({
			id: m.id,
			label: m.name,
			sub: OWNER_LINE,
			head: OWNER_LINE,
			tone: toneAt(tone),
			fig: figOf(part, head),
			alt: figOf(at(alts, i), alt),
			share: toNumber(share),
			shareText: exactShareText(share),
			lists: [
				{
					title: 'By kind',
					kind: 'rows',
					lines: figureLinesExact(
						amounts,
						part,
						KINDS.map((k) => k.label),
						head
					)
				}
			],
			...viewLink(h, m.id, m.name)
		});
	});
	return parts;
}

/** The card at the top of Assets (MA-446, option A): what the view owns split by kind, and in the household's view by
 * owner too, each part with its panel. The kinds' figures are the summary's by kind; the owners' are Whose and where's. */
function assetsChart(
	h: StubHousehold,
	view: View,
	every: readonly Held[],
	kinds: readonly { k: (typeof KINDS)[number]; items: Held[] }[],
	whole: { head: bigint; alt: bigint },
	head: DisplayCurrency,
	behind: boolean
): PartsChart {
	const alt = altOf(head);
	const own = viewWords(h, view).own;
	const of = ofWords(own);
	const amounts = (items: readonly Held[]): ExactAmounts => ({
		head: sumOf(items, 'counted'),
		alt: total(items.map((x) => inHeadOf(x.own, x.a.ccy, alt, h.rates))),
		gbp: sumOf(items, 'pounds')
	});
	const splits = splitExact(
		kinds.map((g) => amounts(g.items)),
		whole,
		sumOf(every, 'pounds')
	);
	const ctx = { view, head, of, behind };
	const byKind = kinds.map((g, i) => kindPart(h, g.k, g.items, at(splits, i), ctx));
	const said = { total: whole.head, head, words: own };
	const switches = [partSwitch('kind', 'Kind', said, 'kind', byKind)];
	if (view === HOUSEHOLD && ownersOf(h).length > 1)
		switches.push(partSwitch('owner', 'Owner', said, 'owner', ownerParts(h, every, whole, head, behind)));
	return { title: 'What it is made of', of, switches };
}

function filterWords(f: AssetFilters): string {
	return [
		f.kind === 'all' ? '' : KIND_LABEL[f.kind],
		f.country === 'all' ? '' : COUNTRY_WORD[f.country],
		MATURES_WORDS[f.matures]
	]
		.filter(Boolean)
		.join(' · ');
}

function noMatch(f: AssetFilters): { line: string; text: string } {
	const said = [
		f.kind === 'all' ? '' : `Kind is ${KIND_LABEL[f.kind]}`,
		f.country === 'all' ? '' : `Country is ${f.country === 'UK' ? 'the UK' : 'India'}`,
		f.matures === 'any' ? '' : `Matures is ${MATURES_TITLE[f.matures]}`
	].filter(Boolean);
	const both = [
		f.kind === 'all' ? '' : KIND_LABEL[f.kind],
		f.country === 'all' ? '' : `held in ${f.country === 'UK' ? 'the UK' : 'India'}`,
		MATURES_BOTH[f.matures]
	].filter(Boolean);
	const line = both.length > 1 ? `No record is both ${listWords(both)}.` : `No record is ${both[0] ?? 'here'}.`;
	return { line, text: `${listWords(said)}. The filters only change the view; nothing here changes a record.` };
}

export function buildAssets(
	h: StubHousehold,
	view: View,
	head: DisplayCurrency,
	filters: AssetFilters = NO_FILTERS,
	behind = false
): AssetsPage {
	const known = knownView(h, view);
	const words = viewWords(h, known);
	const all = heldIn(h, known, head, behind);
	const allPounds = sumOf(all, 'pounds');
	const total = known === HOUSEHOLD ? wholeIn(all, head, h) : memberTotal(h, known, head, behind);
	// MA-446: the whole in the currency beside the page's, as the page would show it in that currency.
	const alt = altOf(head);
	const altTotal = known === HOUSEHOLD ? besideWholeIn(all, alt, h) : memberTotal(h, known, alt, behind);
	const filtered = filters.kind !== 'all' || filters.country !== 'all' || filters.matures !== 'any';
	const shown = filtered ? all.filter((x) => matches(x, filters, h.today)) : all;
	const shownTotal = filtered ? wholeIn(shown, head, h) : total;
	const places = [...new Set(all.map((x) => x.a.country))];
	const where = places.length > 1 ? 'in the UK and India' : places[0] === 'IN' ? 'in India' : 'in the UK';
	const who = known === HOUSEHOLD ? '' : `${words.who} · `;
	const base = {
		head:
			// MA-217 Q3 (the owner, 11 Dec 2026): never "Illustrative figures" on Assets.
			all.length === 0 ? 'No assets yet' : `${who}${count(all.length, 'asset')} ${where}`,
		admin: isAdmin(h),
		adminName: adminName(h),
		filters,
		menus: menus(h, all, filters),
		currency: head
	};
	const rate = rateLine(h, head);
	const money = MONEY_WORDS[head].many;
	// The London-listed holdings a close behind while the price day's prices are late (`?records=behind`).
	const late = behind ? all.filter((x) => HOLDINGS[x.a.id]?.listed).map((x) => x.a) : [];

	let hero: AssetsSummary['hero'];
	if (filtered) {
		const ccys = [...new Set(shown.map((x) => x.a.ccy))];
		const one = ccys.length === 1 && ccys[0] !== head ? ccys[0] : undefined;
		const alt = one ? exactFig(sumOf(shown, 'own'), one) : undefined;
		hero = {
			over: `Matching · ${String(shown.length)} of ${count(all.length, 'record')}`,
			aside: '',
			under: filterWords(filters),
			total: { amount: String(shownTotal), currency: head },
			...(alt ? { alt } : {}),
			line: one ? `Held in ${MONEY_WORDS[one].many}; the total is in ${money} at ${rate}` : `In ${money} at ${rate}`,
			parts: heroParts(shown, shownTotal, head, true)
		};
	} else {
		const share =
			known === HOUSEHOLD
				? ''
				: jointShare(
						h,
						known,
						all.map((x) => x.a)
					);
		const half = share ? ` Joint records at ${share}.` : '';
		hero = {
			over: known === HOUSEHOLD ? `${words.own} · Household` : words.own,
			aside: count(all.length, 'record'),
			total: figOf(total, head),
			alt: figOf(altTotal, alt),
			line: `UK and India, in ${money} at ${rate}${late.length > 0 ? `. ${staleWords(late).title}.` : half ? `.${half}` : ''}`,
			parts: heroParts(all, total, head, false)
		};
	}

	const kinds = KINDS.map((k) => ({ k, items: all.filter((x) => kindOf(x.a) === k.id) })).filter(
		(g) => g.items.length > 0
	);
	const kindTotals = largestRemainderOf(
		kinds.map((g) => sumOf(g.items, 'counted')),
		total
	);
	const byKind: KindBar[] = kinds.map((g, i) => {
		const pounds = sumOf(g.items, 'pounds');
		return {
			id: g.k.id,
			label: g.k.label,
			tone: g.k.tone,
			fig: figOf(kindTotals[i] ?? 0n, head),
			share: shareOf(pounds, allPounds),
			shareText: exactShareText(ratioOf(pounds, allPounds))
		};
	});
	const methods = methodsCard(h, all);

	const summary: AssetsSummary = filtered
		? {
				hero,
				maturing: { rows: maturing(h, shown, head), foot: FOOT_MATURES },
				foot: `Filters only change the view. Clear them to see all ${count(all.length, 'record')} again; nothing here changes a record.`
			}
		: {
				hero,
				...(behind && late.length > 0 ? { stale: staleWords(late) } : {}),
				byKind,
				...(methods ? { methods } : {}),
				maturing: { rows: maturing(h, all, head), foot: FOOT_MATURES },
				whose: whose(h, known, all, total, head, behind),
				look: lookOf(h, all, known),
				chart: assetsChart(h, known, all, kinds, { head: total, alt: altTotal }, head, behind)
			};

	return {
		...base,
		empty: all.length === 0,
		...(filtered ? { matching: `${String(shown.length)} of ${count(all.length, 'record')}` } : {}),
		...(filtered && shown.length === 0 ? { noMatch: noMatch(filters) } : {}),
		...(all.length > 0 && all.length <= FEW
			? {
					few: {
						title: `${NUMBER_WORDS[all.length] ?? String(all.length)} ${all.length === 1 ? 'record' : 'records'}, so no kinds to open`,
						text: `Up to ${String(FEW)} records the page lists them all, as here. From ${String(FEW + 1)} it opens on its kinds. New records are added in the chat.`
					}
				}
			: {}),
		...(filters.kind !== 'all' && shown.some((x) => x.a.matures !== undefined)
			? { periods: periodsOf(h, shown, shownTotal, head) }
			: {}),
		groups: groupsOf(h, shown, shownTotal, known, head, behind, allPounds),
		summary
	};
}

/** What the summary says of the prices a close behind (MA-380: the days are the scenes' clock's, the close before the
 * price day; the holdings are the household's own). */
function staleWords(late: readonly StubAsset[]): { title: string; text: string } {
	const n = late.length;
	const what = n === 1 ? 'One price is' : `${NUMBER_WORDS[n] ?? String(n)} prices are`;
	return {
		title: `${what} a close behind`,
		text: `${listWords(late.map(nameOf))} ${n === 1 ? 'is' : 'are'} valued at the ${dayLabel(BEHIND_DAY)} close: ${weekdayOf(PRICE_DAY)}’s London prices have not arrived. Every other price is the ${dayLabel(PRICE_DAY)} close. MyPaisa keeps asking its sources, and ${n === 1 ? 'it moves on its own' : 'these move on their own'} when the prices come.`
	};
}

/** A member's total, the same figure as their share in the household's Whose and where: the household's total split by
 * largest remainder, so the members' views add up to it. */
function memberTotal(h: StubHousehold, view: View, head: DisplayCurrency, behind: boolean): bigint {
	const whole = wholeIn(heldIn(h, HOUSEHOLD, head, behind), head, h);
	const split = largestRemainderOf(memberRaw(h, head, behind), whole);
	return split[h.members.findIndex((m) => m.id === view)] ?? 0n;
}
