/** One asset's sheet from the stub household (MA-217; board Web v4 · Assets and debts 1a, One asset, A deposit,
 * Correcting a value and The other records, with round 2's pick 2c): its value and the line it draws, its figures with
 * the ones an admin may correct, the method chip on its XIRR that opens the working (`xirrChip`), its events and its
 * files. Every figure is the figure set's or worked out from it here, as the engine would (`loans.ts`, `./exact.ts`);
 * the words are the board's. It is the reference the api's goldens are written from; the api's record read replaces
 * it. */
import { ratePair } from '#lib/formatting/fx.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { auditLine } from '#lib/wealth/edit.ts';
import type { DisplayCurrency, Fig } from '#lib/wealth/overview.ts';
import type { Bit } from '#lib/wealth/curve.ts';
import type { Saved } from '#lib/wealth/projection.ts';
import type {
	DatedRow,
	History,
	HistoryRow,
	LineChart,
	RecChip,
	RecordEdit,
	RecordSheet,
	SheetSection,
	Stat,
	StripYear
} from '#lib/wealth/records.ts';
import {
	atMaturityOf,
	clock,
	figureDay,
	beingBuiltLine,
	growthOf,
	handoverOf,
	maturesOf,
	numberWord,
	ordinal,
	POSSESSION_MONTH,
	rateShown,
	shareNoun,
	valueOf,
	weekdayOf,
	whoseSplit,
	xirrChip,
	type Growth,
	type Valuation
} from './assets.ts';
import { daysBetween, dot, points, xTicks, yTicks, type Axis } from './charts.ts';
import { dayLabel, dayParts, shortDay } from './dates.ts';
import {
	exactFig,
	exactOf,
	HUNDRED,
	inHeadOf,
	pctText,
	ratePctText,
	ratioOf,
	roundOf,
	times,
	type Exact
} from './exact.ts';
import { historyOf, historyRow, NO_FILE } from './history.ts';
import { kindOf } from './home-charts.ts';
import { beforeFiles, keyDetails } from './key-details.ts';
import { linkedIds, type StubAsset, type StubHousehold, type StubRecordCorrection } from './household.ts';
import { addMonths, depositValue, monthsFrom, quarters } from './loans.ts';
import { MONEY_WORDS } from './rates.ts';
import {
	BEHIND_DAY,
	COUNTRY_WORD,
	HOLDINGS,
	PRICE_DAY,
	adminName,
	besideFig,
	count,
	exact,
	fig,
	grouped,
	isAdmin,
	kindWord,
	listWords,
	lockLine,
	nameOf
} from './record-parts.ts';
import { HOUSEHOLD, totals } from './sums.ts';

const SAVE_NOTE = 'Save writes a correction with its audit row. Nothing else on the record changes.';
const ONE_VALUE = 'A line needs two. The chart starts with the next valuation or balance.';

/** The sheets' longer names, for a record whose own is short: its scheme's or fund's name, and the line under it. */
const LONG: Record<string, { sub: string }> = {
	ppfas: { sub: 'Direct Growth · MF folio · CAMS' }
};

const rate = (r: number) => ratePctText(r);
/** `a` of `b` as a percentage to one place, worked out exactly: "22.2%". */
const pctOf = (a: number, b: number) => pctText(ratioOf(exactOf(a), exactOf(b)));
const money = (n: number, ccy: StubAsset['ccy']) => formatMoney(String(Math.round(n)), ccy, { whole: true });
/** Whose a record is, with its real split (MA-380). */
const whoseWords = whoseSplit;

function last(h: StubHousehold, id: string): StubRecordCorrection | undefined {
	return [...h.recordCorrections].reverse().find((c) => c.recordId === id);
}

function aside(admin: boolean, corrected: boolean, what = 'a figure'): string {
	if (corrected) return 'after the correction';
	return admin ? `tap ${what} to correct it` : 'as recorded';
}

function edit(admin: boolean, e: RecordEdit): { edit?: RecordEdit } {
	return admin ? { edit: e } : {};
}

function single(): SheetSection {
	return { kind: 'single', title: 'One value on record', text: ONE_VALUE };
}

function noFiles(what: string): SheetSection {
	return {
		kind: 'files',
		aside: 'none yet',
		rows: [],
		empty: `No files yet. ${what} sent in the chat is kept with this record, and opens from here.`
	};
}

function liquidChip(a: StubAsset): RecChip {
	if (a.liquidity === 'liquid') return { tone: 'liquid', icon: 'droplet', text: 'Liquid' };
	if (a.liquidity === 'matured') return { tone: 'liquid', icon: 'droplet', text: 'Matured' };
	if (a.unlocks_at !== undefined)
		return { tone: 'neutral', icon: 'lock', text: `Locked until ${String(a.unlocks_at)}` };
	if (a.matures) return { tone: 'neutral', icon: 'lock', text: `Locked until ${dayLabel(a.matures, true)}` };
	return { tone: 'neutral', icon: 'lock', text: 'Locked' };
}

/** What each corrected field is called in its audit line. */
const FIELD_WORD: Record<string, string> = {
	value: 'value',
	bought: 'bought for',
	principal: 'put in',
	rate: 'rate',
	opened: 'opened',
	units: 'units'
};

/** What the sheet says once a correction to this record is kept (MA-201): the one audit line every page writes, and
 * what follows from it, the engine's. */
function savedText(h: StubHousehold, a: StubAsset, c: StubRecordCorrection): Saved {
	const whose = c.by === h.me ? 'your' : `${h.member(c.by)?.name ?? c.by}’s`;
	const amount = (v: string) => money(Number(v), a.ccy);
	const shown: Record<string, (v: string) => string> = {
		value: amount,
		bought: amount,
		principal: amount,
		rate: (v) => `${v}%`,
		opened: (v) => dayLabel(v, true),
		units: (v) => v
	};
	const show = shown[c.field] ?? ((v: string) => v);
	const audit = auditLine({
		record: nameOf(a),
		field: FIELD_WORD[c.field] ?? c.field,
		before: show(c.was),
		after: show(c.value),
		...(c.field === 'value' && a.kind === 'property' ? { note: `${whose} estimate` } : {}),
		who: h.member(c.by)?.name ?? c.by,
		day: dayLabel(h.today),
		at: c.at
	});
	const follow: Record<string, string> = {
		value: `Net worth is now ${money(totals(h, HOUSEHOLD).net, 'GBP')}, the engine’s figure.`,
		bought: 'The gain on paper follows.',
		rate: 'The maturity value and the value today follow, the engine’s figures.',
		opened: `The term now runs to ${dayLabel(a.matures ?? c.value, true)}; the interest dates follow, the engine’s.`,
		principal: 'The value today and the maturity value follow, the engine’s figures.',
		units: 'The value follows at the same price, the engine’s figure.'
	};
	return { audit, follow: follow[c.field] ?? '' };
}

/* ---------- a mutual fund on a SIP: its value grown at its XIRR from its own dated flows ---------- */

/** A fund on a SIP (MA-217 §12.2): its dated flows are its records' own (`growth.flows`), never made up from its SIP and
 * what it holds; the value line grows each one at the XIRR they solve to, above what was paid in. Its XIRR's working is
 * the chip's (`xirrChip`), not a section. */
