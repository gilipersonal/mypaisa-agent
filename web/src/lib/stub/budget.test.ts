import { describe, expect, it } from 'vitest';
import { budgetMonthQuery, undoWayMutation, wealthKeys } from '#lib/api/queries.ts';
import { buildBudgetMonth } from './budget.ts';
import { StubHousehold } from './household.ts';
import { StubWealthSource } from './source.ts';
import { FLOOR_WAYS, NOVEMBER, applyWay, seedEvening } from './ways.ts';

const said = (parts: { text?: string; fig?: { amount: string } }[]) =>
	parts.map((p) => p.text ?? `[${p.fig?.amount ?? ''}]`).join('');

describe('MA-263 AC5: November’s budget, as the board draws it after the rearrangement', () => {
	it('shows the School fees pot line, its change’s audit row with Undo, and the surplus it leaves', () => {
		const h = new StubHousehold();
		seedEvening(h, 'pot');
		const m = buildBudgetMonth(h, 'GBP');
		expect(m.head).toBe('November 2026 · open · the plan, take-home');
		expect(m.hero.fig.amount).toBe('1946');
		expect(said(m.hero.note)).toBe('Was [2636] before the School fees pot · 25.7% of take-home');
		expect(m.hero.split.map((s) => [s.label, s.fig.amount])).toEqual([
			['Income', '7560'],
			['Spending plan', '2682'],
			['EMIs and SIP', '2242'],
			['School fees pot', '690']
		]);
		expect(m.income.lines.map((l) => [l.name, l.sub, l.fig.amount])).toEqual([
			['Arun', 'Salary, take-home', '4350'],
			['Asha', 'Salary, take-home', '3050'],
			['Pune rent', '₹18,000 a month', '160']
		]);
		expect(m.plan.added).toEqual([
			{
				id: 'pot',
				icon: 'piggy-bank',
				name: 'School fees pot',
				sub: '£690 a month to Dec 2028, drawn Jan 2029 to Feb 2035; put in by a rearrangement',
				fig: { amount: '690', currency: 'GBP' },
				added: 'added 20:46'
			}
		]);
		expect(m.plan.changes).toEqual([
			{
				text: 'Audit · November’s budget changed · School fees pot £690 added; planned surplus £2,636 → £1,946 · Arun · Mon 26 Oct 20:46 · in the chat',
				undo: 'pot'
			}
		]);
		expect(m.plan.lines).toHaveLength(12);
		expect(m.plan.lines.find((l) => l.name === 'Health')?.sub).toBe('UK health 4% a year');
		expect(m.plan.lines.find((l) => l.name === 'Family support, India')?.sub).toBe('₹25,000 a month · India 5% a year');
		expect(m.plan.total).toMatchObject({ name: 'Spending plan', sub: '12 categories, the pot apart' });
		expect(m.plan.total.fig.amount).toBe('2682');
	});

	it('without the pot, puts its £690 back in the surplus, as the set’s own row says (£2,636 → £1,946)', () => {
		const m = buildBudgetMonth(new StubHousehold(), 'GBP');
		expect(m.plan.added).toEqual([]);
		expect(m.plan.changes).toEqual([]);
		expect(m.hero.fig.amount).toBe('2636');
		expect(FLOOR_WAYS[0]?.changes[0]).toContain(`£2,636 → £${NOVEMBER.surplus.toLocaleString('en-GB')}`);
		expect(said(m.hero.note)).toBe('34.9% of take-home');
		expect(m.hero.split).toHaveLength(3);
		expect(m.plan.total.sub).toBe('12 categories');
		expect(m.empty).toBe(false);
	});

	it('shows the pot paused while the wedding’s way 3 stands', () => {
		const h = new StubHousehold();
		seedEvening(h, 'wedding');
		applyWay(h, 'wedding-pot', new Date('2026-10-26T21:17:00'));
		const m = buildBudgetMonth(h, 'GBP');
		expect(m.hero.fig.amount).toBe('2636');
		expect(m.plan.added[0]?.fig.amount).toBe('0');
		expect(m.plan.added[0]?.sub).toMatch(/^Paused to Jun 2027 for the wedding/);
		expect(m.plan.changes[0]?.text).toMatch(/School fees pot paused to Jun 2027/);
	});

	it('is in rupees at the month’s average rate, and offers a member no Undo', () => {
		const h = new StubHousehold({ me: 'asha' });
		seedEvening(h, 'pot');
		const m = buildBudgetMonth(h, 'INR');
		expect(m.hero.fig).toEqual({ amount: String(Math.round(1946 * NOVEMBER.fx_avg)), currency: 'INR' });
		expect(m.plan.changes[0]?.undo).toBeUndefined();
		expect(buildBudgetMonth(new StubHousehold({ empty: true }), 'GBP').empty).toBe(true);
	});

	it('MA-213 AC1: is in dollars and euros at the day’s rate, not the rupee’s', () => {
		const h = new StubHousehold();
		seedEvening(h, 'pot');
		expect(buildBudgetMonth(h, 'USD').hero.fig).toEqual({ amount: String(Math.round(1946 * 1.3)), currency: 'USD' });
		expect(buildBudgetMonth(h, 'EUR').hero.fig).toEqual({ amount: String(Math.round(1946 * 1.17)), currency: 'EUR' });
	});

	it('is read through the wealth seam, and an admin’s Undo there takes the pot out', async () => {
		const h = new StubHousehold();
		seedEvening(h, 'pot');
		const source = new StubWealthSource(h, () => new Date('2026-10-26T20:50:00'));
		const query = budgetMonthQuery(source, 'GBP');
		expect(query.queryKey).toEqual(['wealth', 'budget-month', 'GBP']);
		expect(query.queryKey.slice(0, 1)).toEqual([...wealthKeys.all]);
		expect((await query.queryFn()).plan.added).toHaveLength(1);
		const undo = undoWayMutation(source);
		expect(undo.mutationKey).toEqual(['wealth', 'undo-way']);
		await undo.mutationFn('pot');
		expect((await query.queryFn()).plan.added).toHaveLength(0);
		expect(h.rearrangements[0]?.undone?.audit).toMatch(/· Arun · Mon 26 Oct 20:50 · in place$/);
		await expect(undo.mutationFn('pot')).rejects.toThrow('Nothing standing to undo.');
	});
});
