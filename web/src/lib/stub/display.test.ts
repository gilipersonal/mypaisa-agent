// MA-486: the stub's Home, What we own and owe, Assets and Debts say the same totals of the same records, to the unit,
// in every currency and view, as the backend's do (`backend/tests/unit/test_home_equals_assets_and_debts.py`). On
// household-v5, and on a copy of it whose rupees and pounds round awkwardly. MA-488: a member's part of what is owned
// or owed is one figure, in every currency and on every page that names it, on many made-up households too.
import { describe, expect, it } from 'vitest';
import { timeOf } from '#lib/chat/days.ts';
import { convert } from '#lib/formatting/fx.ts';
import type { DisplayCurrency, Fig, Overview, Part } from '#lib/wealth/overview.ts';
import { NO_FILTERS, type PartsChart } from '#lib/wealth/records.ts';
import { buildAssets } from './assets.ts';
import { buildDebts, monthsAhead } from './debts.ts';
import { inDisplay, netWorth, shareHeld, shareOut } from './display.ts';
import { exactOf } from './exact.ts';
import { buildOwnOwe } from './home-charts.ts';
import {
	StubHousehold,
	type RecordCurrency,
	type Share,
	type StubAsset,
	type StubDebt,
	type StubMember
} from './household.ts';
import { figuresWith, MEMBERS } from './oracle.ts';
import { buildOverview } from './overview.ts';
import { monzoSavings } from './records.ts';
import { HOUSEHOLD, totals } from './sums.ts';

const CURRENCIES: readonly DisplayCurrency[] = ['GBP', 'INR', 'USD', 'EUR'];
const VIEWS = [HOUSEHOLD, ...MEMBERS.map((m) => m.id)];

/** household-v5 with paise, pence just under a half, and joint rupees that halve to .50. */
const awkward = () =>
	new StubHousehold({
		figures: figuresWith((set) => {
			set.assets.forEach((a, i) => (a.value += [0.49, 1, 0.45][i % 3] ?? 0));
			set.debts.forEach((d, i) => {
				if (d.balance > 0) d.balance += d.ccy === 'INR' ? 1 : ([0.47, 0.49][i % 2] ?? 0);
			});
		})
	});

const add = (figs: readonly Fig[]) => figs.reduce((n, f) => n + Number(f.amount), 0);

function part<K extends Part['kind']>(o: Overview, id: string, kind: K): Extract<Part, { kind: K }> {
	const cards = o.rows.flatMap((r) => r.columns.flat()).filter((c) => c.id === id);
	const found = cards.flatMap((c) => c.parts).find((p): p is Extract<Part, { kind: K }> => p.kind === kind);
	if (!found) throw new Error(`No ${kind} on ${id}.`);
	return found;
}

/** Every figure Home says differently from Assets and Debts, or that does not add up. */
function faults(h: StubHousehold, view: string, c: DisplayCurrency): string[] {
	const home = buildOverview(h, view, c);
	const ring = buildOwnOwe(h, view, c);
	const assets = buildAssets(h, view, c, NO_FILTERS);
	const own = Number(assets.summary.hero.total.amount);
	const owe = Number(buildDebts(h, view, c).summary.hero.total.amount);
	const runoff = home.rows.flatMap((r) => r.columns.flat()).find((x) => x.id === 'runoff');
	const pairs: [string, unknown, unknown][] = [
		['net worth', Number(home.hero.net?.amount), own - owe],
		['owned', add(part(home, 'liquidity', 'stack').items.map((i) => i.fig)), own],
		['owed', Number(runoff?.asideFig?.amount), owe],
		['the ring’s own', Number(ring.own.amount), own],
		['the ring’s owed', Number(ring.owe.amount), owe],
		['the countries', add(part(home, 'by-country', 'meters').items.map((i) => i.fig)), own - owe]
	];
	if (view === HOUSEHOLD)
		pairs.push(['the members', add(part(home, 'by-member', 'meters').items.map((i) => i.fig)), own - owe]);
	if (c !== 'GBP') {
		pairs.push(['the loans', add(ring.loans.map((l) => l.fig)), owe]);
		pairs.push(['the kinds', ring.kinds.map((k) => k.fig.amount), assets.summary.byKind?.map((k) => k.fig.amount)]);
	}
	return pairs
		.filter(([, a, b]) => JSON.stringify(a) !== JSON.stringify(b))
		.map(([what, a, b]) => `${what}: Home says ${String(a)}, and it is ${String(b)}`);
}

