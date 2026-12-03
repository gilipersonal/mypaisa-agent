/** What moved net worth, on stub data (MA-95; board MA-95 b 2b, the parts ranked, with the saving beside them). The
 * attribution engine (ARCHITECTURE §6.2, MA-315) splits a change in net worth between two dates into parts that add up
 * to it (Saved, Markets, Currency, Accrual, Revaluations, Corrections, Other), each with the records behind it, and a
 * second split says where the saving went. `explainChange` is what its tool `explain_change(scope, from, to)` returns
 * for the month the scenes closed (MA-380: November, to the Tue 1 Dec close), on household-v5's records; `buildMoved`
 * puts it on Home's two cards in the member's view and currency.
 *
 * Each part is its records, added, each worked out from the record as it stands: Saved is each member's take-home
 * (`salary_net_month_gbp`), less the month's spending (the scenes' `budget_close`, kept under the admin as the Budget
 * puts it) and each loan's month of interest at its rate; Markets each priced holding's month at its growth rate;
 * Accrual each deposit, policy and pension's month at its contract rate; Currency what each rupee record's value in
 * pounds moved by as the rupee drifted over the month (the plans' inflation gap); Corrections what an admin corrected
 * in place. Where the saving went is the month's surplus, the SIP and the loans paid down (`budget_close`). Each record
 * carries its owners and is split between the members by largest remainder, so a member's view is their share and the
 * members add up to the household. The review scenarios (markets fell, net worth fell, no prices yet, the first day of
 * a month) are the board's states. Nothing here is an engine. */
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
import { SCENES } from './figures-v5.ts';
import { StubHousehold, type Share } from './household.ts';
import { inCurrency } from './rates.ts';
import { HOUSEHOLD, largestRemainder, toGbp, totals, weight, type View } from './sums.ts';

/** The board's states of the card: the month as it stands (`october`, the id it was drawn with), two in which markets
 * fell, the night before the first prices, and the first day of a month. */
export type MovedScenario = 'october' | 'markets-fell' | 'net-fell' | 'no-prices' | 'first-day';

/** The month the card explains: from the first of the scenes' closed month to the close the prices are at. */
export const MOVED_FROM = `${SCENES.budget_close.month}-01`;
export const MOVED_TO = SCENES.clock.prices_as_of;

/** The kinds priced each day (Markets), and the kinds that accrue at a contract rate (Accrual). */
const PRICED = new Set(['share', 'mutual_fund', 'oeic', 'etf', 'commodity_etc']);
const ACCRUES: Readonly<Record<string, readonly [string, string]>> = {
	workplace_pension: ['pension', 'pensions'],
	sipp: ['pension', 'pensions'],
	nps: ['pension', 'pensions'],
	fixed_deposit: ['deposit', 'deposits'],
	fixed_saver: ['deposit', 'deposits'],
	kvp: ['deposit', 'deposits'],
	mis: ['deposit', 'deposits'],
	endowment: ['policy', 'policies'],
	ulip: ['policy', 'policies'],
	ppf: ['PPF', 'PPF']
};
/** A part's opened row lists this many records, and groups the rest in one row. */
const LISTED = 3;

type Moving = 'saved' | 'markets' | 'currency' | 'accrual' | 'corrections';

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
	/** The asset or debt kind, for the words. */
	of?: string;
	owners: readonly Share[];
	/** What it moved the household's net worth by, in pounds. */
	gbp: number;
}

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
const monthly = (rate: number) => (1 + rate) ** (1 / 12) - 1;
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
] as const;
const monthOf = (iso: string) => MONTHS[Number(iso.slice(5, 7)) - 1] ?? '';
const monthBefore = (iso: string) => MONTHS[(Number(iso.slice(5, 7)) + 10) % 12] ?? '';
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
/** A record's name before its lender or its account: "Mortgage", "Home loan". */
const lead = (name: string) => name.split(' · ')[0] ?? name;

/** Whole numbers in proportion to `values` that add up to `total` exactly. */
function apportion(values: readonly number[], total: number): number[] {
	const whole = sum(values);
	if (whole === 0) return values.map(() => 0);
	return largestRemainder(
		values.map((v) => (v * total) / whole),
		total
	);
}

/** The rupee's rate at the start of the month: today's, less a month of the drift the plans assume (the gap between
 * India's and the UK's inflation), to two places. */