function fundSections(
	h: StubHousehold,
	a: StubAsset,
	head: DisplayCurrency,
	g: Growth
): { sections: SheetSection[]; chips: RecChip[] } {
	const [amount = 0, day = 1] = a.sip ?? [];
	const flows = g.method === 'xirr' ? g.flows.filter((f) => f.what !== 'value') : [];
	const days = flows.filter((f) => f.what === 'in').map((f) => f.day);
	const n = flows.length;
	const valued = g.flows.at(-1)?.day ?? figureDay(h, a);
	const first = days[0] ?? valued;
	const r = g.rate ?? 0;
	const invested = a.invested ?? flows.reduce((s, f) => s - f.amount, 0);
	const sections: SheetSection[] = [];
	if (n > 0) {
		const axis: Axis = { from: first, to: valued, min: 0, max: 600_000 };
		const months = monthsFrom(first, valued);
		const valueAt = (t: string) =>
			flows
				.filter((f) => f.day <= t)
				.reduce((s, f) => s - f.amount * Math.pow(1 + r, daysBetween(f.day, t) / 365.25), 0);
		const paidBy = (t: string) => flows.filter((f) => f.day <= t).reduce((s, f) => s - f.amount, 0);
		const series: [string, number][] = [];
		const paid: [string, number][] = [];
		for (let m = 0; m <= months; m++) {
			const t = m === months ? valued : `${addMonths(first.slice(0, 7), m)}-${first.slice(8, 10)}`;
			series.push([t, valueAt(t)]);
			paid.push([t, paidBy(t)]);
		}
		const startYear = Number(first.slice(0, 4));
		sections.push({
			kind: 'chart',
			chart: {
				kind: 'line',
				value: points(axis, series),
				dashed: points(axis, paid),
				ys: yTicks(axis, [200_000, 400_000, 600_000], a.ccy),
				xs: xTicks(axis, [
					[first, `${dayParts(first).month} ${String(startYear)}`],
					...[1, 2, 3].map((k) => [`${String(startYear + k)}-01-01`, String(startYear + k)] as const),
					[valued, dayParts(valued).month]
				]),
				dots: [{ ...dot(axis, valued, a.value, fig(a.value, a.ccy)) }],
				legend: [
					{ key: 'line', text: 'Value, each SIP grown at its XIRR' },
					{ key: 'dash', text: `Paid in, ${money(amount, a.ccy)} a month` }
				],
				aria: `The value from ${dayLabel(first, true)} to ${dayLabel(valued, true)}, each SIP grown at its XIRR, above what was paid in`
			}
		});
	} else sections.push(single());
	const gain = a.value - invested;
	const stats: Stat[] = [
		{
			id: 'paid',
			label: 'Paid in',
			fig: fig(invested, a.ccy),
			note: n > 0 ? `${String(n)} SIPs since ${dayParts(first).month} ${first.slice(0, 4)}` : 'as recorded'
		},
		{
			id: 'gain',
			label: 'Gain',
			fig: fig(gain, a.ccy, '▲ '),
			up: true,
			note: `▲ ${invested === 0 ? '0.0%' : pctOf(gain, invested)} on what went in`
		}
	];
	const beside = besideFig(a.value, a.ccy, head, h.rates);
	const paidBeside = besideFig(invested, a.ccy, head, h.rates);
	if (beside && paidBeside) {
		stats.push({
			id: 'head',
			label: `In ${MONEY_WORDS[head].many}`,
			fig: beside,
			note: `paid in ${formatMoney(paidBeside.amount, head, { whole: true })}`
		});
	}
	sections.push({ kind: 'stats', cols: stats.length === 3 ? 3 : 2, stats });
	const sipDay = String(day).padStart(2, '0');
	const next = `${addMonths(h.today.slice(0, 7), h.today.slice(8, 10) > sipDay ? 1 : 0)}-${sipDay}`;
	const nextBeside = besideFig(amount, a.ccy, head, h.rates);
	const events: DatedRow[] = [
		{
			id: 'next',
			icon: 'calendar-clock',
			title: `Next: ${dayLabel(next)}`,
			note: 'MyPaisa asks an admin whether it went through',
			chip: { tone: 'info', text: 'Due' },
			fig: fig(amount, a.ccy),
			...(nextBeside ? { sub: nextBeside } : {})
		}
	];
	const [newest, before] = [...days].reverse();
	if (newest) {
		events.push({
			id: 'sip-1',
			icon: 'calendar-check',
			title: `SIP · ${dayLabel(newest, true)}`,
			note: `went through, ${adminName(h)} said so`,
			fig: fig(amount, a.ccy, '−')
		});
	}
	if (before) {
		events.push({
			id: 'sip-2',
			icon: 'calendar-check',
			title: `SIP · ${dayLabel(before, true)}`,
			note: 'went through',
			fig: fig(amount, a.ccy, '−')
		});
	}
	if (n > 0) {
		events.push({
			id: 'first',
			icon: 'flag',
			title: `First SIP · ${dayLabel(first, true)}`,
			note: `${String(n)} in all, ${money(amount, a.ccy)} each`,
			fig: fig(amount, a.ccy, '−')
		});
	}
	sections.push(
		{
			kind: 'events',
			title: 'Events',
			aside: `${String(n)} SIPs so far`,
			rows: events,
			...(n > 0 ? { history: sips(days, amount, a.ccy) } : {})
		},
		// S6: files are empty until MA-80; the fund's made-up statement went.
		noFiles('A statement')
	);
	return {
		chips: [
			liquidChip(a),
			{
				tone: 'neutral',
				icon: 'repeat',
				text: `SIP ${money(amount, a.ccy)} on the ${ordinal(day)}`,
				hidden: `SIP on the ${ordinal(day)}`
			}
		],
		sections
	};
}

/* ---------- a fixed deposit compounded each quarter ---------- */

function depositSections(h: StubHousehold, a: StubAsset, head: DisplayCurrency, admin: boolean) {
	const principal = a.principal ?? a.value;
	const opened = a.opened ?? h.today;
	const matures = a.matures ?? h.today;
	const r = a.rate ?? 0;
	const qs = quarters(principal, r, opened, matures);
	const atMaturity = qs.at(-1)?.value ?? principal;
	const now = depositValue(principal, r, opened, matures, h.today);
	const axis: Axis = { from: opened, to: matures, min: 480_000, max: Math.max(625_000, atMaturity * 1.01) };
	const steps: [string, number][] = [[opened, principal], ...qs.map((q) => [q.day, q.value] as [string, number])];
	const yearsTerm = Math.round(monthsFrom(opened, matures) / 12);
	const chart: LineChart = {
		kind: 'line',
		steps: true,
		value: points(axis, steps),
		ys: yTicks(axis, [550_000, 600_000], a.ccy),
		xs: xTicks(
			axis,
			Array.from({ length: yearsTerm + 1 }, (_, k) => {
				const d = `${String(Number(opened.slice(0, 4)) + k)}${opened.slice(4, 10)}`;
				return [d, `${dayParts(d).month} ${d.slice(0, 4)}`] as const;
			})
		),
		dots: [
			{ ...dot(axis, h.today, now, fig(now, a.ccy), 'Now ', true) },
			{ ...dot(axis, matures, atMaturity, fig(atMaturity, a.ccy)) }
		],
		legend: [{ key: 'line', text: 'Value, a step each quarter as interest is added' }],
		aria: `The value from ${dayLabel(opened, true)} to ${dayLabel(matures, true)}, a step each quarter`
	};
	const c = last(h, a.id);
	const beside = besideFig(atMaturity, a.ccy, head, h.rates);
	const terms: Stat[] = [
		{
			id: 'principal',
			label: 'Put in',
			fig: fig(principal, a.ccy),
			note: 'the principal',
			...edit(admin, {
				recordId: a.id,
				field: 'principal',
				kind: 'amount',
				label: 'Put in',
				current: String(principal),
				lead: a.ccy === 'INR' ? '₹' : '£',
				currency: a.ccy,
				note: SAVE_NOTE
			})
		},
		{
			id: 'rate',
			label: 'Rate',
			text: rate(r),
			note: `a year, compounded ${a.compounding ?? 'quarterly'}`,
			...edit(admin, {
				recordId: a.id,
				field: 'rate',
				kind: 'rate',
				label: 'Rate, a year',
				current: String(Number((r * 100).toFixed(2))),
				unit: '%',
				note: 'Save writes a correction with its audit row. The value today and at maturity follow from the rate.'
			})
		},
		{
			id: 'opened',
			label: 'Opened',
			text: `${dayParts(opened).day} ${dayParts(opened).month} ${opened.slice(0, 4)}`,
			note: dayLabel(opened, true),
			...edit(admin, {
				recordId: a.id,
				field: 'opened',
				kind: 'date',
				label: 'Opened on',
				current: opened,
				note: 'Save writes a correction with its audit row. The term and the interest dates follow from it.'
			})
		},
		{ id: 'term', label: 'Term', text: count(yearsTerm, 'year'), note: `to ${dayLabel(matures, true)}` }
	];
	const asks = h.member(a.owners[0]?.[0] ?? '')?.name ?? 'an admin';
	const events: DatedRow[] = [
		...qs
			.filter((q) => q.day <= h.today)
			.reverse()
			.map((q, i, done) => ({
				id: q.day,
				icon: 'banknote',
				title: `Interest added · ${dayLabel(q.day, true)}`,
				note: ['first', 'second', 'third', 'fourth'][done.length - 1 - i]
					? `${['first', 'second', 'third', 'fourth'][done.length - 1 - i] ?? ''} quarter`
					: 'a quarter',
				fig: fig(q.added, a.ccy, '+'),
				sub: fig(q.value, a.ccy)
			})),
		{
			id: 'opened',
			icon: 'flag',
			title: `Opened · ${dayLabel(opened, true)}`,
			note: `for ${count(yearsTerm, 'year')} at ${rate(r)}`,
			fig: fig(principal, a.ccy)
		}
	];
	const nextQ = qs.find((q) => q.day > h.today);
	return {
		chips: [liquidChip(a)],
		line: `${money(principal, a.ccy)} at ${rate(r)}, compounded each quarter since ${dayLabel(opened, true)}.${
			events.length > 1
				? ` Interest was last added on ${dayLabel(qs.filter((q) => q.day <= h.today).at(-1)?.day ?? opened)}.`
				: ''
		}`,
		sections: [
			{ kind: 'chart', chart },
			{
				kind: 'stats',
				cols: 3,
				stats: [
					{
						id: 'at',
						label: 'At maturity',
						fig: fig(atMaturity, a.ccy),
						note: beside ? `${formatMoney(beside.amount, head, { whole: true })} at today’s rate` : 'the engine’s'
					},
					{
						id: 'interest',
						label: 'Interest by then',
						fig: fig(atMaturity - principal, a.ccy),
						note: `on ${money(principal, a.ccy)}`
					},
					{
						id: 'matures',
						label: 'Matures',
						text: dayLabel(matures, true),
						note: `${count(yearsTerm, 'year')} from opening`
					}
				]
			},
			{
				kind: 'stats',
				title: 'Terms',
				aside: aside(admin, c !== undefined),
				cols: 4,
				stats: terms,
				note: 'The maturity value is worked out from the rate and the dates, so it is not edited itself: correct the rate or a date and it follows.',
				noteIcon: 'square-function'
			},
			{
				kind: 'callout',
				tone: 'ask',
				title: 'Still to be asked',
				text: `Renew it, renew it with the interest, or pay it out: nothing is decided yet. MyPaisa asks ${asks} on the day, ${dayLabel(matures, true)}, and a renewal starts a new deposit that follows this one.`
			},
			{
				kind: 'events',
				title: 'Events',
				aside: count(events.length, 'event'),
				rows: events,
				...(nextQ ? { foot: `Next interest: ${dayLabel(nextQ.day, true)}.` } : {})
			},
			// MA-148 decision 1: a deposit's sheet ends with its Files, empty until a receipt is kept.
			noFiles('A deposit receipt')
		] satisfies SheetSection[],
		atMaturity,
		now
	};
}

