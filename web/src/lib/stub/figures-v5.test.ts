import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PLANS, SCENES, assertPlans, assertScenes, type FuturePlans, type Scenes } from './figures-v5.ts';
import type { HouseholdV5 } from './household.ts';
import { V5, plansWith, scenesWith } from './oracle.ts';

const read = (p: string) => readFileSync(fileURLToPath(new URL(p, import.meta.url)));

/** Every member id the scenes and the future plans name that is no member of the household. */
function unknownMembers(scenes: Scenes, plans: FuturePlans, set: HouseholdV5): string[] {
	const ids = new Set(set.members.map((m) => m.id));
	const named = [
		...Object.keys(scenes.expect.start.by_member_gbp),
		...scenes.first_record.record.owners.map(([id]) => id),
		...Object.keys(plans.settings.retire),
		plans.later.salary_step.member_id,
		...plans.plans.existing.map((p) => p.member_id),
		plans.plans.schooling.member_id,
		plans.plans.salary_step.member_id,
		plans.plans.hdfc_close.member_id,
		plans.evening2.wedding.plan.member_id
	];
	return [...new Set(named.filter((id) => !ids.has(id)))];
}

/** Where the three sets disagree on the day, the rates or net worth today. */
function clockMisses(scenes: Scenes, plans: FuturePlans, set: HouseholdV5): string[] {
	const pairs: [string, unknown, unknown][] = [
		['today', scenes.clock.today, set.clock.today],
		['prices', scenes.clock.prices_as_of, set.clock.prices_as_of],
		['rupee rate', scenes.clock.gbp_inr, set.fx.rates.GBPINR],
		['dollar rate', scenes.clock.usd_per_gbp, set.fx.rates.GBPUSD],
		['rate day', scenes.clock.rate_day, set.fx.as_of],
		['plans day', plans.clock.day, set.clock.today],
		['plans rate', plans.clock.fx, set.fx.rates.GBPINR],
		['base start', plans.base.start, scenes.expect.start.net_gbp],
		['net worth today', plans.clock.net_worth_today, scenes.expect.start.net_gbp]
	];
	return pairs.filter(([, a, b]) => a !== b).map(([what]) => what);
}

describe('MA-380: the scenes and the future plans of household-v5', () => {
	it('MA-380 AC1: the stub’s copies are the design figure set’s, byte for byte', () => {
		for (const name of ['scenes-v5.json', 'future-plans-v5.json']) {
			expect(read(`./${name}`).equals(read(`../../../../docs/design/figures/${name}`)), name).toBe(true);
		}
	});

	it('MA-380 AC1: share household-v5’s day, rates and net worth today', () => {
		expect(clockMisses(SCENES, PLANS, V5)).toEqual([]);
	});

	it('MA-380 AC1: the check bites on a day or a start that disagrees', () => {
		const scenes = scenesWith((s) => {
			s.clock.today = '2026-10-26';
		});
		const plans = plansWith((p) => {
			p.base.start += 1;
		});
		expect(clockMisses(scenes, plans, V5)).toEqual(['today', 'base start']);
	});

	it('MA-380 AC2: every member id they name is a member of the household', () => {
		expect(unknownMembers(SCENES, PLANS, V5)).toEqual([]);
	});

	it('MA-380 AC2: the check bites on a member id that is no member', () => {
		const plans = plansWith((p) => {
			p.later.salary_step.member_id = 'nobody';
		});
		expect(unknownMembers(SCENES, plans, V5)).toEqual(['nobody']);
	});

	it('MA-380 AC2: the plan items keep their ids, and each is one of household-v5’s plans', () => {
		const plans = new Set(V5.plans.map((p) => p.id));
		expect(PLANS.plan_items.filter((p) => !plans.has(p.id))).toEqual([]);
		expect(PLANS.plan_items.length).toBeGreaterThan(0);
		expect(plans.has(PLANS.plans.schooling.id)).toBe(true);
	});

	it('MA-380: reads a set and refuses anything else, naming the block, never a value', () => {
		expect(assertScenes(structuredClone(SCENES))).toEqual(SCENES);
		expect(() => assertScenes(null)).toThrow('schema');
		expect(() => assertScenes({ ...SCENES, schema: 'scenes-v4' })).toThrow('schema');
		expect(() => assertScenes({ ...SCENES, emi: undefined })).toThrow('emi is missing');
		expect(() => assertScenes({ ...SCENES, check_ins: {} })).toThrow('check_ins is not a list');
		expect(() => assertPlans([])).toThrow('schema');
		expect(() => assertPlans({ ...PLANS, schema: 'future-plans-v4' })).toThrow('schema');
		expect(() => assertPlans({ ...PLANS, forecast: null })).toThrow('forecast is missing');
		expect(() => assertPlans({ ...PLANS, home_charts: 1 })).toThrow('home_charts is missing');
		expect(() => assertPlans({ ...PLANS, milestones: {} })).toThrow('milestones is not a list');
	});
});
