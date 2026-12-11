import { describe, expect, it } from 'vitest';
import { investedOwedQuery, ownOweQuery, wealthKeys } from '#lib/api/queries.ts';
import { convert } from '#lib/formatting/fx.ts';
import type { InvestedHorizon, InvestedOwed, RingPart } from '#lib/wealth/overview.ts';
import { dayLabel } from './dates.ts';
import { PLANS, SCENES } from './figures-v5.ts';
import { StubHousehold, type StubAsset } from './household.ts';
import {
	buildInvestedOwed,
	buildOwnOwe,
	gridSteps,
	investedToday,
	kindOf,
	longMonth,
	plotMax,
	ratio,
	shareText
} from './home-charts.ts';
import { MEMBERS, V5, adminOf, debtOf, expectAt, nonAdmins, plansWith, totalsOf } from './oracle.ts';
import { monzoSavings } from './records.ts';
import { StubWealthSource } from './source.ts';
import { HOUSEHOLD } from './sums.ts';

/** household-v5's base run, as the generator wrote Home's chart figures (MA-380: `future-plans-v5.json`). */
const SET = PLANS.home_charts;
const ADMIN = adminOf();
const OTHER = nonAdmins()[0] ?? ADMIN;
const AT = new Date(SCENES.first_record.registered);
const FX = SCENES.clock.gbp_inr;
const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
const pct = (a: number, b: number) => `${String(Math.round((a / b) * 100))}%`;
/** The kinds round the ring, in the board's order. */
const KINDS = ['Property', 'Pensions', 'Investments', 'Deposits', 'Cash'];

/** The household as the board draws it: after the first record, the scenes' savings account. */
function after(): StubHousehold {
	const h = new StubHousehold();
	h.add(monzoSavings('5000', [ADMIN.id]), AT, 'added in the chat');
	return h;
}

/** A member's own and owe in pounds from household-v5's own totals: each currency's at the set's one rate. */
function ownOweOf(view: string): { own: number; owe: number } {
	const t = totalsOf(view);
	return { own: Math.round(t.GBP.own + t.INR.own / FX), owe: Math.round(t.GBP.owe + t.INR.owe / FX) };
}

function horizon(io: InvestedOwed, years: number): InvestedHorizon {
	const found = io.horizons.find((x) => x.years === years);
	if (!found) throw new Error(`no ${String(years)} years`);
	return found;
}

const amounts = (parts: readonly RingPart[]) => sum(parts.map((p) => Number(p.fig.amount)));

