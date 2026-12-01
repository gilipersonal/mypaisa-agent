/** What moved net worth, on stub data (MA-95; board MA-95 b 2b, the parts ranked, with the saving beside them). The
 * attribution engine (ARCHITECTURE §6.2, MA-315) splits a change in net worth between two dates into parts that add up
 * to it (Saved, Markets, Currency, Accrual, Revaluations, Corrections, Other), each with the records behind it, and a
 * second split says where the saving went. `explainChange` is what its tool `explain_change(scope, from, to)` returns
 * for October to Mon 26 Oct, on the figure set's records; `buildMoved` puts it on Home's two cards in the member's view
 * and currency. Each record carries its owners, so a member's view is their own records and their share of the joint
 * ones, worked out here rather than kept twice. The review scenarios (markets fell, net worth fell, no prices yet, the
 * first day of a month) are the board's states. Nothing here is an engine: a part is its records, added. */
import { rateText } from '#lib/formatting/fx.ts';
import type { Currency, Decimal } from '#lib/formatting/money.ts';
import type { Said } from '#lib/wealth/forecast.ts';
import type {
	DisplayCurrency,
	Fig,
	Moved,
	MovedPart,
	MovedPartId,
	MovedRecord,
	SavingSplit
} from '#lib/wealth/overview.ts';
import { dayLabel } from './dates.ts';
import figures from './household.json';
import type { Share, StubHousehold } from './household.ts';
import { inCurrency } from './rates.ts';
import { HOUSEHOLD, largestRemainder, totals, weight, type View } from './sums.ts';

/** The board's states of the card: October as it stands, two in which markets fell, the night before the first
 * prices, and the first day of a month. */
export type MovedScenario = 'october' | 'markets-fell' | 'net-fell' | 'no-prices' | 'first-day';

export const MOVED_FROM = '2026-10-01';
export const MOVED_TO = '2026-10-26';
const NEXT_MONTH = '2026-11-01';
/** The rupee at the end of September, as the engine's Currency part reads it: ₹112.02 a pound. */
export const SEPTEMBER_INR = 112.02;
const PRICE_DAY = 'Fri 23 Oct';
const CATEGORIES = figures.budget_oct.plan.length;

const ARUN: readonly Share[] = [['arun', 100]];
const ASHA: readonly Share[] = [['asha', 100]];
const JOINT: readonly Share[] = [
	['arun', 50],
	['asha', 50]
];

/** A record behind a part, as `explain_change` returns it: what it moved net worth by, in pounds. */
export interface ExplainRecord {
	id: string;
	name: string;
	/** The Saved part's records come in three rows: take-home pay, spending and loan interest. */
	group?: 'pay' | 'spend' | 'interest';
	kind: 'asset' | 'debt' | 'budget';
	owners: readonly Share[];
	amount: Decimal;
	href: string;
}

export interface ExplainPart {
	part: MovedPartId;
	/** `null` while the part waits for prices. */
	amount: Decimal | null;
	records: ExplainRecord[];
}

/** What `explain_change(scope, from, to)` returns (ARCHITECTURE §6.2): the change between two dates, its parts that add
 * up to it with the records behind each, and where the saving went. In pounds; the door shows it in the member's
 * currency. */
export interface ExplainChange {
	scope: View;
	from: string;
	to: string;
	currency: 'GBP';
	start: Decimal;
	/** Absent while some part waits for prices: there is no total yet. */
	end?: Decimal;
	parts: ExplainPart[];
	saving: { into: 'cash' | 'principal' | 'investments'; amount: Decimal }[];
	residual: Decimal;
	method: string;
	prices: string;
}

interface Kept {
	id: string;
	name: string;
	group?: ExplainRecord['group'];
	kind: ExplainRecord['kind'];
	owners: readonly Share[];
	gbp: number;
}

const budget = (
	id: string,
	name: string,
	group: ExplainRecord['group'],
	owners: readonly Share[],
	gbp: number
): Kept => ({
	id,
	name,
	group,
	kind: 'budget',
	owners,
	gbp
});
const asset = (id: string, name: string, owners: readonly Share[], gbp: number): Kept => ({
	id,
	name,
	kind: 'asset',
	owners,
	gbp
});

/** October's parts for the household, record by record, in pounds (the board's figures: Saved £4,294, Markets £1,180,
 * Currency −£460, Accrual £290). */
