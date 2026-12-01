import { describe, expect, it } from 'vitest';
import {
	addCategory,
	categoryOf,
	changeKey,
	changePlan,
	changeSalary,
	correctBudget,
	correctIncome,
	keyWords,
	november,
	pay,
	undoBudget
} from './budget-plan.ts';
import { StubHousehold } from './household.ts';

const at = (hm: string) => new Date(`2026-11-06T${hm}:00`);

describe('MA-96 AC6: only an admin changes the budget, and only to a figure it can take', () => {
	it('refuses a member, a category that is not there, an amount that cannot be one and a change to the same', () => {
		const member = new StubHousehold({ me: 'asha' });
		expect(() => changePlan(member, 'Groceries', '700', 'in place', at('08:14'))).toThrow(
			'Only an admin changes the budget.'
		);
		expect(() => undoBudget(member, 'b1', at('08:14'))).toThrow('Only an admin');
		const h = new StubHousehold();
		expect(() => changePlan(h, 'Pets', '50', 'in place', at('08:14'))).toThrow(
			/no such category; a new one is made in the chat/
		);
		expect(() => changePlan(h, 'Groceries', '22o', 'in place', at('08:14'))).toThrow(
			'Type a whole amount above nothing: 35,000'
		);
		expect(() => changePlan(h, 'Groceries', '0', 'in place', at('08:14'))).toThrow('Type a whole amount');
		expect(() => changePlan(h, 'Groceries', '650', 'in place', at('08:14'))).toThrow('That is its plan already.');
		expect(() => changeKey(h, 'Groceries', 'Mars', 'in place', at('08:14'))).toThrow(/no such key/);
		expect(() => changeKey(h, 'Pets', 'UK', 'in place', at('08:14'))).toThrow(/no such category/);
		expect(() => changeKey(h, 'Groceries', 'UK', 'in place', at('08:14'))).toThrow('It rises with that already.');
		expect(() => addCategory(h, 'groceries', '60', 'UK', at('08:14'))).toThrow(
			'There is a category of that name already.'
		);
		expect(() => addCategory(h, '  ', '60', 'UK', at('08:14'))).toThrow('A category needs a name.');
		expect(() => addCategory(h, 'Pets', '60', 'Mars', at('08:14'))).toThrow('There is no such key.');
		expect(() => changeSalary(h, 'nobody', '60', at('08:14'))).toThrow('There is no such member.');
		expect(() => changeSalary(h, 'arun', '4350', at('08:14'))).toThrow('That is the pay already.');
		expect(() => correctIncome(h, 'arun:1999', '60', at('08:14'))).toThrow('There is no such figure.');
		expect(() => correctIncome(h, 'nobody:now', '60', at('08:14'))).toThrow('There is no such figure.');
		expect(() => correctIncome(h, 'arun:now', '4350', at('08:14'))).toThrow('That is the figure already.');
		expect(() => correctBudget(h, 'sip:ppfas', '60', at('08:14'))).toThrow('That figure is not corrected here.');
		expect(() => undoBudget(h, 'b9', at('08:14'))).toThrow('Nothing standing to undo.');
		expect(h.budgetEdits).toHaveLength(0);
	});

	it('keeps each change with its audit row, and an Undo takes it back and stays in the history', () => {
		const h = new StubHousehold();
		const rupees = correctBudget(h, 'plan:Family support, India', '30000', at('08:10'));
		expect(rupees.audit).toBe(
			'Corrected in place · Family support, India plan ₹25,000 → ₹30,000 a month from November · Arun · Fri 6 Nov 08:10'
		);
		expect(categoryOf(h, 'family support, india')?.gbp).toBe(267);
		const key = correctBudget(h, 'key:Health', 'none', at('08:11'));
		expect(keyWords('none')).toBe('no inflation key');
		expect(key.audit).toBe(
			'Corrected in place · Health rises with UK health 4% → no inflation key · Arun · Fri 6 Nov 08:11'
		);
		const back = changeKey(h, 'Health', 'UK health', 'in the chat', at('08:12'));
		expect(back.audit).toBe(
			'Audit · Budget key changed · Health rises with nothing → UK health 4% a year · Arun · Fri 6 Nov 08:12 · in the chat'
		);
		const added = addCategory(h, "kids' clubs", '60', 'none', at('08:17'));
		expect(added.audit).toBe(
			'Audit · Budget category added · Kids’ clubs £60 a month from November, no inflation key · Arun · Fri 6 Nov 08:17 · in the chat'
		);
		const pay1 = correctBudget(h, 'income:arun:now', '4400', at('08:20'));
		expect(pay1.audit).toBe('Corrected in place · Arun’s take-home £4,350 → £4,400 a month · Arun · Fri 6 Nov 08:20');
		expect(pay(h, 'arun')).toMatchObject({ amount: 4400, corrected: pay1 });
		const salary = changeSalary(h, 'arun', '4600', at('08:21'));
		expect(november(h).income).toBe(4600 + 3050 + 160);
		expect(undoBudget(h, salary.id, at('08:26')).undone?.audit).toBe(
			'Audit · Undone · Arun’s salary £4,600 → £4,400 a month from Nov 2026 · Arun · Fri 6 Nov 08:26 · in the chat'
		);
		expect(undoBudget(h, added.id, at('08:27'), 'in place').undone?.audit).toBe(
			'Audit · Undone · Kids’ clubs taken out of the budget · Arun · Fri 6 Nov 08:27 · in place'
		);
		expect(undoBudget(h, key.id, at('08:28')).undone?.audit).toMatch(
			/^Audit · Undone · Health rises with UK health 4% a year again/
		);
		expect(undoBudget(h, pay1.id, at('08:29')).undone?.audit).toMatch(/^Audit · Undone · arun:now back to 4350/);
		expect(categoryOf(h, 'Kids’ clubs')).toBeUndefined();
		expect(h.budgetEdits).toHaveLength(6);
	});
});
