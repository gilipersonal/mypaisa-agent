import { describe, expect, it } from 'vitest';
import type { DebtPicWhat } from '#lib/wealth/what.ts';
import { pictured, plotOf, PLOTS } from './debt-plots.ts';

const WHATS: DebtPicWhat[] = [
	'mortgage',
	'home_loan',
	'home_loan_building',
	'car_loan',
	'personal_loan',
	'bnpl',
	'credit_card',
	'other_loan'
];

describe('MA-503: where a debt stands', () => {
	it('the second home loan, car and personal loan have a garden of their own, and the third the first’s again', () => {
		const plots = WHATS.flatMap((what) => [0, 1].map((nth) => plotOf({ what, nth })));
		expect(new Set(plots)).toEqual(new Set(PLOTS));
		for (const what of WHATS) {
			expect(plotOf({ what, nth: 2 })).toBe(plotOf({ what }));
			const two = ['home_loan', 'car_loan', 'personal_loan'].includes(what);
			expect(plotOf({ what, nth: 1 }) !== plotOf({ what }), what).toBe(two);
		}
	});

	it('the second car is a van, and a country is said only where the record says one', () => {
		expect(pictured({ what: 'car_loan', nth: 1 })).toMatchObject({ form: 'van', country: undefined });
		expect(pictured({ what: 'mortgage', where: 'GB', form: 'flat' })).toMatchObject({ form: 'flat', country: 'UK' });
		expect(pictured({ what: 'home_loan', where: 'IN' })).toMatchObject({ country: 'IN' });
	});

	it('MA-504 R1-a5: what is repaid fills its picture, and nothing is claimed where nobody says', () => {
		expect(pictured({ what: 'personal_loan', repaid: 0.4 })).toMatchObject({ full: 0.4 });
		expect(pictured({ what: 'bnpl', repaid: 0 })).toMatchObject({ full: 0 });
		expect(pictured({ what: 'bnpl' })).not.toHaveProperty('full');
	});
});
