/** One asset's sheet from the stub household (MA-217; board Web v4 · Assets and debts 1a, One asset, A deposit,
 * Correcting a value and The other records): its value and the line it draws, its figures with the ones an admin may
 * correct, XIRR with its working, its events and its files. Every figure is the figure set's or worked out from it here,
 * as the engine would (`loans.ts`); the words are the board's. The api's record read replaces this. */
import { formatMoney } from '#lib/formatting/money.ts';
import { auditLine } from '#lib/wealth/edit.ts';
import type { DisplayCurrency } from '#lib/wealth/overview.ts';
import type { Saved } from '#lib/wealth/projection.ts';
import type {
	DatedRow,
	LineChart,
	RecChip,
	RecordEdit,
	RecordSheet,
	SheetSection,
	Stat,
	Working
} from '#lib/wealth/records.ts';
import { atMaturityOf, clock, maturesOf, shareNoun, valueOf, weekdayOf, whoseSplit, xirrOf } from './assets.ts';
import { daysBetween, dot, points, xTicks, yTicks, type Axis } from './charts.ts';
import { dayLabel, dayParts, shortDay } from './dates.ts';
import { kindOf } from './home-charts.ts';
import { linkedIds, type StubAsset, type StubHousehold, type StubRecordCorrection } from './household.ts';
import { addMonths, depositValue, monthsFrom, quarters, xirr } from './loans.ts';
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

const rate = (r: number) => `${String(Number((r * 100).toFixed(2)))}%`;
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

/* ---------- a mutual fund on a SIP: its value grown at its XIRR, and the working ---------- */

/** A fund's SIPs and the day its value is at. MA-380: the dated flows its growth's XIRR was worked out from, from its
 * first SIP to the day of the value on record; without them, the SIPs up to this month and the price day. */
function sipFlows(a: StubAsset, today: string) {
	const [amount = 0, day = 1] = a.sip ?? [];
	const n = Math.round((a.invested ?? 0) / amount);
	const g = a.growth?.method === 'xirr' ? a.growth : undefined;
	const first = g?.from ?? `${addMonths(today.slice(0, 7), -(n - 1))}-${String(day).padStart(2, '0')}`;
	const days = Array.from({ length: n }, (_, i) => `${addMonths(first.slice(0, 7), i)}-${first.slice(8, 10)}`);
	return { amount, day, n, days, valued: g?.to ?? PRICE_DAY };
}

