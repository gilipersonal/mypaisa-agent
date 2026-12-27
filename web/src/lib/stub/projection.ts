/** The Projection's Net worth view from the stub household (board Web v4 · Projection, 1a the fan first): the fan of
 * the base run of household-v5's future plans (`base` in `future-plans-v5.json`, the records as the set holds them at
 * its clock, each run month by month by its own growth method), the milestones and plan items of the same set, and its
 * assumptions, one row per growth class and one for the UK pot, each with its source.
 *
 * Nothing here is an engine. Year 0 is Home's own net worth (`netWorth`, MA-365), so the two pages always agree; each
 * year after is the stored run, cut to the horizon; today's money and rupees are derived from it as board P3 derives
 * them (each year's figure over UK inflation from today, at the set's one rate, rupees rounded to the lakh). So when an
 * admin corrects an assumption or a plan item, the correction is kept with its audit line and the row shows it, but
 * **the fan does not move**: the stub cannot run the Projection again, and no new figure is made up for it. MA-219's
 * engine behind the same seam is what moves it. */
import { rateText } from '#lib/formatting/fx.ts';
import { currencySymbol, formatMoney, type Decimal } from '#lib/formatting/money.ts';
import { parseTyped } from '#lib/wealth/correct.ts';
import { auditLine, writtenFig as figWords } from '#lib/wealth/edit.ts';
import type { DisplayCurrency, Fig } from '#lib/wealth/overview.ts';
import type {
	Assumption,
	AssumptionGroup,
	EditSpec,
	Fan,
	FanMark,
	FanTick,
	Horizon,
	MarkShape,
	Milestone,
	MoneyBasis,
	PlanItem,
	Projection,
	ProjectionCorrection,
	Saved,
	Source
} from '#lib/wealth/projection.ts';
import { dayLabel, dayParts, shortDay } from './dates.ts';
import { netWorth } from './display.ts';
import type { Assumption as SetAssumption, FuturePlans } from './figures-v5.ts';
import type { RecordCurrency, StubCorrection, StubHousehold, StubMilestone, StubPlanItem } from './household.ts';
import { addedPlanItems, correctPlan, isPlanPart, movedSetItem, standingPlans, statusOf } from './plan-state.ts';
import { inCurrency, MONEY_WORDS } from './rates.ts';
import { deletedNames, deletedShift, lifted } from './deleted.ts';

const CHIPS = ['What if we buy a second flat?', 'What if the plan items fall away?', 'What moves the line most?'];
const FOOT =
	'Illustrative figures from household-v5. A projection, not a promise: the engine’s middle path is no more likely than the band around it.';
