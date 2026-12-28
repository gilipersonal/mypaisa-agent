import { describe, expect, it } from 'vitest';
import type { ExpectFigures } from './figures-v5.ts';
import { SCENES } from './figures-v5.ts';
import { StubHousehold, type StubAsset, type StubDebt } from './household.ts';
import { expectAt, figuresWith, MEMBERS, rupeesOf, totalsOf, V5 } from './oracle.ts';
import { netWorth } from './display.ts';
import { HOUSEHOLD, largestRemainder, liquidityOf, toGbp, totals, weight } from './sums.ts';

const FIRST: StubAsset = SCENES.first_record.record;

/** What the household's sums show against the scenes' oracle at one step of the day: every figure that differs. */
function misses(h: StubHousehold, want: ExpectFigures): string[] {
	const t = totals(h, HOUSEHOLD);
	const got: Record<string, number> = {
		own: t.own,
		owe: t.owe,
		net: t.net,
		'net in rupees': netWorth(h, 'INR'),
		'net worth': netWorth(h, 'GBP'),
		UK: t.uk,
		India: t.ind,
		liquid: t.liquid,
		...Object.fromEntries(t.members.map((m) => [m.id, m.net]))
	};
	const expected: Record<string, number> = {
		own: want.own_gbp,
		owe: want.owe_gbp,
		net: want.net_gbp,
		'net in rupees': rupeesOf(h),
		'net worth': want.net_gbp,
		UK: want.by_country_gbp.UK,
		India: want.by_country_gbp.IN,
		liquid: want.liquid_gbp,
		...want.by_member_gbp
	};
	return Object.keys({ ...got, ...expected })
		.filter((k) => got[k] !== expected[k])
		.map((k) => `${k}: ${String(got[k])}, the oracle says ${String(expected[k])}`);
}

const debt = (h: StubHousehold, id: string): StubDebt => {
	const found = h.debts.find((d) => d.id === id);
	if (!found) throw new Error(`No debt ${id}.`);
	return found;
};

/** The day's steps, each on the household as the last left it (the scenes' order). */
function day(): [StubHousehold, Record<'first' | 'correction' | 'emi' | 'card', () => void>] {
	const h = new StubHousehold();
	const { correction, emi, card_bill } = SCENES;
	return [
		h,
		{
			first: () => {
				h.add(FIRST, new Date(SCENES.first_record.registered), 'added in the chat');
			},
			correction: () => {
				const home = h.assets.find((a) => a.id === correction.record);
				if (!home) throw new Error('No home.');
				h.correctRecord(
					{
						recordId: home.id,
						field: correction.field,
						value: String(correction.to),
						was: String(correction.from),
						by: h.me,
						at: new Date(correction.at)
					},
					{ ...home, value: correction.to }
				);
			},
			emi: () => {
				h.setDebt({ ...debt(h, emi.record), balance: emi.after });
			},
			card: () => {
				h.setDebt({ ...debt(h, card_bill.record), balance: card_bill.balance });
			}
		}
	];
}

describe('MA-380 AC2: the stub household’s sums match the scenes’ oracle, step by step', () => {
	it('MA-380 AC2: before the first record', () => {
		const [h] = day();
		expect(misses(h, expectAt('start'))).toEqual([]);
		expect(totals(h, HOUSEHOLD).nAssets + totals(h, HOUSEHOLD).nDebts).toBe(V5.totals.counted_ids.length);
	});

	it('MA-380 AC2: after the first record, the correction, the EMI and the card’s statement', () => {
		const [h, step] = day();
		step.first();
		expect(misses(h, expectAt('after_first_record'))).toEqual([]);
		step.correction();
		expect(misses(h, expectAt('after_correction'))).toEqual([]);
		step.emi();
		expect(misses(h, expectAt('after_emi'))).toEqual([]);
		step.card();
		expect(misses(h, expectAt('after_card_statement'))).toEqual([]);
	});

	it('MA-380 AC2: the check bites on a record’s value planted wrong', () => {
		const h = new StubHousehold({
			figures: figuresWith((set) => {
				const home = set.assets.find((a) => a.id === SCENES.correction.record);
				if (home) home.value += 1000;
			})
		});
		const missed = misses(h, expectAt('start'));
		expect(missed.some((m) => m.startsWith('own:'))).toBe(true);
		expect(missed.some((m) => m.startsWith('net worth:'))).toBe(true);
	});

	it('MA-486: net worth is owned less owed: in rupees the records’ own, in dollars and euros each pound total’s', () => {
		const h = new StubHousehold();
		const { net_gbp: net, own_gbp: own, owe_gbp: owe } = expectAt('start');
		expect(netWorth(h, 'GBP')).toBe(net);
		const { GBP, INR } = totalsOf(HOUSEHOLD);
		const rupees = (pounds: number, held: number) => Math.round(pounds * SCENES.clock.gbp_inr + held);
		expect(netWorth(h, 'INR')).toBe(rupees(GBP.own, INR.own) - rupees(GBP.owe, INR.owe));
		for (const [c, rate] of [
			['USD', SCENES.clock.usd_per_gbp],
			['EUR', SCENES.clock.eur_per_gbp]
		] as const)
			expect(netWorth(h, c)).toBe(Math.round(own * rate) - Math.round(owe * rate));
		for (const m of MEMBERS) expect(netWorth(h, 'GBP', m.id)).toBe(expectAt('start').by_member_gbp[m.id]);
	});

	it('a member’s view takes their share of each record, and agrees with the household’s split', () => {
		const h = new StubHousehold();
		for (const m of MEMBERS) {
			const mine = totals(h, m.id);
			expect(mine.net).toBe(expectAt('start').by_member_gbp[m.id]);
			expect(mine.own - mine.owe).toBe(mine.net);
			expect(mine.members).toEqual([]);
			expect(mine.uk + mine.ind).toBe(mine.net);
			expect(mine.liquid + mine.fixed + mine.locked).toBe(mine.own);
		}
		expect(totals(h, HOUSEHOLD).members.map((m) => m.name)).toEqual(MEMBERS.map((m) => m.name));
	});

	it('an empty household sums to nothing', () => {
		expect(totals(new StubHousehold({ empty: true }), HOUSEHOLD)).toMatchObject({ own: 0, owe: 0, net: 0, nAssets: 0 });
		expect(netWorth(new StubHousehold({ empty: true }), 'INR')).toBe(0);
	});
});

