import { describe, expect, it } from 'vitest';
import {
	dayText,
	moneyDelta,
	moneyText,
	parseDay,
	parseMoney,
	parseRecordValue,
	parseShares,
	recordChanges,
	recordDelta,
	recordProblem,
	recordValueText,
	sameMoney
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

	it('MA-217 AC3: shares take up to four decimals; a rate follows the Projection’s rule and an amount takes its pence', () => {
		expect([parseShares('25.0506'), parseShares('25.50'), parseShares('1,234.5')]).toEqual([
			'25.0506',
			'25.5',
			'1234.5'
		]);
		expect([parseShares('25.05061'), parseShares('0')]).toEqual([undefined, undefined]);
		expect(parseRecordValue('rate', '8.25')).toBe('8.25');
		expect(parseRecordValue('amount', '5,50,000')).toBe('550000');
		expect(parseRecordValue('amount', '428,000.505')).toBeUndefined();
	});

	it('MA-217 AC3: Save waits until the value can be one and differs; the reason shows under the field', () => {
		const edit = { kind: 'amount' as const, current: '415000', currency: 'GBP' as const };
		expect([recordChanges(edit, '415,000'), recordChanges(edit, '428,000'), recordChanges(edit, 'x')]).toEqual([
			false,
			true,
			false
		]);
		expect(recordProblem('amount', '428,000.505')).toBe(
			'Type an amount above nothing, with up to two decimals: 512.37'
		);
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

describe('an amount on a record, to the penny', () => {
	it('MA-459 AC27: pence are typed, kept and written back with no float', () => {
		expect(['512.37', '1,512.30', '512.00', '512.', '0.50', '00512', '5,50,000.05'].map(parseMoney)).toEqual([
			'512.37',
			'1512.3',
			'512',
			'512',
			'0.5',
			'512',
			'550000.05'
		]);
		expect(['512.375', '0', '0.00', '-5', '.5', '1.2.3', '£5', '', ',', '1,2', '1'.repeat(13)].map(parseMoney)).toEqual(
			Array.from({ length: 11 }, () => undefined)
		);
		// a long run of digits is refused at once, never tried every way
		expect(parseMoney(`${'1'.repeat(5000)},,`)).toBeUndefined();
		// past what a float holds: the last penny survives
		expect(parseMoney('999,999,999,999.99')).toBe('999999999999.99');
		expect(moneyText('999999999999.99', 'GBP')).toBe('£999,999,999,999.99');
		expect([moneyText('500', 'GBP'), moneyText('512.3', 'GBP'), moneyText('550000.05', 'INR')]).toEqual([
			'£500',
			'£512.30',
			'₹5,50,000.05'
		]);
	});

	it('MA-459 AC27: the change is worked out to the penny, whichever side has them', () => {
		expect(moneyDelta('500', '512.37', 'GBP')).toBe('▲ £12.37');
		expect(moneyDelta('512.37', '512', 'GBP')).toBe('▼ £0.37');
		expect(moneyDelta('0.1', '0.3', 'GBP')).toBe('▲ £0.20');
		expect(moneyDelta('512.5', '512.50', 'GBP')).toBeUndefined();
		expect(moneyDelta('-20.5', '10', 'GBP')).toBe('▲ £30.50');
		expect([sameMoney('512.50', '512.5'), sameMoney('512.5', '512.05')]).toEqual([true, false]);
		const edit = { kind: 'amount' as const, current: '512.50', currency: 'GBP' as const };
		expect([recordChanges(edit, '512.5'), recordChanges(edit, '512.51')]).toEqual([false, true]);
	});
});
