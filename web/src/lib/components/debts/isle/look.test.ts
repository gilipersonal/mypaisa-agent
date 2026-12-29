import { describe, expect, it } from 'vitest';
import type { DebtThing } from '#lib/wealth/debt-drawn.ts';
import type { PartTone } from '#lib/wealth/records.ts';
import { SAMPLES } from '../samples/samples.ts';
import { lookOf, looksOf } from './look.ts';

let made = 0;
const debt = (kind: DebtThing, more: { beingBuilt?: boolean; tone?: PartTone } = {}) => ({
	id: `debt-${String(++made)}`,
	kind,
	tone: more.tone ?? ('c5' as const),
	...(more.beingBuilt !== undefined && { beingBuilt: more.beingBuilt })
});
const whats = (debts: ReturnType<typeof debt>[]) =>
	[...looksOf(debts).values()].map(({ what, nth }) => `${what} ${String(nth)}`);

describe('which thing stands for a debt', () => {
	it('MA-496: every kind has its own', () => {
		const kinds: DebtThing[] = ['mortgage', 'home_loan', 'car_loan', 'personal_loan', 'bnpl', 'credit_card', 'other'];
		expect(kinds.map((kind) => lookOf(debt(kind)).what)).toEqual([
			'house',
			'flats',
			'car',
			'letter',
			'phone',
			'raft',
			'parcel'
		]);
	});

	it('MA-496: the second car is a van, the third a car again, each in the next shade', () => {
		expect(whats([debt('car_loan'), debt('mortgage'), debt('car_loan'), debt('car_loan')])).toEqual([
			'car 0',
			'house 0',
			'van 1',
			'car 2'
		]);
		expect(whats([debt('personal_loan'), debt('personal_loan')])).toEqual(['letter 0', 'door 1']);
	});

	it('MA-496: a home still being built stands in its scaffolding and takes no shape from those that are built', () => {
		expect(whats([debt('home_loan'), debt('home_loan', { beingBuilt: true }), debt('home_loan')])).toEqual([
			'flats 0',
			'frame 1',
			'tower 2'
		]);
		expect(whats([debt('home_loan', { beingBuilt: false })])).toEqual(['flats 0']);
		// only a home is built: the word on another kind changes nothing
		expect(whats([debt('car_loan', { beingBuilt: true })])).toEqual(['car 0']);
	});

	it('MA-496: a debt’s own page shows what the list shows, where the page knows its place', () => {
		const { debts } = SAMPLES.debts.drawn;
		const looks = looksOf(debts);
		expect(looks.size).toBe(debts.length);
		for (const one of debts) {
			const look = looks.get(one.id);
			expect(look?.tone).toBe(one.tone);
			if (one.kind !== 'home_loan') expect(lookOf(one, look?.nth), one.id).toEqual(look);
		}
	});
});