function fundSections(
	h: StubHousehold,
	a: StubAsset,
	head: DisplayCurrency
): { sections: SheetSection[]; chips: RecChip[] } {
	const { amount, day, n, days, valued } = sipFlows(a, h.today);
	const flows = [...days.map((d) => ({ day: d, amount: -amount })), { day: valued, amount: a.value }];
	const solved = xirr(flows);
	// The rate shown is the record's growth's (MA-380); the working solves the same flows to it.
	const r = xirrOf(a) ?? solved.rate;
	const first = days[0] ?? h.today;
	const axis: Axis = { from: first, to: valued, min: 0, max: 600_000 };
	const months = monthsFrom(first, valued);
	const valueAt = (t: string) =>
		days.filter((d) => d <= t).reduce((s, d) => s + amount * Math.pow(1 + r, daysBetween(d, t) / 365.25), 0);
	const series: [string, number][] = [];
	const paid: [string, number][] = [];
	for (let m = 0; m <= months; m++) {
		const t = m === months ? valued : `${addMonths(first.slice(0, 7), m)}-${first.slice(8, 10)}`;
		series.push([t, valueAt(t)]);
		paid.push([t, days.filter((d) => d <= t).length * amount]);
	}
	const end = dayParts(valued);
	const startYear = Number(first.slice(0, 4));
	const chart: LineChart = {
		kind: 'line',
		value: points(axis, series),
		dashed: points(axis, paid),
		ys: yTicks(axis, [200_000, 400_000, 600_000], a.ccy),
		xs: xTicks(axis, [
			[first, `${dayParts(first).month} ${String(startYear)}`],
			...[1, 2, 3].map((k) => [`${String(startYear + k)}-01-01`, String(startYear + k)] as const),
			[valued, end.month]
		]),
		dots: [{ ...dot(axis, valued, a.value, fig(a.value, a.ccy)) }],
		legend: [
			{ key: 'line', text: 'Value, each SIP grown at its XIRR' },
			{ key: 'dash', text: `Paid in, ${money(amount, a.ccy)} a month` }
		],
		aria: `The value from ${dayLabel(first, true)} to ${dayLabel(valued, true)}, each SIP grown at its XIRR, above what was paid in`
	};
	const invested = a.invested ?? 0;
	const gain = a.value - invested;
	const shown = Number((r * 100).toFixed(1));
	const stats: Stat[] = [
		{
			id: 'paid',
			label: 'Paid in',
			fig: fig(invested, a.ccy),
			note: `${String(n)} SIPs since ${dayParts(first).month} ${String(startYear)}`
		},
		{
			id: 'gain',
			label: 'Gain',
			fig: fig(gain, a.ccy, '▲ '),
			up: true,
			note: `▲ ${((gain / invested) * 100).toFixed(1)}% on what went in`
		},
		{ id: 'xirr', label: 'XIRR', text: `${String(shown)}%`, note: 'a year, the engine’s' }
	];
	const beside = besideFig(a.value, a.ccy, head, h.rates);
	const paidBeside = besideFig(invested, a.ccy, head, h.rates);
	if (beside && paidBeside) {
		stats.push({
			id: 'head',
			label: `In ${head === 'GBP' ? 'pounds' : head === 'USD' ? 'dollars' : head === 'EUR' ? 'euros' : 'rupees'}`,
			fig: beside,
			note: `paid in ${formatMoney(paidBeside.amount, head, { whole: true })}`
		});
	}
	const years = (d: string) => (daysBetween(first, d) / 365.25).toFixed(2);
	const steps = solved.steps
		.map((s) => `${String(Number((s * 100).toFixed(3)))}%`)
		.filter((s, i, all) => i === 0 || s !== all[i - 1]);
	const sip = (d: string): Working['rows'][number] => ({
		label: `${dayLabel(d, true)} · SIP`,
		fig: fig(amount, a.ccy, '−'),
		years: years(d)
	});
	const working: Working = {
		label: `XIRR ${String(shown)}% a year: show the working`,
		open: `XIRR ${String(shown)}% a year: hide the working`,
		intro:
			'Every rupee in and out, dated, with today’s value as the last flow. The engine finds the yearly rate at which they net to nothing.',
		rows: [
			sip(days[0] ?? first),
			sip(days[1] ?? first),
			{
				label: `${String(n - 4)} more SIPs, one on each ${String(day)}th`,
				fig: fig(amount * (n - 4), a.ccy, '−'),
				years: '…'
			},
			sip(days[n - 2] ?? first),
			sip(days[n - 1] ?? first),
			{
				label: `${dayLabel(valued, true)} · value at the close`,
				fig: fig(a.value, a.ccy, '+'),
				years: years(valued),
				strong: true
			}
		],
		solve: [
			'solve  Σ flow ÷ (1 + r)^years = 0',
			`newton ${steps.join(' → ')}`,
			`check  at r = ${steps.at(-1) ?? ''} the ${String(flows.length)} flows net to ₹0`,
			`shown  ${String(shown)}% a year`
		],
		note: 'Years count 365.25 days. Newton’s method, with bisection if it ever strays; the same code checks every fixture against a spreadsheet’s XIRR. Claude only puts it into words.'
	};
	const next = `${addMonths(h.today.slice(0, 7), h.today.slice(8, 10) > String(day).padStart(2, '0') ? 1 : 0)}-${String(day).padStart(2, '0')}`;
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
		},
		{
			id: 'sip-1',
			icon: 'calendar-check',
			title: `SIP · ${dayLabel(days[n - 1] ?? first, true)}`,
			note: `went through, ${adminName(h)} said so`,
			fig: fig(amount, a.ccy, '−')
		},
		{
			id: 'sip-2',
			icon: 'calendar-check',
			title: `SIP · ${dayLabel(days[n - 2] ?? first, true)}`,
			note: 'went through',
			fig: fig(amount, a.ccy, '−')
		},
		{
			id: 'first',
			icon: 'flag',
			title: `First SIP · ${dayLabel(first, true)}`,
			note: `${String(n)} in all, ${money(amount, a.ccy)} each`,
			fig: fig(amount, a.ccy, '−')
		}
	];
	return {
		chips: [
			liquidChip(a),
			{
				tone: 'neutral',
				icon: 'repeat',
				text: `SIP ${money(amount, a.ccy)} on the ${String(day)}th`,
				hidden: `SIP on the ${String(day)}th`
			}
		],
		sections: [
			{ kind: 'chart', chart },
			{ kind: 'stats', cols: stats.length === 4 ? 4 : 3, stats },
			{ kind: 'working', working },
			{
				kind: 'events',
				title: 'Events',
				aside: `${String(n)} SIPs so far`,
				rows: events,
				link: `All ${String(n)} in Activity`
			},
			{
				kind: 'files',
				aside: '1 file',
				rows: [
					{
						name: `CAMS statement, ${dayParts(addMonths(h.today.slice(0, 7), -1)).month} ${h.today.slice(0, 4)}.pdf`,
						note: 'PDF · the folio’s units and NAV'
					}
				]
			}
		]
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
			}
		] satisfies SheetSection[],
		atMaturity,
		now
	};
}

