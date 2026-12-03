import { describe, expect, it } from 'vitest';
import { budgetMonthQuery, undoWayMutation, wealthKeys } from '#lib/api/queries.ts';
import { buildBudgetMonth } from './budget.ts';
import { BUDGET_DAY, OPEN_MONTH, categoryOf, changeKey } from './budget-plan.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { dayLabel } from './dates.ts';
import { PLANS, SCENES } from './figures-v5.ts';
import { StubHousehold } from './household.ts';
import { V5, adminOf, figuresWith, nonAdmins } from './oracle.ts';
import { StubWealthSource } from './source.ts';
import { applyWay, seedEvening } from './ways.ts';

const said = (parts: { text?: string; fig?: { amount: string } }[]) =>
	parts.map((p) => p.text ?? `[${p.fig?.amount ?? ''}]`).join('');
const pct = (r: number) => `${String(Math.round(r * 1000) / 10)}%`;
const CLOSE = SCENES.budget_close;
const R2 = PLANS.forecast.R2;
const POT = R2.months_2026?.[0]?.to_pot ?? 0;
const ADMIN = adminOf();
const paid = V5.members.filter((m) => (m.salary_net_month_gbp?.[BUDGET_DAY.slice(0, 4)] ?? 0) > 0);
/** The open month's planned surplus with the pot in it: the close was planned from the same lines (MA-380). */
const WITH_POT = CLOSE.surplus_plan - POT;