/* ---------- an MIS deposit: a payout each month, the principal back at maturity (MA-450) ---------- */

/** The newest payouts Events names one by one. */
const PAYOUT_ROWS = 3;
const OPENED_NOTE = 'Save writes a correction with its audit row. The payout days follow from it.';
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

/** The `day`th of the month `month` ("YYYY-MM"), held to the month's last day: June's 31st is its 30th. */
function dayIn(month: string, day: number): string {
	const [y = 0, m = 1] = month.split('-').map(Number);
	const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
	return `${month.slice(0, 7)}-${String(Math.min(day, last)).padStart(2, '0')}`;
}

/** The days an MIS pays out: monthly on the day of the month it opened (held to a month's last day: the 31st is 30 Apr,
 * and 28 or 29 Feb), from a month after it opened to the day it matures. */
export function payoutDays(opened: string, matures: string): string[] {
	const day = Number(opened.slice(8, 10));
	return Array.from({ length: Math.max(0, monthsFrom(opened, matures)) }, (_, k) =>
		dayIn(addMonths(opened.slice(0, 7), k + 1), day)
	).filter((d) => d <= matures);
}

/** An MIS amount as it is paid (MA-450, settled: a payout with paise shows its paise): to the paise, a half rounded
 * up, and whole when it has none. */
export function paiseFig(n: Exact, currency: StubAsset['ccy'], pre?: string, post?: string): Fig {
	const paise = roundOf(times(n, HUNDRED));
	const whole = paise / 100n;
	const rest = paise % 100n;
	const amount = rest === 0n ? String(whole) : `${String(whole)}.${String(rest).padStart(2, '0')}`;
	return { amount, currency, ...(pre ? { pre } : {}), ...(post ? { post } : {}) };
}

/** The same in words: "₹5,018.75", "₹1,850". */
function paiseText(n: Exact, currency: StubAsset['ccy']): string {
	const { amount } = paiseFig(n, currency);
	return formatMoney(amount, currency, { whole: !amount.includes('.') });
}

/** A day's month in full, with its year: "April 2030". */
const monthNameYear = (day: string) => `${MONTH_NAMES[Number(day.slice(5, 7)) - 1] ?? ''} ${day.slice(0, 4)}`;

/** A term in a sentence: "five years", "one year", "18 months". */
function termWords(months: number): string {
	const years = Math.floor(months / 12);
	if (months % 12 !== 0 || years === 0) return count(months, 'month');
	return `${numberWord(years)} ${years === 1 ? 'year' : 'years'}`;
}

/** A term in digits: "5 years", "18 months". */
const termCount = (months: number) =>
	months % 12 !== 0 || months < 12 ? count(months, 'month') : count(months / 12, 'year');

/** How long until `day`, in whole months: "in 3 years and 4 months", "in 4 months", "within the month"; "today", or
 * "matured" once it has gone. */
export function timeTo(today: string, day: string): string {
	if (day < today) return 'matured';
	if (day === today) return 'today';
	const months = monthsFrom(today, day) - (Number(day.slice(8, 10)) < Number(today.slice(8, 10)) ? 1 : 0);
	const parts = [
		[Math.floor(months / 12), 'year'],
		[months % 12, 'month']
	] as const;
	const words = parts.filter(([n]) => n > 0).map(([n, w]) => count(n, w));
	return words.length > 0 ? `in ${words.join(' and ')}` : 'within the month';
}

/** The years under the strip of payouts, each with how many payouts fall in it. */
function stripYears(days: readonly string[]): StripYear[] {
	const out: StripYear[] = [];
	for (const d of days) {
		const year = d.slice(0, 4);
		const at = out.at(-1);
		if (at?.label === year) at.span += 1;
		else out.push({ label: year, span: 1 });
	}
	return out;
}

/** An MIS deposit (MA-450, board Web v4 · An MIS deposit): the principal is the value, never grown; the payout and its
 * rate, joined in a sentence; the payouts paid and to come on a strip of one step a payout; the principal back at
 * maturity; each owner's share; the payouts as events. The payout is the record's own monthly figure, or the principal
 * at its rate a year over twelve when it holds none; payouts fall monthly on the opening's day of the month, from a month
 * after it to maturity, and are paid once their day is the household's day or before; every total is a count times the
 * payout, exact, its paise kept. An admin corrects the principal, the rate and the opening day in place. */
