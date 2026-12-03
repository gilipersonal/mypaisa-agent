import { afterEach, describe, expect, it, vi } from 'vitest';
import { budgetQuery, correctBudgetMutation, undoBudgetMutation, wealthKeys } from '#lib/api/queries.ts';
import { BUDGET_DAY, FIRST_MONTH, changePlan } from './budget-plan.ts';
import { PLANS, SCENES } from './figures-v5.ts';
import { StubHousehold } from './household.ts';
import { V5 } from './oracle.ts';
import { BUDGET_UNREAD, SLOW_MS, StubWealthSource, UNREACHED, budgetReviewOf } from './source.ts';
import { seedEvening } from './ways.ts';

const now = () => new Date(`${BUDGET_DAY}T08:10:00`);
const CLOSE = SCENES.budget_close;
const POT = PLANS.forecast.R2.months_2026?.[0]?.to_pot ?? 0;
const EATING_OUT = V5.budget.living_costs.items['Eating out'] ?? 0;
const ask = { view: 'household', currency: 'GBP' as const };

afterEach(() => {
	vi.useRealTimers();
});

describe('MA-96 AC6: the Budget page through the wealth seam', () => {
	it('reads the page, corrects in place and undoes a change the chat made', async () => {
		const h = new StubHousehold();
		seedEvening(h, 'pot');
		const source = new StubWealthSource(h, now);
		const query = budgetQuery(source, ask);
		expect(query.queryKey).toEqual(['wealth', 'budget', 'open', 'household', 'GBP']);
		expect(wealthKeys.budget({ ...ask, month: FIRST_MONTH })[2]).toBe(FIRST_MONTH);
		expect((await query.queryFn()).ledger.total.fig.amount).toBe(String(CLOSE.surplus_plan - POT));
		const correct = correctBudgetMutation(source);
		expect(correct.mutationKey).toEqual(['wealth', 'budget', 'correct']);
		await correct.mutationFn({ target: 'budget', id: 'plan:Eating out', value: '220' });
		expect((await query.queryFn()).ledger.total.fig.amount).toBe(String(CLOSE.surplus_plan - POT - (220 - EATING_OUT)));
		await expect(correct.mutationFn({ target: 'budget', id: 'plan:Eating out', value: '22o' })).rejects.toThrow(
			'Type a whole amount'
		);
		const chat = changePlan(h, 'Food', '700', 'in the chat', now());
		const undo = undoBudgetMutation(source);
		await undo.mutationFn(chat.id);
		expect(h.budgetEdits.find((e) => e.id === chat.id)?.undone?.audit).toMatch(/· in place$/);
		await expect(undo.mutationFn(chat.id)).rejects.toThrow('Nothing standing to undo.');
	});

	it('opens on the review states the address asks for', () => {
		expect(budgetReviewOf('?statements=partly&budget=slow')).toEqual({ statements: 'partly', read: 'slow' });
		expect(budgetReviewOf('?budget=unreached')).toEqual({ save: 'unreached' });
		expect(budgetReviewOf('?statements=never&budget=never')).toEqual({});
	});

	it('holds, fails, fails again, or slows a read, and refuses a Save as if MyPaisa could not be reached', async () => {
		const h = new StubHousehold();
		const read = (review: ConstructorParameters<typeof StubWealthSource>[3]) =>
			new StubWealthSource(h, now, 'R1', review);
		const held = read({ read: 'loading' }).budget(ask);
		const later = new Promise<string>((r) => {
			setTimeout(() => {
				r('held');
			}, 20);
		});
		const raced = await Promise.race([held.then(() => 'read'), later]);
		expect(raced).toBe('held');
		await expect(read({ read: 'fail' }).budget(ask)).rejects.toThrow(BUDGET_UNREAD);
		const again = read({ read: 'refail' });
		expect((await again.budget(ask)).head).toMatch(/^December 2026/);
		await expect(again.budget(ask)).rejects.toThrow(BUDGET_UNREAD);
		const waiting = read({ statements: 'waiting' });
		expect((await waiting.budget(ask)).month.id).toBe(FIRST_MONTH);
		await expect(
			read({ save: 'unreached' }).correctBudget({ target: 'budget', id: 'plan:Food', value: '700' })
		).rejects.toThrow(UNREACHED);
		vi.useFakeTimers();
		const slow = read({ read: 'slow' });
		await slow.budget(ask);
		let done = false;
		const second = slow.budget(ask).then(() => (done = true));
		await vi.advanceTimersByTimeAsync(SLOW_MS - 1);
		expect(done).toBe(false);
		await vi.advanceTimersByTimeAsync(1);
		await second;
		expect(done).toBe(true);
	});
});