describe('MA-486: Home, Assets and Debts say one total of the same records', () => {
	it.each(VIEWS.flatMap((view) => CURRENCIES.map((c) => [view, c] as const)))(
		'MA-486: household-v5, %s in %s',
		(view, c) => {
			expect(faults(new StubHousehold(), view, c)).toEqual([]);
		}
	);

	it.each(VIEWS.flatMap((view) => CURRENCIES.map((c) => [view, c] as const)))(
		'MA-486, MA-488: a household that rounds awkwardly, %s in %s',
		(view, c) => {
			expect(faults(awkward(), view, c)).toEqual([]);
		}
	);

	it('MA-486: in pounds the sums are the totals, as they were', () => {
		for (const h of [new StubHousehold(), awkward()])
			for (const view of VIEWS) {
				expect(inDisplay(h, view, 'GBP')).toEqual(totals(h, view));
				expect(netWorth(h, 'GBP', view)).toBe(totals(h, view).net);
			}
	});

	it('MA-486: a loan kept in the page’s currency reads its own balance on the ring', () => {
		const h = awkward();
		const inr = buildOwnOwe(h, HOUSEHOLD, 'INR').loans;
		for (const d of h.debts.filter((x) => x.ccy === 'INR' && x.balance > 0))
			expect(inr.find((l) => l.id === d.id)?.fig.amount).toBe(String(Math.round(d.balance)));
	});
});

describe('MA-486: splits that add up', () => {
	const of = (...values: string[]) => values.map(exactOf);

	it('a part that is held reads its own figure, and the others share the rest', () => {
		const parts = of('100.6', '50.3', '20.3');
		expect(shareHeld(parts, [true, false, false], 171n, 'INR')).toEqual([101n, 50n, 20n]);
		expect(shareHeld(parts, [true, false, false], 172n, 'INR')).toEqual([101n, 51n, 20n]);
		// nothing is left to take the unit, or less than nothing: every part shares the total
		expect(shareHeld(of('100.5', '100.5'), [true, true], 201n, 'INR')).toEqual([101n, 100n]);
		expect(shareHeld(of('100.6', '0.1'), [true, false], 100n, 'INR')).toEqual([100n, 0n]);
	});

	it('a part with nothing is given nothing, however far the total stands from the parts', () => {
		expect(shareOut(of('10.9', '0'), 12n, 'USD')).toEqual([12n, 0n]);
		expect(shareOut(of('10.9', '4.2'), 13n, 'USD')).toEqual([9n, 4n]);
		expect(shareOut(of('0', '0'), 0n, 'EUR')).toEqual([0n, 0n]);
	});
});

/* ---------- MA-488: a member's part, the same everywhere ---------- */

/** The same numbers in every run: a small generator from a seed (mulberry32). */
function chance(seed: number) {
	let a = seed;
	const next = () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	const pick = <T>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)] as T;
	return { next, pick, upTo: (n: number) => Math.floor(next() * (n + 1)) };
}

const PEOPLE: readonly StubMember[] = [
	{ id: 'ana', name: 'Ana', role: 'owner', admin: true, access: 'admin' },
	{ id: 'ben', name: 'Ben', role: 'member', admin: false, access: 'standard' },
	{ id: 'vee', name: 'Vee', role: 'viewer', admin: false, access: 'standard' },
	{ id: 'cal', name: 'Cal', role: 'member', admin: false, access: 'standard' },
	{ id: 'dot', name: 'Dot', role: 'member', admin: false, access: 'standard' }
];
const SPLITS: readonly (readonly number[])[] = [
	[100],
	[100],
	[50, 50],
	[33.34, 33.33, 33.33],
	[74.51, 25.49],
	[12.5, 87.5]
];