function misSections(h: StubHousehold, a: StubAsset, head: DisplayCurrency, admin: boolean) {
	const today = h.today;
	const principalN = a.principal ?? a.value;
	const principal = exactOf(principalN);
	const opened = a.opened ?? today;
	const matures = a.matures ?? today;
	const r = a.rate ?? 0;
	const aYear = times(principal, exactOf(r));
	const each = a.monthly_payout ? exactOf(a.monthly_payout) : ratioOf(aYear, exactOf(12));
	const days = payoutDays(opened, matures);
	const total = days.length;
	const paid = days.filter((d) => d <= today).length;
	const left = total - paid;
	const months = monthsFrom(opened, matures);
	const term = termWords(months);
	const rateText = rate(r);
	const eachText = paiseText(each, a.ccy);
	const on = ordinal(Number(opened.slice(8, 10)));
	const beside = a.ccy === head ? undefined : exactFig(inHeadOf(each, a.ccy, head, h.rates), head);
	const pairs = [...new Set([a.ccy, head])]
		.filter((c) => c !== 'GBP')
		.map((c) => ratePair(c, h.rates))
		.join(', ');
	const many = (n: number) => times(each, exactOf(n));

	const payout: SheetSection = {
		kind: 'payout',
		title: 'The payout',
		aside: `on the ${on} of each month`,
		stats: [
			{ id: 'payout', label: 'Paid out', fig: paiseFig(each, a.ccy), note: 'a month' },
			{
				id: 'rate',
				label: 'Rate',
				text: rateText,
				note: 'a year',
				...edit(admin, {
					recordId: a.id,
					field: 'rate',
					kind: 'rate',
					label: 'Rate, a year',
					current: rateText.replace(/%$/, ''),
					unit: '%',
					note: SAVE_NOTE
				})
			}
		],
		text: `${rateText} a year on ${money(principalN, a.ccy)} is ${paiseText(aYear, a.ccy)} a year, paid monthly: ${eachText} on the ${on} of each month.`,
		...(beside
			? { foot: `${formatMoney(beside.amount, head, { whole: true })} a month at today’s rate, ${pairs}` }
			: {})
	};

	const lastDay = paid > 0 ? days[paid - 1] : undefined;
	const nextDay = left > 0 ? days[paid] : undefined;
	const lastStat: Stat = lastDay
		? { id: 'last', label: 'Last payout', text: dayLabel(lastDay, true), note: `${eachText}, the ${ordinal(paid)}` }
		: {
				id: 'last',
				label: 'Last payout',
				text: 'None yet',
				note: days[0] ? `the first on ${dayLabel(days[0], true)}` : 'none on record'
			};
	const nextStat: Stat = nextDay
		? {
				id: 'next',
				label: 'Next payout',
				text: dayLabel(nextDay, true),
				note: `${eachText}, the ${ordinal(paid + 1)} of ${String(total)}`
			}
		: { id: 'next', label: 'Next payout', text: 'None', note: `all ${String(total)} paid` };
	const first = days[0];
	const final = days.at(-1);
	const payouts: SheetSection = {
		kind: 'payouts',
		title: 'Payouts',
		aside: `${String(total)} in all, one a month for ${term}`,
		paid: `${String(paid)} of ${String(total)} paid`,
		soFar: paiseFig(many(paid), a.ccy, undefined, ' so far'),
		toCome: `${String(left)} to come`,
		ahead: paiseFig(many(left), a.ccy, undefined, ' more'),
		steps: total,
		done: paid,
		years: stripYears(days),
		aria:
			first && final
				? `${String(paid)} of ${String(total)} monthly payouts paid, from ${monthNameYear(first)}; ${String(left)} to come, to ${monthNameYear(final)}`
				: 'No payouts on record',
		stats: [
			{
				id: 'opened',
				label: 'Opened',
				text: dayLabel(opened, true),
				note: `the payouts fall on the ${on}`,
				...edit(admin, {
					recordId: a.id,
					field: 'opened',
					kind: 'date',
					label: 'Opened on',
					current: opened,
					note: OPENED_NOTE
				})
			},
			lastStat,
			nextStat
		]
	};

	const maturity: SheetSection = {
		kind: 'maturity',
		title: 'At maturity',
		aside: timeTo(today, matures),
		head: `${money(principalN, a.ccy)} ${matures < today ? 'came' : 'comes'} back on ${dayLabel(matures, true)}`,
		text: `with the last of the ${String(total)} payouts. Over the ${term} the deposit pays ${paiseText(many(total), a.ccy)} in all: ${String(total)} payouts of ${eachText}.`
	};

	// Owners: whose it is, and each one's share of the payout a month; held equally by two or more, as the board draws
	// it, each one's share of the principal and of the payout; else each owner's payout by their share.
	const names = a.owners.map(([id]) => h.member(id)?.name ?? id);
	const nouns = a.owners.map(([, pc]) => shareNoun(pc));
	const equal = a.owners.length > 1 && nouns.every((x) => x === nouns[0]) ? nouns[0] : undefined;
	const owners: Stat[] =
		a.owners.length === 1
			? [{ id: 'whose', label: 'Whose', text: whoseWords(h, a.owners), note: 'all of it' }]
			: [{ id: 'whose', label: 'Whose', text: listWords(names), note: 'a joint deposit' }];
	if (equal) {
		const n = exactOf(a.owners.length);
		owners.push(
			{
				id: 'half',
				label: `Each ${equal}`,
				fig: exactFig(ratioOf(principal, n), a.ccy),
				note: `of the principal: ${listWords(names.map((x) => `${x}’s`))}`
			},
			{
				id: 'payout-share',
				label: `Each ${equal} of the payout`,
				fig: paiseFig(ratioOf(each, n), a.ccy, undefined, ' a month'),
				note: 'counted in each one’s own view'
			}
		);
	} else {
		a.owners.forEach(([id, pc], k) => {
			owners.push({
				id: `payout-${id}`,
				label: `${names[k] ?? id}’s payout`,
				fig: paiseFig(ratioOf(times(each, exactOf(pc)), HUNDRED), a.ccy, undefined, ' a month'),
				note: a.owners.length === 1 ? 'all of it' : `${shareNoun(pc)} of it`
			});
		});
	}
	const ownersAside = a.owners.length === 1 ? 'one owner' : equal ? `${equal} each` : 'shared';

	const rows: DatedRow[] = days
		.slice(Math.max(0, paid - PAYOUT_ROWS), paid)
		.reverse()
		.map((d) => ({
			id: d,
			icon: 'banknote',
			title: `Payout · ${dayLabel(d, true)}`,
			note: 'paid out',
			fig: paiseFig(each, a.ccy, '+')
		}));
	if (paid > PAYOUT_ROWS && first)
		rows.push({
			id: 'first',
			icon: 'calendar-check',
			title: `First payout · ${dayLabel(first, true)}`,
			note: `${String(paid)} so far, ${eachText} each`,
			fig: paiseFig(each, a.ccy, '+')
		});
	rows.push({
		id: 'opened',
		icon: 'flag',
		title: `Opened · ${dayLabel(opened, true)}`,
		note: `for ${termCount(months)} at ${rateText}`,
		fig: fig(principalN, a.ccy)
	});

	const matured = matures < today;
	const ends = monthNameYear(matures);
	return {
		chips: [
			{ tone: 'neutral', icon: 'banknote', text: 'Monthly income' },
			{ tone: 'neutral', icon: 'calendar', text: `${matured ? 'Matured' : 'Matures'} ${ends}` }
		] satisfies RecChip[],
		value: principalN,
		valueNote: 'the principal',
		...(admin
			? {
					valueEdit: {
						recordId: a.id,
						field: 'principal',
						kind: 'amount',
						label: 'Put in',
						current: String(principalN),
						lead: a.ccy === 'INR' ? '₹' : a.ccy === 'GBP' ? '£' : a.ccy === 'USD' ? '$' : '€',
						currency: a.ccy,
						note: SAVE_NOTE
					} satisfies RecordEdit
				}
			: {}),
		sub: `Monthly income · ${matured ? 'matured' : 'matures'} ${ends}`,
		line: `Put in on ${dayLabel(opened, true)} for ${term}. The principal stays at ${money(principalN, a.ccy)}: the interest is paid out each month, never added to it.`,
		sections: [
			payout,
			payouts,
			maturity,
			{
				kind: 'stats',
				title: 'Owners',
				aside: ownersAside,
				cols: owners.length >= 3 ? 3 : 2,
				stats: owners
			},
			{
				kind: 'events',
				title: 'Events',
				aside: count(paid + 1, 'event'),
				rows,
				...(paid > 0
					? {
							history: historyOf(
								days
									.slice(0, paid)
									.reverse()
									.map((d) => historyRow(d, d, 'Payout', paiseFig(each, a.ccy, '+'))),
								(rows) => [{ fig: paiseFig(many(rows.length), a.ccy) }, { text: ' in' }],
								{
									open: `Show all ${count(paid, 'payout')}`,
									title: 'Every payout',
									sub: [
										{ text: `${count(paid, 'payout')}: ` },
										{ fig: paiseFig(many(paid), a.ccy) },
										{ text: ' so far' }
									],
									worked: {
										title: 'Worked out from the deposit’s terms',
										text: [
											{ fig: fig(principalN, a.ccy), strong: true },
											{ text: ` at ${rateText} a year, opened ${dayLabel(opened, true)}` }
										]
									},
									foot: []
								}
							)
						}
					: {}),
				...(nextDay ? { foot: `Next payout: ${dayLabel(nextDay, true)}.` } : {})
			},
			noFiles('A deposit receipt')
		] satisfies SheetSection[]
	};
}

/** Every SIP on record, newest first (MA-464). */
function sips(days: readonly string[], amount: number, ccy: StubAsset['ccy']): History {
	const wentIn = (rows: readonly HistoryRow[]): Bit[] => [{ fig: fig(rows.length * amount, ccy) }, { text: ' in' }];
	const rows = days
		// the record's opening is its event 1, so its first payment is 2
		.map((d, i) => ({
			...historyRow(`event.${String(i + 2)}`, d, 'SIP', fig(amount, ccy, '+')),
			way: 'in' as const
		}))
		.reverse();
	const n = count(days.length, 'SIP');
	return historyOf(rows, wentIn, {
		open: `Show all ${n}`,
		title: 'Every SIP',
		sub: [{ text: `${n}: ` }, ...wentIn(rows)],
		foot: NO_FILE
	});
}

/* ---------- a property: its valuations as steps, what it is worth to each owner ---------- */