/* ---------- a property: its valuations as steps, what it is worth to each owner ---------- */

function propertySections(h: StubHousehold, a: StubAsset, admin: boolean) {
	const [boughtOn = h.today, boughtFor = a.value] = a.bought ?? [];
	const valueCorrection = [...h.recordCorrections].reverse().find((c) => c.recordId === a.id && c.field === 'value');
	const valued = a.valued ?? h.today;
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
	const mortgage = h.debts.find((d) => linkedIds(d.linked).includes(a.id) || (a.id === 'home' && d.id === 'mortgage'));
	const owed = mortgage ? mortgage.balance : 0;
	const gain = a.value - boughtFor;
	// Each owner's equal share, where the owners hold it equally (MA-380: a half, a third), named from their percentages.
	const nouns = a.owners.map(([, pc]) => shareNoun(pc));
	const equal = a.owners.length > 1 && nouns.every((x) => x === nouns[0]) ? nouns[0] : undefined;
	const c = last(h, a.id);
	const due = a.valuation_due;
	const ccySym = a.ccy === 'INR' ? '₹' : '£';
	const stats: Stat[] = [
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
			note: `${gain >= 0 ? '▲' : '▼'} ${((Math.abs(gain) / boughtFor) * 100).toFixed(1)}% on the price`
		},
		{
			id: 'mortgage',
			label: a.ccy === 'INR' ? 'Loan on it' : 'Mortgage on it',
			fig: fig(owed, a.ccy),
			note: mortgage
				? `${mortgage.name.split(' · ')[1]?.replace(/ \(.+\)$/, '') ?? mortgage.name}, ${mortgage.owners.length > 1 ? 'joint' : whoseWords(h, mortgage.owners)}`
				: 'none on record'
		},
		{ id: 'equity', label: 'Equity', fig: fig(a.value - owed, a.ccy), note: 'value less the mortgage' }
	];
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
	const whoBought =
		a.owners.length > 1 ? whoseWords(h, a.owners).replace('’s', '') : (h.member(a.owners[0]?.[0] ?? '')?.name ?? '');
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
	if (due) {
		events.push({
			id: 'checkin',
			icon: 'bell',
			title: `Check-in · ${dayLabel(h.today)}, 09:00`,
			note: `Is ${money(before, a.ccy)} still about right? ${valueCorrection ? 'Answered by the correction' : 'Not answered yet'}`,
			text: valueCorrection ? 'answered' : 'open'
		});
	}
	events.push(
		{
			id: 'valued',
			icon: 'house',
			title: `Valuation · ${dayLabel(valuedBefore(a, valueCorrection, h.today), true)}`,
			note: `${adminName(h)}, in the chat`,
			fig: fig(before, a.ccy)
		},
		{
			id: 'bought',
			icon: 'flag',
			title: `Bought · ${dayLabel(boughtOn, true)}`,
			note: whoBought,
			fig: fig(boughtFor, a.ccy)
		}
	);
	const chips: RecChip[] = [{ tone: 'neutral', icon: 'lock', text: 'Locked' }];
	if (valueCorrection) chips.push({ tone: 'add', icon: 'calendar-check', text: 'Valuation check-in answered' });
	else if (due)
		chips.push(
			due < h.today
				? { tone: 'pause', icon: 'clock', text: `Valuation overdue since ${shortDay(due)}` }
				: { tone: 'pause', icon: 'clock', text: `Valuation due ${dayLabel(due)}` }
		);
	const startY = Number(boughtOn.slice(0, 4));
	const mid = String(Math.round((startY + Number(h.today.slice(0, 4))) / 2));
	const chart: LineChart = {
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
	return {
		chips,
		valueNote: valueCorrection ? `your estimate, ${dayLabel(h.today)}` : `valued ${dayLabel(valued)}`,
		sub: valueCorrection ? `Locked · your estimate, ${dayLabel(h.today)}` : `Locked · valued ${dayLabel(valued)}`,
		sections: [
			{ kind: 'chart', chart },
			{ kind: 'stats', title: 'The property', aside: aside(admin, c !== undefined), cols: 3, stats },
			{ kind: 'events', title: 'Events', aside: count(events.length, 'event'), rows: events }
		] satisfies SheetSection[]
	};
}