const OCTOBER: Record<'saved' | 'markets' | 'currency' | 'accrual', Kept[]> = {
	saved: [
		budget('pay-arun', 'Arun', 'pay', ARUN, 4350),
		budget('pay-asha', 'Asha', 'pay', ASHA, 3050),
		budget('rent', 'the Pune rent', 'pay', JOINT, 160),
		budget('spending', 'Spending', 'spend', ARUN, -2246),
		{ ...budget('mortgage', 'Mortgage', 'interest', JOINT, -812), kind: 'debt' },
		{ ...budget('hdfc', 'HDFC', 'interest', ARUN, -146), kind: 'debt' },
		{ ...budget('car', 'Car loan', 'interest', ARUN, -62), kind: 'debt' }
	],
	markets: [
		asset('balanced', 'Balanced (BlackRock MyMap 5)', ARUN, 890),
		asset('ppfas', 'Parag Parikh Flexi Cap · Direct Growth', ASHA, 190),
		asset('infosys', 'Infosys', ARUN, 55),
		asset('nasdaq', 'NASDAQ 100 ETF', ASHA, 25),
		asset('robotics', 'Robotics ETF', ARUN, 14),
		asset('silver', 'Silver ETC', ARUN, 6)
	],
	// Each Indian record's value in pounds moved by as the rupee fell; the loan, owed in rupees, shrank in pounds.
	currency: [
		asset('pune', 'Flat, Pune', JOINT, -422),
		{ ...asset('hdfc', 'Home loan · HDFC (Pune flat)', ARUN, 58), kind: 'debt' },
		asset('sbi_fd', 'Fixed deposit · SBI', ARUN, -20),
		asset('ppf', 'PPF · SBI', ARUN, -26),
		asset('ppfas', 'Parag Parikh Flexi Cap · Direct Growth', ASHA, -22),
		asset('lic', 'LIC Jeevan Anand', ASHA, -13),
		asset('nre', 'NRE savings · HDFC', ARUN, -8),
		asset('infosys', 'Infosys', ARUN, -7)
	],
	accrual: [
		asset('pension_arun', 'Workplace pension · Aviva', ARUN, 120),
		asset('sipp_asha', 'SIPP · Vanguard', ASHA, 62),
		asset('sbi_fd', 'Fixed deposit · SBI', ARUN, 38),
		asset('saver', 'Fixed-rate saver · Nationwide', ASHA, 30),
		asset('ppf', 'PPF · SBI', ARUN, 28),
		asset('lic', 'LIC Jeevan Anand', ASHA, 12)
	]
};

/** Net worth at the end of September, and where each view's saving went, as the board has them. October's spending
 * sits under Arun, as the Budget page's `whose()` puts it, so Asha's saving is her pay and half the rent less half the
 * mortgage interest (MA-95: £3,050 + £80 − £406 = £2,724 = £2,313 cash + £322 principal + £89 invested). The other member's is
 * the household's less these, so the two members add up to the household. */
const START: Readonly<Record<string, number>> = { household: 434_647, asha: 191_286 };
const SAVING: Readonly<Record<string, { cash: number; principal: number; investments: number }>> = {
	household: { cash: 3072, principal: 1133, investments: 89 },
	asha: { cash: 2313, principal: 322, investments: 89 }
};
/** The household's Saved and its split in rupees, each day's flows at that day's rate (the board's figures). */
const SAVED_INR = 482_044;
const SAVING_INR = { cash: 344_862, principal: 127_190, investments: 9_992 };

/** What Markets moved by in the review states where the market fell. */
const MARKETS_IN: Partial<Record<MovedScenario, number>> = { 'markets-fell': -2400, 'net-fell': -4800 };

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

/** Whole numbers in proportion to `values` that add up to `total` exactly. */
function apportion(values: readonly number[], total: number): number[] {
	const whole = sum(values);
	if (whole === 0) return values.map(() => 0);
	return largestRemainder(
		values.map((v) => (v * total) / whole),
		total
	);
}

const named = (h: StubHousehold, owners: readonly Share[]) =>
	owners.map(([id]) => h.member(id)?.name ?? id).join(' and ');

/** The view's share of each record, in whole pounds; a record the view holds none of is left out. */
function inView(records: readonly Kept[], view: View): Kept[] {
	return records
		.map((r) => ({ ...r, gbp: Math.round(r.gbp * weight(r.owners, view)) }))
		.filter((r) => weight(r.owners, view) > 0);
}

function markets(scenario: MovedScenario): Kept[] {
	const target = MARKETS_IN[scenario];
	if (target === undefined) return OCTOBER.markets;
	const moved = apportion(
		OCTOBER.markets.map((r) => r.gbp),
		target
	);
	return OCTOBER.markets.map((r, i) => ({ ...r, gbp: moved[i] ?? 0 }));
}

/** The record that moved net worth since the night's figures (a record the chat just added, a payment a check-in
 * recorded): Other holds what it moved, with the record, so the parts still add up to the change. */
