import { describe, expect, it } from 'vitest';
import { comingOf, eventOf, goneBy, inOrder, lengthAt, nextEnd, owedAt, rowOf, statOf, sumAt } from './facts.ts';
import { Reading } from './reading.svelte.ts';
import { SAMPLES } from './samples/samples.ts';

const { debts: page, mortgage } = SAMPLES;
const debt = (id: string) => {
	const found = page.drawn.debts.find((d) => d.id === id);
	if (!found) throw new Error(`no ${id} in the sample`);
	return found;
};

describe('MA-496: a fact is read where the api wrote it', () => {
	it('reads today from the head and a month from the run-off', () => {
		expect(sumAt(page, 0).fig).toEqual(page.summary.hero.total);
		expect(sumAt(page, 0).label).toBeUndefined();
		expect(sumAt(page, 1)).toMatchObject({ label: 'Dec 2026', fig: { amount: '318744', currency: 'GBP' } });
		expect(sumAt(page, 227).fig.amount).toBe('0');
	});

	it('reads one debt at a month, and nothing once it is cleared', () => {
		expect(owedAt(page, 'bnpl_1', 0)?.amount).toBe('375');
		expect(owedAt(page, 'bnpl_1', 1)?.amount).toBe('375');
		expect(owedAt(page, 'bnpl_1', 4)).toBeUndefined();
		expect(owedAt(page, 'card', 9)?.amount).toBe('0');
		expect(owedAt(page, 'nobody', 3)).toBeUndefined();
	});

	it('gives a length for every month, 0 from the month a debt ends', () => {
		const phone = debt('bnpl_1');
		expect([0, 1, 2, 3, 4, 200].map((at) => lengthAt(phone, at))).toEqual([0.0014, 0.0014, 0.0009, 0.0005, 0, 0]);
		expect(lengthAt(debt('card'), 40)).toBe(0);
	});

	it('finds the next loan to end, and how many have', () => {
		expect(nextEnd(page.drawn, 0)?.ids).toEqual(['bnpl_1']);
		expect(nextEnd(page.drawn, 4)?.at).toBe(9);
		expect(nextEnd(page.drawn, 227)).toBeUndefined();
		expect([0, 3, 4, 10, 227].map((at) => goneBy(page.drawn, at))).toEqual([0, 0, 1, 3, 9]);
	});

	it('draws the largest first, and while amounts are hidden the soonest to end', () => {
		expect(
			inOrder(page.drawn.debts, false)
				.map((d) => d.id)
				.slice(0, 3)
		).toEqual(['mortgage', 'home_loan_1', 'home_loan_2']);
		const hidden = inOrder(page.drawn.debts, true).map((d) => d.id);
		expect(hidden[0]).toBe('bnpl_1');
		expect(hidden.at(-1)).toBe('card');
		const flat = page.drawn.debts.map((d) => ({ ...d, size: 0.5 }));
		expect(inOrder(flat.toReversed(), true).map((d) => d.id)).toEqual(hidden);
	});

	it('finds a row, a stat and an event by id, and says so when there is none', () => {
		expect(rowOf(page, 'mortgage')?.name).toBe('Mortgage · Willow');
		expect(rowOf(page, 'nobody')).toBeUndefined();
		expect(statOf(mortgage, 'rate')?.label).toBe('Rate');
		expect(statOf(mortgage, 'nothing')).toBeUndefined();
		expect(eventOf(mortgage, 'overpaid')?.title).toContain('Overpaid');
		expect(eventOf(SAMPLES.balance, 'overpaid')).toBeUndefined();
	});

	it('has a row coming up for every debt that says what is next', () => {
		for (const d of page.drawn.debts) if (d.next) expect(comingOf(page, d.id), d.id).toBeDefined();
	});
});

describe('MA-496: what is being read outlives a turn and new data', () => {
	it('keeps the month inside the run-off and lets go of a debt that left', () => {
		const reading = new Reading();
		reading.at = 300;
		reading.picked = 'car';
		reading.who = 'akash';
		reading.settle(227, ['car']);
		expect([reading.at, reading.picked, reading.who]).toEqual([227, 'car', 'akash']);
		reading.settle(40, []);
		expect([reading.at, reading.picked]).toEqual([40, undefined]);
	});
});