/** A property's events, newest first, and a flat being built's the same way (MA-445): a correction in place (the
 * stub's scene), the open check-in when a valuation is due, the valuation, and the purchase only when its price is on
 * record (never a price made up). */
function propertyEvents(h: StubHousehold, a: StubAsset, valueCorrection?: StubRecordCorrection): DatedRow[] {
	const before = valueCorrection ? Number(valueCorrection.was) : a.value;
	const events: DatedRow[] = [];
	if (valueCorrection) {
		events.push({
			id: 'correction',
			icon: 'pencil',
			title: `Correction · ${dayLabel(h.today)}, ${clock(valueCorrection.at)}`,
			note: `${h.member(valueCorrection.by)?.name ?? ''}, in place · your estimate · was ${money(before, a.ccy)}`,
			chip: { tone: 'add', text: 'New' },
			fig: fig(a.value, a.ccy)
		});
	}
	if (a.valuation_due) {
		events.push({
			id: 'checkin',
			icon: 'bell',
			title: `Check-in · ${dayLabel(h.today)}, 09:00`,
			note: `Is ${money(before, a.ccy)} still about right? ${valueCorrection ? 'Answered by the correction' : 'Not answered yet'}`,
			text: valueCorrection ? 'answered' : 'open'
		});
	}
	events.push({
		id: 'valued',
		icon: 'house',
		title: `Valuation · ${dayLabel(valuedBefore(a, valueCorrection, h.today), true)}`,
		note: `${adminName(h)}, in the chat`,
		fig: fig(before, a.ccy)
	});
	if (a.bought) {
		const [boughtOn, boughtFor] = a.bought;
		const whoBought =
			a.owners.length > 1 ? whoseWords(h, a.owners).replace('’s', '') : (h.member(a.owners[0]?.[0] ?? '')?.name ?? '');
		events.push({
			id: 'bought',
			icon: 'flag',
			title: `Bought · ${dayLabel(boughtOn, true)}`,
			note: whoBought,
			fig: fig(boughtFor, a.ccy)
		});
	}
	return events;
}

/** A property's value as recorded: a step at its valuation from what it was bought for, to today; a correction in
 * place (the stub's scene) adds its step today. */
function propertyChart(
	h: StubHousehold,
	a: StubAsset,
	bought: readonly [string, number],
	valueCorrection: StubRecordCorrection | undefined
): LineChart {
	const [boughtOn, boughtFor] = bought;
	const before = valueCorrection ? Number(valueCorrection.was) : a.value;
	const steps: [string, number][] = [
		[boughtOn, boughtFor],
		[valuedBefore(a, valueCorrection, h.today), boughtFor],
		[valuedBefore(a, valueCorrection, h.today), before],
		[h.today, before]
	];
	if (valueCorrection) steps.push([h.today, a.value]);
	const top = Math.max(...steps.map(([, v]) => v));
	const axis: Axis = { from: boughtOn, to: h.today, min: boughtFor * 0.82, max: top * 1.06 };
	const startY = Number(boughtOn.slice(0, 4));
	const mid = String(Math.round((startY + Number(h.today.slice(0, 4))) / 2));
	return {
		kind: 'line',
		steps: false,
		value: points(axis, steps),
		ys: yTicks(
			axis,
			gridFor(axis, a.ccy).filter((v) => v > boughtFor),
			a.ccy
		),
		xs: xTicks(axis, [
			[boughtOn, `${dayParts(boughtOn).month} ${String(startY)}`],
			[`${mid}-01-01`, mid],
			[h.today, `${dayParts(h.today).month} ${h.today.slice(0, 4)}`]
		]),
		dots: [
			{ ...dot(axis, boughtOn, boughtFor, fig(boughtFor, a.ccy), 'Bought ') },
			...(valueCorrection ? [dot(axis, valuedBefore(a, valueCorrection, h.today), before)] : []),
			{ ...dot(axis, h.today, a.value, fig(a.value, a.ccy)) }
		],
		legend: [{ key: 'line', text: 'Value as recorded, a step at each valuation' }],
		aria: `The value from ${dayLabel(boughtOn, true)}, a step at each valuation`
	};
}

/** A property: its value as recorded, a step at each valuation from what it was bought for; the gain on paper, the loan
 * on it and the equity; each owner's equal share; when it is next valued.
 *
 * MA-445: the chart needs two dated points on different days, the purchase (its day, with its price on record) and the
 * valuation (its day on record); with fewer it is the one value on record. With no price on record there is no Bought
 * and no Gain on paper: a price is never made up from the value. */
function propertySections(h: StubHousehold, a: StubAsset, admin: boolean) {
	const valueCorrection = [...h.recordCorrections].reverse().find((c) => c.recordId === a.id && c.field === 'value');
	const valued = a.valued ?? h.today;
	const mortgage = h.debts.find((d) => linkedIds(d.linked).includes(a.id) || (a.id === 'home' && d.id === 'mortgage'));
	const owed = mortgage ? mortgage.balance : 0;
	// Each owner's equal share, where the owners hold it equally (MA-380: a half, a third), named from their percentages.
	const nouns = a.owners.map(([, pc]) => shareNoun(pc));
	const equal = a.owners.length > 1 && nouns.every((x) => x === nouns[0]) ? nouns[0] : undefined;
	const c = last(h, a.id);
	const due = a.valuation_due;
	const ccySym = a.ccy === 'INR' ? '₹' : '£';
	const stats: Stat[] = [];
	if (a.bought) {
		const [boughtOn, boughtFor] = a.bought;
		const gain = a.value - boughtFor;
		stats.push(
			{
				id: 'bought',
				label: 'Bought',
				fig: fig(boughtFor, a.ccy),
				note: dayLabel(boughtOn, true),
				...edit(admin, {
					recordId: a.id,
					field: 'bought',
					kind: 'amount',
					label: 'Bought for',
					current: String(boughtFor),
					lead: ccySym,
					currency: a.ccy,
					note: SAVE_NOTE
				})
			},
			{
				id: 'gain',
				label: 'Gain on paper',
				fig: fig(gain, a.ccy, gain >= 0 ? '▲ ' : '▼ '),
				up: gain >= 0,
				note: `${gain >= 0 ? '▲' : '▼'} ${pctOf(Math.abs(gain), boughtFor)} on the price`
			}
		);
	}
	stats.push(
		{
			id: 'mortgage',
			label: a.ccy === 'INR' ? 'Loan on it' : 'Mortgage on it',
			fig: fig(owed, a.ccy),
			note: mortgage
				? `${mortgage.name.split(' · ')[1]?.replace(/ \(.+\)$/, '') ?? mortgage.name}, ${mortgage.owners.length > 1 ? 'joint' : whoseWords(h, mortgage.owners)}`
				: 'none on record'
		},
		{ id: 'equity', label: 'Equity', fig: fig(a.value - owed, a.ccy), note: 'value less the mortgage' }
	);
	if (equal) {
		const names = a.owners.map(([id]) => `${h.member(id)?.name ?? id}’s`);
		stats.push({
			id: 'half',
			label: `Each ${equal}`,
			fig: fig(a.value / a.owners.length, a.ccy),
			note: listWords(names)
		});
	}
	stats.push(
		valueCorrection
			? { id: 'valued', label: 'Last valued', text: dayLabel(h.today), note: 'your estimate · next due in six months' }
			: {
					id: 'valued',
					label: 'Last valued',
					text: dayLabel(valued),
					note: due
						? due < h.today
							? `overdue since ${dayLabel(due)}`
							: `due again ${dayLabel(due)}`
						: 'the one valuation on record'
				}
	);
	const events = propertyEvents(h, a, valueCorrection);
	const chips: RecChip[] = [{ tone: 'neutral', icon: 'lock', text: 'Locked' }];
	if (valueCorrection) chips.push({ tone: 'add', icon: 'calendar-check', text: 'Valuation check-in answered' });
	else if (due)
		chips.push(
			due < h.today
				? { tone: 'pause', icon: 'clock', text: `Valuation overdue since ${shortDay(due)}` }
				: { tone: 'pause', icon: 'clock', text: `Valuation due ${dayLabel(due)}` }
		);
	const recordValued = valueCorrection ? (a.valued_was ?? a.valued) : a.valued;
	const dated = new Set([a.bought?.[0], recordValued].filter((d) => d !== undefined && d !== ''));
	return {
		chips,
		valueNote: valueCorrection ? `your estimate, ${dayLabel(h.today)}` : `valued ${dayLabel(valued)}`,
		sub: valueCorrection ? `Locked · your estimate, ${dayLabel(h.today)}` : `Locked · valued ${dayLabel(valued)}`,
		sections: [
			a.bought && dated.size >= 2 ? { kind: 'chart', chart: propertyChart(h, a, a.bought, valueCorrection) } : single(),
			{ kind: 'stats', title: 'The property', aside: aside(admin, c !== undefined), cols: 3, stats },
			{ kind: 'events', title: 'Events', aside: count(events.length, 'event'), rows: events }
		] satisfies SheetSection[]
	};
}

