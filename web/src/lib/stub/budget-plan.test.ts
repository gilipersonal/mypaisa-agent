import { describe, expect, it } from 'vitest';
import { formatMoney } from '#lib/formatting/money.ts';
import {
	BUDGET_DAY,
	FIRST_MONTH,
	OPEN_MONTH,
	addCategory,
	categories,
	categoryOf,
	changeKey,
	changePlan,
	changeSalary,
	correctBudget,
	correctIncome,
	emis,
	keyWords,
	openMonth,
	pay,
	sipOf,
	undoBudget
} from './budget-plan.ts';
import { dayLabel } from './dates.ts';
import { SCENES } from './figures-v5.ts';
import { StubHousehold, linkedIds, type FigureSet } from './household.ts';
import { V5, adminOf, figuresWith, nonAdmins } from './oracle.ts';

const at = (hm: string) => new Date(`${BUDGET_DAY}T${hm}:00`);
const gbp = (n: number) => formatMoney(String(n), 'GBP', { whole: true });
const day = dayLabel(BUDGET_DAY);
const ADMIN = adminOf();
const MEMBER = nonAdmins()[0];
const CLOSE = SCENES.budget_close;
const LIVING = V5.budget.living_costs.items;
const DECEMBER = V5.budget.months.find((m) => m.month === OPEN_MONTH);
/** A member's take-home now, as household-v5 holds it. */
const salary = (id: string) => V5.members.find((m) => m.id === id)?.salary_net_month_gbp?.[BUDGET_DAY.slice(0, 4)] ?? 0;

describe('MA-380 AC2: the budget reads household-v5 and its scenes', () => {
	it('opens today’s month, with the month the scenes close before it', () => {
		expect(BUDGET_DAY).toBe(SCENES.clock.today);
		expect(OPEN_MONTH).toBe(DECEMBER?.month);
		expect(FIRST_MONTH).toBe(CLOSE.month);
		expect(CLOSE.closes).toBe(`${OPEN_MONTH}-01`);
	});

	it('plans each category from the open month’s spending lines and the living costs, as the close was planned', () => {
		const h = new StubHousehold();
		// The generator planned the close from the same lines: its plan is the oracle for the open month's.
		expect(categories(h).map((c) => [c.name, c.plan, c.ccy])).toEqual(
			CLOSE.plan.map((p) => [p.category, p.plan, 'GBP'])
		);
		expect(categories(h).every((c) => c.asSet && c.key === 'UK')).toBe(true);
		expect(openMonth(h).spend).toBe(CLOSE.spend_plan);
		expect(openMonth(h).income).toBe(CLOSE.income_gbp);
		expect(openMonth(h).surplus).toBe(CLOSE.surplus_plan);
	});

	it('pays the EMIs of the budget’s debt lines and of each loan on its own day, keyed by debt, and the SIP', () => {
		const h = new StubHousehold();
		const owed = emis(h);
		expect(owed.reduce((s, e) => s + e.gbp, 0)).toBe(CLOSE.emis_gbp);
		expect(new Set(owed.map((e) => e.id)).size).toBe(owed.length);
		// Each budget debt line is there under the debts it pays, with its member's whole share.
		for (const line of DECEMBER?.lines.filter((l) => l.flow === 'debt') ?? []) {
			expect(owed.find((e) => e.id === linkedIds(line.linked).join('+'))).toMatchObject({
				name: line.label,
				owners: [[line.member_id, 100]],
				loan: false
			});
		}
		// The close's statement shows when each GBP loan was taken; the page takes it on the same day.
		for (const e of owed.filter((x) => x.loan && x.ccy === 'GBP')) {
			const seen = CLOSE.current_statement.recognised.find((r) => r.what === e.name);
			expect(seen && Number(seen.date.slice(8, 10))).toBe(e.day);
		}
		expect(sipOf(h)?.gbp).toBe(CLOSE.sip_gbp);
	});

	it('keeps two loans from one lender apart: a full id each, never a name cut short', () => {
		const set: FigureSet = figuresWith((raw) => {
			const tattvam = raw.debts.find((d) => d.id === 'home_loan_1');
			const merlin = raw.debts.find((d) => d.id === 'home_loan_2');
			if (!tattvam || !merlin) throw new Error('The set has no SBI loans.');
			tattvam.payment = 24000;
			tattvam.payment_day = 7;
			merlin.payment_day = 7;
		});
		const sbi = emis(new StubHousehold({ figures: set })).filter((e) => e.name.startsWith('Home loan · SBI'));
		expect(sbi.map((e) => [e.id, e.amount])).toEqual([
			['home_loan_1', 24000],
			['home_loan_2', V5.debts.find((d) => d.id === 'home_loan_2')?.payment]
		]);
	});
});