describe('What we own and owe, as the board draws it', () => {
	it('MA-380 AC2: the household in pounds: what the scenes say is owned and owed, by kind and by loan', () => {
		const o = buildOwnOwe(new StubHousehold(), HOUSEHOLD, 'GBP');
		const { own_gbp: own, owe_gbp: owe } = expectAt('start');
		expect(o.state).toBe('ready');
		expect([o.aside, o.ownLabel, o.oweLabel, o.own.amount, o.owe.amount]).toEqual([
			`${pct(owe, own)} of what we own is owed`,
			'We own',
			'We owe',
			String(own),
			String(owe)
		]);
		expect(o.kinds.map((k) => k.label)).toEqual(KINDS);
		expect(amounts(o.kinds)).toBe(own);
		expect(o.kinds.map((k) => k.tone)).toEqual(['c1', 'c2', 'c4', 'c5', 'c3']);
		expect(o.kinds.every((k) => k.href === '/assets')).toBe(true);
		// every live loan once, the largest first, each named apart from the rest
		const live = V5.debts.filter((d) => d.stale !== true && d.balance > 0);
		expect(o.loans).toHaveLength(live.length);
		expect(new Set(o.loans.map((l) => l.label)).size).toBe(live.length);
		expect(o.loans.every((l) => l.href === '/debts')).toBe(true);
		const loan = o.loans.find((l) => l.id === SCENES.emi.record);
		expect(loan).toMatchObject({ label: 'HDFC loan', fig: { amount: String(Math.round(SCENES.emi.before)) } });
		expect(loan?.alt?.amount).toBe(String(Math.round(SCENES.emi.before / FX)));
		const card = debtOf(SCENES.card_bill.record);
		expect(o.paid).toEqual([
			{
				id: card.id,
				label: card.name,
				note: `Paid ${card.statement?.paid ?? ''} on ${dayLabel(card.statement?.due ?? '')}`,
				fig: { amount: '0', currency: 'GBP' }
			}
		]);
		expect(o.aria).toMatch(/^What we own, by kind: Property \d+\.\d%, .+\. What we owe is \d+% of what we own: /);
		expect(o.key).toBe('Outer ring: what is owned, by kind. Inner ring: what is owed, on the same scale.');
		expect(o.ofOwn).toBe('of what we own');
	});

	it('MA-380 AC3: after the scenes’ first record, what is owned is the scenes’ own', () => {
		const o = buildOwnOwe(after(), HOUSEHOLD, 'GBP');
		expect([o.own.amount, o.owe.amount]).toEqual([
			String(expectAt('after_first_record').own_gbp),
			String(expectAt('after_first_record').owe_gbp)
		]);
	});

	it('MA-380 AC2: a flat being built is property, and is not what is invested', () => {
		const building = V5.assets.find((a) => a.kind === 'property_under_construction');
		if (!building) throw new Error('no flat being built in the set');
		expect(kindOf(building)).toBe('property');
	});

	it('both rings on one scale: the outer ring whole, the inner what is owed of it, each from where the last ends', () => {
		const o = buildOwnOwe(new StubHousehold(), HOUSEHOLD, 'GBP');
		const outer = o.kinds.reduce((a, k) => a + k.arc, 0);
		const inner = o.loans.reduce((a, k) => a + k.arc, 0);
		expect(outer).toBeCloseTo(1, 9);
		expect(inner).toBeCloseTo(expectAt('start').owe_gbp / expectAt('start').own_gbp, 4);
		expect(o.kinds[1]?.from).toBeCloseTo(o.kinds[0]?.arc ?? 0, 9);
		expect(o.loans[2]?.from).toBeCloseTo((o.loans[0]?.arc ?? 0) + (o.loans[1]?.arc ?? 0), 9);
	});

	it('in rupees: each record at the set’s one rate, every loan in rupees, the totals household-v5’s own', () => {
		const o = buildOwnOwe(new StubHousehold(), HOUSEHOLD, 'INR');
		const t = totalsOf(HOUSEHOLD);
		expect([o.own, o.owe]).toEqual([
			{ amount: String(Math.round(t.INR.own + t.GBP.own * FX)), currency: 'INR' },
			{ amount: String(Math.round(t.INR.owe + t.GBP.owe * FX)), currency: 'INR' }
		]);
		expect(amounts(o.kinds)).toBe(Number(o.own.amount));
		expect(o.loans.every((l) => l.fig.currency === 'INR' && l.alt === undefined)).toBe(true);
		expect(o.paid[0]?.fig).toEqual({ amount: '0', currency: 'INR' });
	});

	it('MA-213 AC1: in dollars and euros, every kind and loan at the day’s rate, the totals Home’s own', () => {
		const h = new StubHousehold();
		const { own_gbp: own, owe_gbp: owe } = expectAt('start');
		const gbp = buildOwnOwe(h, HOUSEHOLD, 'GBP');
		for (const c of ['EUR', 'USD'] as const) {
			const o = buildOwnOwe(h, HOUSEHOLD, c);
			expect([o.own.amount, o.owe.amount]).toEqual([
				convert(String(own), 'GBP', c, h.rates),
				convert(String(owe), 'GBP', c, h.rates)
			]);
			expect(amounts(o.kinds)).toBe(Number(o.own.amount));
			expect(o.kinds.every((k) => k.fig.currency === c)).toBe(true);
			expect(o.loans.every((l) => l.fig.currency === c && l.alt === undefined)).toBe(true);
			// shares and arcs are the same in every currency
			expect(o.kinds.map((k) => k.shareText)).toEqual(gbp.kinds.map((k) => k.shareText));
			expect(o.oweShareText).toBe(gbp.oweShareText);
		}
	});

	it('MA-380 AC2: Me, and each member by name: their share of each record, household-v5’s own totals', () => {
		const h = new StubHousehold();
		for (const m of MEMBERS) {
			const o = buildOwnOwe(h, m.id, 'GBP');
			const me = m.id === h.me;
			const { own, owe } = ownOweOf(m.id);
			expect([o.ownLabel, o.oweLabel, o.own.amount, o.owe.amount]).toEqual([
				me ? 'I own' : `${m.name} owns`,
				me ? 'I owe' : `${m.name} owes`,
				String(own),
				String(owe)
			]);
			expect(amounts(o.kinds)).toBe(own);
			expect(o.aside).toBe(
				owe === 0 ? 'Nothing is owed' : `${pct(owe, own)} of what ${me ? 'I own' : `${m.name} owns`} is owed`
			);
		}
		// a record held half each says so; one held three ways does not
		const joint = buildOwnOwe(h, OTHER.id, 'GBP').loans.find((l) => l.id === 'mortgage');
		expect(joint?.note).toMatch(/^Half · ends /);
		const thirds = MEMBERS.find((m) => !V5.debts.some((d) => d.owners.some(([id]) => id === m.id)));
		if (!thirds) throw new Error('no member who owes nothing');
		const property = buildOwnOwe(h, thirds.id, 'GBP').kinds.find((k) => k.id === 'property');
		expect(property?.note).toMatch(/^\d+ homes?$/);
		expect(buildOwnOwe(h, thirds.id, 'GBP')).toMatchObject({ nothingOwed: true, aside: 'Nothing is owed' });
	});

	it('a loan with no end day or an uneven share, and a card with no statement, still read', () => {
		const h = after();
		const car = h.debts.find((d) => d.id === 'car');
		const card = h.debts.find((d) => d.id === SCENES.card_bill.record);
		if (!car || !card) throw new Error('no car or card');
		const { ends: _ends, ...open } = car;
		h.setDebt({
			...open,
			owners: [
				[ADMIN.id, 70],
				[OTHER.id, 30]
			]
		});
		const { statement: _statement, ...bare } = card;
		h.setDebt(bare);
		const o = buildOwnOwe(h, ADMIN.id, 'GBP');
		expect(o.loans.find((l) => l.id === 'car')?.note).toBe('70% · no end date');
		expect(buildOwnOwe(h, HOUSEHOLD, 'GBP').loans.find((l) => l.id === 'car')?.note).toBe('No end date');
		expect(o.paid).toEqual([
			{ id: card.id, label: card.name, note: 'Nothing owed', fig: { amount: '0', currency: 'GBP' } }
		]);
		expect([ratio(1, 0), ratio(1, 4)]).toEqual([0, 0.25]);
	});

	it('a view nobody has is the household’s', () => {
		expect(buildOwnOwe(after(), 'nobody', 'GBP').ownLabel).toBe('We own');
	});

	it('nothing owed: the inner ring is its empty track, and the card says so', () => {
		const h = after();
		for (const d of [...h.debts]) h.closeDebt(d.id);
		const o = buildOwnOwe(h, HOUSEHOLD, 'GBP');
		expect(o).toMatchObject({ state: 'ready', nothingOwed: true, aside: 'Nothing is owed', loans: [], paid: [] });
		expect(o.owe.amount).toBe('0');
		expect(o.key).toBe('Outer ring: what is owned, by kind. Nothing is owed, so the inner ring is empty.');
		expect(o.aria).toMatch(/Cash \d+\.\d%\. Nothing is owed\.$/);
	});

	it('no records: an empty ring, and nothing worked out', () => {
		const o = buildOwnOwe(new StubHousehold({ empty: true }), HOUSEHOLD, 'GBP');
		expect(o).toMatchObject({ state: 'empty', aside: 'No records yet', kinds: [], loans: [] });
		expect(o.aria).toBe('Nothing owned or owed is on record yet');
	});

	it('records the set does not have still read: one of each, a debt owing more than is owned', () => {
		const h = new StubHousehold({ empty: true });
		const base: StubAsset = {
			id: 'x',
			kind: 'oeic',
			name: 'Fund',
			country: 'UK',
			ccy: 'GBP',
			owners: [[ADMIN.id, 100]],
			value: 100,
			liquidity: 'liquid'
		};
		h.add({ ...base, id: 'f' }, AT, 'x');
		h.add({ ...base, id: 'd', kind: 'fixed_saver', matures: '2030-01-01' }, AT, 'x');
		h.add({ ...base, id: 'c', kind: 'current_account' }, AT, 'x');
		h.add({ ...base, id: 'h', kind: 'property', owners: [[ADMIN.id, 70]] }, AT, 'x');
		h.add({ ...base, id: 'p1', unlocks_at: 57 }, AT, 'x');
		h.add({ ...base, id: 'p2', unlocks_at: 60 }, AT, 'x');
		const o = buildOwnOwe(h, ADMIN.id, 'GBP');
		expect(o.kinds.map((k) => k.note)).toEqual([
			'1 home',
			'2 pensions',
			'1 fund or share',
			'1 fixed term',
			'1 account or pot'
		]);
		expect(kindOf({ ...base, kind: 'cash' })).toBe('cash');
	});

	it('MA-388 AC6: in rupees a tie for the last rupee goes to the kind listed first', () => {
		// household-v5 in rupees: the pensions (£198,581 at ₹110.18 and ₹482,679: ₹22,362,333.58) and the cash (£12,681
		// at ₹110.18 and ₹994,580: ₹2,391,772.58) end in the same .58, so the one rupee left over goes to the pensions,
		// listed first, as the backend's Decimal gives it. In binary floats the cash's .58 looked the larger.
		const v5 = buildOwnOwe(new StubHousehold({ me: ADMIN.id }), HOUSEHOLD, 'INR');
		const of = (o: typeof v5, id: string) => o.kinds.find((k) => k.id === id)?.fig.amount;
		expect([of(v5, 'pensions'), of(v5, 'cash')]).toEqual(['22362334', '2391772']);
		expect(amounts(v5.kinds)).toBe(Number(v5.own.amount));

		// The same tie, alone: ₹100.36 of pension and £2 of cash (₹220.36) leave one rupee of ₹321 to share.
		const h = new StubHousehold({ empty: true });
		const pension: StubAsset = {
			id: 'pension',
			kind: 'nps',
			name: 'Pension',
			country: 'IN',
			ccy: 'INR',
			owners: [[ADMIN.id, 100]],
			value: 100.36,
			liquidity: 'locked',
			unlocks_at: 60
		};
		const { unlocks_at: _unlocks, ...rest } = pension;
		h.add(pension, AT, 'x');
		h.add({ ...rest, id: 'cash', kind: 'cash', country: 'UK', ccy: 'GBP', value: 2, liquidity: 'liquid' }, AT, 'x');
		const tie = buildOwnOwe(h, HOUSEHOLD, 'INR');
		expect(tie.own.amount).toBe('321');
		expect([of(tie, 'pensions'), of(tie, 'cash')]).toEqual(['101', '220']);
	});

	it('MA-388 AC6: every figure on the ring is rounded exactly: a half up, below nothing down, and nonsense refused', () => {
		// £375 of BNPL at ₹110.18 is ₹41,317.50 exactly: a half, rounded up as `Math.round` and the backend's `js_round` do
		const v5 = buildOwnOwe(new StubHousehold({ me: ADMIN.id }), HOUSEHOLD, 'INR');
		expect(v5.loans.find((l) => l.id === 'bnpl_1')?.fig).toEqual({ amount: '41318', currency: 'INR' });

		// Half of ₹1,000 of home (£4.54) and an account 70p overdrawn: £3.84 owned, so £4; the home's 0.54 is the larger
		// remainder against the account's 0.30 (−0.70 is −1 and 0.30), and each share keeps its sign
		const h = new StubHousehold({ empty: true });
		const home: StubAsset = {
			id: 'home',
			kind: 'property',
			name: 'Flat',
			country: 'IN',
			ccy: 'INR',
			owners: [
				[ADMIN.id, 50],
				[OTHER.id, 50]
			],
			value: 1000,
			liquidity: 'locked'
		};
		h.add(home, AT, 'x');
		const account = { ...home, id: 'account', kind: 'current_account', country: 'UK' as const, ccy: 'GBP' as const };
		h.add({ ...account, owners: [[ADMIN.id, 100]], value: -0.7, liquidity: 'liquid' }, AT, 'x');
		const o = buildOwnOwe(h, ADMIN.id, 'GBP');
		expect(o.own.amount).toBe('4');
		expect(o.kinds.map((k) => [k.id, k.fig.amount, k.shareText])).toEqual([
			['property', '5', '118.2%'],
			['cash', '-1', '-18.2%']
		]);

		h.add({ ...home, id: 'nonsense', value: Number.NaN }, AT, 'x');
		expect(() => buildOwnOwe(h, ADMIN.id, 'GBP')).toThrow(RangeError);
	});
});