/* ---------- a flat being built: its valuation, and its handover ---------- */

/** A property under construction (MA-444 option A, after MA-380): its value is its valuation, dated, like any other
 * flat; what has been paid towards it is followed on the loan. One block, The flat, holds the loan drawn against it,
 * the equity (the valuation less that loan), each owner's equal share of the valuation, when it was valued, the
 * handover and, quietly, the price at completion. Being built and the handover are chips; Locked is not, since Being
 * built says it (the list and the totals still count the flat as locked). Its Events follow, built as a property's are
 * (MA-445). Nothing on it is corrected in place. Its payment stages wait for a story that stores the schedule (MA-217
 * Q1 c). */
function buildingSections(h: StubHousehold, a: StubAsset) {
	const price = a.at_completion;
	const loan = h.debts.find((d) => linkedIds(d.linked).includes(a.id));
	const nouns = a.owners.map(([, pc]) => shareNoun(pc));
	const equal = a.owners.length > 1 && nouns.every((x) => x === nouns[0]) ? nouns[0] : undefined;
	const handover = handoverOf(a);
	const valued = a.valued ?? h.today;
	const due = a.valuation_due;
	const stats: Stat[] = [];
	if (loan) {
		const lender = loan.name.split(' · ')[1]?.replace(/ \(.+\)$/, '') ?? loan.name;
		const whose = `${lender}, ${loan.owners.length > 1 ? 'joint' : whoseWords(h, loan.owners)}`;
		stats.push(
			{
				id: 'loan',
				label: 'Loan on it',
				fig: fig(loan.balance, loan.ccy),
				note:
					loan.sanctioned !== undefined ? `${whose} · drawn of ${money(loan.sanctioned, loan.ccy)} sanctioned` : whose
			},
			{ id: 'equity', label: 'Equity', fig: fig(a.value - loan.balance, a.ccy), note: 'the valuation less the loan' }
		);
	}
	if (equal) {
		stats.push({
			id: 'half',
			label: `Each ${equal}`,
			fig: fig(a.value / a.owners.length, a.ccy),
			note: `of the valuation: ${listWords(a.owners.map(([id]) => `${h.member(id)?.name ?? id}’s`))}`
		});
	}
	stats.push({
		id: 'valued',
		label: 'Last valued',
		text: dayLabel(valued),
		note: due
			? due < h.today
				? `overdue since ${dayLabel(due)}`
				: `due again ${dayLabel(due)}`
			: a.estimate
				? `${adminName(h)}’s estimate`
				: 'the one valuation on record'
	});
	if (handover) stats.push({ id: 'handover', label: 'Handover', text: handover, note: handoverNote(a, h.today) });
	if (price !== undefined) {
		stats.push({
			id: 'price',
			label: 'At completion',
			fig: fig(price, a.ccy),
			note: 'the price with its charges; not its value'
		});
	}
	const chips: RecChip[] = [{ tone: 'neutral', icon: 'construction', text: 'Being built' }];
	if (handover) chips.push({ tone: 'neutral', icon: 'key-round', text: `Handover ${handover}` });
	if (a.estimate) chips.push({ tone: 'pause', icon: 'circle-question-mark', text: 'An estimate' });
	const note = [a.value_note, a.estimate_basis].find((x) => x !== undefined && x !== '');
	const events = propertyEvents(h, a); // MA-445: the property's Events, built the same way
	return {
		chips,
		valueNote: `valued ${dayLabel(valued, true)}`,
		sub: beingBuiltLine(a),
		...(note ? { line: note.endsWith('.') ? note : `${note}.` } : {}),
		sections: [
			single(),
			{ kind: 'stats', title: 'The flat', aside: 'as recorded', cols: 3, stats },
			{ kind: 'events', title: 'Events', aside: count(events.length, 'event'), rows: events },
			noFiles('A demand letter')
		] satisfies SheetSection[]
	};
}

/** How far off the handover is (MA-444): "expected, in about 2½ years" when `expected_possession` is a month
 * ("2029-06"), counted in whole months from today's month, in months under a year and to the nearest half year (a half
 * rounded up) past it; plain "expected" for any other text, or a month already here or gone. */
function handoverNote(a: StubAsset, today: string): string {
	const month = POSSESSION_MONTH.exec(a.expected_possession ?? '');
	if (!month) return 'expected';
	const months = (Number(month[1]) - Number(today.slice(0, 4))) * 12 + Number(month[2]) - Number(today.slice(5, 7));
	if (months <= 0) return 'expected';
	if (months < 12) return `expected, in about ${count(months, 'month')}`;
	const halves = Math.floor((months + 3) / 6);
	return `expected, in about ${String(Math.floor(halves / 2))}${halves % 2 ? '½' : ''} ${halves === 2 ? 'year' : 'years'}`;
}

/** The day of the valuation before a correction: the record's own, which a correction moves to today; today when the
 * record holds no valuation day. */
function valuedBefore(a: StubAsset, c: StubRecordCorrection | undefined, today: string): string {
	return (c ? (a.valued_was ?? a.valued) : a.valued) ?? today;
}

function gridFor(axis: Axis, ccy: StubAsset['ccy']): number[] {
	const step = ccy === 'INR' ? 2_500_000 : 100_000;
	const out: number[] = [];
	for (let v = Math.ceil(axis.min / step) * step; v <= axis.max; v += step) out.push(v);
	return out.slice(-2);
}

/* ---------- the rest: a pension, a cash account, a holding, a policy ---------- */

function holdingSections(h: StubHousehold, a: StubAsset, admin: boolean, behind: boolean) {
	const held = HOLDINGS[a.id];
	// MA-217 Q1 a: the record's own units and price first, as the seed stores them; the prices file's only where the
	// record holds none.
	const units = a.units ?? held?.units ?? 0;
	const price = a.price ?? a.nav ?? held?.price ?? 0;
	const stale = behind && (held?.listed ?? false);
	const c = last(h, a.id);
	const word = held?.word ?? 'shares';
	const where = a.account?.includes('GIA')
		? 'in the general investment account'
		: a.account?.includes('ISA')
			? 'in the ISA'
			: `in the ${a.account ?? 'account'}`;
	const stats: Stat[] = [
		{
			id: 'units',
			label: word === 'units' ? 'Units' : 'Shares',
			text: String(units),
			note: where,
			...edit(admin, {
				recordId: a.id,
				field: 'units',
				kind: 'shares',
				label: word === 'units' ? 'Units' : 'Shares',
				current: String(units),
				note: 'Save writes a correction with its audit row. The value follows at the same price.'
			})
		},
		{
			id: 'price',
			label: word === 'units' ? 'NAV' : 'Price',
			fig: exact(price, a.ccy),
			note: stale ? `the ${dayLabel(BEHIND_DAY)} close` : `the ${dayLabel(PRICE_DAY)} close`
		},
		{ id: 'whose', label: 'Whose', text: whoseWords(h, a.owners), note: a.owners.length > 1 ? 'shared' : 'all of it' }
	];
	const sections: SheetSection[] = [];
	if (stale) {
		sections.push({
			kind: 'callout',
			tone: 'warn',
			title: `${weekdayOf(PRICE_DAY)}’s price has not arrived`,
			text: `The value is the ${dayLabel(BEHIND_DAY)} close, the last one on record, and is labelled so wherever it shows. It moves on its own when the ${dayLabel(PRICE_DAY)} price comes; nothing here needs doing.`
		});
	}
	sections.push(
		single(),
		{
			kind: 'stats',
			title: 'The holding',
			aside: aside(admin, c !== undefined, `the ${word}`).replace('correct it', 'correct them'),
			cols: 3,
			stats,
			note: `The price comes from the market each day and the value is ${word} × price, so neither is edited: correct the ${word} and the value follows.`,
			noteIcon: 'square-function'
		},
		{
			kind: 'events',
			title: 'Events',
			aside: '1 event',
			rows: [
				{
					id: 'price',
					icon: 'chart-line',
					title: `Priced · ${stale ? dayLabel(BEHIND_DAY, true) : dayLabel(PRICE_DAY, true)} close`,
					note: `${String(units)} ${word} × ${formatMoney(price.toFixed(2), a.ccy)}`,
					fig: fig(valueOf(a, behind), a.ccy)
				}
			]
		},
		noFiles('A statement')
	);
	return {
		line: stale
			? `${String(units)} ${word} ${where}, valued at the last price MyPaisa has.`
			: `${String(units)} ${word} × ${formatMoney(price.toFixed(2), a.ccy)}, the ${word === 'units' ? 'NAV' : 'price'} at the ${dayLabel(PRICE_DAY)} close.`,
		secret: String(units),
		chips: stale
			? [liquidChip(a), { tone: 'pause', icon: 'clock', text: 'Price a close behind' } as RecChip]
			: [liquidChip(a)],
		...(stale ? { valueNote: `at the ${dayLabel(BEHIND_DAY)} close` } : {}),
		sections
	};
}

