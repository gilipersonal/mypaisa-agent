import { describe, expect, it } from 'vitest';
import {
	HOLDINGS,
	VALUED,
	dayFrom,
	flowScenarioOf,
	holdingNamed,
	money,
	netWorths,
	nextValuation,
	ownersOf,
	rounded,
	valuedNamed,
	whenLabel
} from './flows.ts';
import { StubHousehold } from './household.ts';
import { monzoSavings } from './records.ts';

describe('MA-39 what the guided flows ask about', () => {
	const h = new StubHousehold();

	it('MA-39 AC3: names only the figure set’s own holdings and valued records', () => {
		for (const x of HOLDINGS) expect(h.assets.some((a) => a.id === x.id)).toBe(true);
		for (const v of VALUED) expect(h.assets.some((a) => a.id === v.id)).toBe(true);
	});

	it('MA-39 AC3: finds a holding or a record by what the member calls it, and only when one fits', () => {
		expect(holdingNamed('the NASDAQ ETF')?.id).toBe('nasdaq');
		expect(holdingNamed('Parag Parikh Flexi Cap')?.id).toBe('ppfas');
		expect(holdingNamed('something')).toBeUndefined();
		expect(valuedNamed(h, 'Flat, Pune')?.id).toBe('pune');
		expect(valuedNamed(h, 'home')?.id).toBe('home');
		expect(valuedNamed(h, 'the pension')?.id).toBe('pension_arun');
		expect(valuedNamed(h, 'nothing')).toBeUndefined();
	});

	it('MA-39 AC4: writes amounts as the boards do, and rounds half away from zero', () => {
		expect(money(200, 'GBP')).toBe('£200');
		expect(money(177.78, 'GBP')).toBe('£177.78');
		expect(money(561995, 'INR')).toBe('₹5,61,995');
		expect(rounded(20000 / 112.5, 2)).toBe(177.78);
		expect(rounded(-1.005, 2)).toBe(-1.01);
	});

	it('MA-39 AC5: works out the net worth before and after a change, as the engine would', () => {
		expect(netWorths(h, monzoSavings('5000', 'arun'))).toEqual({ before: 439951, after: 444951 });
		const home = h.assets.find((a) => a.id === 'home');
		if (!home) throw new Error('no home');
		expect(netWorths(h, { ...home, value: 428000 })).toEqual({ before: 439951, after: 452951 });
		expect(ownersOf(h, home)).toBe('Arun and Asha');
	});

	it('MA-39 AC3: says the household’s days as the boards do', () => {
		expect(dayFrom(h, -1)).toBe('2026-10-25');
		expect(whenLabel(h, '2026-10-26')).toBe('Today, Mon 26 Oct');
		expect(whenLabel(h, '2026-10-25')).toBe('Yesterday, Sun 25 Oct');
		expect(whenLabel(h, '2026-10-22')).toBe('Thu 22 Oct');
		expect(nextValuation(h)).toBe('2027-04-26');
	});

	it('MA-39 AC7: opens on a board’s moment only when the address names one', () => {
		expect(flowScenarioOf('?local&flow=resumed')).toBe('resumed');
		expect(flowScenarioOf('?flow=expired')).toBe('expired');
		expect(flowScenarioOf('?flow=expired-confirm')).toBe('expired-confirm');
		expect(flowScenarioOf('?flow=other')).toBeUndefined();
		expect(flowScenarioOf('')).toBeUndefined();
	});
});