const assetOf = (id: string, over: Partial<StubAsset>): StubAsset => ({
	id,
	kind: 'cash',
	name: `Pot ${id}`,
	country: 'UK',
	ccy: 'GBP',
	owners: [['ana', 100]],
	value: 100,
	liquidity: 'liquid',
	...over
});
const debtOf = (id: string, over: Partial<StubDebt>): StubDebt => ({
	id,
	kind: 'personal_loan',
	name: `Loan ${id}`,
	country: 'UK',
	ccy: 'GBP',
	owners: [['ana', 100]],
	balance: 100,
	autopay: true,
	...over
});

const made = (members: readonly StubMember[], assets: readonly StubAsset[], debts: readonly StubDebt[]) =>
	new StubHousehold({
		figures: figuresWith((set) => {
			Object.assign(set, { members, assets, debts });
		})
	});

/** A made-up household: two to five members, a viewer among them, each record at a share of its own, in any of the four
 * currencies, most of it a few hundred so a unit shows. Someone may own or owe nothing. */
function household(seed: number): StubHousehold {
	const { next, pick, upTo } = chance(seed);
	const members = PEOPLE.slice(0, 2 + upTo(3));
	const owners = (): Share[] => {
		const split = pick(SPLITS.filter((s) => s.length <= members.length));
		const from = upTo(members.length - 1);
		return split.map((pc, i) => [members[(from + i) % members.length]?.id ?? 'ana', pc] as const);
	};
	const place = (): { country: 'UK' | 'IN'; ccy: RecordCurrency } =>
		pick([
			{ country: 'UK', ccy: 'GBP' },
			{ country: 'UK', ccy: 'GBP' },
			{ country: 'IN', ccy: 'INR' },
			{ country: 'IN', ccy: 'INR' },
			{ country: 'UK', ccy: 'USD' },
			{ country: 'IN', ccy: 'EUR' }
		] as const);
	const amount = (ccy: RecordCurrency) =>
		Math.round(next() * (ccy === 'INR' ? 90_000 : 900) * 100 + 1) / 100 + (next() < 0.3 ? 0.5 : 0);
	const assets = Array.from({ length: 1 + upTo(8) }, (_, i) => {
		const at = place();
		const kind = pick([
			{ kind: 'cash', liquidity: 'liquid' },
			{ kind: 'share', liquidity: 'liquid' },
			{ kind: 'fixed_deposit', liquidity: 'locked until 2027-03-01', matures: '2027-03-01' },
			{ kind: 'property', liquidity: 'locked' },
			{ kind: 'workplace_pension', liquidity: 'locked until 57', unlocks_at: 57 }
		]);
		return assetOf(`a${String(i)}`, { ...at, ...kind, owners: owners(), value: Number(amount(at.ccy).toFixed(2)) });
	});
	const debts = Array.from({ length: upTo(6) }, (_, i) => {
		const at = place();
		const balance = Number(amount(at.ccy).toFixed(2));
		const terms = pick<Partial<StubDebt>>([
			{ kind: 'mortgage', payment: Number((balance / 7).toFixed(2)), rate: 0.05, payment_day: 1 + upTo(27) },
			{ kind: 'car_loan', payment: Number((balance / 3).toFixed(2)), payment_day: 5 },
			{ kind: 'personal_loan', planned_payoff: '2027-09-01' },
			{ kind: 'personal_loan', planned_payoff: '2027-06-01', rate: 0.09 },
			{ kind: 'bnpl' },
			{ kind: 'credit_card' }
		]);
		return debtOf(`d${String(i)}`, { ...at, ...terms, owners: owners(), balance });
	});
	return made(members, assets, debts);
}

/** Two people with £100.50 each, and £50.50 owed each: the pounds go 101 and 100, and 51 and 50. Vee has nothing. */
const halves = () =>
	made(
		PEOPLE.slice(0, 3),
		[
			assetOf('one', { value: 100.5 }),
			assetOf('two', { value: 100.5, owners: [['ben', 100]], country: 'IN', kind: 'property', liquidity: 'locked' })
		],
		[debtOf('three', { balance: 50.5 }), debtOf('four', { balance: 50.5, owners: [['ben', 100]] })]
	);

