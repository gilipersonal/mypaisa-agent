import { describe, expect, it } from 'vitest';
import {
	debtWords,
	deletedNames,
	deletedShift,
	investedGap,
	lifted,
	middlePath,
	monthlyPayments,
	paymentsLeft,
	shiftFor,
	totalsLess,
	totalsWith
} from './deleted.ts';
import { StubHousehold, type StubDebt } from './household.ts';
import { buildOverview } from './overview.ts';
import { HOUSEHOLD, toGbp, totals } from './sums.ts';

const AT = new Date(Date.UTC(2026, 11, 2, 10, 31));
function scheduled(h: StubHousehold): StubDebt {
	const d = h.debts.find((x) => x.payment && x.ends && x.ccy === 'GBP');
	if (!d) throw new Error('no scheduled debt');
	return d;
}
const year = (h: StubHousehold) => Number(h.today.slice(0, 4)) + 5;

describe('MA-309 AC2: what a delete moves, from the stub household', () => {
	it('MA-309 AC2: a debt deleted raises net worth by its balance and lowers what is owed; a restore puts both back', () => {
		const h = new StubHousehold();
		const d = scheduled(h);
		const before = totals(h, HOUSEHOLD);
		const less = totalsLess(h, d.id);
		expect(less.net - before.net).toBe(Math.round(toGbp(d.balance, d.ccy, h.rates)));
		expect(less.nDebts).toBe(before.nDebts - 1);
		h.deleteRecord(d.id, h.me, AT);
		expect(totals(h, HOUSEHOLD).net).toBe(less.net);
		expect(totalsWith(h, d, 'debt').net).toBe(before.net);
		h.restoreRecord(d.id, h.me, AT);
		expect(totals(h, HOUSEHOLD)).toEqual(before);
	});

	it('MA-309 AC2: an asset deleted lowers net worth by its value, and comes back where it was', () => {
		const h = new StubHousehold();
		const a = h.assets[1];
		if (!a) throw new Error('no asset');
		const order = h.assets.map((x) => x.id);
		const before = totals(h, HOUSEHOLD).net;
		expect(shiftFor(h, { id: a.id, kind: 'asset', record: a }, year(h))).toBeCloseTo(-toGbp(a.value, a.ccy, h.rates));
		h.deleteRecord(a.id, h.me, AT);
		expect(h.statusOf(a.id)).toBe('deleted');
		expect(totalsWith(h, a, 'asset').net).toBe(before);
		expect(deletedShift(h, year(h))).toBeLessThan(0);
		expect(investedGap(h)).toBeLessThanOrEqual(investedGap(h, [...h.assets, a]));
		h.restoreRecord(a.id, h.me, AT);
		expect(h.assets.map((x) => x.id)).toEqual(order);
		expect(() => h.restoreRecord(a.id, h.me, AT)).toThrow('That is not deleted.');
	});

	it('MA-309 AC2: the Projection’s middle path moves by the balance now and the payments left by the end', () => {
		const h = new StubHousehold();
		const d = scheduled(h);
		const left = paymentsLeft(h, d) ?? 0;
		expect(left).toBeGreaterThan(0);
		const far = 2060;
		const now = Number(h.today.slice(0, 4));
		expect(shiftFor(h, { id: d.id, kind: 'debt', record: d }, now - 1)).toBeCloseTo(toGbp(d.balance, d.ccy, h.rates));
		expect(shiftFor(h, { id: d.id, kind: 'debt', record: d }, far)).toBeCloseTo(
			toGbp((d.payment ?? 0) * left, d.ccy, h.rates)
		);
		const stored = middlePath(h, year(h));
		h.deleteRecord(d.id, h.me, AT);
		expect(middlePath(h, year(h))).toBe(lifted(stored, deletedShift(h, year(h))));
		expect(middlePath(h, 1900)).toBe(0);
		expect(lifted(1000, 0)).toBe(1000);
		expect(lifted(1000, 1499)).toBe(2000);
		expect(deletedNames(h)).toEqual([d.name]);
		// a debt with no schedule moves it by its balance alone
		const bare = { ...d, payment: undefined, ends: undefined } as unknown as StubDebt;
		expect(paymentsLeft(h, bare)).toBeUndefined();
		expect(shiftFor(h, { id: d.id, kind: 'debt', record: bare }, far)).toBeCloseTo(toGbp(d.balance, d.ccy, h.rates));
	});

	it('MA-309 AC2: a plan item deleted takes back what it spent or earned from its year on, every year it repeats', () => {
		const h = new StubHousehold();
		const once = h.plansSet.plan_items.find((p) => p.repeat === null);
		const yearly = h.plansSet.plan_items.find((p) => p.repeat !== null);
		if (!once || !yearly) throw new Error('no plan items');
		const from = Number(once.when.slice(0, 4));
		expect(shiftFor(h, { id: once.id, kind: 'plan' }, from - 1)).toBe(0);
		expect(shiftFor(h, { id: once.id, kind: 'plan' }, from)).toBeCloseTo(-toGbp(once.amount, once.ccy, h.rates));
		const y0 = Number(yearly.when.slice(0, 4));
		expect(shiftFor(h, { id: yearly.id, kind: 'plan' }, y0 + 2)).toBeCloseTo(
			-3 * toGbp(yearly.amount, yearly.ccy, h.rates)
		);
		expect(shiftFor(h, { id: 'none', kind: 'plan' }, y0)).toBe(0);
		h.deleteRecord(once.id, h.me, AT);
		expect(h.statusOf(once.id)).toBe('deleted');
		expect(deletedNames(h)).toEqual([]);
		expect(() => h.deleteRecord(once.id, h.me, AT)).toThrow('That is deleted already.');
		expect(() => h.deleteRecord('nothing', h.me, AT)).toThrow('No such record.');
		expect(h.statusOf('nothing')).toBeUndefined();
	});

	it('MA-309 AC2: what is owed in words, and the monthly payments', () => {
		expect(debtWords([])).toBe('nothing');
		expect(debtWords([{ kind: 'credit_card' }])).toBe('a card');
		expect(debtWords([{ kind: 'credit_card' }, { kind: 'credit_card' }])).toBe('2 cards');
		expect(debtWords([{ kind: 'mortgage' }])).toBe('a loan');
		expect(debtWords([{ kind: 'mortgage' }, { kind: 'car_loan' }, { kind: 'credit_card' }])).toBe('2 loans and a card');
		const h = new StubHousehold();
		const d = scheduled(h);
		expect(
			monthlyPayments(h) -
				monthlyPayments(
					h,
					h.debts.filter((x) => x.id !== d.id)
				)
		).toBeCloseTo(d.payment ?? 0, -1);
	});

	it('MA-309 AC2: Home’s hero says the delete and what it moved, in the household’s view; a member’s view does not', () => {
		const h = new StubHousehold();
		const d = scheduled(h);
		const before = totals(h, HOUSEHOLD).net;
		h.deleteRecord(d.id, h.me, AT);
		h.lastChange = {
			recordId: d.id,
			at: AT,
			how: 'deleted in the chat',
			moved: totals(h, HOUSEHOLD).net - before,
			line: `${d.name} deleted`
		};
		const hero = buildOverview(h, HOUSEHOLD, 'GBP').hero;
		expect(hero.line).toContain(`${d.name} deleted`);
		expect(hero.delta).toMatchObject({ pre: '▲ ' });
		expect(buildOverview(h, HOUSEHOLD, 'INR').hero.delta).toBeDefined();
		h.lastChange = { ...h.lastChange, moved: -100 };
		expect(buildOverview(h, HOUSEHOLD, 'GBP').hero.delta).toMatchObject({ pre: '▼ ' });
		expect(buildOverview(h, h.me, 'GBP').hero.line).not.toContain('deleted');
	});

	it('MA-309 AC1: a close’s Undo puts the debt back in its place; nothing closed is nothing reopened', () => {
		const h = new StubHousehold();
		const d = scheduled(h);
		const order = h.debts.map((x) => x.id);
		h.closeDebt(d.id);
		expect(h.statusOf(d.id)).toBe('closed');
		expect(h.reopenDebt(d.id, { recordId: d.id, at: AT, how: 'reopened' })).toBe(d);
		expect(h.debts.map((x) => x.id)).toEqual(order);
		expect(h.reopenDebt(d.id)).toBeUndefined();
		const last = h.debts.at(-1);
		if (!last) throw new Error('no debt');
		h.closeDebt(last.id);
		h.reopenDebt(last.id);
		expect(h.debts.at(-1)?.id).toBe(last.id);
	});
});
