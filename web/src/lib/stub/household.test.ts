import { describe, expect, it } from 'vitest';
import { PLANS, SCENES } from './figures-v5.ts';
import {
	ASSET_KINDS_V5,
	DEBT_KINDS_V5,
	DEFAULT_MEMBER,
	DEFAULT_MEMBERS,
	LOCAL_FIGURES,
	LOCAL_TITLE,
	StubHousehold,
	assertV5,
	localTitle,
	overlayRecords,
	ownerOf,
	v5Figures,
	type HouseholdV5
} from './household.ts';
import { V5, adminOf, nonAdmins, plansWith, scenesWith } from './oracle.ts';

describe('the stub household', () => {
	it('MA-380 AC1: starts on household-v5 before the first record: its counted records, its members, its clock', () => {
		const h = new StubHousehold();
		const counted = new Set(V5.totals.counted_ids);
		expect(h.assets.map((a) => a.id)).toEqual(V5.assets.filter((a) => counted.has(a.id)).map((a) => a.id));
		expect(h.debts.map((d) => d.id)).toEqual(V5.debts.filter((d) => counted.has(d.id)).map((d) => d.id));
		expect(h.empty).toBe(false);
		expect(h.members).toEqual(V5.members);
		for (const m of V5.members) expect(h.member(m.id)?.name).toBe(m.name);
		expect(h.member('nobody')).toBeUndefined();
		expect(h.fx).toBe(V5.fx.rates.GBPINR);
		expect(h.today).toBe(V5.clock.today);
		expect(h.lastChange).toBeUndefined();
	});

	it('MA-380 AC1: converts at the scenes’ rates, all of one day, which are household-v5’s own', () => {
		const h = new StubHousehold();
		const { clock } = SCENES;
		expect(h.rates).toEqual({
			day: clock.rate_day,
			perPound: {
				GBP: '1',
				INR: String(clock.gbp_inr),
				USD: String(clock.usd_per_gbp),
				EUR: String(clock.eur_per_gbp)
			}
		});
		expect([clock.gbp_inr, clock.usd_per_gbp, clock.rate_day]).toEqual([
			V5.fx.rates.GBPINR,
			V5.fx.rates.GBPUSD,
			V5.fx.as_of
		]);
		expect([clock.today, clock.prices_as_of]).toEqual([V5.clock.today, V5.clock.prices_as_of]);
	});

	it('MA-380 AC1: carries the scenes and the future plans, or the ones it is given', () => {
		const h = new StubHousehold();
		expect(h.scenes).toBe(SCENES);
		expect(h.plansSet).toBe(PLANS);
		const scenes = scenesWith((s) => {
			s.clock.eur_per_gbp = 1.2;
		});
		const plans = plansWith((p) => {
			p.base.start = 1;
		});
		const given = new StubHousehold({ scenes, plans });
		expect(given.scenes).toBe(scenes);
		expect(given.plansSet).toBe(plans);
		expect(given.rates.perPound.EUR).toBe('1.17'); // the figure set's GBPEUR wins over the scenes' rate (MA-388 D1)
		expect('projection' in h).toBe(false);
		expect('projectionStartInr' in h).toBe(false);
	});

	it('can start with nothing', () => {
		const h = new StubHousehold({ empty: true });
		expect(h.empty).toBe(true);
		expect(h.assets).toEqual([]);
	});

	it('takes a record once, however often it is confirmed, and remembers it as the last change', () => {
		const h = new StubHousehold();
		const { record } = SCENES.first_record;
		const at = new Date(SCENES.first_record.registered);
		const before = h.assets.length;
		h.add(record, at, 'added in the chat');
		h.add({ ...record, value: record.value + 1000 }, at, 'added in the chat');
		expect(h.assets).toHaveLength(before + 1);
		expect(h.assets.at(-1)?.value).toBe(record.value + 1000);
		expect(h.lastChange).toEqual({ recordId: record.id, at, how: 'added in the chat' });
	});

	it('MA-380 AC1: signs in as the set’s admin when no one is named, and as a member of the set when one is', () => {
		const admin = adminOf();
		expect(new StubHousehold().me).toBe(admin.id);
		expect(DEFAULT_MEMBER).toBe(admin.id);
		expect(DEFAULT_MEMBERS).toEqual(V5.members);
		for (const m of nonAdmins()) expect(new StubHousehold({ me: m.id }).me).toBe(m.id);
		expect(new StubHousehold({ me: 'nobody' }).me).toBe(admin.id);
		expect(ownerOf([])).toBe('');
	});
});