/** household-v5 with a savings account of £5,000.45 a member has just added. */
const saved = () => {
	const h = new StubHousehold();
	h.add(monzoSavings('5000.45', [h.members[0]?.id ?? '']), AT, 'added in the chat');
	return h;
};
const AT = new Date('2026-12-02T09:40:00Z');

const n = (f: Fig | undefined) => (f === undefined ? undefined : Number(f.amount));
/** The page whose figures beside its own are in `c`: rupees are beside pounds, and pounds beside rupees. */
const besideOf = (c: DisplayCurrency): DisplayCurrency | undefined =>
	c === 'GBP' ? 'INR' : c === 'INR' ? 'GBP' : undefined;

/** Every place a member's figures are said, in one currency: each says the same, or it is named here. */
function apart(h: StubHousehold, c: DisplayCurrency): string[] {
	const out: string[] = [];
	const home = buildOverview(h, HOUSEHOLD, c);
	const [assets, debts] = [buildAssets(h, HOUSEHOLD, c), buildDebts(h, HOUSEHOLD, c)];
	const beside = besideOf(c);
	const [besideAssets, besideDebts] = beside
		? [buildAssets(h, HOUSEHOLD, beside), buildDebts(h, HOUSEHOLD, beside)]
		: [undefined, undefined];
	const chartPart = (page: { summary: { chart?: PartsChart } }, id: string, member: string) =>
		page.summary.chart?.switches.find((s) => s.id === id)?.parts.find((p) => p.id === member);
	const sums = { own: 0, owe: 0, net: 0, month: 0, interest: 0 };
	h.members.forEach((m, i) => {
		const mine = buildOverview(h, m.id, c);
		const [a, d, ring] = [buildAssets(h, m.id, c), buildDebts(h, m.id, c), buildOwnOwe(h, m.id, c)];
		const has = {
			own: h.assets.some((x) => x.owners.some(([id]) => id === m.id)),
			owe: h.debts.some((x) => x.owners.some(([id]) => id === m.id))
		};
		const own = Number(a.summary.hero.total.amount);
		const owe = Number(d.summary.hero.total.amount);
		const row = debts.summary.byMember?.rows[i];
		const [month, interest] = d.summary.hero.parts.map((p) => n(p.fig) ?? 0);
		const same = (what: string, got: number | undefined, want: number) => {
			if (got !== want) out.push(`${m.name} in ${c}, ${what}: ${String(got)}, and it is ${String(want)}`);
		};
		const homeOwe = mine.rows.flatMap((r) => r.columns.flat()).find((x) => x.id === 'runoff')?.asideFig;
		same('owned, Home', add(part(mine, 'liquidity', 'stack').items.map((x) => x.fig)), own);
		same('owned, the ring', n(ring.own), own);
		same('owned, Whose and where', n(assets.summary.whose?.members[i]?.fig), own);
		if (beside) same('owned, beside', n(buildAssets(h, m.id, beside).summary.hero.alt), own);
		same('owed, Home', n(homeOwe), owe);
		same('owed, the ring', n(ring.owe), owe);
		same('owed, By member', n(row?.owes), owe);
		if (beside) same('owed, beside', n(buildDebts(h, m.id, beside).summary.hero.alt), owe);
		same('each month, By member', n(row?.month), month ?? 0);
		same('interest left, By member', n(row?.interest), interest ?? 0);
		same('net worth, Home', n(mine.hero.net), own - owe);
		same('net worth, netWorth', netWorth(h, c, m.id), own - owe);
		same('net worth, By member', n(part(home, 'by-member', 'meters').items[i]?.fig), own - owe);
		if (m.role !== 'viewer') {
			// one with nothing has no part of the bar
			const drawn = (what: string, f: Fig | undefined, want: number) => {
				if (want !== 0 || f !== undefined) same(what, n(f), want);
			};
			drawn('owned, By owner', chartPart(assets, 'owner', m.id)?.fig, own);
			drawn('owed, the chart', chartPart(debts, 'member', m.id)?.fig, owe);
			if (besideAssets) drawn('owned, By owner beside', chartPart(besideAssets, 'owner', m.id)?.alt, own);
			if (besideDebts) drawn('owed, the chart beside', chartPart(besideDebts, 'member', m.id)?.alt, owe);
		}
		if (!has.own) same('nothing owned', own, 0);
		if (!has.owe) same('nothing owed', owe, 0);
		sums.own += own;
		sums.owe += owe;
		sums.net += own - owe;
		sums.month += month ?? 0;
		sums.interest += interest ?? 0;
	});
	const total = debts.summary.byMember?.rows.at(-1);
	const all = (what: string, got: number, want: number | undefined) => {
		if (got !== want) out.push(`in ${c}, the members’ ${what} come to ${String(got)}, and it is ${String(want)}`);
	};
	all('owned', sums.own, n(assets.summary.hero.total));
	all('owed', sums.owe, n(debts.summary.hero.total));
	all('net worth', sums.net, n(home.hero.net));
	all('each month', sums.month, n(total?.month));
	all('interest left', sums.interest, n(total?.interest));
	return out;
}

