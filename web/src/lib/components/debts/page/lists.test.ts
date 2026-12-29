import { describe, expect, it } from 'vitest';
import { endless, WHOLE } from './cases.ts';
import { calm, highest, membersOf, partOf } from './members.ts';
import { heightsOf } from './months.ts';
import { orderBy, ordersOf, untilOf } from './order.ts';
import { tint } from '../bits/tint.ts';
import { Walk } from './walk.svelte.ts';

const { debts } = WHOLE.drawn;
const debt = (id: string) => {
	const found = debts.find((d) => d.id === id);
	if (!found) throw new Error(`no ${id} in the sample`);
	return found;
};

describe('MA-496: the list of every debt', () => {
	it('MA-496: the first order is the api’s own', () => {
		expect(orderBy(debts, 'largest')).toEqual(debts);
	});

	it('MA-496: by end, one with none is last; by name, each stands by its whole name', () => {
		const some = [endless(debt('mortgage')), debt('car'), debt('bnpl_1')];
		expect(orderBy(some, 'ends').map((d) => d.id)).toEqual(['bnpl_1', 'car', 'mortgage']);
		expect(orderBy(some, 'name').map((d) => d.id)).toEqual(['car', 'mortgage', 'bnpl_1']);
	});

	it('MA-496: each says when it ends, and a card that it does not', () => {
		expect(['card', 'mortgage', 'home_loan_1'].map((id) => untilOf(debt(id)))).toEqual([
			'A card has no end date',
			'Ends Oct 2045',
			'To be paid off Jan 2030'
		]);
		expect(untilOf(endless(debt('car')))).toBe('No end date on record');
		expect(untilOf({ ...debt('car'), end: { how: 'clear', say: [] } })).toBe('Cleared');
	});

	it('MA-496: a debt’s colour is its kind’s, a shade on for the second of a kind', () => {
		expect(tint({ tone: 'c2', nth: 0 })).toBe('isl-c2 dr-k dr-n0');
		expect(tint({ tone: 'owed', nth: 5 })).toBe('isl-stone dr-k dr-n1');
	});

	it('MA-496: offers no order by size while amounts are hidden, nor says it is in one', () => {
		expect(ordersOf('largest', false).now).toBe('largest');
		expect(ordersOf('largest', false).all.map((o) => o.id)).toEqual(['largest', 'ends', 'name']);
		expect(ordersOf('largest', true).all.map((o) => o.id)).toEqual(['ends', 'name']);
		expect(ordersOf('largest', true).now).toBe('ends');
		expect(ordersOf('name', true).now).toBe('name');
	});
});

describe('MA-496: whose the debts are', () => {
	const walk = new Walk(() => WHOLE);
	const members = membersOf(WHOLE, walk);

	it('MA-496: every member of the api’s table is there but the total, and one who owes nothing has no paper', () => {
		expect(members.map((m) => [m.row.label, m.sheets.length])).toEqual([
			['Akash', 7],
			['Mashu', 3],
			['Mani', 0]
		]);
	});

	it('MA-496: a joint loan is each one’s part, and one alone is all theirs', () => {
		expect(['akash', 'mashu', 'mani'].map((id) => partOf(debt('mortgage'), id))).toEqual([0.5, 0.5, 0]);
		expect(['akash', 'mashu'].map((id) => partOf(debt('bnpl_1'), id))).toEqual([0, 1]);
	});

	it('MA-496: one with only a card is not said to owe nothing, and beside a hidden amount nobody is', () => {
		const said = (amount: string, hidden = false) =>
			calm({ row: { owes: { amount, currency: 'GBP' } } } as Parameters<typeof calm>[0], hidden);
		expect([said('0'), said('0.00')]).toEqual(['owes nothing: calm water', 'owes nothing: calm water']);
		expect([said('935.2'), said('0', true), said('935.2', true)]).toEqual(Array(3).fill('no loan: calm water'));
	});

	it('MA-496: together their paper is all of it, and it is drawn to the highest of them', () => {
		const all = heightsOf(walk.sheets, walk.t)[0] ?? 0;
		const first = members.flatMap((m) => m.sheets.map((s) => s.v[0] ?? 0));
		expect(first.reduce((a, b) => a + b, 0)).toBeCloseTo(all, 6);
		expect(highest(members, walk)).toBeLessThan(all);
		expect(highest(members, walk)).toBeGreaterThan(all / 2);
		expect(highest([], walk)).toBe(1);
	});
});
