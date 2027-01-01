import * as three from 'three';
import { describe, expect, it } from 'vitest';
import { makeStuff } from '#lib/world/stuff.ts';
import type { What } from '../types.ts';
import { DEBTS } from './debts.ts';
import { alone } from './things.ts';
import type { ThingLook } from './things.ts';

const DAY = makeStuff(three, false);
const NIGHT = makeStuff(three, true);
const ALL = Object.keys(DEBTS) as (keyof typeof DEBTS)[];

/** Every corner and every colour, one after the other. */
function seen(what: What, look: ThingLook = {}, s = DAY): string {
	const all: number[] = [];
	alone(s, what, look).node.traverse((one) => {
		if (!(one instanceof three.Mesh)) return;
		const { geometry } = one as three.Mesh;
		for (const held of Object.values(geometry.attributes)) all.push(...(held as three.BufferAttribute).array);
	});
	expect(all.every(Number.isFinite)).toBe(true);
	return all.join();
}

describe('MA-503: what was borrowed, in 3D', () => {
	it.each(ALL)('%s is whole by day and by night, near and in a crowd', (what) => {
		const all = [seen(what), seen(what, {}, NIGHT), seen(what, { low: true }), seen(what, { low: true }, NIGHT)];
		expect(new Set(all).size).toBe(4);
	});

	it('the second car of a household is a van, near and in a crowd', () => {
		for (const low of [false, true]) expect(seen('car_loan', { low, form: 'van' })).not.toBe(seen('car_loan', { low }));
	});

	it('a loan, a tag and a sack are written in the money of their country; a card is the same everywhere', () => {
		for (const what of ['personal_loan', 'bnpl', 'other_loan'] as const)
			expect(seen(what, { country: 'IN' }), what).not.toBe(seen(what, { country: 'UK' }));
		expect(seen('credit_card', { country: 'IN' })).toBe(seen('credit_card', { country: 'UK' }));
	});

	it('the lines of a loan and the tags of a bag fill as it is repaid, and say nothing while amounts are hidden', () => {
		for (const what of ['personal_loan', 'bnpl'] as const) {
			const shares = [0, 0.4, 1].map((full) => seen(what, { full }));
			expect(new Set(shares).size, what).toBe(3);
			expect(seen(what, { full: 0.4, hidden: true }), what).toBe(seen(what, { hidden: true }));
			expect(seen(what, { full: 7 }), what).toBe(shares[2]);
		}
	});

	it('the pen writes the name and comes to rest, and the tags swing in; then both stand as they always do', () => {
		for (const what of ['personal_loan', 'bnpl'] as const) {
			const moments = [0, 0.5, 0.9, 1].map((t) => seen(what, { t }));
			expect(new Set(moments).size, what).toBe(4);
			expect(moments[3], what).toBe(seen(what));
			expect(DEBTS[what].move?.(0.3)).toBe(0.3);
		}
	});
});