function lastRecord(h: StubHousehold): Pick<Kept, 'id' | 'name' | 'kind' | 'owners'> | undefined {
	const id = h.lastChange?.recordId;
	if (id === undefined) return undefined;
	const a = h.assets.find((x) => x.id === id);
	if (a) return { id, name: a.name, kind: 'asset', owners: a.owners };
	const d = [...h.debts, ...h.closed].find((x) => x.id === id);
	return d ? { id, name: d.name, kind: 'debt', owners: d.owners } : undefined;
}

const hrefOf = (r: Pick<Kept, 'id' | 'kind' | 'group'>) =>
	r.kind === 'asset' ? `/assets/${r.id}` : r.kind === 'debt' ? `/debts/${r.id}` : '/budget';

/** `explain_change(scope, October 1 → Mon 26 Oct)` for the view, on the household as it stands; `undefined` for a
 * household with no records, which has no card. */
export function explainChange(
	h: StubHousehold,
	view: View,
	scenario: MovedScenario = 'october'
): ExplainChange | undefined {
	if (h.empty) return undefined;
	const waits = scenario === 'no-prices';
	const kept: Record<'saved' | 'markets' | 'currency' | 'accrual', Kept[]> = {
		saved: inView(OCTOBER.saved, view),
		markets: inView(markets(scenario), view),
		currency: inView(OCTOBER.currency, view),
		accrual: inView(OCTOBER.accrual, view)
	};
	const total = (id: keyof typeof kept) => sum(kept[id].map((r) => r.gbp));
	const known = total('saved') + total('accrual') + (waits ? 0 : total('markets') + total('currency'));
	const now = Math.round(totals(h, view).net);
	const start = view === HOUSEHOLD || h.member(view) ? memberStart(view) : now - known;
	// Other is what moved net worth since the night's figures, held with its record; at rest it is £0.
	const residual = scenario === 'october' ? now - (start + known) : 0;
	const changed = residual !== 0 ? lastRecord(h) : undefined;
	const otherRecords: ExplainRecord[] = changed
		? [{ ...changed, amount: String(residual), href: hrefOf(changed) }]
		: [];
	const record = (r: Kept): ExplainRecord => ({
		id: r.id,
		name: r.name,
		...(r.group ? { group: r.group } : {}),
		kind: r.kind,
		owners: r.owners,
		amount: String(r.gbp),
		href: hrefOf(r)
	});
	const part = (id: keyof typeof kept, wait = false): ExplainPart => ({
		part: id,
		amount: wait ? null : String(total(id)),
		records: wait ? [] : kept[id].map(record)
	});
	const split = savingOf(view);
	return {
		scope: view,
		from: MOVED_FROM,
		to: MOVED_TO,
		currency: 'GBP',
		start: String(start),
		...(waits ? {} : { end: String(start + known + residual) }),
		parts: [
			part('saved'),
			part('markets', waits),
			part('currency', waits),
			part('accrual'),
			{ part: 'revaluations', amount: '0', records: [] },
			{ part: 'corrections', amount: '0', records: [] },
			{ part: 'other', amount: String(residual), records: otherRecords }
		],
		saving: [
			{ into: 'cash', amount: String(split.cash) },
			{ into: 'principal', amount: String(split.principal) },
			{ into: 'investments', amount: String(split.investments) }
		],
		residual: '0',
		method: `day by day, ${String(Number(MOVED_TO.slice(8)))} days; each day’s flows at that day’s rate`,
		prices: `${PRICE_DAY} close · ECB reference rates, daily`
	};
}

/** A view's net worth at the end of September: the household's and Asha's as the board has them, Arun's the rest. */
function memberStart(view: View): number {
	return START[view] ?? (START.household ?? 0) - (START.asha ?? 0);
}

function savingOf(view: View) {
	const house = SAVING.household ?? { cash: 0, principal: 0, investments: 0 };
	const asha = SAVING.asha ?? house;
	if (view === HOUSEHOLD) return house;
	if (view === 'asha') return asha;
	return {
		cash: house.cash - asha.cash,
		principal: house.principal - asha.principal,
		investments: house.investments - asha.investments
	};
}

/* ---------- the two cards ---------- */