/** A pension (2c): its dated valuations, the line joining the first and the newest at their XIRR when there are two or
 * more (Q4 b: those between show in Events only), and a figure with no date listed and left out (Q1 b). */
function pensionSections(h: StubHousehold, a: StubAsset, head: DisplayCurrency, admin: boolean, g: Growth) {
	const owner = a.owners[0]?.[0] ?? '';
	const member = h.members.find((m) => m.id === owner) as { born?: number; name: string } | undefined;
	const year = member?.born !== undefined && a.unlocks_at !== undefined ? member.born + a.unlocks_at : undefined;
	const valued = a.valued ?? h.today;
	const dated: Valuation[] =
		g.valuations.length > 0
			? g.valuations
			: [{ day: figureDay(h, a), amount: a.value, note: a.value_note ?? 'a valuation' }];
	const n = dated.length;
	const sections: SheetSection[] = [n >= 2 ? { kind: 'chart', chart: valuationsChart(a, g, dated) } : single()];
	const beside = (v: number) => besideFig(v, a.ccy, head, h.rates);
	const rows: DatedRow[] = [...dated].reverse().map((v) => {
		const sub = beside(v.amount);
		return {
			id: `valued-${v.day}`,
			icon: 'calendar-check',
			title: `Valuation · ${dayLabel(v.day, true)}`,
			note: n === 1 ? 'the value on record' : v.note,
			fig: fig(v.amount, a.ccy),
			...(sub ? { sub } : {})
		};
	});
	if (g.undated) {
		const sub = beside(g.undated.amount);
		rows.push({
			id: 'undated',
			icon: 'file-question-mark',
			title: 'A figure with no date',
			note: `${g.undated.note}; XIRR leaves it out`,
			fig: fig(g.undated.amount, a.ccy),
			...(sub ? { sub } : {})
		});
	}
	sections.push(
		{
			kind: 'stats',
			title: 'The pension',
			aside: aside(admin, last(h, a.id) !== undefined, 'the value'),
			cols: 3,
			stats: [
				{
					id: 'unlocks',
					label: 'Unlocks',
					text: `At ${String(a.unlocks_at ?? '')}`,
					note: year
						? `in ${String(year)}, when ${member?.name ?? ''} is ${String(a.unlocks_at)}`
						: 'at the age the scheme sets'
				},
				{
					id: 'valued',
					label: 'Last valued',
					text: dayLabel(valued),
					note:
						n === 1
							? 'the one valuation on record'
							: n === 2
								? 'the newer of 2 dated valuations'
								: `the newest of ${String(n)} dated valuations`
				},
				{ id: 'whose', label: 'Whose', text: whoseWords(h, a.owners), note: 'all of it' }
			],
			note: 'A pension counts as locked until the age it unlocks.',
			noteIcon: 'info'
		},
		{
			kind: 'events',
			title: 'Events',
			aside: rows.length === 1 ? '1 event' : `${String(rows.length)} on record`,
			rows
		},
		noFiles('A pension statement')
	);
	return {
		chips: [liquidChip(a)],
		valueNote: `valued ${dayLabel(valued)}`,
		sub: `Locked until ${String(a.unlocks_at ?? '')} · valued ${dayLabel(valued)}`,
		sections
	};
}

/** The line through a pension's dated valuations (2c): the first grown each month at the XIRR they solve to, up to the
 * newest, a dot at each valuation; without a rate, the valuations joined as they are. */
function valuationsChart(a: StubAsset, g: Growth, dated: readonly Valuation[]): LineChart {
	const first = dated[0] ?? { day: '', amount: 0, note: '' };
	const newest = dated.at(-1) ?? first;
	const amounts = dated.map((v) => v.amount);
	const axis: Axis = {
		from: first.day,
		to: newest.day,
		min: Math.min(...amounts) * 0.6,
		max: Math.max(...amounts) * 1.18
	};
	const r = g.method === 'valuation_xirr' ? g.rate : undefined;
	const series: [string, number][] = [];
	if (r === undefined) for (const v of dated) series.push([v.day, v.amount]);
	else {
		const months = monthsFrom(first.day, newest.day);
		const dom = String(Math.min(Number(first.day.slice(8, 10)), 28)).padStart(2, '0');
		series.push([first.day, first.amount]);
		for (let m = 1; m < months; m++) {
			const t = `${addMonths(first.day.slice(0, 7), m)}-${dom}`;
			series.push([t, first.amount * Math.pow(1 + r, daysBetween(first.day, t) / 365.25)]);
		}
		series.push([newest.day, newest.amount]);
	}
	// The scale's step: 1, 2 or 5 of a power of ten, about half the span; its lines inside the axis.
	const half = (axis.max - axis.min) / 2;
	let mag = 1;
	while (mag * 10 <= half) mag *= 10;
	const step = ([5, 2, 1].find((k) => k * mag <= half) ?? 1) * mag;
	const ticks: number[] = [];
	for (let v = Math.ceil(axis.min / step) * step; v <= axis.max; v += step) ticks.push(v);
	const years: (readonly [string, string])[] = [];
	for (let y = Number(first.day.slice(0, 4)) + 1; y <= Number(newest.day.slice(0, 4)); y++) {
		const jan = `${String(y)}-01-01`;
		if (jan > first.day && jan < newest.day) years.push([jan, String(y)]);
	}
	const word = numberWord(dated.length);
	const joined = r === undefined ? '' : `, joined at ${rateShown(g)} a year`;
	return {
		kind: 'line',
		value: points(axis, series),
		ys: yTicks(axis, ticks, a.ccy),
		xs: xTicks(axis, [
			[first.day, `${dayParts(first.day).month} ${first.day.slice(0, 4)}`],
			...years,
			[newest.day, `${dayParts(newest.day).month} ${newest.day.slice(0, 4)}`]
		]),
		dots: dated.map((v) => dot(axis, v.day, v.amount, fig(v.amount, a.ccy))),
		legend: [{ key: 'line', text: `The ${word} dated valuations${joined}` }],
		aria: `The ${word} dated valuations from ${dayLabel(first.day, true)} to ${dayLabel(newest.day, true)}${joined}`
	};
}

function cashSections(h: StubHousehold, a: StubAsset, admin: boolean) {
	const added = h.addedAt(a.id);
	const stats: Stat[] = [
		{ id: 'access', label: 'Access', text: a.kind === 'cash' ? 'A pot' : 'Instant', note: 'liquid now' },
		{ id: 'whose', label: 'Whose', text: whoseWords(h, a.owners), note: a.owners.length > 1 ? 'shared' : 'all of it' }
	];
	if (added)
		stats.push({ id: 'added', label: 'Added', text: dayLabel(h.today), note: `in the chat, at ${clock(added)}` });
	const by = h.member(a.owners[0]?.[0] ?? '')?.name ?? '';
	const events: DatedRow[] = added
		? [
				{
					id: 'added',
					icon: 'circle-plus',
					title: `Added · ${dayLabel(h.today)}, ${clock(added)}`,
					note: `${by}, in the chat · confirmed, audit row written`,
					chip: { tone: 'add', text: 'New' },
					fig: fig(a.value, a.ccy)
				}
			]
		: [
				{
					id: 'balance',
					icon: 'wallet',
					title: 'Balance on record',
					note: 'the figure the records hold',
					fig: fig(a.value, a.ccy)
				}
			];
	return {
		chips: added
			? [liquidChip(a), { tone: 'add', icon: 'check', text: `Added today, ${clock(added)}` } as RecChip]
			: [liquidChip(a)],
		valueNote: added ? 'as said in the chat today' : 'as recorded',
		sections: [
			single(),
			{
				kind: 'stats',
				title: 'The account',
				aside: aside(admin, last(h, a.id) !== undefined, 'the balance'),
				cols: 3,
				stats
			},
			{
				kind: 'events',
				title: 'Events',
				aside: count(events.length, 'event'),
				rows: events,
				...(added ? { link: 'Open in Audit' } : {})
			},
			noFiles('A statement')
		] satisfies SheetSection[]
	};
}

