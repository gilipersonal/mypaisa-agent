import { describe, expect, it } from 'vitest';
import {
	dayText,
	parseDay,
	parseRecordValue,
	parseShares,
	recordChanges,
	recordDelta,
	recordProblem,
	recordValueText
} from './record-correct.ts';

describe('a correction on a record’s sheet', () => {
	it('MA-217 AC3: a full date is typed as it is written and shown with its weekday', () => {
		expect(parseDay('12 Mar 2026')).toBe('2026-03-12');
		expect(parseDay('12 march 2026')).toBe('2026-03-12');
		expect(parseDay('2026-03-12')).toBe('2026-03-12');
		expect([parseDay('31 Feb 2026'), parseDay('12 Mar 1999'), parseDay('Mar 2026')]).toEqual([
			undefined,
			undefined,
			undefined
		]);
		expect(dayText('2026-03-12')).toBe('Thu 12 Mar 2026');
	});

	it('MA-217 AC3: shares take up to four decimals; a rate and an amount follow the Projection’s rules', () => {
		expect([parseShares('25.0506'), parseShares('25.50'), parseShares('1,234.5')]).toEqual([
			'25.0506',
			'25.5',
			'1234.5'
		]);
		expect([parseShares('25.05061'), parseShares('0')]).toEqual([undefined, undefined]);
		expect(parseRecordValue('rate', '8.25')).toBe('8.25');
		expect(parseRecordValue('amount', '5,50,000')).toBe('550000');
		expect(parseRecordValue('amount', '428,000.50')).toBeUndefined();
	});

	it('MA-217 AC3: Save waits until the value can be one and differs; the reason shows under the field', () => {
		const edit = { kind: 'amount' as const, current: '415000', currency: 'GBP' as const };
		expect([recordChanges(edit, '415,000'), recordChanges(edit, '428,000'), recordChanges(edit, 'x')]).toEqual([
			false,
			true,
			false
		]);
		expect(recordProblem('amount', '428,000.50')).toBe('Type a whole amount above nothing: 35,000');
		expect(recordProblem('rate', '101')).toBe('Type a rate from 0 to 100, with up to two decimals: 4.8');
		expect(recordProblem('date', '12/03/26')).toBe('Type a day as it is written: 12 Mar 2026');
		expect(recordProblem('shares', '1.23456')).toBe('Type a number above nothing, with up to four decimals: 24.0506');
		expect(recordProblem('amount', '')).toBeUndefined();
	});

	it('MA-217 AC3: before and after read as the sheet writes them, with the change in an amount', () => {
		expect(recordValueText({ kind: 'amount', currency: 'GBP' }, '428000')).toBe('£428,000');
		expect(recordValueText({ kind: 'rate' }, '8.25')).toBe('8.25%');
		expect(recordValueText({ kind: 'date' }, '2026-03-12')).toBe('Thu 12 Mar 2026');
		expect(recordValueText({ kind: 'shares' }, '25.0506')).toBe('25.0506');
		expect(recordValueText({ kind: 'amount' }, '5')).toBe('5');
		expect(recordDelta({ kind: 'amount', current: '415000', currency: 'GBP' }, '428000')).toBe('▲ £13,000');
		expect(recordDelta({ kind: 'amount', current: '415000', currency: 'GBP' }, '400000')).toBe('▼ £15,000');
		expect(recordDelta({ kind: 'amount', current: '415000', currency: 'GBP' }, '415000')).toBeUndefined();
		expect(recordDelta({ kind: 'rate', current: '7.1' }, '7.25')).toBeUndefined();
	});
});
