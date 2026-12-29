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
});