function otherSections(h: StubHousehold, a: StubAsset, head: DisplayCurrency) {
	const stats: Stat[] = [];
	const atMaturity = atMaturityOf(a);
	if (atMaturity !== undefined) {
		const beside = besideFig(atMaturity, a.ccy, head, h.rates);
		stats.push({
			id: 'at',
			label: 'At maturity',
			fig: fig(atMaturity, a.ccy),
			note: beside ? `${formatMoney(beside.amount, head, { whole: true })} at today’s rate` : 'the engine’s'
		});
	}
	if (a.sum_assured !== undefined)
		stats.push({ id: 'assured', label: 'Sum assured', fig: fig(a.sum_assured, a.ccy), note: 'paid at maturity' });
	if (a.premium_year !== undefined)
		stats.push({
			id: 'premium',
			label: 'Premium',
			fig: fig(a.premium_year, a.ccy, undefined, ' a year'),
			note: a.premium_due ? `next ${dayLabel(a.premium_due, true)}` : 'each year'
		});
	if (a.rate !== undefined)
		stats.push({
			id: 'rate',
			label: 'Rate',
			text: rate(a.rate),
			note: a.credited ? `a year, credited each ${shortDay(a.credited)}` : 'a year'
		});
	if (a.matures)
		stats.push({
			id: 'matures',
			label: 'Matures',
			text: dayLabel(a.matures, true),
			note:
				a.matures < h.today
					? 'matured'
					: maturesOf(a, h.today) === 'year'
						? 'within the year'
						: 'MyPaisa asks on the day'
		});
	if (a.value_note) stats.push({ id: 'value', label: 'Value', fig: fig(a.value, a.ccy), note: a.value_note });
	stats.push({
		id: 'whose',
		label: 'Whose',
		text: whoseWords(h, a.owners),
		note: a.owners.length > 1 ? 'shared' : 'all of it'
	});
	const sections: SheetSection[] = [
		single(),
		{ kind: 'stats', title: 'The record', aside: 'as recorded', cols: 3, stats }
	];
	if (a.matures && a.on_maturity === 'ask') {
		sections.push({
			kind: 'callout',
			tone: 'ask',
			title: 'Still to be asked',
			text: `Renew it, or pay it out: nothing is decided yet. MyPaisa asks ${h.member(a.owners[0]?.[0] ?? '')?.name ?? 'an admin'} on the day, ${dayLabel(a.matures, true)}.`
		});
	}
	sections.push(noFiles('A statement'));
	return { chips: [liquidChip(a)], sections };
}

/** An asset's value as an admin corrects it in place (MA-217, MA-201): a property's (not one being built), a pension's or cash's, typed in
 * the record's own currency; a priced holding's value follows its units, so it has none. Nothing for a member who is
 * not an admin. */
export function valueEditOf(h: StubHousehold, a: StubAsset, note = SAVE_NOTE): RecordEdit | undefined {
	// A flat being built is worth what is paid towards it, stage by stage: nothing to correct (MA-380).
	if (!isAdmin(h) || a.kind === 'property_under_construction' || !['property', 'pensions', 'cash'].includes(kindOf(a)))
		return undefined;
	return {
		recordId: a.id,
		field: 'value',
		kind: 'amount',
		label: `Value of ${nameOf(a)}`,
		current: String(a.value),
		lead: a.ccy === 'INR' ? '₹' : a.ccy === 'GBP' ? '£' : a.ccy === 'USD' ? '$' : '€',
		currency: a.ccy,
		note,
		...(a.valued ? { sub: `Valued ${dayLabel(a.valued, true)}` } : {})
	};
}

/** What the last correction to this asset says once kept, for Home's rows (MA-201). */
export function assetSaved(h: StubHousehold, id: string): Saved | undefined {
	const a = h.assets.find((x) => x.id === id) ?? h.staleAssets.find((x) => x.id === id);
	const c = last(h, id);
	return a && c ? savedText(h, a, c) : undefined;
}

/** The sheet of the asset at this address, or a sheet that says no record is there. */
export function buildAssetSheet(h: StubHousehold, id: string, head: DisplayCurrency, behind = false): RecordSheet {
	const a = h.assets.find((x) => x.id === id) ?? h.staleAssets.find((x) => x.id === id);
	const admin = isAdmin(h);
	if (!a) {
		return {
			id,
			kind: 'asset',
			missing: true,
			over: '',
			title: 'Not found',
			// MA-217 Q3: never "Illustrative figures" on Assets, the missing sheet included.
			sub: '',
			value: fig(0, head),
			chips: [],
			sections: [],
			admin,
			ask: '',
			update: ''
		};
	}
	const over = `${kindWord(a.kind)} · ${COUNTRY_WORD[a.country]} · ${whoseWords(h, a.owners)}`;
	const name = nameOf(a);
	const c = last(h, a.id);
	const g = growthOf(h, a);
	const xirr = xirrChip(h, a, g);
	let built: {
		chips: RecChip[];
		sections: SheetSection[];
		line?: string;
		secret?: string;
		valueNote?: string;
		sub?: string;
		/** The head's figure, when it is not the record's value (an MIS: its principal), and its pencil. */
		value?: number;
		valueEdit?: RecordEdit;
	};
	if (a.sip) built = fundSections(h, a, head, g);
	else if (a.kind === 'fixed_deposit' && a.compounding !== undefined) built = depositSections(h, a, head, admin);
	else if (a.kind === 'mis') built = misSections(h, a, head, admin);
	else if (a.kind === 'property') built = propertySections(h, a, admin);
	else if (a.kind === 'property_under_construction') built = buildingSections(h, a);
	else if (a.unlocks_at !== undefined) built = pensionSections(h, a, head, admin, g);
	else if (['cash', 'savings_account', 'current_account'].includes(a.kind)) built = cashSections(h, a, admin);
	else if (HOLDINGS[a.id] || a.units !== undefined) built = holdingSections(h, a, admin, behind);
	else built = otherSections(h, a, head);

	const value = built.value ?? valueOf(a, behind);
	const beside = besideFig(value, a.ccy, head, h.rates);
	const valueEdit = built.valueEdit ?? valueEditOf(h, a);
	const sub =
		built.sub ??
		LONG[a.id]?.sub ??
		[built.chips[0]?.text, a.account ?? COUNTRY_WORD[a.country]].filter(Boolean).join(' · ');
	let line = built.line;
	if (a.sip && a.units !== undefined && a.nav !== undefined) {
		// S15: the close of the record's figure day, the day its value is at.
		line = `${grouped(a.units)} units × ${formatMoney(a.nav.toFixed(2), a.ccy)}, the NAV at the ${dayLabel(figureDay(h, a))} close.`;
	}
	const secret = a.sip && a.units !== undefined ? grouped(a.units) : built.secret;
	// A correction shows where its figure is: the head's (the value, or an MIS's principal), else the section that holds
	// its pencil, else the first titled block of figures.
	const atHead = c?.field === (built.valueEdit?.field ?? (a.kind === 'mis' ? 'principal' : 'value'));
	const holds = (s: SheetSection) =>
		(s.kind === 'stats' || s.kind === 'payout' || s.kind === 'payouts') &&
		s.stats.some((x) => x.edit?.field === c?.field);
	const pencilAt = built.sections.findIndex(holds);
	const savedSection =
		c && !atHead
			? pencilAt >= 0
				? pencilAt
				: built.sections.findIndex((s) => s.kind === 'stats' && s.title !== undefined)
			: -1;
	return {
		id: a.id,
		kind: 'asset',
		over,
		title: name,
		sub,
		value: fig(value, a.ccy),
		...(beside ? { alt: beside } : {}),
		...(built.valueNote ? { valueNote: built.valueNote } : {}),
		...(valueEdit ? { valueEdit } : {}),
		...(line ? { line } : {}),
		...(secret ? { secret } : {}),
		chips: built.chips,
		...(xirr ? { xirr } : {}),
		...(c
			? {
					saved:
						atHead || c.field === 'value'
							? { ...savedText(h, a, c), at: 'value' as const }
							: { ...savedText(h, a, c), at: 'section' as const, section: savedSection }
				}
			: {}),
		// MA-452: the key details just above Files, or last on a sheet with none.
		sections: beforeFiles(built.sections, keyDetails(a, 'asset', admin)),
		admin,
		...(admin ? {} : { lock: lockLine(h) }),
		ask: `Ask about ${name}`,
		update: `Update ${name}`
	};
}