describe('the helpers', () => {
	it('converts rupees at the one rate and leaves pounds alone', () => {
		const { rates } = new StubHousehold();
		expect(toGbp(V5.fx.rates.GBPINR * 1000, 'INR', rates)).toBeCloseTo(1000, 9);
		expect(toGbp(415000, 'GBP', rates)).toBe(415000);
	});

	it('MA-213 AC5: converts a dollar or a euro record at the day’s rate, as data, with no code for its currency', () => {
		const h = new StubHousehold();
		const usd = Number(h.rates.perPound.USD) * 10000;
		const eur = Number(h.rates.perPound.EUR) * 10000;
		expect(toGbp(usd, 'USD', h.rates)).toBeCloseTo(10000, 9);
		expect(toGbp(eur, 'EUR', h.rates)).toBeCloseTo(10000, 9);
		const before = totals(h, HOUSEHOLD);
		h.add({ ...FIRST, id: 'brokerage_us', name: 'Brokerage · Schwab', ccy: 'USD', value: usd }, new Date(), 'x');
		h.add({ ...FIRST, id: 'savings_eu', name: 'Savings · N26', ccy: 'EUR', value: eur }, new Date(), 'x');
		const after = totals(h, HOUSEHOLD);
		expect(after.own - before.own).toBe(20000);
		expect(after.net - before.net).toBe(20000);
	});

	it('weighs a record by the view', () => {
		expect(weight([['m1', 50]], HOUSEHOLD)).toBe(1);
		expect(weight([['m1', 50]], 'm1')).toBe(0.5);
		expect(weight([['m1', 50]], 'm2')).toBe(0);
	});

	it('rounds a split so it adds up, the largest remainders first', () => {
		expect(largestRemainder([333467.71, 106482.72], 439951)).toEqual([333468, 106483]);
		expect(largestRemainder([245868.04, 194082.38], 439951)).toEqual([245868, 194083]);
		expect(largestRemainder([1.5, 2.5], 4)).toEqual([2, 2]);
		expect(largestRemainder([], 0)).toEqual([]);
	});

	it('sorts an asset into liquid, fixed term or locked', () => {
		const h = new StubHousehold();
		const by = (id: string) => h.assets.find((a) => a.id === id) ?? FIRST;
		expect(liquidityOf(by('balanced'))).toBe('liquid');
		expect(liquidityOf(by('saver'))).toBe('fixed');
		expect(liquidityOf(by('home'))).toBe('locked');
		expect(liquidityOf(by('pension_arun'))).toBe('locked');
	});

	it('MA-491 AC1: a PPF, an endowment and a ULIP are locked, whatever day they pay on, until they have matured', () => {
		const saver = new StubHousehold().assets.find((a) => a.id === 'saver') ?? FIRST;
		for (const kind of ['ppf', 'endowment', 'ulip']) {
			expect(liquidityOf({ ...saver, kind })).toBe('locked');
			expect(liquidityOf({ ...saver, kind, liquidity: 'matured' })).toBe('liquid');
		}
		for (const kind of ['fixed_deposit', 'mis', 'kvp', 'fixed_saver'])
			expect(liquidityOf({ ...saver, kind })).toBe('fixed');
	});
});
