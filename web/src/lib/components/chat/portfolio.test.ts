import { describe, expect, it } from 'vitest';
import { StubHousehold } from '#lib/stub/household.ts';
import { buildPortfolio } from '#lib/stub/portfolio.ts';
import { arrow, closeDay, moreLabel, plainOf, rowsShown, tabOn, waitingTabs } from './portfolio.ts';

const views = [
	{ id: 'household', label: 'Household' },
	{ id: 'akash', label: 'Me' },
	{ id: 'mashu', label: 'Mashu' },
	{ id: 'mani', label: 'Mani' }
];

describe('MA-36 AC1: four rows, then More', () => {
	it('MA-36 AC1: the household shows four rows and More (28); opened, all 32 and Fewer', () => {
		const p = buildPortfolio(new StubHousehold(), 'household', 'GBP');
		expect(rowsShown(p, false).map((r) => r.name)).toEqual(['Stocks and shares ISA', 'Balanced', 'Websol', 'TCS']);
		expect(moreLabel(p, false)).toBe('More (28)');
		expect(rowsShown(p, true)).toHaveLength(32);
		expect(moreLabel(p, true)).toBe('Fewer');
		// Every row fits at four, so no More; a fifth brings More (1).
		expect(moreLabel({ ...p, rows: p.rows.slice(0, 4) }, false)).toBeUndefined();
		expect(moreLabel({ ...p, rows: p.rows.slice(0, 5) }, false)).toBe('More (1)');
		// A member's tab runs past four too: Mashu's nine.
		expect(moreLabel(buildPortfolio(new StubHousehold(), 'mashu', 'GBP'), false)).toBe('More (5)');
	});

	it('MA-36 AC1: ▲ beside a rise and ▼ beside a fall, never colour alone', () => {
		expect(arrow({ tone: 'up' })).toBe('▲ ');
		expect(arrow({ tone: 'down' })).toBe('▼ ');
		expect(arrow({ tone: 'flat' })).toBe('');
	});
});

describe('MA-36 AC2: the tabs are the pill', () => {
	it('MA-36 AC2: the tab on is the pill’s choice, or the household’s when the card has no tab for it', () => {
		expect(tabOn(views, 'mashu')).toBe('mashu');
		expect(tabOn(views.slice(0, 2), 'mashu')).toBe('household');
	});

	it('MA-36 AC2: while first read, an admin’s tabs are the pill’s views; a member’s are Household and Me', () => {
		expect(waitingTabs(views, true)).toEqual(views);
		expect(waitingTabs(views, false)).toEqual(views.slice(0, 2));
		expect(waitingTabs(undefined, true)).toEqual([{ id: 'household', label: 'Household' }]);
	});
});

describe('MA-36 AC3: what a screen reader hears', () => {
	it('MA-36 AC3: the plain line, and with Hide amounts on the one with no amount', () => {
		const p = buildPortfolio(new StubHousehold(), 'household', 'GBP');
		expect(plainOf(p, false)).toContain('£181,267');
		expect(plainOf(p, true)).toBe('Portfolio, Tue 1 Dec close: amounts hidden, 32 holdings.');
	});

	it('MA-36 AC4: loading says which close the holdings are valued at, from the rates’ day', () => {
		expect(closeDay('2026-12-01')).toBe('Tuesday');
		expect(closeDay('2026-11-27')).toBe('Friday');
		expect(closeDay(undefined)).toBe('the day');
	});
});
