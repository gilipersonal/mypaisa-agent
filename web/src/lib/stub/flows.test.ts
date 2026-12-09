import { describe, expect, it } from 'vitest';
import { dayLabel, shortDay } from './dates.ts';
import { SCENES } from './figures-v5.ts';
import {
	HOLDINGS,
	VALUED,
	dayFrom,
	flowScenarioOf,
	holdingNamed,
	holdingNote,
	holdingOf,
	holdingPrice,
	holdingWhere,
	money,
	netWorths,
	nextValuation,
	ownersOf,
	rounded,
	totalsWithout,
	valuedNamed,
	valuedNote,
	whenLabel
} from './flows.ts';
import { StubHousehold } from './household.ts';
import { MEMBERS, assetOf, expectAt, figuresWith, nameOf } from './oracle.ts';
import { monzoSavings } from './records.ts';

describe('MA-39 what the guided flows ask about', () => {
	const h = new StubHousehold();
	const asset = (id: string) => {
		const a = h.assets.find((x) => x.id === id);
		if (!a) throw new Error(`no ${id}`);
		return a;
	};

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

	it('MA-380 AC2: works out the net worth before and after the scenes’ first record and correction, as the oracle has them', () => {
		const owner = SCENES.first_record.record.owners.map(([id]) => id);
		const first = monzoSavings(String(SCENES.first_record.record.value), owner);
		expect(netWorths(h, first)).toEqual({
			before: expectAt('start').net_gbp,
			after: expectAt('after_first_record').net_gbp
		});
		// The correction moves the net worth by exactly what it moves the oracle by, the first record aside.
		const fix = SCENES.correction;
		const moved = expectAt('after_correction').net_gbp - expectAt('after_first_record').net_gbp;
		expect(netWorths(h, { ...asset(fix.record), value: fix.to })).toEqual({
			before: expectAt('start').net_gbp,
			after: expectAt('start').net_gbp + moved
		});
	});

	it('MA-380 AC2: the totals without the first record are the totals before it', () => {
		const withFirst = new StubHousehold();
		const owner = SCENES.first_record.record.owners.map(([id]) => id);
		withFirst.add(monzoSavings(String(SCENES.first_record.record.value), owner), new Date(), 'added in the chat');
		const before = totalsWithout(withFirst, SCENES.first_record.record.id);
		expect(before.net).toBe(expectAt('start').net_gbp);
		expect(before.liquid).toBe(expectAt('start').liquid_gbp);
	});

	it('MA-380 AC2: words each record from the household: whose, where it is held, what is due', () => {
		const home = assetOf('home');
		const names = home.owners.map(([id]) => nameOf(id));
		expect(ownersOf(h, asset('home'))).toBe(names.join(' and '));
		expect(valuedNote(h, asset('home'))).toBe(`${names.join(' and ')} · due ${dayLabel(home.valuation_due ?? '')}`);
		const pune = assetOf('pune');
		expect(valuedNote(h, asset('pune'))).toMatch(new RegExp(` · overdue since ${shortDay(pune.valuation_due ?? '')}$`));
		const pension = assetOf('pension_arun');
		expect(valuedNote(h, asset('pension_arun'))).toBe(
			`${nameOf(pension.owners[0]?.[0] ?? '')} · valued ${shortDay(pension.valued ?? '')}`
		);
		expect(valuedNote(h, asset('lic'))).toMatch(/ · surrender value$/);
		expect(valuedNote(h, asset('nre'))).toMatch(/ · cash$/);
		const balanced = assetOf('balanced');
		const owner = nameOf(balanced.owners[0]?.[0] ?? '');
		expect(holdingNote(h, asset('balanced'))).toBe(`${owner} · ISA at Monzo`);
		expect(holdingWhere(h, asset('balanced'))).toBe(`${owner}’s ISA at Monzo`);
		expect(holdingWhere(h, asset('balanced'), holdingOf('balanced'))).toBe(`${owner}’s ISA`);
		expect(holdingNote(h, asset('nasdaq'))).toBe(`${nameOf(assetOf('nasdaq').owners[0]?.[0] ?? '')} · ISA`);
	});

	it('MA-380 AC2: prices a holding at the scenes’ close, its NAV or price the record’s own', () => {
		const day = dayLabel(SCENES.clock.prices_as_of);
		const of = (id: string) => {
			const x = holdingOf(id);
			if (!x) throw new Error(`no holding ${id}`);
			return holdingPrice(h, x, asset(id));
		};
		expect(of('balanced')).toMatchObject({ value: 18.57, words: 'Tuesday’s NAV of 18.57' });
		expect(of('balanced')?.source).toBe(`18.57 · ${day} close · registry ✓`);
		const ppfas = assetOf('ppfas').nav ?? 0;
		expect(of('ppfas')).toEqual({
			value: ppfas,
			words: `NAV ${ppfas.toFixed(2)}`,
			source: `${ppfas.toFixed(2)} · ${day} · registry ✓`,
			dated: `${day} · registry ✓`
		});
		const infosys = assetOf('infosys').price ?? 0;
		expect(of('infosys')).toMatchObject({ value: infosys, words: `${money(infosys, 'INR')} a share` });
		expect(of('nasdaq')).toBeUndefined();
	});

	it('MA-380 AC2: a planted fault names its miss: a holding’s owner changed is the new owner’s', () => {
		const owner = assetOf('balanced').owners[0]?.[0];
		const other = MEMBERS.find((m) => m.id !== owner)?.id ?? '';
		const planted = new StubHousehold({
			figures: figuresWith((set) => {
				const b = set.assets.find((a) => a.id === 'balanced');
				if (b) b.owners = [[other, 100]];
			})
		});
		const b = planted.assets.find((a) => a.id === 'balanced');
		if (!b) throw new Error('no balanced');
		expect(holdingNote(planted, b)).toBe(`${nameOf(other)} · ISA at Monzo`);
		expect(holdingNote(planted, b)).not.toBe(holdingNote(h, asset('balanced')));
	});

	it('MA-39 AC3: says the household’s days as the boards do', () => {
		const today = SCENES.clock.today;
		expect(h.today).toBe(today);
		expect(dayFrom(h, -1)).toBe('2026-12-01');
		expect(dayFrom(h, 30)).toBe('2027-01-01');
		expect(whenLabelOf(today)).toBe(`Today, ${SCENES.clock.today_label}`);
		expect(whenLabelOf('2026-12-01')).toBe('Yesterday, Tue 1 Dec');
		expect(whenLabelOf('2026-11-27')).toBe('Fri 27 Nov');
		expect(nextValuation(h)).toBe('2027-06-02');
	});

	it('MA-39 AC7: opens on a board’s moment only when the address names one', () => {
		expect(flowScenarioOf('?local&flow=resumed')).toBe('resumed');
		expect(flowScenarioOf('?flow=expired')).toBe('expired');
		expect(flowScenarioOf('?flow=expired-confirm')).toBe('expired-confirm');
		expect(flowScenarioOf('?flow=other')).toBeUndefined();
		expect(flowScenarioOf('')).toBeUndefined();
	});

	function whenLabelOf(iso: string): string {
		return whenLabel(h, iso);
	}
});