describe('shares and months in words', () => {
	it('writes a share to one decimal, never 0.0% for something there', () => {
		expect([shareText(0.74133), shareText(0.0003), shareText(0), shareText(1)]).toEqual([
			'74.1%',
			'under 0.1%',
			'0.0%',
			'100.0%'
		]);
		expect(longMonth('Mar 2029')).toBe('March 2029');
		expect(longMonth('Oops 2029')).toBe('Oops 2029');
	});

	it('scales the plot as the board does', () => {
		expect([430362, 903011, 2529610, 4252249].map(plotMax)).toEqual([480000, 1000000, 2800000, 4700000]);
		expect(gridSteps(480000)).toEqual([200000, 400000]);
		expect(gridSteps(1000000)).toEqual([300000, 600000, 900000]);
		expect(gridSteps(2800000)).toEqual([1000000, 2000000]);
		expect(gridSteps(4700000)).toEqual([2000000, 4000000]);
		expect(plotMax(0)).toBe(1);
	});
});

describe('Invested against owed, from the figure set’s run', () => {
	const io = buildInvestedOwed(after(), HOUSEHOLD, 'GBP');

	it('MA-380 AC2: what the records hold today is the run’s today: invested, everything but property, and owed', () => {
		expect(investedToday(new StubHousehold())).toEqual({ invested: SET.today.invested, owed: SET.today.owed });
		expect(SET.today.owed).toBe(expectAt('start').owe_gbp);
	});

	it('today, then every month of the run, each the run’s own', () => {
		expect(io.state).toBe('ready');
		expect(io.currency).toBe('GBP');
		expect(io.path).toHaveLength(SET.months.length + 1);
		expect(io.path[0]).toEqual({
			label: 'Today',
			long: 'Today',
			invested: String(SET.today.invested),
			owed: String(SET.today.owed),
			gap: String(Math.abs(SET.today.invested - SET.today.owed)),
			ahead: SET.today.invested >= SET.today.owed
		});
		io.path.slice(1).forEach((p, i) => {
			const m = SET.months[i];
			expect([p.label, p.invested, p.owed]).toEqual([m?.month, String(m?.invested), String(m?.owed)]);
			expect(p.long).toBe(longMonth(m?.month ?? ''));
		});
	});

	it('MA-380 AC2: invested is ahead already, so there is no crossing: the headline says so, and by how much', () => {
		expect(SET.crossing).toBeNull();
		expect(io.crossing).toBeUndefined();
		expect(io.headline).toEqual({
			already: 'Ahead today',
			text: 'what we have invested stays ahead of what we owe on the plan’s path. Today it is',
			fig: { amount: String(SET.today.invested - SET.today.owed), currency: 'GBP' },
			after: 'ahead.'
		});
		expect(io.foot).toBe(
			'On the Projection’s plan path: your records, plans and assumptions, with no market swings. Future pounds, not today’s money.'
		);
		for (const years of [5, 10, 20, 30]) {
			expect(horizon(io, years).crossingLabel).toBe(false);
			expect(horizon(io, years).aria).not.toContain('passes owed');
		}
	});

	it('names the crossing when the run has one, and how far behind today is', () => {
		const month = SET.months[20];
		if (!month) throw new Error('a short run');
		const plans = plansWith((p) => {
			p.home_charts.today.owed = p.home_charts.today.invested + 1000;
			p.home_charts.crossing = { ...month, month_before: month };
		});
		const crossed = buildInvestedOwed(new StubHousehold({ plans }), HOUSEHOLD, 'GBP');
		expect(crossed.crossing).toEqual({ index: 21, label: month.month, long: longMonth(month.month) });
		expect(crossed.headline).toEqual({
			text: 'when what we have invested passes what we owe. Today it is',
			fig: { amount: '1000', currency: 'GBP' },
			after: 'behind.'
		});
		expect(horizon(crossed, 5).aria).toContain(`Invested passes owed in ${longMonth(month.month)}.`);
	});

	it('each horizon’s split is the run’s, to the pound; a part that took away is drawn as none and said with −', () => {
		for (const years of [5, 10, 20, 30]) {
			const h = horizon(io, years);
			const s = SET.horizons[String(years)];
			if (!s) throw new Error(`no ${String(years)}-year horizon in the run`);
			expect(h.to).toBe(s.to);
			expect(h.invested.amount).toBe(String(s.invested));
			expect(h.parts.map((p) => [p.fig.pre === '−' ? -Number(p.fig.amount) : Number(p.fig.amount)])).toEqual([
				[s.held_today],
				[s.saved_from_income],
				[s.growth_and_interest]
			]);
			expect(h.parts.map((p) => p.shareText)).toEqual(
				[s.held_today, s.saved_from_income, s.growth_and_interest].map(
					(n) => `${n < 0 ? '−' : ''}${String(Math.abs(Math.round((n / s.invested) * 100)))}%`
				)
			);
			for (const p of h.parts) expect(p.bar).toBe(p.fig.pre === '−' ? 0 : p.bar);
			expect(sum(h.parts.map((p) => p.bar))).toBeCloseTo(1, 9);
			expect(h.growthShare).toBe(h.parts[2]?.shareText);
			expect(h.points).toBe(io.path.findIndex((p) => p.label === s.to) + 1);
			expect(io.path[h.points - 1]).toMatchObject({ label: s.to, invested: String(s.invested), owed: String(s.owed) });
			expect(h.rows.map((r) => r.label)).toEqual(
				io.path
					.slice(0, h.points)
					.filter((p, i) => i === 0 || p.label.startsWith('Dec '))
					.map((p) => p.label)
			);
		}
		// the run's five years: saved from income took away, as the generator says it may
		const five = horizon(io, 5);
		expect(SET.horizons['5']?.saved_from_income).toBeLessThan(0);
		expect(five.parts[1]).toMatchObject({ fig: { pre: '−' }, bar: 0 });
	});

	it('scales each horizon a little over its highest month, with its middle year on the axis', () => {
		for (const years of [5, 10, 20, 30]) {
			const h = horizon(io, years);
			const drawn = io.path.slice(0, h.points);
			const high = Math.max(...drawn.map((p) => Math.max(Number(p.invested), Number(p.owed))));
			expect(h.max).toBe(String(plotMax(high)));
			expect(h.lines.map((l) => Number(l.amount))).toEqual(gridSteps(plotMax(high)));
			const middle = Number(SET.months[0]?.month.slice(-4)) + Math.ceil(years / 2);
			const at = io.path.findIndex((p) => p.label === `Dec ${String(middle - 1)}`) / (h.points - 1);
			expect(h.axis).toEqual([
				{ label: 'Today', at: 0 },
				{ label: String(middle), at },
				{ label: h.to, at: 1 }
			]);
		}
	});
});

