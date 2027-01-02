import { describe, expect, it } from 'vitest';
import { buildOf, isHome, wallsUp } from './homes-form.ts';

describe('which home is drawn', () => {
	it('MA-503: a house and a flat are another building in each country, the rest the same in both', () => {
		expect(buildOf('house', {})).toBe('houseUK');
		expect(buildOf('house', { country: 'IN' })).toBe('houseIN');
		expect(buildOf('flat', { country: 'UK' })).toBe('flatUK');
		expect(buildOf('flat', { country: 'IN' })).toBe('flatIN');
		for (const what of ['villa', 'plot', 'building'] as const)
			expect([buildOf(what, { country: 'UK' }), buildOf(what, { country: 'IN' })]).toEqual([what, what]);
	});

	it('MA-503: a loan stands the home it bought, and a likely one where its record does not say', () => {
		expect(buildOf('mortgage', {})).toBe('houseUK');
		expect(buildOf('home_loan', {})).toBe('flatIN');
		expect(buildOf('mortgage', { form: 'flat', country: 'IN' })).toBe('flatIN');
		expect(buildOf('home_loan', { form: 'villa' })).toBe('villa');
		expect(buildOf('mortgage', { form: 'a boat' })).toBe('houseUK');
		expect(buildOf('home_loan_building', { form: 'villa' })).toBe('building');
	});

	it('MA-503 R1-f404: walls are up as far as the loan is drawn, and not at all where nobody may know', () => {
		expect([0, 0.3, 1, 4, -1].map((full) => wallsUp({ full }))).toEqual([0, 0.3, 1, 1, 0]);
		expect(wallsUp({})).toBe(0);
		expect(wallsUp({ full: 0.9, hidden: true })).toBe(0);
	});

	it('MA-503: a loan is not a home', () => {
		expect(isHome('plot')).toBe(true);
		expect(isHome('mortgage')).toBe(false);
		expect(isHome('share')).toBe(false);
	});
});