// A small made-up household-v5 set (MA-378): test names and invented figures only, nobody's real records.
const own = { own: 0, owe: 0, net: 0 };
const v5: HouseholdV5 = {
	schema: 'household-v5',
	about: 'A made-up household for the tests.',
	clock: { today: '2027-01-04', today_label: 'Mon 4 Jan' },
	fx: { as_of: '2027-01-01', source: 'made up', rates: { GBPINR: 101.25, USDINR: 80 } },
	members: [
		{ id: 'pat', name: 'Pat', role: 'member', admin: false, access: 'standard' },
		{ id: 'kim', name: 'Kim', role: 'owner', admin: true, access: 'admin', salary_net_month_gbp: { '2026': 1234 } },
		{ id: 'lee', name: 'Lee', role: 'member', admin: false, access: 'standard', called: 'Mum' }
	],
	dependants: [{ id: 'sam', name: 'Sam', relation: 'son', of: ['kim', 'pat'], school_year: 'Year 2', plans: ['fees'] }],
	assets: [
		{
			id: 'td_1',
			kind: 'fixed_deposit',
			name: 'Term deposit · Example Bank',
			country: 'IN',
			ccy: 'INR',
			owners: [['lee', 100]],
			joint_holders: ['kim'],
			value: 50000,
			liquidity: 'matured',
			growth: { method: 'fixed_maturity', rate: null, value_until_maturity: 50000, at_maturity: 61000 }
		},
		{
			id: 'flat_1',
			kind: 'property_under_construction',
			name: 'A flat being built',
			country: 'IN',
			ccy: 'INR',
			owners: [
				['kim', 33.34],
				['pat', 33.33],
				['lee', 33.33]
			],
			value: 900000,
			liquidity: 'locked',
			estimate: true,
			estimate_basis: 'what was paid so far',
			expected_possession: '2029-06',
			area_sqft: { rera_carpet: 700 },
			growth: { method: 'valuation_cagr', rate: 0.06 },
			earlier_values: [{ what: 'booking', value: 100000, as_of: null }]
		},
		{
			id: 'old_1',
			kind: 'share',
			name: 'Some shares',
			country: 'IN',
			ccy: 'INR',
			owners: [['pat', 100]],
			value: 1000,
			liquidity: 'liquid',
			stale: true,
			growth: { method: 'default', rate: 0.06 }
		}
	],
	debts: [
		{
			id: 'loan_1',
			kind: 'home_loan',
			name: 'Home loan · Example Bank',
			country: 'IN',
			ccy: 'INR',
			owners: [['kim', 100]],
			paid_from: 'kim',
			balance: 400000,
			autopay: true,
			pre_emi_schedule: [{ stage: 'slab', year: 2027, payment: 3000 }],
			payment_change: { from: '2027-04', amount: 9000 }
		}
	],
	income: [{ id: 'pay_kim', what: 'Pay', member_id: 'kim', ccy: 'GBP', amount: 2000, every: 'month' }],
	budget: {
		ccy: 'GBP',
		what: 'made up',
		steady_month: '2027-02',
		months: [],
		living_costs: { items: { food: 300 }, stated_total: 300, sum_of_items: 300 }
	},
	payment_schedules: {
		flat_1: {
			property: 'flat_1',
			ccy: 'INR',
			stages: [{ stage: 'booking', pct: 10, amount: 100000, year: 2026 }],
			figures: {}
		}
	},
	plans: [
		{
			id: 'fees',
			what: 'School fees',
			member_id: 'kim',
			type: 'spend',
			ccy: 'GBP',
			amount: 1500,
			when: '2027-09',
			repeat: 'termly',
			dependant: 'sam'
		}
	],
	pot_projection: {
		what: 'made up',
		start: { month: '2027-01', pot_inr: 0, pot_gbp: 0 },
		growth: { method: 'simple_interest', annual: 0.03, crediting: 'monthly, pro rata on principal' },
		monthly_additions: [{ from: '2027-01', to: '2027-12', gbp: 100 }],
		months: [],
		years: []
	},
	growth_policy: {
		default_rate: 0.06,
		property_cagr: 0.06,
		pot_simple_rate: 0.03,
		classes: { fixed_maturity: [], xirr_or_default: [], valuation_xirr: [], valuation_cagr: [], none: [] }
	},
	totals: {
		by_member: {},
		by_ccy: { GBP: own, INR: own },
		counted_ids: ['td_1', 'flat_1', 'loan_1'],
		stale_ids: ['old_1']
	}
};