describe('Invested against owed, in the states the board leaves to the build', () => {
	it('carries no notes for the household in pounds, nor before the first change', () => {
		expect(buildInvestedOwed(after(), HOUSEHOLD, 'GBP').notes).toEqual([]);
		expect(buildInvestedOwed(new StubHousehold(), HOUSEHOLD, 'GBP').stale).toBeUndefined();
	});

	it('a member’s view and rupees: the household’s run, in pounds, saying so', () => {
		const io = buildInvestedOwed(after(), OTHER.id, 'INR');
		expect(io.currency).toBe('GBP');
		expect(io.notes).toEqual([
			'The household’s figures: the plan’s run keeps one cash figure for the whole household, so this card is not split by member.',
			'In pounds: the run holds no rupee rate for each month ahead, so its lines are not shown in rupees.'
		]);
		expect(horizon(io, 5).invested.amount).toBe(String(SET.horizons['5']?.invested));
		expect(buildInvestedOwed(after(), 'nobody', 'GBP').notes).toEqual([]);
	});

	it('MA-213 AC1: dollars and euros, as rupees: the run’s pounds, saying so', () => {
		const usd = buildInvestedOwed(after(), HOUSEHOLD, 'USD');
		expect(usd.currency).toBe('GBP');
		expect(usd.notes).toEqual([
			'In pounds: the run holds no dollar rate for each month ahead, so its lines are not shown in dollars.'
		]);
		expect(buildInvestedOwed(after(), HOUSEHOLD, 'EUR').notes).toEqual([
			'In pounds: the run holds no euro rate for each month ahead, so its lines are not shown in euros.'
		]);
	});

	it('stale once the records move past the run: what they hold now, and the run’s day', () => {
		const h = after();
		const io = buildInvestedOwed(h, HOUSEHOLD, 'GBP');
		const now = investedToday(h);
		expect(now).toEqual({ invested: SET.today.invested + 5000, owed: SET.today.owed });
		const pounds = (n: number) => `£${n.toLocaleString('en-GB')}`;
		expect(io.stale).toEqual({
			title: 'Before the latest change',
			text: `These lines are the plan’s run of ${SET.when}. The records have changed since: ${pounds(now.invested)} invested and ${pounds(now.owed)} owed today. The next run brings the lines up to date.`
		});
		expect(io.state).toBe('ready');
	});

	it('nothing owed, and no records', () => {
		const h = after();
		for (const d of [...h.debts]) h.closeDebt(d.id);
		expect(buildInvestedOwed(h, HOUSEHOLD, 'GBP').state).toBe('nothing-owed');
		expect(buildInvestedOwed(new StubHousehold({ empty: true }), HOUSEHOLD, 'GBP').state).toBe('empty');
	});
});

describe('the cards’ queries', () => {
	it('answer from the household as it is now, each under the wealth key', async () => {
		const h = new StubHousehold();
		const stub = new StubWealthSource(h);
		const own = ownOweQuery(stub, 'household', 'GBP');
		expect(own.queryKey).toEqual(['wealth', 'own-owe', 'household', 'GBP']);
		expect(own.queryKey.slice(0, 1)).toEqual([...wealthKeys.all]);
		expect((await own.queryFn()).own.amount).toBe(String(expectAt('start').own_gbp));
		h.add(monzoSavings('5000', [ADMIN.id]), AT, 'added in the chat');
		expect((await own.queryFn()).own.amount).toBe(String(expectAt('after_first_record').own_gbp));
		const inv = investedOwedQuery(stub, OTHER.id, 'INR');
		expect(inv.queryKey).toEqual(['wealth', 'invested-owed', OTHER.id, 'INR']);
		expect((await inv.queryFn()).notes).toHaveLength(2);
	});
});