export function startRate(h: StubHousehold): number {
	const keys = h.plansSet.settings.inflation_keys;
	const drift = (keys.India ?? 0) - (keys.UK ?? 0);
	return Math.round((Number(h.rates.perPound.INR) / (1 + drift) ** (1 / 12)) * 100) / 100;
}

/** The month's parts for the household, record by record, in pounds, as the household stands now. */
function monthParts(h: StubHousehold): Record<Moving, Kept[]> {
	const close = h.scenes.budget_close;
	const year = close.month.slice(0, 4);
	const admin = h.members.find((m) => m.admin)?.id ?? h.me;
	const defaultRate = h.figures.growth_policy?.default_rate ?? 0;
	const rateOf = (a: { rate?: number; growth?: { rate: number | null; contract_rate?: number | null } }) =>
		a.rate ?? a.growth?.rate ?? a.growth?.contract_rate ?? defaultRate;
	const now = Number(h.rates.perPound.INR);
	const before = startRate(h);

	const saved: Kept[] = [
		...h.members
			.filter((m) => (m.salary_net_month_gbp?.[year] ?? 0) > 0)
			.map((m): Kept => ({
				id: `pay-${m.id}`,
				name: m.name,
				group: 'pay',
				kind: 'budget',
				owners: [[m.id, 100]],
				gbp: m.salary_net_month_gbp?.[year] ?? 0
			})),
		...(close.spend_actual > 0
			? [
					{
						id: 'spending',
						name: 'Spending',
						group: 'spend' as const,
						kind: 'budget' as const,
						owners: [[admin, 100]] as const,
						gbp: -close.spend_actual
					}
				]
			: []),
		...h.debts
			.filter((d) => d.rate !== undefined && d.balance > 0)
			.map((d): Kept => ({
				id: d.id,
				name: d.name,
				group: 'interest',
				kind: 'debt',
				of: d.kind,
				owners: d.owners,
				gbp: -toGbp((d.balance * (d.rate ?? 0)) / 12, d.ccy, h.rates)
			}))
	];
	const markets = h.assets
		.filter((a) => PRICED.has(a.kind) && a.value > 0)
		.map((a): Kept => ({
			id: a.id,
			name: a.name,
			kind: 'asset',
			of: a.kind,
			owners: a.owners,
			gbp: toGbp(a.value, a.ccy, h.rates) * monthly(rateOf(a))
		}));
	const accrual = h.assets
		.filter((a) => ACCRUES[a.kind] !== undefined && a.liquidity !== 'matured' && a.value > 0)
		.map((a): Kept => ({
			id: a.id,
			name: a.name,
			kind: 'asset',
			of: a.kind,
			owners: a.owners,
			gbp: toGbp(a.value, a.ccy, h.rates) * monthly(rateOf(a))
		}));
	// Each rupee record's value in pounds moved as the rupee drifted; a loan owed in rupees moved the other way.
	const drift = (inr: number) => inr / now - inr / before;
	const currency: Kept[] = [
		...h.assets
			.filter((a) => a.ccy === 'INR' && a.value !== 0)
			.map((a): Kept => ({ id: a.id, name: a.name, kind: 'asset', of: a.kind, owners: a.owners, gbp: drift(a.value) })),
		...h.debts
			.filter((d) => d.ccy === 'INR' && d.balance !== 0)
			.map((d): Kept => ({
				id: d.id,
				name: d.name,
				kind: 'debt',
				of: d.kind,
				owners: d.owners,
				gbp: -drift(d.balance)
			}))
	];
	// A value an admin corrected in place moved net worth by what it changed, in pounds.
	const corrections: Kept[] = h.recordCorrections.flatMap((c): Kept[] => {
		const a = h.assets.find((x) => x.id === c.recordId);
		if (a && c.field === 'value') {
			const gbp = toGbp(Number(c.value) - Number(c.was), a.ccy, h.rates);
			return [{ id: a.id, name: a.name, kind: 'asset', of: a.kind, owners: a.owners, gbp }];
		}
		const d = h.debts.find((x) => x.id === c.recordId);
		if (d && c.field === 'balance') {
			const gbp = -toGbp(Number(c.value) - Number(c.was), d.ccy, h.rates);
			return [{ id: d.id, name: d.name, kind: 'debt', of: d.kind, owners: d.owners, gbp }];
		}
		return [];
	});
	return { saved, markets, currency, accrual, corrections };
}

