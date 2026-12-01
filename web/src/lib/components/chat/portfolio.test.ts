import { describe, expect, it } from 'vitest';
import { StubHousehold } from '#lib/stub/household.ts';
import { buildPortfolio } from '#lib/stub/portfolio.ts';
import { arrow, closeDay, moreLabel, plainOf, rowsShown, tabOn, waitingTabs } from './portfolio.ts';

const views = [
	{ id: 'household', label: 'Household' },
	{ id: 'arun', label: 'Me' },
	{ id: 'asha', label: 'Asha' }
];

describe('MA-36 AC1: four rows, then More', () => {
	it('MA-36 AC1: the household shows four rows and More (2); opened, all six and Fewer', () => {
		const p = buildPortfolio(new StubHousehold(), 'household', 'GBP');
		expect(rowsShown(p, false).map((r) => r.name)).toEqual([
			'Balanced',
			'Parag Parikh Flexi Cap',
			'Infosys',
			'NASDAQ 100 ETF'
		]);
		expect(moreLabel(p, false)).toBe('More (2)');
		expect(rowsShown(p, true)).toHaveLength(6);
		expect(moreLabel(p, true)).toBe('Fewer');
		const me = buildPortfolio(new StubHousehold(), 'arun', 'GBP');
		expect(moreLabel(me, false)).toBeUndefined();
	});

	it('MA-36 AC1: ▲ beside a rise and ▼ beside a fall, never colour alone', () => {
		expect(arrow({ tone: 'up' })).toBe('▲ ');
		expect(arrow({ tone: 'down' })).toBe('▼ ');
		expect(arrow({ tone: 'flat' })).toBe('');
	});
});

describe('MA-36 AC2: the tabs are the pill', () => {
	it('MA-36 AC2: the tab on is the pill’s choice, or the household’s when the card has no tab for it', () => {
		expect(tabOn(views, 'asha')).toBe('asha');
		expect(tabOn(views.slice(0, 2), 'asha')).toBe('household');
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
		expect(plainOf(p, false)).toContain('£30,504');
		expect(plainOf(p, true)).toBe('Portfolio, Fri 23 Oct close: amounts hidden, 6 holdings.');
	});

	it('MA-36 AC4: loading says which close the holdings are valued at, from the rates’ day', () => {
		expect(closeDay('2026-10-23')).toBe('Friday');
		expect(closeDay(undefined)).toBe('the day');
	});
});