/** Every split on Home, Assets and Debts that does not add up to its own head, or gives something to nothing. */
function adrift(h: StubHousehold, view: string, c: DisplayCurrency): string[] {
	const out: string[] = [];
	const same = (what: string, got: readonly (Fig | undefined)[], want: Fig | undefined) => {
		const sum = got.reduce((all, f) => all + (n(f) ?? 0), 0);
		if (sum !== (n(want) ?? 0)) out.push(`${view} in ${c}, ${what}: ${String(sum)}, and it is ${String(n(want))}`);
	};
	const home = buildOverview(h, view, c);
	const ring = buildOwnOwe(h, view, c);
	const [a, d] = [buildAssets(h, view, c), buildDebts(h, view, c)];
	same(
		'the countries',
		part(home, 'by-country', 'meters').items.map((i) => i.fig),
		home.hero.net
	);
	same(
		'the ring’s kinds',
		ring.kinds.map((k) => k.fig),
		ring.own
	);
	if (c !== 'GBP')
		same(
			'the ring’s loans',
			ring.loans.map((l) => l.fig),
			ring.owe
		);
	const [own, owe] = [a.summary.hero.total, d.summary.hero.total];
	same('Assets by kind', a.summary.byKind?.map((k) => k.fig) ?? [], own);
	same(
		'Assets’ kinds',
		a.groups.map((g) => g.total),
		own
	);
	same('Assets’ places', a.summary.whose?.places.map((p) => p.fig) ?? [], own);
	const stats = a.summary.hero.parts;
	same(
		'liquid, fixed and locked',
		stats.map((p) => p.fig),
		own
	);
	stats.forEach((p) => {
		const none = !h.assets.some(
			(x) =>
				(view === HOUSEHOLD || x.owners.some(([id]) => id === view)) &&
				(x.liquidity === 'liquid' ? 'liquid' : x.matures ? 'fixed' : 'locked') === p.id
		);
		if ((none && n(p.fig) !== 0) || (n(p.fig) ?? 0) < 0) out.push(`${view} in ${c}, ${p.label}: ${String(n(p.fig))}`);
		const at = part(home, 'liquidity', 'stack').items.find((i) => i.label.toLowerCase().startsWith(p.id));
		if (n(at?.fig) !== n(p.fig)) out.push(`${view} in ${c}, ${p.label}: Home says ${String(n(at?.fig))}`);
	});
	same(
		'Debts’ kinds',
		d.groups.map((g) => g.total),
		owe
	);
	for (const [page, whole, beside] of [
		[a, own, a.summary.hero.alt],
		[d, owe, d.summary.hero.alt]
	] as const)
		for (const s of page.summary.chart?.switches ?? []) {
			// a viewer has no part of the bar, and says so in Whose and where
			const viewers = s.id === 'owner' || s.id === 'member' ? h.members.some((m) => m.role === 'viewer') : false;
			if (viewers) continue;
			same(
				`the chart by ${s.id}`,
				s.parts.map((p) => p.fig),
				whole
			);
			same(
				`the chart by ${s.id}, beside`,
				s.parts.map((p) => p.alt),
				beside
			);
		}
	for (const m of d.summary.runoff.months) {
		same(
			`${m.label} by kind`,
			m.kinds.map((k) => k.fig),
			m.left
		);
		same(
			`${m.label} by loan`,
			m.loans.map((l) => l.fig),
			m.left
		);
	}
	return out;
}