/** A record's whole pounds split between the members by their shares, adding up to the record's own whole pounds. */
function splitOf(h: StubHousehold, r: Kept): Map<string, number> {
	const whole = Math.round(r.gbp);
	const raw = h.members.map((m) => whole * weight(r.owners, m.id));
	const counted = Math.abs(sum(raw) - whole) < 1e-6 ? whole : Math.round(sum(raw));
	const parts = largestRemainder(raw, counted);
	return new Map(h.members.map((m, i) => [m.id, parts[i] ?? 0]));
}

/** The view's share of each record, in whole pounds; a record the view holds none of is left out. */
function inView(h: StubHousehold, records: readonly Kept[], view: View): Kept[] {
	if (view === HOUSEHOLD) return records.map((r) => ({ ...r, gbp: Math.round(r.gbp) }));
	return records.filter((r) => weight(r.owners, view) > 0).map((r) => ({ ...r, gbp: splitOf(h, r).get(view) ?? 0 }));
}

/** Markets in the review states where the market fell: a fall of half, or one and a half times, what the month's other
 * parts added, spread over the holdings in proportion. */
function markets(parts: Record<Moving, Kept[]>, scenario: MovedScenario): Kept[] {
	if (scenario !== 'markets-fell' && scenario !== 'net-fell') return parts.markets;
	const rest = Math.round(sum([...parts.saved, ...parts.currency, ...parts.accrual].map((r) => r.gbp)));
	const target = -Math.round(Math.abs(rest) * (scenario === 'markets-fell' ? 0.5 : 1.5));
	const moved = apportion(
		parts.markets.map((r) => r.gbp),
		target
	);
	return parts.markets.map((r, i) => ({ ...r, gbp: moved[i] ?? 0 }));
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

/** The view's net worth as the night's figures left it: the figure set's household before anything the session did.
 * A household not built from its figure set (one built empty) has no night's figures: it is as it stands. */
function nightNet(h: StubHousehold, view: View): number {
	const fromSet = h.figures.assets.some((a) => a.stale !== true && h.assets.some((x) => x.id === a.id));
	const night = fromSet ? new StubHousehold({ figures: h.figures, scenes: h.scenes, plans: h.plansSet }) : h;
	return totals(night, view).net;
}

/** The household's saving for the month, as the scenes closed it: the surplus kept as cash, the SIP into investments,
 * and the rest of Saved paid down the loans; a member's share of each by the records behind it. */
function savingOf(h: StubHousehold, view: View, saved: (v: View) => number) {
	const close = h.scenes.budget_close;
	const house = { cash: 0, principal: 0, investments: close.sip_gbp };
	house.cash = close.surplus_actual;
	house.principal = saved(HOUSEHOLD) - house.cash - house.investments;
	if (view === HOUSEHOLD) return house;
	// The SIP, by the owners of the records it goes into.
	const sips = h.assets.filter((a) => a.sip !== undefined);
	const sipGbp = sips.map((a) => toGbp(a.sip?.[0] ?? 0, a.ccy, h.rates));
	const invested = apportion(sipGbp, house.investments);
	// The loans paid down, each loan's payment less its interest, the household's principal in proportion.
	const loans = h.debts.filter((d) => d.payment !== undefined && d.balance > 0);
	const principalOf = loans.map((d) =>
		Math.max(0, toGbp((d.payment ?? 0) - (d.balance * (d.rate ?? 0)) / 12, d.ccy, h.rates))
	);
	const paid = apportion(principalOf, house.principal);
	const share = (records: readonly { owners: readonly Share[] }[], amounts: readonly number[]) =>
		sum(
			records.map(
				(r, i) => splitOf(h, { id: '', name: '', kind: 'asset', owners: r.owners, gbp: amounts[i] ?? 0 }).get(view) ?? 0
			)
		);
	const investments = share(sips, invested);
	const principal = share(loans, paid);
	return { cash: saved(view) - principal - investments, principal, investments };
}

/** `explain_change(scope, the closed month's first → the prices' close)` for the view, on the household as it stands;
 * `undefined` for a household with no records, which has no card. */
export function explainChange(
	h: StubHousehold,
	view: View,
	scenario: MovedScenario = 'october'
): ExplainChange | undefined {
	if (h.empty) return undefined;
	const waits = scenario === 'no-prices';
	const all = monthParts(h);
	const kept: Record<Moving, Kept[]> = {
		saved: inView(h, all.saved, view),
		markets: inView(h, markets(all, scenario), view),
		currency: inView(h, all.currency, view),
		accrual: inView(h, all.accrual, view),
		corrections: inView(h, all.corrections, view)
	};
	const total = (id: Moving) => sum(kept[id].map((r) => r.gbp));
	const known =
		total('saved') + total('accrual') + total('corrections') + (waits ? 0 : total('markets') + total('currency'));
	const now = totals(h, view).net;
	// The month began at the night's net worth less what the month's parts moved as the market went (the corrections
	// came today; a review state's own Markets does not move the start). Other is what moved net worth since the night's
	// figures, held with its record; at rest it is £0.
	const month = sum(
		[all.saved, all.markets, all.currency, all.accrual].flatMap((records) => inView(h, records, view).map((r) => r.gbp))
	);
	const start = nightNet(h, view) - month;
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
	const part = (id: Moving, wait = false): ExplainPart => ({
		part: id,
		amount: wait ? null : String(total(id)),
		records: wait ? [] : kept[id].map(record)
	});
	const savedIn = (v: View) => sum(inView(h, all.saved, v).map((r) => r.gbp));
	const split = savingOf(h, view, savedIn);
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
			part('corrections'),
			{ part: 'other', amount: String(residual), records: otherRecords }
		],
		saving: [
			{ into: 'cash', amount: String(split.cash) },
			{ into: 'principal', amount: String(split.principal) },
			{ into: 'investments', amount: String(split.investments) }
		],
		residual: '0',
		method: `day by day, ${String(daysBetween(MOVED_FROM, MOVED_TO))} days; each day’s flows at that day’s rate`,
		prices: `${dayLabel(h.scenes.clock.prices_as_of)} close · ECB reference rates, daily`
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

const t = (text: string): Said => ({ text });
const f = (fig: Fig): Said => ({ fig });
const fig = (n: number, currency: Currency, pre = ''): Fig => ({
	amount: String(Math.abs(Math.round(n))),
	currency,
	...(pre ? { pre } : {})
});
const signed = (n: number, currency: Currency): Fig => fig(n, currency, n < 0 ? '▼ ' : '▲ ');
/** One loan, held jointly: a member's line names it as "half the mortgage". */
const jointOnly = (loans: readonly ExplainRecord[]) => loans.length === 1 && (loans[0]?.owners.length ?? 0) > 1;
const listed = (names: readonly string[]) =>
	names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`;

interface Reader {
	h: StubHousehold;
	view: View;
	/** The view's name in the head's pill: "Household", "Me", or the member's name. */
	label: string;
	currency: DisplayCurrency;
	member: boolean;
	/** The rate the card's figures are at, and the start of the month's. */
	rate: number;
	startRate: number;
}

/** A joint record as a member's line names it: "half the mortgage", or "a share of" a record held three ways. */
function shareWords(r: Reader, owners: readonly Share[], name: string): string {
	if (!r.member || owners.length < 2) return name;
	const w = weight(owners, r.view);
	return `${w === 0.5 ? 'half' : 'a share of'} ${name.startsWith('the ') ? name : `the ${name.toLowerCase()}`}`;
}

/** Each part's amount in the member's currency: pounds as they are; in another currency each part at the day's rate,
 * Currency taking the difference between the start at the month's first rate and the end at today's, so the parts still
 * add up to the change. */
function amounts(e: ExplainChange, r: Reader, endShown: number | undefined) {
	const gbp = new Map(e.parts.map((p) => [p.part, p.amount === null ? null : Number(p.amount)]));
	const start = Math.round(Number(e.start) * r.startRate);
	if (r.currency === 'GBP') return { start, end: endShown, parts: gbp };
	const out = new Map<MovedPartId, number | null>();
	for (const [id, v] of gbp) out.set(id, v === null ? null : Math.round(v * r.rate));
	const currency = out.get('currency');
	if (currency !== null && currency !== undefined && endShown !== undefined) {
		const rest = sum([...out].filter(([id]) => id !== 'currency').map(([, v]) => v ?? 0));
		out.set('currency', endShown - start - rest);
	}
	return { start, end: endShown, parts: out };
}

function savedNote(e: ExplainChange, r: Reader): Said[] {
	if (r.currency !== 'GBP') return [t('take-home less spending and loan interest, each day at its rate')];
	const records = e.parts[0]?.records ?? [];
	const of = (group: ExplainRecord['group']) =>
		sum(records.filter((x) => x.group === group).map((x) => Number(x.amount)));
	const loans = records.filter((x) => x.group === 'interest');
	const interest =
		r.member && jointOnly(loans) && loans[0]
			? `${shareWords(r, loans[0].owners, lead(loans[0].name))} interest`
			: 'loan interest';
	// The spending sits under the admin, as Budget puts it, so a view with none says only the interest (MA-95).
	const spend = -of('spend');
	return [
		t('take-home '),
		f(fig(of('pay'), 'GBP')),
		...(spend === 0 ? [] : [t(', less spending '), f(fig(spend, 'GBP')), t(` and ${interest} `)]),
		...(spend === 0 ? [t(`, less ${interest} `)] : []),
		f(fig(-of('interest'), 'GBP'))
	];
}

/** "2 pensions, 30 deposits, 6 policies and PPF": what accrues, by kind. */
function accruing(records: readonly ExplainRecord[], kinds: ReadonlyMap<string, string | undefined>): string {
	const counted = new Map<string, { n: number; words: readonly [string, string] }>();
	for (const x of records) {
		const words = ACCRUES[kinds.get(x.id) ?? ''] ?? ([x.name, x.name] as const);
		const k = counted.get(words[0]);
		counted.set(words[0], { n: (k?.n ?? 0) + 1, words });
	}
	return listed(
		[...counted.values()].map(({ n, words }) =>
			words[0] === words[1] ? words[0] : n === 1 ? `1 ${words[0]}` : `${String(n)} ${words[1]}`
		)
	);
}

/** Each part's line, in the board's words. */
function noteOf(
	id: MovedPartId,
	e: ExplainChange,
	r: Reader,
	scenario: MovedScenario,
	v: number | null,
	kinds: ReadonlyMap<string, string | undefined>
): Said[] {
	const records = e.parts.find((p) => p.part === id)?.records ?? [];
	const shortName = (x: ExplainRecord) => shareWords(r, x.owners, lead(x.name));
	const priceDay = dayLabel(r.h.scenes.clock.prices_as_of);
	if (v === null) return [t(id === 'markets' ? 'waits for the first prices' : 'waits for the first exchange rates')];
	switch (id) {
		case 'saved':
			return savedNote(e, r);
		case 'markets': {
			if (r.member && records.length <= 2)
				return [t(`${String(records.length)} funds: ${listed(records.map((x) => lead(x.name)))}`)];
			const fell = scenario === 'markets-fell' || scenario === 'net-fell' ? ' fell' : '';
			return [t(`${String(records.length)} funds and shares${fell}, at the ${priceDay} close`)];
		}
		case 'currency': {
			const today = rateText('INR', r.h.rates);
			const before = `₹${startRate(r.h).toFixed(2)}`;
			if (r.currency === 'INR') return [t(`the pound rose, ${before} to ${today}, on the UK records`)];
			const way = v < 0 ? 'fell' : 'rose';
			if (r.member && records.length <= 3) return [t(`the rupee ${way}, on ${listed(records.map(shortName))}`)];
			return [t(`the rupee ${way}, ${before} to ${today} a pound, on the ${String(records.length)} Indian records`)];
		}
		case 'accrual': {
			if (scenario === 'no-prices') return [t('interest at contract rates needs no price')];
			const ranked = [...records].sort((a, b) => Math.abs(Number(b.amount)) - Math.abs(Number(a.amount)));
			if (r.member && ranked.length <= 3) return [t(`${listed(ranked.map(shortName))}, at contract rates`)];
			return [t(`interest and growth at contract rates: ${accruing(records, kinds)}`)];
		}
		case 'corrections':
			return [t(`${listed(records.map((x) => lead(x.name)))}, corrected in place`)];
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
	const month = monthOf(MOVED_FROM);
	const row = (rid: string, name: string, note: Said[], n: number, href: string): MovedRecord => ({
		id: rid,
		name,
		note,
		fig: signed(n, c),
		up: n >= 0,
		href
	});
	if (id === 'saved') {
		const words = (g: readonly ExplainRecord[]): Said[] =>
			c === 'GBP'
				? g.flatMap((x, i) => [
						t(`${i > 0 ? ', ' : ''}${shareWords(r, x.owners, x.name)} `),
						f(fig(Number(x.amount), 'GBP'))
					])
				: [t(listed(g.map((x) => shareWords(r, x.owners, x.name))))];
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
		const categories = r.h.scenes.budget_close.plan.length;
		return groups.map((g, i) =>
			row(
				g.id,
				g.name,
				g.id === 'spend' ? [t(`${String(categories)} categories, ${month}’s budget`)] : words(g.records),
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
	const named = (owners: readonly Share[]) => owners.map(([m]) => r.h.member(m)?.name ?? m).join(' and ');
	const whose = (x: ExplainRecord) =>
		x.kind === 'debt' && id === 'currency'
			? `${named(x.owners)}: owed in rupees, so it fell in pounds`
			: named(x.owners);
	const rows = ranked.map((x, i) => row(x.id, x.name, [t(whose(x))], values[i] ?? 0, x.href));
	// A long part keeps its largest records and groups the rest, as the board draws the Currency part.
	if (rows.length > LISTED + 1) {
		const rest = ranked.slice(LISTED);
		const names = rest.slice(0, LISTED).map((x) => lead(x.name));
		const more =
			rest.length > LISTED ? `${names.join(', ')} and ${String(rest.length - LISTED)} others` : listed(names);
		const what = id === 'currency' ? 'Indian records' : id === 'markets' ? 'holdings' : 'records';
		return [
			...rows.slice(0, LISTED),
			row('more', `${String(rest.length)} more ${what}`, [t(more)], sum(values.slice(LISTED)), '/assets')
		];
	}
	return rows;
}

function recordsNoteOf(id: MovedPartId, r: Reader): string {
	const at =
		r.currency === 'GBP'
			? `in pounds at £1 = ${rateText('INR', r.h.rates)}`
			: `in ${MONEY_WORD[r.currency]} at £1 = ${rateText(r.currency, r.h.rates)}`;
	switch (id) {
		case 'saved':
			return `From ${monthOf(MOVED_FROM)}’s budget and the loans’ statements. Paying down a loan is not here: it is where the saving went.`;
		case 'markets':
			return `Each holding’s price change in its own currency, ${at}. A holding opens its page and its events.`;
		case 'currency':
			return r.currency === 'INR'
				? 'In rupees, Currency is the pound’s rise on the UK records; each Indian record’s rupee value did not change.'
				: 'What each Indian record’s value in pounds moved by as the rupee fell; its own rupee value did not change.';
		case 'accrual':
			return 'Interest and growth at each record’s contract rate. A record opens its page and its events.';
		case 'corrections':
			return 'Values an admin corrected in place, each with its audit row.';
		default:
			return 'What moved net worth since the night’s figures, with its record.';
	}
}

/** The month's parts on Home, ranked by size, each with its bar on one scale from no change. */
function partsOf(e: ExplainChange, r: Reader, scenario: MovedScenario, shown: ReturnType<typeof amounts>) {
	const moving = ['saved', 'markets', 'currency', 'accrual', 'revaluations', 'corrections', 'other'] as const;
	const kinds = new Map([...r.h.assets, ...r.h.debts].map((x) => [x.id, x.kind]));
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
			note: noteOf(id, e, r, scenario, v, kinds),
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
			note: noteOf(id, e, r, scenario, null, kinds),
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

/** "Revaluations, corrections and other: none. Nothing revalued, corrected, opened or closed in November." */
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
	const nothing = done.length > 0 ? ` Nothing ${ors} in ${monthOf(MOVED_FROM)}.` : '';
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
	const mine = <T extends { owners: readonly Share[] }>(xs: readonly T[]) =>
		xs.filter((x) => weight(x.owners, r.view) > 0);
	const loans = e.parts[0]?.records.filter((x) => x.group === 'interest').length ?? 0;
	const priced = mine(r.h.assets).filter((a) => PRICED.has(a.kind) && a.value > 0).length;
	const rupees = mine([...r.h.assets, ...r.h.debts]).filter((x) => x.ccy === 'INR').length;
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
						`${String(count('markets') || priced)} priced · ${String(rupees)} in rupees · ${String(count('accrual'))} accruing · ${String(loans)} ${loans === 1 ? 'loan' : 'loans'}`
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
		startRate: currency === 'INR' ? startRate(h) : rate
	};
}

function movedOf(h: StubHousehold, r: Reader, scenario: MovedScenario, e: ExplainChange): Moved {
	const month = monthOf(MOVED_FROM);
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
	const aside = `${r.member ? `${r.label} · ` : ''}${month}, to ${dayLabel(MOVED_TO)}`;
	const why = `Why did ${r.member ? (r.view === h.me ? 'my net worth' : `${h.member(r.view)?.name ?? r.label}’s net worth`) : 'net worth'} change in ${month}?`;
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
				t(` at the end of ${monthBefore(MOVED_FROM)} to `),
				f(fig(shown.end, r.currency)),
				t(' today')
			]
		},
		...(zero ? { zero } : {}),
		total: { fig: signed(change, r.currency), up }
	};
}

function savingSplit(e: ExplainChange, r: Reader, saved: number): SavingSplit {
	const month = monthOf(MOVED_FROM);
	const into = new Map(e.saving.map((s) => [s.into, Number(s.amount)]));
	const gbp = [into.get('cash') ?? 0, into.get('principal') ?? 0, into.get('investments') ?? 0];
	const values =
		r.currency === 'GBP'
			? gbp
			: apportion(
					gbp.map((v) => v * r.rate),
					saved
				);
	const total = sum(values);
	const shares = largestRemainder(
		values.map((v) => (total === 0 ? 0 : (v * 100) / total)),
		total === 0 ? 0 : 100
	);
	const whose = r.view === r.h.me ? 'your' : `${r.h.member(r.view)?.name ?? r.label}’s`;
	const loans = e.parts[0]?.records.filter((x) => x.group === 'interest') ?? [];
	const interest = -sum(loans.map((x) => Number(x.amount)));
	const sip = r.h.assets.find((a) => a.sip !== undefined);
	const principal: Said[] = !r.member
		? r.currency === 'GBP'
			? [
					t('principal: EMIs '),
					f(fig((values[1] ?? 0) + interest, 'GBP')),
					t(', less interest '),
					f(fig(interest, 'GBP'))
				]
			: [t('principal: the EMIs, less their interest')]
		: jointOnly(loans) && loans[0]
			? [t(`${shareWords(r, loans[0].owners, lead(loans[0].name))} principal`)]
			: [t(`${whose} share of the loans’ principal`)];
	const rows: SavingSplit['rows'] = [
		{
			id: 'cash' as const,
			label: 'Cash',
			note: [t(r.member ? `${whose} share of ${month}’s surplus` : `kept in the accounts: ${month}’s surplus`)],
			i: 0
		},
		{ id: 'principal' as const, label: 'Loans paid down', note: principal, i: 1 },
		{
			id: 'investments' as const,
			label: 'Investments',
			note: [t(sip ? `the SIP into ${lead(sip.name)}` : 'the SIP')],
			i: 2
		}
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
		aside: [t('the '), f(fig(saved, r.currency)), t(` saved in ${month}`)],
		rows,
		note: 'Paying down a loan moves money from cash to the debt, so it does not change net worth: it is where the saving went, not a cause of the change.',
		link: { text: `${month}’s budget`, href: '/budget' }
	};
}

/** What moved net worth and where the saving went, on Home, for the view and currency the member reads; `undefined`
 * for a household with no records. On the first day of a month there are no parts yet and no saving: the month
 * before, closed, is one tap away. */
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
		const first = `${household.today.slice(0, 7)}-01`;
		const closed = monthOf(MOVED_FROM);
		return {
			moved: {
				state: 'first-day',
				title: moved.title,
				aside: `${r.member ? `${label} · ` : ''}${monthOf(first)}, from ${dayLabel(first)}`,
				wait: {
					title: 'Nothing yet this month',
					text: `${monthOf(first)}’s parts start with tomorrow morning’s figures. ${closed}’s, closed, stay one tap away.`
				},
				parts: [],
				previous: {
					label: closed,
					note: `closed · ${moved.parts.map((p) => p.label.toLowerCase()).join(', ')}`,
					moved: { ...moved, aside: `${r.member ? `${label} · ` : ''}${closed}, closed` }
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