const MONEY_WORD: Record<Currency, string> = { GBP: 'pounds', INR: 'rupees', USD: 'dollars', EUR: 'euros' };
const LABEL: Record<MovedPartId, string> = {
	saved: 'Saved',
	markets: 'Markets',
	currency: 'Currency',
	accrual: 'Accrual',
	revaluations: 'Revaluations',
	corrections: 'Corrections',
	other: 'Other'
};
/** Short names, as a part's line lists them. */
const SHORT: Record<string, string> = {
	pune: 'the Pune flat',
	hdfc: 'the HDFC loan',
	sbi_fd: 'the SBI deposit',
	ppf: 'PPF',
	ppfas: 'Parag Parikh',
	lic: 'LIC',
	nre: 'NRE savings',
	infosys: 'Infosys',
	pension_arun: 'the workplace pension',
	sipp_asha: 'SIPP',
	saver: 'the fixed-rate saver'
};
/** The same, as a grouped row of the Currency part lists them. */
const LISTED: Record<string, string> = {
	sbi_fd: 'SBI deposit',
	ppf: 'PPF',
	ppfas: 'Parag Parikh',
	lic: 'LIC',
	nre: 'NRE savings',
	infosys: 'Infosys'
};
/** What kind of thing accrues, for the household's line: "2 pensions, 2 deposits, PPF, LIC". */
const ACCRUES: Record<string, [string, string]> = {
	pension_arun: ['pension', 'pensions'],
	sipp_asha: ['pension', 'pensions'],
	saver: ['deposit', 'deposits'],
	sbi_fd: ['deposit', 'deposits'],
	ppf: ['PPF', 'PPF'],
	lic: ['LIC', 'LIC']
};