const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);

describe('MA-488: a member’s part of what is owned and owed is one figure everywhere', () => {
	const households: readonly (readonly [string, () => StubHousehold])[] = [
		['household-v5', () => new StubHousehold()],
		['household-v5 once a record is saved', saved],
		['household-v5, rounding awkwardly', awkward],
		['two halves of a pound', halves]
	];

	it.each(households.flatMap(([name, h]) => CURRENCIES.map((c) => [name, c, h] as const)))(
		'MA-488: %s in %s: Home, the ring, Assets, Debts and every list by member agree',
		(_name, c, h) => {
			expect(apart(h(), c)).toEqual([]);
			for (const view of [HOUSEHOLD, ...h().members.map((m) => m.id)]) expect(adrift(h(), view, c)).toEqual([]);
		}
	);

	it('MA-488: the parts share the total out: £100.50 each is 101 and 100, and never a pound for the one with nothing', () => {
		const h = halves();
		expect(h.members.map((m) => totals(h, m.id).own)).toEqual([101, 100, 0]);
		expect(h.members.map((m) => totals(h, m.id).owe)).toEqual([51, 50, 0]);
		expect(totals(h, HOUSEHOLD)).toMatchObject({ own: 201, owe: 101, net: 100 });
		expect(totals(h, HOUSEHOLD).members.map((m) => m.net)).toEqual([50, 50, 0]);
	});

	it.each(CURRENCIES)('MA-488: many made-up households in %s agree everywhere', (c) => {
		expect(SEEDS.flatMap((seed) => apart(household(seed), c).map((x) => `${String(seed)}: ${x}`))).toEqual([]);
	});

	it.each(CURRENCIES)('MA-488: many made-up households in %s add up inside each page', (c) => {
		const missed = SEEDS.flatMap((seed) => {
			const h = household(seed);
			return [HOUSEHOLD, ...h.members.map((m) => m.id)].flatMap((v) =>
				adrift(h, v, c).map((x) => `${String(seed)}: ${x}`)
			);
		});
		expect(missed).toEqual([]);
	});

	it.each(CURRENCIES)('MA-488: a card in credit in %s counts in what is owed, and is never taken off a loan', (c) => {
		const h = made(
			PEOPLE.slice(0, 3),
			[assetOf('one', { value: 900.5 })],
			[
				debtOf('loan', { balance: 100.4, payment: 10 }),
				debtOf('his', { balance: 50.4, owners: [['ben', 100]] }),
				debtOf('card', { balance: -20.4, kind: 'credit_card' })
			]
		);
		// the ring has no arc for a card in credit, so what it says is owed is the loans alone
		expect(apart(h, c).filter((x) => !x.includes('the ring'))).toEqual([]);
		for (const view of [HOUSEHOLD, 'ana']) {
			const page = buildDebts(h, view, c);
			expect(add(page.groups.map((g) => g.total))).toBe(Number(page.summary.hero.total.amount));
			const loan = page.summary.chart?.switches[0]?.parts.find((p) => p.id === 'loan')?.fig;
			const alone = Number(convert('100.4', 'GBP', c, h.rates));
			expect(Math.abs((n(loan) ?? 0) - alone)).toBeLessThanOrEqual(c === 'INR' ? 0 : 1);
		}
	});

	it('MA-488: Home says a payment moved net worth by what it moved, in the view of everyone whose debt it is', () => {
		const paid = (h: StubHousehold, id: string, to: number) => {
			const debt = h.debts.find((d) => d.id === id);
			if (!debt) throw new Error(`no debt ${id}`);
			const change = { recordId: id, at: AT, how: '', line: 'paid', before: debt.balance };
			h.setDebt({ ...debt, balance: to }, change);
		};
		// Ben's £50.50 is £50 of the £101 owed, and £50.40 is still £50 of it: nothing of his has moved
		const [one, two] = [halves(), halves()];
		paid(one, 'four', 50.4);
		expect(buildOverview(one, 'ben', 'GBP').hero).toMatchObject({
			net: { amount: '50' },
			line: `at ${timeOf(AT)} · paid`
		});
		expect(buildOverview(one, 'ben', 'GBP').hero.delta).toBeUndefined();
		// Ana's was £51, and £50.40 is £50
		paid(two, 'three', 50.4);
		expect(buildOverview(two, 'ana', 'GBP').hero).toMatchObject({ net: { amount: '51' }, delta: { amount: '1' } });
		// Ben paid nothing, so nothing is said to have moved his
		expect(buildOverview(two, 'ben', 'GBP').hero.delta).toBeUndefined();
		const missed = SEEDS.flatMap((seed) => {
			const h = household(seed);
			const debt = h.debts[0];
			if (!debt) return [];
			const views = [HOUSEHOLD, ...debt.owners.map(([id]) => id)];
			const before = views.map((v) => netWorth(h, 'GBP', v));
			paid(h, debt.id, debt.balance * 0.97);
			return views.flatMap((v, i) => {
				const { net, delta } = buildOverview(h, v, 'GBP').hero;
				const moved = (n(net) ?? 0) - (before[i] ?? 0);
				return (n(delta) ?? 0) === moved
					? []
					: [`${String(seed)}, ${v}: ${String(n(delta))}, and it is ${String(moved)}`];
			});
		});
		expect(missed).toEqual([]);
	});

	it('MA-488: what is owed never rises from today to a month ahead by its rounding alone', () => {
		const rises = (h: StubHousehold, view: string, c: DisplayCurrency): string[] => {
			const page = buildDebts(h, view, c);
			const today = page.groups.find((g) => g.id === 'loans')?.total;
			const months = page.summary.runoff.months;
			const lefts = [today, ...months.map((m) => m.left)].map((f) => n(f) ?? 0);
			const beside = [page.summary.hero.alt, ...months.map((m) => m.alt)].map((f) => n(f) ?? 0);
			return [lefts, beside].flatMap((all, i) =>
				all.some((left, k) => k > 0 && left > (all[k - 1] ?? 0))
					? [`${view} in ${c}${i === 1 ? ', beside' : ''}: ${all.slice(0, 4).join(', ')}`]
					: []
			);
		};
		const missed = SEEDS.flatMap((seed) => {
			const h = household(seed);
			return [HOUSEHOLD, ...h.members.map((m) => m.id)].flatMap((v) =>
				CURRENCIES.flatMap((c) => rises(h, v, c).map((x) => `${String(seed)}: ${x}`))
			);
		});
		expect(missed).toEqual([]);
	});

	it('MA-488: a month held to today’s total takes each unit off a loan that is being paid, as the backend’s does', () => {
		const raws = [
			[101.4, 202.2],
			[101.4, 151.2],
			[101.4, 0]
		];
		// 303 of 303.6: off the first, which stays as it is, that loan would read 101 this month and 102 the next
		expect(monthsAhead(raws, 303, 'GBP')).toEqual([
			[102, 201],
			[102, 151],
			[101, 0]
		]);
		expect(monthsAhead(raws, 304, 'GBP')[0]).toEqual([102, 202]);
		const two = [
			[100, 50, 50],
			[100, 49, 49]
		];
		expect(monthsAhead(two, 198, 'USD')).toEqual([
			[100, 49, 49],
			[100, 49, 49]
		]);
	});

	it('MA-488: the rupees noted beside India are the member’s own total in rupees, when that is all they have', () => {
		const flat = assetOf('flat', {
			country: 'IN',
			ccy: 'INR',
			value: 201,
			owners: [
				['ana', 50],
				['ben', 50]
			]
		});
		const h = made(PEOPLE.slice(0, 2), [flat], []);
		const said = (view: string) => {
			const india = buildAssets(h, view, 'GBP', NO_FILTERS).summary.whose?.places.find((p) => p.label === 'India');
			return [india?.note.split(' · ').at(-1), buildAssets(h, view, 'INR', NO_FILTERS).summary.hero.total.amount];
		};
		expect(said('ana')).toEqual(['₹101', '101']);
		expect(said('ben')).toEqual(['₹100', '100']);
	});
});