/* ---------- a flat being built: what is paid so far against its price, and its payment stages ---------- */

/** A property under construction (MA-380, following the property's sheet): its value is what is paid towards the price
 * so far, its stages from the payment schedule the records hold, each paid by its year or still to come, the loan drawn
 * against it, and what each owner's share is. Nothing on it is corrected in place: the stages are the builder's. */
function buildingSections(h: StubHousehold, a: StubAsset, head: DisplayCurrency) {
	const plan = h.figures.payment_schedules?.[a.id];
	const stages = plan?.stages ?? [];
	const year = Number(h.today.slice(0, 4));
	const paid = stages.filter((st) => st.year <= year);
	const ahead = stages.filter((st) => st.year > year);
	const price = a.at_completion ?? plan?.figures.total;
	const loan = h.debts.find((d) => linkedIds(d.linked).includes(a.id));
	const nouns = a.owners.map(([, pc]) => shareNoun(pc));
	const equal = a.owners.length > 1 && nouns.every((x) => x === nouns[0]) ? nouns[0] : undefined;
	const possession = a.expected_possession;
	const stats: Stat[] = [
		{
			id: 'paid',
			label: 'Paid so far',
			fig: fig(a.value, a.ccy),
			note: `${count(paid.length, 'stage')} of ${String(stages.length)}`
		}
	];
	if (price !== undefined) {
		const beside = besideFig(price, a.ccy, head, h.rates);
		stats.push(
			{
				id: 'price',
				label: 'At completion',
				fig: fig(price, a.ccy),
				note: beside
					? `${formatMoney(beside.amount, head, { whole: true })} at today’s rate`
					: 'the price with its charges'
			},
			{
				id: 'left',
				label: 'Still to pay',
				fig: fig(Math.max(0, price - a.value), a.ccy),
				note: possession ? `by possession, ${possession}` : 'by possession'
			}
		);
	}
	if (loan) {
		stats.push({
			id: 'loan',
			label: 'Loan on it',
			fig: fig(loan.balance, loan.ccy),
			note:
				loan.sanctioned !== undefined
					? `drawn of ${money(loan.sanctioned, loan.ccy)} sanctioned`
					: `${nameOf(loan)}, ${loan.owners.length > 1 ? 'joint' : whoseWords(h, loan.owners)}`
		});
	}
	if (equal) {
		stats.push({
			id: 'half',
			label: `Each ${equal}`,
			fig: fig(a.value / a.owners.length, a.ccy),
			note: listWords(a.owners.map(([id]) => `${h.member(id)?.name ?? id}’s`))
		});
	}
	const next = ahead[0];
	const rows: DatedRow[] = stages.map((st, i) => {
		const due = st.year > year;
		return {
			id: `stage-${String(i + 1)}`,
			icon: due ? 'calendar-clock' : 'calendar-check',
			title: `${st.stage} · ${String(st.year)}`,
			note: `${String(st.pct)}% of the price${st.pre_emi !== undefined ? ` · then a pre-EMI of ${money(st.pre_emi, a.ccy)} a month` : ''}`,
			...(st === next ? { chip: { tone: 'info' as const, text: 'Next' } } : {}),
			fig: fig(st.amount, a.ccy)
		};
	});
	const chips: RecChip[] = [{ tone: 'neutral', icon: 'lock', text: 'Locked' }];
	if (possession) chips.push({ tone: 'neutral', icon: 'calendar', text: `Possession ${possession}` });
	if (a.estimate) chips.push({ tone: 'pause', icon: 'circle-question-mark', text: 'An estimate' });
	const basis = a.estimate_basis ?? a.value_note;
	return {
		chips,
		valueNote: 'paid so far',
		sub: `Being built${possession ? ` · possession ${possession}` : ''}`,
		line: `${money(a.value, a.ccy)} paid towards ${price !== undefined ? money(price, a.ccy) : 'the price'} so far${basis ? `: ${basis}` : ''}.`,
		sections: [
			single(),
			{ kind: 'stats', title: 'The flat', aside: 'as recorded', cols: 3, stats },
			{
				kind: 'events',
				title: 'Payment schedule',
				aside: `${String(paid.length)} of ${count(stages.length, 'stage')} paid`,
				rows,
				...(next ? { foot: `Next stage: ${next.stage}, ${String(next.year)}.` } : {})
			},
			noFiles('A demand letter')
		] satisfies SheetSection[]
	};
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
	const units = a.units ?? held?.units ?? 0;
	const price = held?.price ?? a.price ?? a.nav ?? 0;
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

function pensionSections(h: StubHousehold, a: StubAsset, admin: boolean) {
	const owner = a.owners[0]?.[0] ?? '';
	const member = h.members.find((m) => m.id === owner) as { born?: number; name: string } | undefined;
	const year = member?.born !== undefined && a.unlocks_at !== undefined ? member.born + a.unlocks_at : undefined;
	const valued = a.valued ?? h.today;
	return {
		chips: [liquidChip(a)],
		valueNote: `valued ${dayLabel(valued)}`,
		sub: `Locked until ${String(a.unlocks_at ?? '')} · valued ${dayLabel(valued)}`,
		sections: [
			single(),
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
					{ id: 'valued', label: 'Last valued', text: dayLabel(valued), note: 'the one valuation on record' },
					{ id: 'whose', label: 'Whose', text: whoseWords(h, a.owners), note: 'all of it' }
				],
				note: 'XIRR needs dated contributions, and none are on record for this pension, so no return is shown. A pension counts as locked until the age it unlocks.',
				noteIcon: 'info'
			},
			{
				kind: 'events',
				title: 'Events',
				aside: '1 event',
				rows: [
					{
						id: 'valued',
						icon: 'calendar-check',
						title: `Valuation · ${dayLabel(valued, true)}`,
						note: 'the value on record',
						fig: fig(a.value, a.ccy)
					}
				]
			},
			noFiles('A pension statement')
		] satisfies SheetSection[]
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
	if (typeof a.xirr !== 'number' && a.xirr_note)
		stats.push({ id: 'xirr', label: 'XIRR', text: 'Not yet', note: a.xirr_note });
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
			sub: 'Illustrative figures',
			value: fig(0, head),
			chips: [],
			sections: [],
			admin,
			ask: '',
			update: ''
		};
	}
	const value = valueOf(a, behind);
	const beside = besideFig(value, a.ccy, head, h.rates);
	const over = `${kindWord(a.kind)} · ${COUNTRY_WORD[a.country]} · ${whoseWords(h, a.owners)}`;
	const name = nameOf(a);
	const c = last(h, a.id);
	const valueEdit = valueEditOf(h, a);
	let built: {
		chips: RecChip[];
		sections: SheetSection[];
		line?: string;
		secret?: string;
		valueNote?: string;
		sub?: string;
	};
	if (a.sip) built = fundSections(h, a, head);
	else if (a.kind === 'fixed_deposit' && a.compounding !== undefined) built = depositSections(h, a, head, admin);
	else if (a.kind === 'property') built = propertySections(h, a, admin);
	else if (a.kind === 'property_under_construction') built = buildingSections(h, a, head);
	else if (a.unlocks_at !== undefined) built = pensionSections(h, a, admin);
	else if (['cash', 'savings_account', 'current_account'].includes(a.kind)) built = cashSections(h, a, admin);
	else if (HOLDINGS[a.id] || a.units !== undefined) built = holdingSections(h, a, admin, behind);
	else built = otherSections(h, a, head);

	const sub =
		built.sub ??
		LONG[a.id]?.sub ??
		[built.chips[0]?.text, a.account ?? COUNTRY_WORD[a.country]].filter(Boolean).join(' · ');
	let line = built.line;
	if (a.sip && a.units !== undefined && a.nav !== undefined) {
		line = `${grouped(a.units)} units × ${formatMoney(a.nav.toFixed(2), a.ccy)}, the NAV at the ${dayLabel(PRICE_DAY)} close.`;
	}
	const secret = a.sip && a.units !== undefined ? grouped(a.units) : built.secret;
	const savedSection =
		c && c.field !== 'value' ? built.sections.findIndex((s) => s.kind === 'stats' && s.title !== undefined) : -1;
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
		...(c
			? {
					saved:
						c.field === 'value'
							? { ...savedText(h, a, c), at: 'value' as const }
							: { ...savedText(h, a, c), at: 'section' as const, section: savedSection }
				}
			: {}),
		sections: built.sections,
		admin,
		...(admin ? {} : { lock: lockLine(h) }),
		ask: `Ask about ${name}`,
		update: `Update ${name}`
	};
}
