import { describe, expect, it } from 'vitest';
import type { DebtThing } from '#lib/wealth/debt-drawn.ts';
import type { PartTone } from '#lib/wealth/records.ts';
import type { DebtPicWhat } from '#lib/wealth/what.ts';
import { SAMPLES } from '../samples/samples.ts';
import { lookOf, looksOf } from './look.ts';

/** What the api says each kind is, when nothing else is known of it. */
const WHATS: Record<DebtThing, DebtPicWhat> = {
	mortgage: 'mortgage',
	home_loan: 'home_loan',
	car_loan: 'car_loan',
	personal_loan: 'personal_loan',
	bnpl: 'bnpl',
	credit_card: 'credit_card',
	other: 'other_loan'
};
let made = 0;
const debt = (kind: DebtThing, more: { beingBuilt?: boolean; tone?: PartTone } = {}) => ({
	id: `debt-${String(++made)}`,
	kind,
	what: WHATS[kind],
	where: 'GB',
	tone: more.tone ?? ('c5' as const),
	...(more.beingBuilt !== undefined && { beingBuilt: more.beingBuilt })
});
const whats = (debts: ReturnType<typeof debt>[]) =>
	[...looksOf(debts).values()].map(({ what, nth }) => `${what} ${String(nth)}`);

describe('which thing stands for a debt', () => {
	it('MA-496: every kind has its own', () => {
		const kinds: DebtThing[] = ['mortgage', 'home_loan', 'car_loan', 'personal_loan', 'bnpl', 'credit_card', 'other'];
		expect(kinds.map((kind) => lookOf(debt(kind)).what)).toEqual([
			'mortgage',
			'home_loan',
			'car_loan',
			'personal_loan',
			'bnpl',
			'credit_card',
			'other_loan'
		]);
	});

	it('MA-496: each is told its place among its kind, which makes the second car a van and shades them all', () => {
		expect(whats([debt('car_loan'), debt('mortgage'), debt('car_loan'), debt('car_loan')])).toEqual([
			'car_loan 0',
			'mortgage 0',
			'car_loan 1',
			'car_loan 2'
		]);
	});

	it('MA-496: a home still being built stands in its scaffolding, whatever word was sent, and a finished one does not', () => {
		expect(whats([debt('home_loan'), debt('home_loan', { beingBuilt: true }), debt('home_loan')])).toEqual([
			'home_loan 0',
			'home_loan_building 1',
			'home_loan 2'
		]);
		const built = { ...debt('home_loan', { beingBuilt: false }), what: 'home_loan_building' as const };
		expect(lookOf(built).what).toBe('home_loan');
		// only a home is built: the word on another kind changes nothing
		expect(whats([debt('car_loan', { beingBuilt: true })])).toEqual(['car_loan 0']);
	});

	it('MA-503: what the api says it is wins, and its country and the home it bought go with it', () => {
		const said = { ...debt('other'), what: 'personal_loan' as const, where: 'IN' };
		expect(lookOf(said)).toMatchObject({ what: 'personal_loan', where: 'IN' });
		expect(lookOf({ ...debt('mortgage'), where: 'GB', form: 'flat' })).toMatchObject({ where: 'GB', form: 'flat' });
	});

	it('MA-503 R1-f405: a word this app has no picture of yet stands as any other loan', () => {
		for (const word of ['moon_base', 'constructor', ''])
			for (const kind of ['personal_loan', 'home_loan', 'other'] as const)
				expect(lookOf({ ...debt(kind), what: word as DebtPicWhat }).what, word).toBe('other_loan');
	});

	it('MA-504 R1-a5: a loan and a bag carry how much is repaid, as the page’s own rows say it; no other does', () => {
		const debts = (['personal_loan', 'bnpl', 'home_loan', 'car_loan'] as const).map((kind) => debt(kind));
		const rows = debts.map(({ id }, i) => ({ id, repaid: { share: i / 10, text: '' } }));
		expect([...looksOf(debts, rows).values()].map(({ repaid }) => repaid)).toEqual([0, 0.1, undefined, undefined]);
		// with amounts hidden the page hands no rows, and a row may not know
		for (const told of [undefined, [], debts.map(({ id }) => ({ id }))])
			for (const look of looksOf(debts, told).values()) expect(look).not.toHaveProperty('repaid');
		expect(
			looksOf(debts, [{ id: debts[0]?.id ?? '', repaid: { share: 0, text: '' } }]).get(debts[0]?.id ?? '')?.repaid
		).toBe(0);
	});

	it('MA-496: a debt’s own page shows what the list shows, where the page knows its place', () => {
		const { debts } = SAMPLES.debts.drawn;
		const looks = looksOf(debts);
		expect(looks.size).toBe(debts.length);
		for (const one of debts) {
			const look = looks.get(one.id);
			expect(look?.tone).toBe(one.tone);
			expect(lookOf(one, look?.nth), one.id).toEqual(look);
		}
	});
});