const t = (text: string): Said => ({ text });
const f = (fig: Fig): Said => ({ fig });
const fig = (n: number, currency: Currency, pre = ''): Fig => ({
	amount: String(Math.abs(Math.round(n))),
	currency,
	...(pre ? { pre } : {})
});
const signed = (n: number, currency: Currency): Fig => fig(n, currency, n < 0 ? '▼ ' : '▲ ');
/** One loan, held jointly: a member's line names it as "half the mortgage". */
const jointOnly = (loans: readonly ExplainRecord[]) => loans.length === 1 && loans[0]?.owners.length === 2;
const listed = (names: readonly string[]) =>
	names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`;

interface Reader {
	h: StubHousehold;
	view: View;
	/** The view's name in the head's pill: "Household", "Me", "Asha". */
	label: string;
	currency: DisplayCurrency;
	member: boolean;
	/** The rate the card's figures are at, and the end of September's. */
	rate: number;
	startRate: number;
}

/** Each part's amount in the member's currency: pounds as they are; in another currency each part at the day's rate,
 * Currency taking the difference between the start at September's rate and the end at today's, so the parts still
 * add up to the change (the rupees' Saved is the board's, each day at its rate). */
function amounts(e: ExplainChange, r: Reader, endShown: number | undefined) {
	const gbp = new Map(e.parts.map((p) => [p.part, p.amount === null ? null : Number(p.amount)]));
	const start = Math.round(Number(e.start) * r.startRate);
	if (r.currency === 'GBP') return { start, end: endShown, parts: gbp };
	const out = new Map<MovedPartId, number | null>();
	for (const [id, v] of gbp) out.set(id, v === null ? null : Math.round(v * r.rate));
	if (r.currency === 'INR' && r.view === HOUSEHOLD) out.set('saved', SAVED_INR);
	const currency = out.get('currency');
	if (currency !== null && currency !== undefined && endShown !== undefined) {
		const rest = sum([...out].filter(([id]) => id !== 'currency').map(([, v]) => v ?? 0));
		out.set('currency', endShown - start - rest);
	}
	return { start, end: endShown, parts: out };
}

function savedNote(e: ExplainChange, r: Reader): Said[] {
	if (r.currency !== 'GBP') return [t('take-home less spending and loan interest, each day at its rate')];
	const of = (group: ExplainRecord['group']) =>
		sum(e.parts[0]?.records.filter((x) => x.group === group).map((x) => Number(x.amount)) ?? []);
	const loans = e.parts[0]?.records.filter((x) => x.group === 'interest') ?? [];
	const interest =
		r.member && jointOnly(loans) ? `half the ${(loans[0]?.name ?? '').toLowerCase()} interest` : 'loan interest';
	// The spending sits under Arun, as Budget puts it, so a view with none says only the interest (MA-95).
	const spend = -of('spend');
	return [
		t('take-home '),
		f(fig(of('pay'), 'GBP')),
		...(spend === 0 ? [] : [t(', less spending '), f(fig(spend, 'GBP')), t(` and ${interest} `)]),
		...(spend === 0 ? [t(`, less ${interest} `)] : []),
		f(fig(-of('interest'), 'GBP'))
	];
}

/** Each part's line, in the board's words. */
function noteOf(id: MovedPartId, e: ExplainChange, r: Reader, scenario: MovedScenario, v: number | null): Said[] {
	const records = e.parts.find((p) => p.part === id)?.records ?? [];
	const shortName = (x: ExplainRecord) => `${r.member && x.owners.length > 1 ? 'half ' : ''}${SHORT[x.id] ?? x.name}`;
	if (v === null) return [t(id === 'markets' ? 'waits for the first prices' : 'waits for the first exchange rates')];
	switch (id) {
		case 'saved':
			return savedNote(e, r);
		case 'markets': {
			if (r.member && records.length <= 2)
				return [t(`${String(records.length)} funds: ${listed(records.map((x) => x.name.split(' · ')[0] ?? x.name))}`)];
			const fell = scenario === 'markets-fell' || scenario === 'net-fell' ? ' fell' : '';
			return [t(`${String(records.length)} funds and shares${fell}, at the ${PRICE_DAY} close`)];
		}
		case 'currency': {
			const today = rateText('INR', r.h.rates);
			const before = `₹${SEPTEMBER_INR.toFixed(2)}`;
			if (r.currency === 'INR') return [t(`the pound rose, ${before} to ${today}, on the UK records`)];
			const way = v < 0 ? 'fell' : 'rose';
			if (r.member && records.length <= 3) return [t(`the rupee ${way}, on ${listed(records.map(shortName))}`)];
			return [t(`the rupee ${way}, ${before} to ${today} a pound, on the ${String(records.length)} Indian records`)];
		}
		case 'accrual': {
			if (scenario === 'no-prices') return [t('interest at contract rates needs no price')];
			const ranked = [...records].sort((a, b) => Math.abs(Number(b.amount)) - Math.abs(Number(a.amount)));
			if (r.member && ranked.length <= 3) return [t(`${listed(ranked.map(shortName))}, at contract rates`)];
			const kinds = new Map<string, { n: number; words: [string, string] }>();
			for (const x of records) {
				const words = ACCRUES[x.id] ?? [x.name, x.name];
				const k = kinds.get(words[0]);
				kinds.set(words[0], { n: (k?.n ?? 0) + 1, words });
			}
			const named = [...kinds.values()].map(({ n, words }) =>
				words[0] === words[1] ? words[0] : n === 1 ? `1 ${words[0]}` : `${String(n)} ${words[1]}`
			);
			return [t(`interest and growth at contract rates: ${named.join(', ')}`)];
		}
		default: {
			const x = records[0];
			const how = r.h.lastChange?.line ?? r.h.lastChange?.how ?? 'changed since the night’s figures';
			return [t(x ? `${x.name}, ${how}` : 'records opened or closed, and any residual')];
		}
	}
}

/** The records behind a part, as its opened row lists them, in the member's currency, adding up to the part. */
function recordsOf(id: MovedPartId, e: ExplainChange, r: Reader, shown: number): MovedRecord[] {
	const records = e.parts.find((p) => p.part === id)?.records ?? [];
	const c = r.currency;
	const row = (rid: string, name: string, note: Said[], n: number, href: string): MovedRecord => ({
		id: rid,
		name,
		note,
		fig: signed(n, c),
		up: n >= 0,
		href
	});
	if (id === 'saved') {
		const half = (x: ExplainRecord) =>
			!r.member || x.owners.length < 2
				? x.name
				: x.name.startsWith('the ')
					? `half ${x.name}`
					: `half the ${x.name.toLowerCase()}`;
		const words = (g: readonly ExplainRecord[]): Said[] =>
			c === 'GBP'
				? g.flatMap((x, i) => [t(`${i > 0 ? ', ' : ''}${half(x)} `), f(fig(Number(x.amount), 'GBP'))])
				: [t(listed(g.map(half)))];
		const groups = [
			{ id: 'pay', name: 'Take-home pay', href: '/budget' },
			{ id: 'spend', name: 'Spending', href: '/budget' },
			{ id: 'interest', name: 'Loan interest', href: '/debts' }
		]
			.map((g) => ({ ...g, records: records.filter((x) => x.group === g.id) }))
			.filter((g) => g.records.length > 0);
		const values = apportion(
			groups.map((g) => sum(g.records.map((x) => Number(x.amount)))),
			shown
		);
		return groups.map((g, i) =>
			row(
				g.id,
				g.name,
				g.id === 'spend' ? [t(`${String(CATEGORIES)} categories, October’s budget`)] : words(g.records),
				values[i] ?? 0,
				g.href
			)
		);
	}
	if (id === 'currency' && c === 'INR') {
		return [
			row(
				'uk',
				'The UK records',
				[t('their pound values did not move; the pound rose against the rupee')],
				shown,
				'/assets'
			)
		];
	}
	const ranked = [...records].sort((a, b) => Math.abs(Number(b.amount)) - Math.abs(Number(a.amount)));
	const values = apportion(
		ranked.map((x) => Number(x.amount)),
		shown
	);
	const whose = (x: ExplainRecord) =>
		x.kind === 'debt' && id === 'currency'
			? `${named(r.h, x.owners)}: owed in rupees, so it fell in pounds`
			: named(r.h, x.owners);
	const rows = ranked.map((x, i) => row(x.id, x.name, [t(whose(x))], values[i] ?? 0, x.href));
	// The Currency part keeps its two largest records and groups the rest, as the board draws it.
	if (id === 'currency' && rows.length > 3) {
		const rest = ranked.slice(2);
		const byOrder = records.filter((x) => rest.includes(x));
		return [
			...rows.slice(0, 2),
			row(
				'more',
				`${String(rest.length)} more Indian records`,
				[t(byOrder.map((x) => LISTED[x.id] ?? x.name).join(', '))],
				sum(values.slice(2)),
				'/assets'
			)
		];
	}
	return rows;
}

function recordsNoteOf(id: MovedPartId, r: Reader): string {
	const at =
		r.currency === 'GBP'
			? 'in pounds at £1 = ₹112.50'
			: `in ${MONEY_WORD[r.currency]} at £1 = ${rateText(r.currency, r.h.rates)}`;
	switch (id) {
		case 'saved':
			return 'From October’s budget and the loans’ statements. Paying down a loan is not here: it is where the saving went.';
		case 'markets':
			return `Each holding’s price change in its own currency, ${at}. A holding opens its page and its events.`;
		case 'currency':
			return r.currency === 'INR'
				? 'In rupees, Currency is the pound’s rise on the UK records; each Indian record’s rupee value did not change.'
				: 'What each Indian record’s value in pounds moved by as the rupee fell; its own rupee value did not change.';
		case 'accrual':
			return 'Interest and growth at each record’s contract rate. A record opens its page and its events.';
		default:
			return 'What moved net worth since the night’s figures, with its record.';
	}
}

/** The month's parts on Home, ranked by size, each with its bar on one scale from no change. */
function partsOf(e: ExplainChange, r: Reader, scenario: MovedScenario, shown: ReturnType<typeof amounts>) {
	const moving = ['saved', 'markets', 'currency', 'accrual', 'revaluations', 'corrections', 'other'] as const;
	const known = moving
		.map((id) => ({ id, v: shown.parts.get(id) }))
		.filter((p): p is { id: MovedPartId; v: number } => typeof p.v === 'number' && p.v !== 0)
		.sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
	const waiting = moving.filter((id) => shown.parts.get(id) === null);
	const rise = Math.max(0, ...known.map((p) => p.v));
	const fall = Math.max(0, ...known.map((p) => -p.v));
	const scale = rise + fall;
	const axis = scale === 0 ? 0 : fall / scale;
	const parts: MovedPart[] = known.map(({ id, v }) => {
		const width = scale === 0 ? 0 : Math.abs(v) / scale;
		return {
			id,
			label: LABEL[id],
			note: noteOf(id, e, r, scenario, v),
			fig: signed(v, r.currency),
			up: v >= 0,
			verb: v >= 0 ? 'added' : 'took off',
			bar: { axis, from: v >= 0 ? axis : axis - width, width },
			aria: `${LABEL[id]} ${v >= 0 ? 'rose' : 'fell'}`,
			records: recordsOf(id, e, r, v),
			recordsNote: recordsNoteOf(id, r)
		};
	});
	for (const id of waiting) {
		parts.push({
			id,
			label: LABEL[id],
			note: noteOf(id, e, r, scenario, null),
			up: true,
			verb: 'no prices',
			aria: `${LABEL[id]}: not worked out yet`,
			records: [],
			recordsNote: ''
		});
	}
	const zeros = moving.filter((id) => shown.parts.get(id) === 0);
	return { parts, zeros };
}

/** "Revaluations, corrections and other: none. Nothing revalued, corrected, opened or closed in October." */
function zeroLine(zeros: readonly MovedPartId[], currency: Currency): Moved['zero'] {
	if (zeros.length === 0) return undefined;
	const words = zeros.map((id, i) => (i === 0 ? LABEL[id] : LABEL[id].toLowerCase()));
	const did: Partial<Record<MovedPartId, string>> = {
		revaluations: 'revalued',
		corrections: 'corrected',
		other: 'opened or closed'
	};
	const done = zeros.map((id) => did[id]).filter((w): w is string => w !== undefined);
	// "revalued or corrected"; "revalued, corrected, opened or closed": the last pair carries its own "or".
	const ors =
		done.at(-1)?.includes(' or ') === true
			? done.join(', ')
			: done.length < 2
				? (done[0] ?? '')
				: `${done.slice(0, -1).join(', ')} or ${done.at(-1) ?? ''}`;
	const nothing = done.length > 0 ? ` Nothing ${ors} in October.` : '';
	return { text: `${listed(words)}: none.${nothing}`, fig: fig(0, currency) };
}

function technical(e: ExplainChange, r: Reader, shown: ReturnType<typeof amounts>): NonNullable<Moved['technical']> {
	const order = ['saved', 'markets', 'currency', 'accrual', 'revaluations', 'corrections', 'other'] as const;
	const values = order.map((id) => shown.parts.get(id));
	const change: Said[] = values.some((v) => v === null)
		? [t('not worked out until the first prices arrive')]
		: [
				f(fig(sum(values.map((v) => v ?? 0)), r.currency, sum(values.map((v) => v ?? 0)) < 0 ? '−' : '')),
				t(' ='),
				...values.flatMap((v, i) => [
					t(i === 0 ? ((v ?? 0) < 0 ? ' −' : ' ') : (v ?? 0) < 0 ? ' − ' : ' + '),
					f(fig(v ?? 0, r.currency))
				])
			];
	const count = (id: MovedPartId) => e.parts.find((p) => p.part === id)?.records.length ?? 0;
	const loans = e.parts[0]?.records.filter((x) => x.group === 'interest').length ?? 0;
	const rupees = OCTOBER.currency.filter((x) => weight(x.owners, r.view) > 0).length;
	return {
		lead: 'The parts are a view the engine builds from the events, prices and rates: they add up to the change exactly, and any residual is shown in Other with its records.',
		head: `attribution(${e.scope}, ${e.from} → ${e.to})`,
		rows: [
			{ key: 'method', value: [t(e.method)] },
			{ key: 'prices', value: [t(e.prices)] },
			{ key: 'change', value: change },
			{ key: 'residual', value: [f(fig(Number(e.residual), r.currency)), t(', held in Other')] },
			{
				key: 'records',
				value: [
					t(
						`${String(count('markets') || OCTOBER.markets.filter((x) => weight(x.owners, r.view) > 0).length)} priced · ${String(rupees)} in rupees · ${String(count('accrual'))} accruing · ${String(loans)} ${loans === 1 ? 'loan' : 'loans'}`
					)
				]
			},
			{ key: 'view', value: [t('wealth/attribution.py · rebuilt nightly, never edited')] }
		]
	};
}

function whoseWorth(r: Reader): string {
	if (!r.member) return 'Net worth';
	if (r.view === r.h.me) return 'Your net worth';
	return `${r.h.member(r.view)?.name ?? r.label}’s net worth`;
}

function readerOf(h: StubHousehold, view: View, label: string, currency: DisplayCurrency): Reader {
	const rate = currency === 'GBP' ? 1 : Number(h.rates.perPound[currency]);
	return {
		h,
		view,
		label,
		currency,
		member: view !== HOUSEHOLD,
		rate,
		startRate: currency === 'INR' ? SEPTEMBER_INR : rate
	};
}

function movedOf(h: StubHousehold, r: Reader, scenario: MovedScenario, e: ExplainChange): Moved {
	const now = r.currency === 'GBP' ? undefined : inCurrency(totals(h, r.view).net, 'GBP', r.currency, h.rates);
	const endShown =
		e.end === undefined
			? undefined
			: r.currency === 'GBP'
				? Number(e.end)
				: scenario === 'october'
					? (now ?? 0)
					: Math.round(Number(e.end) * r.rate);
	const shown = amounts(e, r, endShown);
	const { parts, zeros } = partsOf(e, r, scenario, shown);
	const aside = `${r.member ? `${r.label} · ` : ''}October, to ${dayLabel(MOVED_TO)}`;
	const why = `Why did ${r.member ? (r.view === h.me ? 'my net worth' : `${h.member(r.view)?.name ?? r.label}’s net worth`) : 'net worth'} change in October?`;
	const base = { title: 'What moved net worth', aside, parts, technical: technical(e, r, shown), why };
	const zero = zeroLine(zeros, r.currency);
	if (shown.end === undefined) {
		return {
			...base,
			state: 'no-prices',
			wait: {
				title: 'Not worked out yet',
				text: 'The first prices and exchange rates arrive with tonight’s run. Until then only the parts that need no prices are shown, and no total.'
			},
			...(zero ? { zero } : {})
		};
	}
	const change = shown.end - shown.start;
	const up = change >= 0;
	return {
		...base,
		state: 'ready',
		head: {
			fig: signed(change, r.currency),
			up,
			line: [
				t(`${whoseWorth(r)} ${up ? 'rose' : 'fell'}, from `),
				f(fig(shown.start, r.currency)),
				t(' at the end of September to '),
				f(fig(shown.end, r.currency)),
				t(' today')
			]
		},
		...(zero ? { zero } : {}),
		total: { fig: signed(change, r.currency), up }
	};
}

function savingSplit(e: ExplainChange, r: Reader, saved: number): SavingSplit {
	const into = new Map(e.saving.map((s) => [s.into, Number(s.amount)]));
	const gbp = [into.get('cash') ?? 0, into.get('principal') ?? 0, into.get('investments') ?? 0];
	const values =
		r.currency === 'GBP'
			? gbp
			: r.currency === 'INR' && r.view === HOUSEHOLD
				? [SAVING_INR.cash, SAVING_INR.principal, SAVING_INR.investments]
				: apportion(
						gbp.map((v) => v * r.rate),
						saved
					);
	const total = sum(values);
	const shares = largestRemainder(
		values.map((v) => (total === 0 ? 0 : (v * 100) / total)),
		total === 0 ? 0 : 100
	);
	const pron = r.view === r.h.me ? 'your' : r.view === 'asha' ? 'her' : 'his';
	const loans = e.parts[0]?.records.filter((x) => x.group === 'interest') ?? [];
	const interest = -sum(loans.map((x) => Number(x.amount)));
	const principal: Said[] = !r.member
		? r.currency === 'GBP'
			? [
					t('principal: EMIs '),
					f(fig((values[1] ?? 0) + interest, 'GBP')),
					t(', less interest '),
					f(fig(interest, 'GBP'))
				]
			: [t('principal: the EMIs, less their interest')]
		: jointOnly(loans)
			? [t(`half the ${(loans[0]?.name ?? '').toLowerCase()} principal`)]
			: [t(`${pron} share of the loans’ principal`)];
	const rows: SavingSplit['rows'] = [
		{
			id: 'cash' as const,
			label: 'Cash',
			note: [t(r.member ? `${pron} share of October’s surplus` : 'kept in the accounts: October’s surplus')],
			i: 0
		},
		{ id: 'principal' as const, label: 'Loans paid down', note: principal, i: 1 },
		{ id: 'investments' as const, label: 'Investments', note: [t('the SIP into Parag Parikh Flexi Cap')], i: 2 }
	]
		.filter(({ i }) => (values[i] ?? 0) !== 0)
		.map(({ i, ...row }) => ({
			...row,
			fig: fig(values[i] ?? 0, r.currency),
			share: total === 0 ? 0 : (values[i] ?? 0) / total,
			shareText: `${String(shares[i] ?? 0)}%`
		}));
	return {
		title: 'Where the saving went',
		aside: [t('the '), f(fig(saved, r.currency)), t(' saved in October')],
		rows,
		note: 'Paying down a loan moves money from cash to the debt, so it does not change net worth: it is where the saving went, not a cause of the change.',
		link: { text: 'October’s budget', href: '/budget' }
	};
}

/** What moved net worth and where the saving went, on Home, for the view and currency the member reads; `undefined`
 * for a household with no records. On the first day of a month there are no parts yet and no saving: October, closed,
 * is one tap away. */
export function buildMoved(
	household: StubHousehold,
	view: View,
	label: string,
	currency: DisplayCurrency,
	scenario: MovedScenario = 'october'
): { moved: Moved; saving?: SavingSplit } | undefined {
	const e = explainChange(household, view, scenario === 'first-day' ? 'october' : scenario);
	if (!e) return undefined;
	const r = readerOf(household, view, label, currency);
	const moved = movedOf(household, r, scenario === 'first-day' ? 'october' : scenario, e);
	if (scenario === 'first-day') {
		return {
			moved: {
				state: 'first-day',
				title: moved.title,
				aside: `${r.member ? `${label} · ` : ''}November, from ${dayLabel(NEXT_MONTH)}`,
				wait: {
					title: 'Nothing yet this month',
					text: 'November’s parts start with tomorrow morning’s figures. October’s, closed, stay one tap away.'
				},
				parts: [],
				previous: {
					label: 'October',
					note: `closed · ${moved.parts.map((p) => p.label.toLowerCase()).join(', ')}`,
					moved: { ...moved, aside: `${r.member ? `${label} · ` : ''}October, closed` }
				}
			}
		};
	}
	const saved = (() => {
		const shown = moved.parts.find((p) => p.id === 'saved');
		return shown?.fig ? Number(shown.fig.amount) * (shown.up ? 1 : -1) : 0;
	})();
	return { moved, ...(saved > 0 ? { saving: savingSplit(e, r, saved) } : {}) };
}