const FOLLOW = 'The Projection runs again with it.';
const MONTHS = [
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

/** Which years the axis names at each horizon, and which of them a narrow chart leaves out (board P8). */
export const AXIS: Record<Horizon, { at: number[]; minor: number[] }> = {
	5: { at: [0, 1, 2, 3, 4, 5], minor: [1, 2, 4] },
	10: { at: [0, 5, 10], minor: [] },
	20: { at: [0, 5, 10, 15, 20], minor: [5, 15] },
	30: { at: [0, 5, 10, 15, 20, 25, 30], minor: [5, 15, 25] }
};

/** How a milestone looks on the line and in the list, read from its own words: a dot where a loan ends or someone
 * retires, a tick for a maturity or a rate change. `key` names the few that may carry words on the line. */
interface Look {
	icon: string;
	shape: MarkShape;
	note?: string;
	label?: string;
	key?: 'hdfc' | 'mortgage' | 'retire';
}

function lookOf(m: StubMilestone): Look {
	const what = curly(m.what);
	if (/\bretires\b/.test(what)) {
		return { icon: 'tree-palm', shape: 'dot', label: what.replace(/ \(made up\)$/, ''), key: 'retire' };
	}
	if (what.endsWith('rate ends')) return { icon: 'percent', shape: 'tick', note: 'then a variable rate' };
	if (what.endsWith('paid off')) {
		if (/^Mortgage\b/.test(what)) return { icon: 'house', shape: 'dot', label: 'Mortgage paid off', key: 'mortgage' };
		if (/^Home loan · HDFC\b/.test(what))
			return { icon: 'house-plus', shape: 'dot', label: 'HDFC loan ends', key: 'hdfc' };
		if (/^Home loan\b/.test(what)) return { icon: 'house-plus', shape: 'dot' };
		if (/^Car\b/.test(what)) return { icon: 'car', shape: 'dot' };
		return { icon: 'landmark', shape: 'dot' };
	}
	if (/\b(?:LIC|ULIP)\b/.test(what)) return { icon: 'shield', shape: 'tick' };
	if (/\bmatures?$/.test(what)) return { icon: 'piggy-bank', shape: 'tick' };
	return { icon: 'calendar', shape: 'tick' };
}

/** The marks that carry their words on the line, as the board draws them: the HDFC loan's end at 20 years or less and
 * none in rupees, where the figures are wider; at 30, the mortgage's end and the first to retire. */
function labelled(looks: Look[], horizon: Horizon, currency: DisplayCurrency): Set<Look> {
	if (horizon === 30) {
		const firstRetire = looks.find((l) => l.key === 'retire');
		return new Set(looks.filter((l) => l.key === 'mortgage' || l === firstRetire));
	}
	return new Set(currency === 'INR' ? [] : looks.filter((l) => l.key === 'hdfc'));
}

/** A milestone's id: its day, and its place among the milestones of that day after the first ("2027-09-01-2"). */
function milestoneIds(milestones: readonly StubMilestone[]): string[] {
	const seen = new Map<string, number>();
	return milestones.map((m) => {
		const n = (seen.get(m.when) ?? 0) + 1;
		seen.set(m.when, n);
		return n === 1 ? m.when : `${m.when}-${String(n)}`;
	});
}

const PLAN_ICON: Record<string, string> = { extension: 'construction', bonus: 'gift', car2: 'car' };

/** A source, as the set words it, in the kinds the door draws: a contract, a history, or a prior. */
function sourceOf(a: SetAssumption): Source {
	const kind = /^Contract|projection$/i.test(a.source)
		? 'contract'
		: /^(?:History|Valuations)/.test(a.source)
			? 'history'
			: 'prior';
	return { kind, label: a.source };
}

/** The set's assumptions in their two groups: the growth classes, then the UK pot each month's surplus goes into. */
function assumptionGroups(set: FuturePlans): { title: string; rows: SetAssumption[] }[] {
	return [
		{ title: 'Growth, a year', rows: set.assumptions.filter((a) => a.id !== 'pot') },
		{ title: 'Each month’s surplus', rows: set.assumptions.filter((a) => a.id === 'pot') }
	];
}

const whole = (n: number): Decimal => String(Math.round(n));
const rate = (r: number) => `${String(Number((r * 100).toFixed(2)))}%`;
const curly = (text: string) => text.replace(/'/g, '’');
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const roundTo = (n: number, unit: number) => Math.round(n / unit) * unit;
const written = (amount: Decimal, currency: RecordCurrency) => formatMoney(amount, currency, { whole: true });

/** An amount the figure set writes out ("£347 a month") as a figure the door can format and mask. */
function writtenFig(text: string, pre?: string): Fig {
	const [, symbol = '£', digits = '0', post = ''] = /^([£₹])([\d,]+)(.*)$/.exec(text) ?? [];
	return {
		amount: digits.replace(/,/g, ''),
		currency: symbol === '₹' ? 'INR' : 'GBP',
		...(pre ? { pre } : {}),
		...(post ? { post } : {})
	};
}

/** Years from today to a day, or to the first of a month, as the board places a mark: each is its month and its days
 * over 365, so a milestone later in today's month still lies ahead. */
export function yearsTo(today: string, when: string): number {
	const [ty = 0, tm = 1, td = 1] = today.split('-').map(Number);
	const [y = 0, m = 1, d = 1] = when.split('-').map(Number);
	return y + (m - 1) / 12 + (d - 1) / 365 - (ty + (tm - 1) / 12 + (td - 1) / 365);
}

/** The top of the plot and its lines for a fan that peaks at `peak`: the peak at about nine tenths of the height, at
 * most four lines on round amounts, and room above the top line for its label. It gives the four scales the owner set
 * for the board on 25 Nov 2026 (£4.5m with £1m to £4m, £7m with £2m to £6m, ₹34 and ₹38 crore with ₹10 to ₹30 crore), and
 * the same rule for the horizons and money the board does not draw. */
export function fanScale(peak: number): { max: number; lines: number[] } {
	const room = peak / 0.9;
	let step = 0;
	for (let power = 10 ** Math.floor(Math.log10(room)) / 10; step === 0; power *= 10) {
		step = [1, 2, 5].map((n) => n * power).find((s) => Math.floor(room / s) <= 4) ?? 0;
	}
	const count = (max: number) => Math.ceil(max / step) - 1;
	const fitted = roundTo(room, step / 10);
	const max = Math.round(Math.max(fitted, count(fitted) * step + 0.4 * step));
	return { max, lines: Array.from({ length: count(max) }, (_, i) => Math.round((i + 1) * step)) };
}

/** A gridline's amount in a few words: "£1m", "₹10 crore", "$2m". */
export function lineLabel(amount: number, currency: DisplayCurrency): string {
	if (currency !== 'INR') return formatMoney(whole(amount), currency, { compact: true });
	const [size, unit] = amount >= 10_000_000 ? [10_000_000, 'crore'] : [100_000, 'lakh'];
	return `₹${String(Number((amount / size).toFixed(2)))} ${unit}`;
}

/** A year's figure in the money and currency asked for, `n` years on. Pounds of each year are the run's own. */
export function converter(
	h: StubHousehold,
	money: MoneyBasis,
	currency: DisplayCurrency
): (v: number, n: number) => number {
	const { UK = 0, India: IN = 0 } = h.plansSet.settings.inflation_keys;
	if (currency === 'GBP') return money === 'nominal' ? (v) => v : (v, n) => roundTo(v / (1 + UK) ** n, 1000);
	if (currency === 'INR') {
		// The engine drifts the rate by the inflation gap, so at today's prices the rupee figure is the pound figure at
		// today's rate (board P3); in the rupees of each year it carries India's inflation instead of the UK's.
		return money === 'today'
			? (v, n) => roundTo((v / (1 + UK) ** n) * h.fx, 100_000)
			: (v, n) => roundTo(v * h.fx * ((1 + IN) / (1 + UK)) ** n, 100_000);
	}
	// Dollars and euros (MA-213): at today's prices, as rupees are, the pound figure at today's rate. The figure set holds
	// no US or euro-area inflation, so in the money of each year the rate is held at today's, and the head says so.
	const at = (v: number) => inCurrency(v, 'GBP', currency, h.rates);
	return money === 'today' ? (v, n) => roundTo(at(v / (1 + UK) ** n), 1000) : (v) => roundTo(at(v), 1000);
}

function head(h: StubHousehold, years: Horizon, money: MoneyBasis, currency: DisplayCurrency): string {
	const run = `the engine’s run, ${h.plansSet.base.when}`;
	const year = h.today.slice(0, 4);
	const rate = `${rateText(currency, h.rates)} to the pound`;
	const ecb = `(ECB, ${dayLabel(h.rates.day)})`;
	const over = `Net worth over the next ${String(years)} years`;
	const words = MONEY_WORDS[currency].many;
	if (currency === 'GBP') {
		return money === 'nominal'
			? `${over}, in the pounds of each year · ${run}`
			: `${over}, in pounds at ${year} prices: today’s money · ${run}`;
	}
	if (money === 'today') return `In ${words} at ${year} prices: today’s money, at ${rate} ${ecb} · ${run}`;
	return currency === 'INR'
		? `${over}, in the rupees of each year, from ${rate} today ${ecb} · ${run}`
		: `${over}, in the ${words} of each year, at today’s ${rate} throughout ${ecb} · ${run}`;
}

function latest(h: StubHousehold, target: StubCorrection['target'], id: string): StubCorrection | undefined {
	return h.corrections.findLast((c) => c.target === target && c.id === id);
}

const nameOf = (h: StubHousehold, id: string) => h.member(id)?.name ?? id;

/** One figure an admin may correct, as it stands: what the door edits, and the words its audit row will carry. */
interface Standing {
	spec: EditSpec;
	was: string;
	wasAmount?: StubCorrection['wasAmount'];
	/** The audit line's record, field, before and after for a new value (MA-201's one wording). */
	audit: (value: string) => { record: string; field?: string; before: string; after: string };
}

function assumption(h: StubHousehold, row: SetAssumption): { view: Assumption; standing?: Standing } {
	const c = latest(h, 'assumption', row.id);
	const source = sourceOf(row);
	// A class with no one rate (each deposit and policy at its own contract) is said in words and not corrected here.
	if (row.rate === null && !c) {
		return { view: { id: row.id, name: row.name, value: 'Each its own', source, why: curly(row.why) } };
	}
	const value = c ? `${c.value}%` : rate(row.rate ?? 0);
	const own = lowerFirst(source.label);
	const origin = c ? `set by ${nameOf(h, c.by)}` : own;
	const spec: EditSpec = {
		target: 'assumption',
		id: row.id,
		kind: 'rate',
		title: row.name,
		field: `A year · now ${value}, ${origin}`,
		unit: '%',
		current: value.slice(0, -1),
		before: { text: value }
	};
	return {
		view: {
			id: row.id,
			name: row.name,
			value,
			source: c ? { kind: 'member', label: `Set by ${nameOf(h, c.by)}` } : source,
			why: c ? c.was : curly(row.why)
		},
		standing: {
			spec,
			was: `was ${value}, ${origin}`,
			audit: (v) => ({ record: row.name, before: value, after: `${v}% a year` })
		}
	};
}

function planItem(h: StubHousehold, p: StubPlanItem): { view: PlanItem; standing: Standing } {
	const c = latest(h, 'plan', p.id);
	const title = curly(p.what);
	const sign = p.amount < 0 ? '−' : '+';
	const [year = '', month = '1'] = p.when.split('-');
	const corrected = c
		? {
				corrected: {
					by: `Corrected by ${nameOf(h, c.by)}`,
					was: c.was,
					...(c.wasAmount ? { wasFig: c.wasAmount } : {})
				}
			}
		: {};
	const shared = { id: p.id, icon: PLAN_ICON[p.id] ?? 'calendar', title };

	if (p.repeat) {
		// A recurring item's correction in place is its growth, as board P6 draws it.
		const amount = whole(Math.abs(p.amount));
		const every = `Every ${MONTHS[Number(month) - 1] ?? ''}, ${year} to ${(p.until ?? '').slice(0, 4)}`;
		const grows = c ? `${c.value}% a year` : undefined;
		// The hint for a yearly item is the run's own salary growth, from the set's settings.
		const pay = rate(h.plansSet.settings.salary_growth);
		return {
			view: {
				...shared,
				when: grows ? `${every} · grows ${grows}` : every,
				fig: { amount, currency: p.ccy, pre: sign },
				...corrected
			},
			standing: {
				spec: {
					target: 'plan',
					id: p.id,
					kind: 'rate',
					title: `${title} · ${sign}${written(amount, p.ccy)} ${lowerFirst(every)}`,
					field: 'Grows each year',
					unit: '% a year',
					...(c ? { current: c.value } : {}),
					before: { text: grows ?? 'No growth' },
					hint: `Salaries grow ${pay} a year in the run.`
				},
				was: grows ? `was ${grows}` : 'was no growth',
				audit: (v) => ({ record: title, field: 'growth', before: grows ?? 'none', after: `${v}% a year` })
			}
		};
	}

	// A one-off's correction in place is its amount; a spend stays a spend.
	const amount = c ? c.value : whole(Math.abs(p.amount));
	const once = `Once, ${dayParts(`${p.when}-01`).month} ${year}`;
	const now = { amount, currency: p.ccy, pre: sign };
	return {
		view: { ...shared, when: once, fig: now, ...corrected },
		standing: {
			spec: {
				target: 'plan',
				id: p.id,
				kind: 'amount',
				title: `${title} · ${sign}${written(amount, p.ccy)} ${lowerFirst(once)}`,
				field: 'The amount',
				unit: '',
				lead: `${sign}${currencySymbol(p.ccy)}`,
				sign,
				currency: p.ccy,
				current: amount,
				before: { fig: now }
			},
			was: 'was',
			wasAmount: now,
			audit: (v) => ({
				record: title,
				field: 'amount',
				before: `${sign}${written(amount, p.ccy)}`,
				after: `${sign}${written(v, p.ccy)}`
			})
		}
	};
}

function fan(h: StubHousehold, years: Horizon, money: MoneyBasis, currency: DisplayCurrency, marks: FanMark[]): Fan {
	const base = Number(h.today.slice(0, 4));
	const to = converter(h, money, currency);
	// Today is Home's own hero, in the currency shown (MA-365): the household's net worth as it stands now, records the
	// chat added and corrections included. Each year after is the stored run's.
	const start = netWorth(h, currency);
	const rows = [
		{ year: base, low: start, mid: start, high: start },
		...h.plansSet.base.fan
			.map((r) => ({ r, n: r.year - base }))
			.filter(({ n }) => n >= 1 && n <= years)
			.map(({ r, n }) => {
				// MA-309: a deleted record or plan item leaves the run: the stored path moves by what it added or took
				const shift = deletedShift(h, r.year);
				const at = (v: number) => to(lifted(v, shift), n);
				return { year: r.year, low: at(r.p10), mid: at(r.p50), high: at(r.p90) };
			})
	];
	const end = rows.at(-1) ?? { year: base, low: start, mid: start, high: start };
	// The scale is fitted to where the band ends, as the board's are; in today's money an earlier year can stand a
	// little higher, and the scale is fitted to that year instead only if it would not fit.
	const peak = Math.max(...rows.map((r) => r.high));
	const fitted = fanScale(end.high);
	const scale = fitted.max > peak ? fitted : fanScale(peak);
	const say = (n: number) => written(whole(n), currency);
	const last = String(base + years);
	const axis: FanTick[] = AXIS[years].at.map((n) => ({
		label: n === 0 ? 'Today' : String(base + n),
		at: n / years,
		...(AXIS[years].minor.includes(n) ? { minor: true } : {})
	}));
	return {
		years,
		currency,
		max: whole(scale.max),
		points: rows.map((r) => ({ year: r.year, low: whole(r.low), mid: whole(r.mid), high: whole(r.high) })),
		lines: scale.lines.map((amount) => ({ amount: whole(amount), label: lineLabel(amount, currency) })),
		axis,
		marks,
		aria: `Net worth to ${last}: the middle path from ${say(start)} to ${say(end.mid)}, with 8 in 10 runs between ${say(end.low)} and ${say(end.high)}; milestones listed below.`,
		ariaPrivate: `Net worth to ${last}: amounts hidden in privacy mode; milestones listed below.`
	};
}

function saved(h: StubHousehold, target: StubCorrection['target']): { saved?: Saved } {
	const last = h.corrections.at(-1);
	return last?.target === target ? { saved: { audit: last.audit, follow: FOLLOW, id: last.id } } : {};
}

export function buildProjection(
	h: StubHousehold,
	horizon: Horizon,
	money: MoneyBasis,
	currency: DisplayCurrency
): Projection {
	const me = h.member(h.me);
	const admin = h.members.find((m) => m.admin)?.name ?? '';
	const canEdit = me?.admin === true;
	// The set's plan items as they stand on the Plans view (MA-222): moved, paused or ended there; an ended one is gone.
	const setItems = h.plansSet.plan_items
		.filter((p) => statusOf(h, p.id) !== 'ended' && !h.isDeleted(p.id))
		.map((p) => movedSetItem(h, p));
	const editable = <T extends object>(x: { view: T; standing?: Standing }): T =>
		canEdit && x.standing ? { ...x.view, edit: x.standing.spec } : x.view;

	const ids = milestoneIds(h.plansSet.milestones);
	// MA-309: a deleted record's milestones leave with it
	const gone = deletedNames(h);
	const dated = h.plansSet.milestones
		.map((m, i) => ({ m, id: ids[i] ?? m.when, at: yearsTo(h.today, m.when), look: lookOf(m) }))
		.filter(({ m, at }) => at <= horizon && !gone.some((name) => m.what.startsWith(`${name} `)));
	const words = labelled(
		dated.map((d) => d.look),
		horizon,
		currency
	);
	const milestones: Milestone[] = dated.map(({ m, id, look }) => ({
		id,
		icon: look.icon,
		title: curly(m.what),
		shape: look.shape,
		when: `${shortDay(m.when)} ${m.when.slice(0, 4)}`,
		...(look.note ? { note: look.note } : {}),
		...(m.frees ? { noteFig: writtenFig(m.frees, 'frees ') } : {}),
		...(m.amount ? { fig: writtenFig(m.amount) } : {})
	}));
	const marks: FanMark[] = [
		...dated.map(({ id, at, look }) => ({
			id,
			shape: look.shape,
			at,
			...(look.label && words.has(look) ? { label: look.label } : {})
		})),
		// A one-off plan item is a square on the line at its month; a recurring one has no single place.
		...setItems
			.filter((p) => !p.repeat)
			.map((p) => ({ id: p.id, shape: 'square' as const, at: yearsTo(h.today, p.when) }))
			.filter(({ at }) => at <= horizon),
		// A plan item the chat added is a square where it starts (MA-222).
		...standingPlans(h)
			.filter((p) => !p.fromSet && p.status !== 'ended')
			.map((p) => ({ id: p.id, shape: 'square' as const, at: yearsTo(h.today, p.start) }))
			.filter(({ at }) => at <= horizon)
	];

	const drawn = fan(h, horizon, money, currency, marks);
	const end = drawn.points.at(-1);
	const from = drawn.points[0];
	const amount = (value: Decimal | undefined): Fig => ({ amount: value ?? '0', currency });
	const last = String(Number(h.today.slice(0, 4)) + horizon);
	const groups: AssumptionGroup[] = assumptionGroups(h.plansSet).map((g) => ({
		title: g.title,
		rows: g.rows.map((row) => editable(assumption(h, row)))
	}));

	return {
		empty: h.empty,
		head: head(h, horizon, money, currency),
		horizon,
		money,
		currency,
		hero: {
			over: `Middle path in ${last}${money === 'today' ? ', in today’s money' : ''}`,
			mid: amount(end?.mid),
			from: amount(from?.mid),
			low: amount(end?.low),
			high: amount(end?.high)
		},
		fan: drawn,
		chips: CHIPS,
		milestones,
		plan: {
			aside: canEdit ? 'yours to change, as an admin' : `${admin}’s, the admin’s`,
			items: [
				...setItems.map((p) => {
					const item = editable(planItem(h, p));
					return statusOf(h, p.id) === 'paused' ? { ...item, when: `${item.when} · paused, not counted` } : item;
				}),
				...addedPlanItems(h)
			],
			canAdd: canEdit,
			...(canEdit
				? {}
				: {
						note: `Plan items are ${admin}’s, the admin’s. You see them on the line; ask a what-if in the chat to try your own.`
					}),
			...saved(h, 'plan')
		},
		assumptions: {
			note: canEdit
				? 'Click a figure to correct it. Only an admin can; each change is audited.'
				: `Only an admin changes these; ${admin} is one. Ask about any of them in the chat.`,
			locked: !canEdit,
			groups,
			...saved(h, 'assumption')
		},
		foot: FOOT
	};
}

const shownOf = (v: EditSpec['before']) => ('text' in v ? v.text : figWords(v.fig));

/** Keeps an admin's correction in place, as the write service would: checked, then recorded with its audit line. The
 * stored run is not run again (see the note at the top), so the next read shows the corrected row and the same fan. */
export function correctProjection(h: StubHousehold, correction: ProjectionCorrection, at: Date): void {
	// A plan figure the Plans view keeps (its start, end, a flow's amount; MA-222) is corrected there.
	if (isPlanPart(h, correction)) {
		correctPlan(h, correction, at);
		return;
	}
	const who = h.member(h.me);
	if (who?.admin !== true) throw new Error('Only an admin corrects a figure of the Projection.');
	const standing =
		correction.target === 'assumption'
			? h.plansSet.assumptions.filter((row) => row.id === correction.id).map((row) => assumption(h, row).standing)[0]
			: h.plansSet.plan_items.filter((p) => p.id === correction.id).map((p) => planItem(h, p).standing)[0];
	if (!standing) throw new Error('The Projection has no such figure.');
	// A correction that waited offline carries the figure the screen showed; one whose figure moved meanwhile is refused
	// with the figure it has now (MA-201).
	if (correction.seen !== undefined && correction.seen !== (standing.spec.current ?? '')) {
		throw new Error(`${standing.spec.title} changed while this waited. It is ${shownOf(standing.spec.before)} now.`);
	}
	const value = parseTyped(standing.spec, correction.value);
	if (value === undefined || value === standing.spec.current) throw new Error('Not a new value for this figure.');
	h.correct({
		target: correction.target,
		id: correction.id,
		value,
		by: who.id,
		at,
		was: standing.was,
		...(standing.wasAmount ? { wasAmount: standing.wasAmount } : {}),
		audit: auditLine({ ...standing.audit(value), who: who.name, day: dayLabel(h.today), at })
	});
}