const base = () => v5Figures(V5);

describe('MA-378: the stub reads any household', () => {
	it('MA-380 AC1: the default is household-v5; no local figures in a test run', () => {
		expect(LOCAL_FIGURES).toBe(false);
		const h = new StubHousehold();
		expect(h.figures).toEqual(v5Figures(V5));
		expect(h.figures.fx?.rates.GBPINR).toBe(V5.fx.rates.GBPINR);
	});

	it('MA-378 AC3: lays the v5 record blocks and rates over the base, and keeps the base’s clock fields v5 lacks', () => {
		const start = base();
		const set = overlayRecords(start, v5);
		expect(set.members).toBe(v5.members);
		expect(set.assets).toBe(v5.assets);
		expect(set.debts).toBe(v5.debts);
		expect(set.dependants).toBe(v5.dependants);
		expect(set.income).toBe(v5.income);
		expect(set.budget).toBe(v5.budget);
		expect(set.payment_schedules).toBe(v5.payment_schedules);
		expect(set.plans).toBe(v5.plans);
		expect(set.pot_projection).toBe(v5.pot_projection);
		expect(set.growth_policy).toBe(v5.growth_policy);
		expect(set.totals).toBe(v5.totals);
		expect(set.fx).toBe(v5.fx);
		// the clock: v5's day and label, the base's for the fields v5 lacks
		expect(set.clock).toEqual({ ...start.clock, today: '2027-01-04', today_label: 'Mon 4 Jan' });
		// the base is not changed
		expect(start.clock.today).toBe(V5.clock.today);
		expect(overlayRecords(start, { ...v5, clock: { today: 'x', prices_as_of: 'y', prices_label: 'z' } }).clock).toEqual(
			{
				...start.clock,
				today: 'x',
				prices_as_of: 'y',
				prices_label: 'z'
			}
		);
	});

	it('MA-378 AC3: a household on a v5 set reads its members, records and rates', () => {
		const h = new StubHousehold({ figures: overlayRecords(base(), v5) });
		expect(h.assets.map((a) => a.id)).toEqual(['td_1', 'flat_1']);
		expect(h.staleAssets.map((a) => a.id)).toEqual(['old_1']);
		expect(h.debts.map((d) => d.id)).toEqual(['loan_1']);
		expect(h.fx).toBe(101.25);
		expect(h.rates.perPound.INR).toBe('101.25');
		expect(h.today).toBe('2027-01-04');
		// the owner is the laid set's admin, not household-v5's
		expect(h.me).toBe('kim');
		expect(new StubHousehold({ figures: overlayRecords(base(), v5), me: 'lee' }).me).toBe('lee');
		expect(new StubHousehold({ figures: overlayRecords(base(), v5), me: adminOf().id }).me).toBe('kim');
		expect(h.member('lee')?.called).toBe('Mum');
		expect(h.figures.dependants?.[0]?.of).toEqual(['kim', 'pat']);
		expect(new StubHousehold({ figures: overlayRecords(base(), v5), empty: true }).empty).toBe(true);
	});

	it('MA-380 AC2: a record corrected in place lands in the list its own stale names, keeping its place if it stays', () => {
		const h = new StubHousehold({ figures: overlayRecords(base(), v5) });
		const fix = (recordId: string) => ({ recordId, field: 'value', value: '1', was: '0', by: h.me, at: new Date(0) });
		const [td, flat] = h.assets;
		const [old] = h.staleAssets;
		const [loan] = h.debts;
		if (!td || !flat || !old || !loan) throw new Error('The test household lacks a record.');
		// a counted record stays counted, in its place
		h.correctRecord(fix(td.id), { ...td, value: 1 });
		expect(h.assets.map((a) => [a.id, a.value])).toEqual([
			[td.id, 1],
			[flat.id, flat.value]
		]);
		// a stale record corrected on a figure that leaves it stale stays stale, in its place
		h.correctRecord(fix(old.id), { ...old, value: 2 });
		expect(h.staleAssets.map((a) => [a.id, a.value])).toEqual([[old.id, 2]]);
		// a record that turns stale leaves the counted list; one that is current again joins it, last
		h.correctRecord(fix(td.id), { ...td, stale: true });
		expect([h.assets.map((a) => a.id), h.staleAssets.map((a) => a.id)]).toEqual([[flat.id], [old.id, td.id]]);
		const { stale: _stale, ...current } = old;
		h.correctRecord(fix(old.id), current);
		expect([h.assets.map((a) => a.id), h.staleAssets.map((a) => a.id)]).toEqual([[flat.id, old.id], [td.id]]);
		// debts the same way
		h.correctRecord(fix(loan.id), { ...loan, stale: true });
		expect([h.debts.map((d) => d.id), h.staleDebts.map((d) => d.id)]).toEqual([[], [loan.id]]);
		h.correctRecord(fix(loan.id), { ...loan, balance: 1 });
		expect([h.debts.map((d) => [d.id, d.balance]), h.staleDebts]).toEqual([[[loan.id, 1]], []]);
		expect(h.recordCorrections).toHaveLength(6);
	});

	it('refuses a way applied twice and an Undo with nothing standing, and closes no debt it does not hold', () => {
		const h = new StubHousehold();
		const at = new Date(0);
		const way = { id: 'pot', gap: 'floor' as const, by: h.me, at, audit: [] };
		h.rearrange(way);
		expect(() => {
			h.rearrange(way);
		}).toThrow('That way is applied already.');
		expect(() => h.undoBudgetEdit('b1', { by: h.me, at, audit: '' })).toThrow('Nothing standing to undo.');
		const debts = h.debts.length;
		h.closeDebt('nowhere');
		expect([h.debts.length, h.closed]).toEqual([debts, []]);
	});

	it('MA-378 AC3: with no admin the first member is the owner; with no member, nobody', () => {
		const noAdmin = { ...v5, members: v5.members.map((m) => ({ ...m, admin: false })) };
		expect(new StubHousehold({ figures: overlayRecords(base(), noAdmin) }).me).toBe('pat');
		expect(new StubHousehold({ figures: overlayRecords(base(), { ...v5, members: [] }) }).me).toBe('');
	});

	it('MA-378 AC3: reads a v5 set and refuses anything else, naming the block, never a value', () => {
		expect(assertV5(JSON.parse(JSON.stringify(v5)))).toEqual(v5);
		const without = (key: string) => Object.fromEntries(Object.entries(v5).filter(([k]) => k !== key));
		expect(() => assertV5(null)).toThrow('not an object');
		expect(() => assertV5([])).toThrow('not an object');
		expect(() => assertV5({ schema: 'household-v4' })).toThrow('schema is not household-v5');
		expect(() => assertV5({ ...v5, schema: 'household-v4' })).toThrow('schema is not household-v5');
		expect(() => assertV5(without('clock'))).toThrow('clock.today is missing');
		expect(() => assertV5({ ...v5, fx: { rates: {} } })).toThrow('fx.rates.GBPINR is missing');
		for (const block of ['members', 'dependants', 'assets', 'debts', 'income', 'plans']) {
			expect(() => assertV5(without(block))).toThrow(`${block} is not a list`);
		}
		for (const block of ['budget', 'payment_schedules', 'pot_projection', 'growth_policy', 'totals']) {
			expect(() => assertV5(without(block))).toThrow(`${block} is missing`);
		}
	});

	it('MA-378 AC3: every kind household-v5 holds is a listed v5 kind', () => {
		const set: HouseholdV5 = V5;
		const assetKinds: readonly string[] = ASSET_KINDS_V5;
		const debtKinds: readonly string[] = DEBT_KINDS_V5;
		expect(set.assets.filter((a) => !assetKinds.includes(a.kind))).toEqual([]);
		expect(set.debts.filter((d) => !debtKinds.includes(d.kind))).toEqual([]);
	});

	it('MA-378 AC4: marks a page title as the local figures’ once', () => {
		expect(localTitle('Home · MyPaisa')).toBe(`${LOCAL_TITLE}Home · MyPaisa`);
		expect(localTitle(localTitle('Home · MyPaisa'))).toBe('Local figures · Home · MyPaisa');
	});
});