describe('MA-263 AC5: this month’s budget, as the board draws it after the rearrangement', () => {
	it('shows the School fees pot line, its change’s audit row with Undo, and the surplus it leaves', () => {
		const h = new StubHousehold();
		seedEvening(h, 'pot');
		const m = buildBudgetMonth(h, 'GBP');
		expect(m.head).toBe('December 2026 · open · the plan, take-home');
		expect(m.months).toEqual([
			{ id: 'november', label: 'November', open: false },
			{ id: 'december', label: 'December', open: true }
		]);
		expect(m.hero.fig.amount).toBe(String(WITH_POT));
		expect(said(m.hero.note)).toBe(
			`Was [${String(CLOSE.surplus_plan)}] before the School fees pot · ${pct(WITH_POT / CLOSE.income_gbp)} of take-home`
		);
		expect(m.hero.split.map((s) => [s.label, s.fig.amount])).toEqual([
			['Income', String(CLOSE.income_gbp)],
			['Spending plan', String(CLOSE.spend_plan)],
			['EMIs and SIP', String(CLOSE.emis_gbp + CLOSE.sip_gbp)],
			['School fees pot', String(POT)]
		]);
		expect(m.income.lines.map((l) => [l.name, l.sub])).toEqual(paid.map((p) => [p.name, 'Salary, take-home']));
		const last = R2.years.filter((y) => y.to_pot > 0).at(-1)?.year;
		expect(m.plan.added).toEqual([
			{
				id: 'pot',
				icon: 'piggy-bank',
				name: 'School fees pot',
				sub: `£${String(POT)} a month to Dec ${String(last)}, drawn ${PLANS.rearrange.first} to ${PLANS.rearrange.last}; put in by a rearrangement`,
				fig: { amount: String(POT), currency: 'GBP' },
				added: 'added 20:46'
			}
		]);
		expect(m.plan.changes).toEqual([{ text: expect.stringMatching(/budget changed/) as string, undo: 'pot' }]);
		expect(m.plan.lines.map((l) => [l.name, l.fig.amount])).toEqual(
			CLOSE.plan.map((p) => [p.category, String(p.plan)])
		);
		expect(m.plan.lines.find((l) => l.name === 'Food')).toMatchObject({ icon: 'shopping-cart', sub: 'UK 2.5% a year' });
		expect(m.plan.total).toMatchObject({
			name: 'Spending plan',
			sub: `${String(CLOSE.plan.length)} categories, the pot apart`,
			fig: { amount: String(CLOSE.spend_plan) }
		});
	});

	it('without the pot, puts its amount back in the surplus', () => {
		const m = buildBudgetMonth(new StubHousehold(), 'GBP');
		expect(m.plan.added).toEqual([]);
		expect(m.plan.changes).toEqual([]);
		expect(m.hero.fig.amount).toBe(String(CLOSE.surplus_plan));
		expect(said(m.hero.note)).toBe(`${pct(CLOSE.surplus_plan / CLOSE.income_gbp)} of take-home`);
		expect(m.hero.split).toHaveLength(3);
		expect(m.plan.total.sub).toBe(`${String(CLOSE.plan.length)} categories`);
		expect(m.empty).toBe(false);
	});

	it('shows the pot paused while the wedding’s way 3 stands', () => {
		const h = new StubHousehold();
		seedEvening(h, 'wedding');
		applyWay(h, 'wedding-pot', new Date(`${h.today}T21:17:00`));
		const m = buildBudgetMonth(h, 'GBP');
		expect(m.hero.fig.amount).toBe(String(CLOSE.surplus_plan));
		expect(m.plan.added[0]?.fig.amount).toBe('0');
		expect(m.plan.added[0]?.sub).toMatch(/^Paused to \w{3} \d{4} for the wedding, then £\d+ a month to Dec \d{4}/);
		expect(m.plan.changes[0]?.text).toMatch(/School fees pot paused to/);
	});

	it('is in rupees at the month’s average rate, and offers a member no Undo', () => {
		const h = new StubHousehold({ me: nonAdmins()[0]?.id ?? '' });
		seedEvening(h, 'pot');
		const m = buildBudgetMonth(h, 'INR');
		const avg = R2.months_2026?.[0]?.fx_avg ?? 0;
		expect(m.hero.fig).toEqual({ amount: String(Math.round(WITH_POT * avg)), currency: 'INR' });
		expect(m.plan.changes[0]?.undo).toBeUndefined();
		expect(buildBudgetMonth(new StubHousehold({ empty: true }), 'GBP').empty).toBe(true);
	});

	it('MA-213 AC1: is in dollars and euros at the day’s rate, not the rupee’s', () => {
		const h = new StubHousehold();
		seedEvening(h, 'pot');
		expect(buildBudgetMonth(h, 'USD').hero.fig).toEqual({
			amount: String(Math.round(WITH_POT * SCENES.clock.usd_per_gbp)),
			currency: 'USD'
		});
		expect(buildBudgetMonth(h, 'EUR').hero.fig).toEqual({
			amount: String(Math.round(WITH_POT * SCENES.clock.eur_per_gbp)),
			currency: 'EUR'
		});
	});

	it('MA-380 AC2: a category planned in rupees says its rupees and its key, and adds a line in pounds at the rate', () => {
		// household-v5 plans every category in pounds; a household's own may plan one in rupees and spend in both.
		const food = V5.budget.living_costs.items.Food ?? 0;
		const [inr, extra] = [1000, 1102];
		const line = (category: string, amount: number, n: number) => ({
			id: `line_${OPEN_MONTH}_x${String(n)}`,
			month: OPEN_MONTH,
			member_id: ADMIN.id,
			label: category,
			category,
			flow: 'spend' as const,
			ccy: 'INR' as const,
			amount
		});
		const set = figuresWith((raw) => {
			raw.budget.months = raw.budget.months.map((m) =>
				m.month === OPEN_MONTH
					? { ...m, lines: [line('Food', inr, 1), ...m.lines, line('Subscriptions', extra, 2)] }
					: m
			);
		});
		const h = new StubHousehold({ figures: set });
		const subs = V5.budget.months
			.find((m) => m.month === OPEN_MONTH)
			?.lines.filter((l) => l.category === 'Subscriptions')
			.reduce((a, l) => a + l.amount, 0);
		// Food comes first in rupees, so its pounds are added at the rate; Subscriptions first in pounds, its rupees divided
		const plan = Math.round(inr + food * h.fx);
		expect(categoryOf(h, 'Food')).toMatchObject({ ccy: 'INR', plan, gbp: Math.round(plan / h.fx) });
		expect(categoryOf(h, 'Subscriptions')).toMatchObject({ ccy: 'GBP', plan: Math.round((subs ?? 0) + extra / h.fx) });
		const rupees = `${formatMoney(String(plan), 'INR', { whole: true })} a month`;
		const sub = () => buildBudgetMonth(h, 'GBP').plan.lines.find((l) => l.name === 'Food')?.sub;
		expect(sub()).toBe(`${rupees} · UK ${pct(PLANS.settings.inflation_keys.UK ?? 0)} a year`);
		changeKey(h, 'Food', 'none', 'in place', new Date(`${h.today}T09:00:00`));
		expect(sub()).toBe(`${rupees} · no inflation key`);
	});

	it('is read through the wealth seam, and an admin’s Undo there takes the pot out', async () => {
		const h = new StubHousehold();
		seedEvening(h, 'pot');
		const source = new StubWealthSource(h, () => new Date(`${h.today}T20:50:00`));
		const query = budgetMonthQuery(source, 'GBP');
		expect(query.queryKey).toEqual(['wealth', 'budget-month', 'GBP']);
		expect(query.queryKey.slice(0, 1)).toEqual([...wealthKeys.all]);
		expect((await query.queryFn()).plan.added).toHaveLength(1);
		const undo = undoWayMutation(source);
		expect(undo.mutationKey).toEqual(['wealth', 'undo-way']);
		await undo.mutationFn('pot');
		expect((await query.queryFn()).plan.added).toHaveLength(0);
		expect(h.rearrangements[0]?.undone?.audit).toMatch(
			new RegExp(`· ${ADMIN.name} · ${dayLabel(h.today)} 20:50 · in place$`)
		);
		await expect(undo.mutationFn('pot')).rejects.toThrow('Nothing standing to undo.');
	});
});
