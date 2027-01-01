import { describe, expect, it } from 'vitest';
import type { Shape } from '#lib/world/flat/pen.ts';
import { PicPen } from '../pen.ts';
import { toneFor } from '../tone.ts';
import type { Look } from '../types.ts';
import { DEBTS } from './debts.ts';

const ALL = Object.keys(DEBTS) as (keyof typeof DEBTS)[];

function drawn(what: keyof typeof DEBTS, look: Look = {}, more: { night?: boolean; small?: boolean } = {}): Shape[] {
	const pen = new PicPen({ tone: toneFor(what), night: false, small: false, ...more });
	DEBTS[what](pen, look);
	return pen.shapes;
}
const seen = (...all: Parameters<typeof drawn>): string => JSON.stringify(drawn(...all));
const count = (shapes: readonly Shape[]): number => shapes.reduce((n, { kids }) => n + 1 + count(kids), 0);

describe('MA-503: what was borrowed, drawn flat', () => {
	it.each(ALL)('%s is whole by day and by night, and in fewer shapes where it is small', (what) => {
		const all = [seen(what), seen(what, {}, { night: true }), seen(what, {}, { small: true })];
		for (const one of all) expect(one).not.toMatch(/NaN|undefined|null|Infinity/);
		expect(new Set(all).size).toBe(3);
		expect(count(drawn(what, {}, { small: true }))).toBeLessThan(count(drawn(what)));
	});

	it('the second car of a household is a van, large and small', () => {
		for (const small of [false, true])
			expect(seen('car_loan', { form: 'van' }, { small })).not.toBe(seen('car_loan', {}, { small }));
	});

	it('a loan, a tag and a sack are written in the money of their country; a card is the same everywhere', () => {
		for (const what of ['personal_loan', 'bnpl', 'other_loan'] as const)
			expect(seen(what, { country: 'IN' }), what).not.toBe(seen(what, { country: 'UK' }));
		expect(seen('credit_card', { country: 'IN' })).toBe(seen('credit_card', { country: 'UK' }));
	});

	it('the lines of a loan and the tags of a bag fill as it is repaid, and say nothing while amounts are hidden', () => {
		for (const what of ['personal_loan', 'bnpl'] as const) {
			expect(new Set([0, 0.4, 1].map((full) => seen(what, { full }))).size, what).toBe(3);
			expect(seen(what, { full: 0.4, hidden: true }), what).toBe(seen(what, { hidden: true }));
		}
		// three tags stay readable small, filled or not
		expect(seen('bnpl', { full: 0.5 }, { small: true })).not.toBe(seen('bnpl', {}, { small: true }));
	});
});