describe('MA-96 AC6: only an admin changes the budget, and only to a figure it can take', () => {
	it('refuses a member, a category that is not there, an amount that cannot be one and a change to the same', () => {
		const member = new StubHousehold({ me: MEMBER?.id ?? '' });
		expect(() => changePlan(member, 'Food', '700', 'in place', at('08:14'))).toThrow(
			'Only an admin changes the budget.'
		);
		expect(() => undoBudget(member, 'b1', at('08:14'))).toThrow('Only an admin');
		const h = new StubHousehold();
		expect(() => changePlan(h, 'Pets', '50', 'in place', at('08:14'))).toThrow(
			/no such category; a new one is made in the chat/
		);
		expect(() => changePlan(h, 'Food', '22o', 'in place', at('08:14'))).toThrow(
			'Type a whole amount above nothing: 35,000'
		);
		expect(() => changePlan(h, 'Food', '0', 'in place', at('08:14'))).toThrow('Type a whole amount');
		expect(() => changePlan(h, 'Food', String(LIVING.Food), 'in place', at('08:14'))).toThrow(
			'That is its plan already.'
		);
		expect(() => changeKey(h, 'Food', 'Mars', 'in place', at('08:14'))).toThrow(/no such key/);
		expect(() => changeKey(h, 'Pets', 'UK', 'in place', at('08:14'))).toThrow(/no such category/);
		expect(() => changeKey(h, 'Food', 'UK', 'in place', at('08:14'))).toThrow('It rises with that already.');
		expect(() => addCategory(h, 'food', '60', 'UK', at('08:14'))).toThrow('There is a category of that name already.');
		expect(() => addCategory(h, '  ', '60', 'UK', at('08:14'))).toThrow('A category needs a name.');
		expect(() => addCategory(h, 'Pets', '60', 'Mars', at('08:14'))).toThrow('There is no such key.');
		expect(() => changeSalary(h, 'nobody', '60', at('08:14'))).toThrow('There is no such member.');
		expect(() => changeSalary(h, ADMIN.id, String(salary(ADMIN.id)), at('08:14'))).toThrow('That is the pay already.');
		expect(() => correctIncome(h, `${ADMIN.id}:1999`, '60', at('08:14'))).toThrow('There is no such figure.');
		expect(() => correctIncome(h, 'nobody:now', '60', at('08:14'))).toThrow('There is no such figure.');
		// MA-380: household-v5's budget counts no rent among its income, so there is no rent to correct.
		expect(() => correctIncome(h, 'rent', '19000', at('08:14'))).toThrow('There is no such figure.');
		expect(() => correctIncome(h, `${ADMIN.id}:now`, String(salary(ADMIN.id)), at('08:14'))).toThrow(
			'That is the figure already.'
		);
		expect(() => correctBudget(h, 'sip:ppfas', '60', at('08:14'))).toThrow('That figure is not corrected here.');
		expect(() => undoBudget(h, 'b9', at('08:14'))).toThrow('Nothing standing to undo.');
		expect(h.budgetEdits).toHaveLength(0);
	});

	it('MA-380 AC2: a member with no take-home pay has none to change, and a member’s own is theirs', () => {
		const h = new StubHousehold();
		const unpaid = V5.members.filter((m) => salary(m.id) === 0 && DECEMBER?.income[m.id] === undefined);
		for (const m of unpaid) expect(pay(h, m.id)).toBeUndefined();
		for (const m of V5.members.filter((x) => salary(x.id) > 0))
			expect(pay(h, m.id)).toMatchObject({ name: m.name, amount: salary(m.id), history: [] });
		expect(openMonth(h).people.map((p) => p.id)).toEqual(Object.keys(DECEMBER?.income ?? {}));
	});

	it('MA-380 AC2: a member whose own record holds earlier years’ pay has its history, and each year corrects in place', () => {
		// household-v5 holds this year's pay only; a household's own file may hold earlier years too.
		const year = Number(BUDGET_DAY.slice(0, 4));
		const now = salary(ADMIN.id);
		const [y1, y2, y3] = [year - 1, year - 2, year - 3].map(String);
		const earlier = { [y3 ?? '']: now - 400, [y2 ?? '']: now - 200, [y1 ?? '']: now };
		const set = figuresWith((raw) => {
			raw.members = raw.members.map((m) =>
				m.id === ADMIN.id ? { ...m, salary_net_month_gbp: { ...earlier, [String(year)]: now } } : m
			);
		});
		const h = new StubHousehold({ figures: set });
		expect(pay(h, ADMIN.id)).toMatchObject({
			amount: now,
			since: y1,
			firstYear: y3,
			history: [
				{ year: y1, amount: now },
				{ year: y2, amount: now - 200 },
				{ year: y3, amount: now - 400 }
			]
		});
		expect(pay(h, ADMIN.id)?.growth).toBeCloseTo((now / (now - 400)) ** (1 / 3) - 1, 10);
		// A year's take-home corrected in place: refused when the screen's figure moved, kept with its audit row.
		expect(() => correctBudget(h, `income:${ADMIN.id}:${y2 ?? ''}`, '10', at('08:30'), '1')).toThrow(
			`the figure changed while this waited. It is ${gbp(now - 200)} a month now.`
		);
		const fixed = correctBudget(h, `income:${ADMIN.id}:${y2 ?? ''}`, String(now), at('08:31'), String(now - 200));
		expect(fixed.audit).toBe(
			`Audit · ${ADMIN.name} · take-home in ${y2 ?? ''} ${gbp(now - 200)} → ${gbp(now)} a month · ${ADMIN.name} · ${day} 08:31 · in place`
		);
		expect(pay(h, ADMIN.id)?.history[1]).toEqual({ year: y2, amount: now, corrected: fixed });
		expect(pay(h, ADMIN.id)?.since).toBe(y2);
		// A key corrected in place checks the key the screen showed, too.
		expect(() => correctBudget(h, 'key:Food', 'none', at('08:32'), 'none')).toThrow(
			`the figure changed while this waited. It is ${keyWords(categoryOf(h, 'Food')?.key ?? '')} now.`
		);
	});

	it('keeps each change with its audit row, and an Undo takes it back and stays in the history', () => {
		const h = new StubHousehold();
		const eating = correctBudget(h, 'plan:Eating out', '220', at('08:10'));
		expect(eating.audit).toBe(
			`Audit · Eating out · plan ${gbp(LIVING['Eating out'] ?? 0)} → £220 a month, from December · ${ADMIN.name} · ${day} 08:10 · in place`
		);
		expect(categoryOf(h, 'eating out')?.gbp).toBe(220);
		const key = correctBudget(h, 'key:Food', 'none', at('08:11'));
		expect(keyWords('none')).toBe('no inflation key');
		expect(key.audit).toBe(
			`Audit · Food · rises with UK 2.5% → no inflation key · ${ADMIN.name} · ${day} 08:11 · in place`
		);
		const back = changeKey(h, 'Food', 'UK school fees', 'in the chat', at('08:12'));
		expect(back.audit).toBe(
			`Audit · Budget key changed · Food rises with nothing → UK school fees 4.5% a year · ${ADMIN.name} · ${day} 08:12 · in the chat`
		);
		const added = addCategory(h, "kids' clubs", '60', 'none', at('08:17'));
		expect(added.audit).toBe(
			`Audit · Budget category added · Kids’ clubs £60 a month from December, no inflation key · ${ADMIN.name} · ${day} 08:17 · in the chat`
		);
		const was = salary(ADMIN.id);
		const pay1 = correctBudget(h, `income:${ADMIN.id}:now`, String(was + 50), at('08:20'));
		expect(pay1.audit).toBe(
			`Audit · ${ADMIN.name} · take-home ${gbp(was)} → ${gbp(was + 50)} a month · ${ADMIN.name} · ${day} 08:20 · in place`
		);
		expect(pay(h, ADMIN.id)).toMatchObject({ amount: was + 50, corrected: pay1 });
		const raised = changeSalary(h, ADMIN.id, '4600', at('08:21'));
		expect(openMonth(h).income).toBe(CLOSE.income_gbp - was + 4600);
		expect(undoBudget(h, raised.id, at('08:26')).undone?.audit).toBe(
			`Audit · Undone · ${ADMIN.name}’s salary £4,600 → ${gbp(was + 50)} a month from Dec 2026 · ${ADMIN.name} · ${day} 08:26 · in the chat`
		);
		expect(undoBudget(h, added.id, at('08:27'), 'in place').undone?.audit).toBe(
			`Audit · Undone · Kids’ clubs taken out of the budget · ${ADMIN.name} · ${day} 08:27 · in place`
		);
		expect(undoBudget(h, key.id, at('08:28')).undone?.audit).toMatch(
			/^Audit · Undone · Food rises with UK 2.5% a year again/
		);
		expect(undoBudget(h, pay1.id, at('08:29')).undone?.audit).toMatch(
			new RegExp(`^Audit · Undone · ${ADMIN.id}:now back to ${String(was)}`)
		);
		expect(categoryOf(h, 'Kids’ clubs')).toBeUndefined();
		expect(h.budgetEdits).toHaveLength(6);
	});
});
