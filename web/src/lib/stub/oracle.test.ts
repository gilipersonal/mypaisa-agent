import { describe, expect, it } from 'vitest';
import { PLANS, SCENES } from './figures-v5.ts';
import { StubHousehold } from './household.ts';
import {
	MEMBERS,
	PLAN_ITEM_IDS,
	V5,
	adminOf,
	assetOf,
	debtOf,
	expectAt,
	fanOf,
	fanYear,
	figuresWith,
	forecastOf,
	forecastYear,
	nameOf,
	nonAdmins,
	plansWith,
	scenesWith,
	totalsOf,
	v5Copy
} from './oracle.ts';

describe('MA-380: the oracle reads the generators’ figures', () => {
	it('MA-380: names the household’s admin and the members who are not', () => {
		expect(MEMBERS).toBe(V5.members);
		expect(adminOf().admin).toBe(true);
		expect(nonAdmins().every((m) => !m.admin)).toBe(true);
		expect([adminOf(), ...nonAdmins()].map((m) => m.id).sort()).toEqual(MEMBERS.map((m) => m.id).sort());
		for (const m of MEMBERS) expect(nameOf(m.id)).toBe(m.name);
		expect(() => nameOf('nobody')).toThrow('No member nobody');
		const set = v5Copy();
		for (const m of set.members) m.admin = false;
		expect(() => adminOf(set)).toThrow('no admin');
	});

	it('MA-380: reads household-v5’s totals by view, and the scenes’ figures by step', () => {
		expect(totalsOf('household')).toBe(V5.totals.by_ccy);
		for (const m of MEMBERS) expect(totalsOf(m.id)).toBe(V5.totals.by_member[m.id]);
		expect(() => totalsOf('nobody')).toThrow('No totals for nobody');
		expect(expectAt('after_emi')).toBe(SCENES.expect.after_emi);
	});

	it('MA-380: reads each run’s fan and forecast, by year', () => {
		expect(fanOf('base')).toBe(PLANS.base.fan);
		expect(fanOf('R1')).toBe(PLANS.runs.R1.fan);
		expect(fanOf('wedding')).toBe(PLANS.evening2.wedding.fan);
		const [first] = PLANS.base.fan;
		expect(fanYear('base', first?.year ?? 0)).toBe(first);
		expect(() => fanYear('R1', 1900)).toThrow('No year 1900 in the R1 fan');
		expect(forecastOf('W')).toBe(PLANS.forecast.W);
		const [year] = PLANS.forecast.R2.years;
		expect(forecastYear('R2', year?.year ?? 0)).toBe(year);
		expect(() => forecastYear('R1', 1900)).toThrow('No year 1900 in the R1 forecast');
		expect(PLAN_ITEM_IDS).toEqual(PLANS.plan_items.map((p) => p.id));
	});

	it('MA-380: a run with no fan is refused by name', () => {
		const plans = plansWith((p) => {
			delete p.runs.R1.fan;
		});
		expect(() => fanOf('R1', plans)).toThrow('R1 holds no fan');
		expect(() => fanYear('R1', 2030, plans)).toThrow('R1 holds no fan');
		expect(fanOf('R1')).toBe(PLANS.runs.R1.fan);
	});

	it('MA-380: finds a record by id, or names the one it cannot', () => {
		expect(assetOf('home').id).toBe('home');
		expect(debtOf('hdfc').id).toBe('hdfc');
		expect(() => assetOf('nothing')).toThrow('No asset nothing');
		expect(() => debtOf('nothing')).toThrow('No debt nothing');
	});

	it('MA-380: copies are fresh, and a planted fault reaches the household and never the oracle', () => {
		const copy = v5Copy();
		expect(copy).toEqual(V5);
		expect(copy).not.toBe(V5);
		const figures = figuresWith((set) => {
			assetOf('home', set).value = 1;
		});
		expect(new StubHousehold({ figures }).assets.find((a) => a.id === 'home')?.value).toBe(1);
		expect(assetOf('home').value).not.toBe(1);
		const scenes = scenesWith((s) => {
			s.clock.gbp_inr = 100;
		});
		expect(scenes.clock.gbp_inr).toBe(100);
		expect(SCENES.clock.gbp_inr).not.toBe(100);
		const plans = plansWith((p) => {
			p.base.start = 0;
		});
		expect(plans.base.start).toBe(0);
		expect(PLANS.base.start).not.toBe(0);
	});
});
