import { describe, expect, it } from 'vitest';
import { SCENES } from './figures-v5.ts';
import { MEMBERS, adminOf, nonAdmins } from './oracle.ts';
import { equalShares, monzoSavings } from './records.ts';

describe('the record the scripted chat adds', () => {
	it('MA-380 AC2: is the scenes’ first record, a liquid savings account in pounds, owned as the chat was told', () => {
		const { record } = SCENES.first_record;
		const admin = adminOf().id;
		const [other = ''] = nonAdmins().map((m) => m.id);
		expect(monzoSavings('5000', [admin])).toEqual({ ...record, owners: [[admin, 100]], value: 5000 });
		expect(monzoSavings('5000', [other]).owners).toEqual([[other, 100]]);
		expect(monzoSavings('1250.50', [admin, other])).toMatchObject({
			value: 1250.5,
			ccy: 'GBP',
			liquidity: 'liquid',
			owners: [
				[admin, 50],
				[other, 50]
			]
		});
		expect(monzoSavings('5000', []).owners).toEqual(record.owners);
	});

	it('MA-380 AC2: splits a record held by every member in shares that add up to 100', () => {
		const ids = MEMBERS.map((m) => m.id);
		const shares = equalShares(ids);
		expect(shares.map(([id]) => id)).toEqual(ids);
		expect(shares.reduce((s, [, pc]) => s + pc, 0)).toBeCloseTo(100, 10);
		expect(equalShares(['m1', 'm2', 'm3'])).toEqual([
			['m1', 33.34],
			['m2', 33.33],
			['m3', 33.33]
		]);
		expect(equalShares(['m1', 'm1'])).toEqual([['m1', 100]]);
		expect(equalShares([])).toEqual([]);
	});
});
