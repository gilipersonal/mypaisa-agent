// MA-496: what Hide amounts draws is what the api sends a viewer who may not see amounts. The backend writes both forms of
// every made-up document (`backend/tests/golden/debt-drawn/`); a length left in either would give an amount away.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { DebtDrawn, DebtsDrawn } from '#lib/wealth/debt-drawn.ts';
import { hideDebt, hidePage } from './hide.ts';
import { SAMPLES } from './samples/samples.ts';

type Drawn = DebtsDrawn | DebtDrawn;
const GOLDEN = new URL('../../../../../backend/tests/golden/debt-drawn/', import.meta.url);
const read = (file: string): unknown => JSON.parse(readFileSync(new URL(file, GOLDEN), 'utf8'));
const hidden = read('hidden.json') as Record<string, Drawn>;
const hide = (drawn: Drawn): Drawn => ('debts' in drawn ? hidePage(drawn) : hideDebt(drawn));

describe('MA-496: Hide amounts and the api hide the same', () => {
	it('MA-496: there are documents of both kinds to hold it to', () => {
		const forms = Object.values(hidden).map((d) => 'debts' in d);
		expect(forms).toContain(true);
		expect(forms).toContain(false);
	});

	it.each(Object.keys(hidden))('MA-496: %s', (name) => {
		const { drawn } = read(`${name}.json`) as { drawn: Drawn };
		expect(hide(drawn)).toEqual(hidden[name]);
	});

	it('MA-496: three times as much is hidden as the same document', () => {
		const more = (drawn: Drawn): Drawn =>
			JSON.parse(JSON.stringify(drawn), (key, v: unknown) => {
				if (key === 'amount' && typeof v === 'string') return String(Number(v) * 3);
				if (['size', 'was', 'pct', 'leftY'].includes(key) && typeof v === 'number') return v / 3;
				return v;
			}) as Drawn;
		for (const { drawn } of Object.values(SAMPLES)) expect(hide(more(drawn))).toEqual(hide(drawn));
	});

	it('MA-505: of a payment only what it was is said, never how much of it was interest or went on top', () => {
		const { drawn } = SAMPLES.mortgage;
		const shut = hideDebt(drawn);
		if (shut.draw.kind !== 'loan' || drawn.draw.kind !== 'loan') throw new Error('the sample is a loan');
		const at = drawn.draw.months?.findIndex((m) => m.pay?.over) ?? -1;
		expect(at, 'the sample has one that was overpaid').toBeGreaterThan(-1);
		const none = { amount: '0', currency: 'GBP' };
		expect(shut.draw.months?.[at]?.pay).toEqual({ fig: none, off: none, interest: none, over: none });
		expect(shut.draw.course, 'nor how much of the whole one payment is').toBeUndefined();
	});

	it('MA-505: a balance read on two days keeps its days, and the kinds of debt one order', () => {
		const { drawn } = SAMPLES.balance;
		if (drawn.draw.kind !== 'loan') throw new Error('the sample is a loan');
		const left = { amount: '900', currency: 'GBP' } as const;
		const reads = [{ day: '2026-06-01', left, leftY: 1 }];
		const shut = hideDebt({ ...drawn, draw: { ...drawn.draw, reads } });
		expect(shut.draw).toMatchObject({ reads: [{ day: '2026-06-01', left: { amount: '0' }, leftY: 0 }] });
		const type = (what: 'bnpl' | 'mortgage') => ({ what, name: what, count: 1, fig: left });
		const page = hidePage({ ...SAMPLES.debts.drawn, types: [type('bnpl'), type('mortgage')] as never });
		expect(page.types).toMatchObject([
			{ what: 'mortgage', fig: { amount: '0' } },
			{ what: 'bnpl', fig: { amount: '0' } }
		]);
	});
});
