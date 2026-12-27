import { describe, expect, it } from 'vitest';
import {
	changePlanMutation,
	correctProjectionMutation,
	overviewQuery,
	plansQuery,
	projectionQuery,
	ratesQuery,
	wealthKeys
} from '#lib/api/queries.ts';
import { StubHousehold } from './household.ts';
import { expectAt, adminOf, nonAdmins, PLAN_ITEM_IDS } from './oracle.ts';
import { monzoSavings } from './records.ts';
import { HOME_UNREAD, StubWealthSource, homeReviewOf, signedInAs, startsEmpty } from './source.ts';
import { netWorth } from './display.ts';

const [other = ''] = nonAdmins().map((m) => m.id);

describe('the stub behind the wealth seam', () => {
	it('MA-380 AC2: answers the overview query from the household as it is now', async () => {
		const h = new StubHousehold();
		const query = overviewQuery(new StubWealthSource(h), 'household', 'GBP');
		expect(query.queryKey).toEqual(['wealth', 'overview', 'household', 'GBP']);
		expect(query.queryKey.slice(0, 1)).toEqual([...wealthKeys.all]);
		expect((await query.queryFn()).hero.net?.amount).toBe(String(expectAt('start').net_gbp));
		h.add(monzoSavings('5000', [h.me]), new Date(), 'added in the chat');
		expect((await query.queryFn()).hero.net?.amount).toBe(String(expectAt('after_first_record').net_gbp));
	});

	it('MA-477 AC1: has no Home: it is the api’s alone, and says so in one sentence', async () => {
		await expect(new StubWealthSource(new StubHousehold()).home()).rejects.toThrow(HOME_UNREAD);
	});

	it('MA-213 AC2: answers the day’s rates, all four, with their ECB day, read again with the rest of the wealth', async () => {
		const h = new StubHousehold();
		const query = ratesQuery(new StubWealthSource(h));
		expect(query.queryKey).toEqual(['wealth', 'rates']);
		expect(query.queryKey.slice(0, 1)).toEqual([...wealthKeys.all]);
		expect(await query.queryFn()).toEqual(h.rates);
	});

	it('MA-380 AC4: answers the Projection query for a horizon, a money and a currency, from Home’s own net worth', async () => {
		const h = new StubHousehold();
		const query = projectionQuery(new StubWealthSource(h), 30, 'today', 'INR');
		expect(query.queryKey).toEqual(['wealth', 'projection', 30, 'today', 'INR']);
		expect(query.queryKey.slice(0, 1)).toEqual([...wealthKeys.all]);
		const p = await query.queryFn();
		expect([p.horizon, p.money, p.currency]).toEqual([30, 'today', 'INR']);
		expect(p.hero.from.amount).toBe(String(netWorth(h, 'INR')));
	});

	it('keeps an admin’s correction with its audit line, and draws the same fan after it', async () => {
		const h = new StubHousehold();
		const source = new StubWealthSource(h, () => new Date(`${h.today}T10:40:00`));
		const before = await source.projection(20, 'nominal', 'GBP');
		const row = before.assumptions.groups.flatMap((g) => g.rows).find((r) => r.edit);
		if (!row) throw new Error('No assumption an admin can correct.');
		const mutation = correctProjectionMutation(source);
		expect(mutation.mutationKey).toEqual(['wealth', 'projection', 'correct']);
		await mutation.mutationFn({ target: 'assumption', id: row.id, value: '4.8' });
		expect(h.corrections).toHaveLength(1);
		expect(h.corrections[0]).toMatchObject({ id: row.id, value: '4.8', by: h.me });
		const after = await source.projection(20, 'nominal', 'GBP');
		expect(after.assumptions.saved?.audit).toMatch(/^Audit · /);
		expect(after.assumptions.saved?.audit).toContain(` · ${adminOf().name} · `);
		expect(after.fan).toEqual(before.fan);
	});

	it('refuses a correction from a member who is not an admin, and one that is no value', async () => {
		const [plan = ''] = PLAN_ITEM_IDS;
		const member = new StubWealthSource(new StubHousehold({ me: other }));
		await expect(member.correctProjection({ target: 'plan', id: plan, value: '3.5' })).rejects.toThrow(/Only an admin/);
		const admin = new StubWealthSource(new StubHousehold());
		await expect(admin.correctProjection({ target: 'plan', id: plan, value: 'more' })).rejects.toThrow(
			/Not a new value/
		);
	});

	it('answers the Plans view, and pauses, resumes and ends a plan for an admin only (MA-222)', async () => {
		const h = new StubHousehold();
		const source = new StubWealthSource(h, () => new Date(`${h.today}T10:40:00`));
		const query = plansQuery(source, 20, 'nominal', 'GBP');
		expect(query.queryKey).toEqual(['wealth', 'plans', 20, 'nominal', 'GBP']);
		expect(query.queryKey.slice(0, 1)).toEqual([...wealthKeys.all]);
		const rows = (await query.queryFn()).timeline.rows.map((r) => r.id);
		for (const id of PLAN_ITEM_IDS) expect(rows).toContain(id);
		const plan = PLAN_ITEM_IDS.at(-1) ?? '';
		const mutation = changePlanMutation(source);
		expect(mutation.mutationKey).toEqual(['wealth', 'plans', 'change']);
		await mutation.mutationFn({ id: plan, action: 'pause' });
		expect((await query.queryFn()).banner?.kind).toBe('pause');
		await source.correctProjection({ target: 'plan', id: plan, value: 'Jun 2032', part: 'start' });
		expect((await query.queryFn()).timeline.rows.find((r) => r.id === plan)?.sub).toContain('Jun 2032');
		const member = new StubWealthSource(new StubHousehold({ me: other }));
		await expect(member.changePlan({ id: plan, action: 'end' })).rejects.toThrow(/Only an admin ends/);
	});

	it('MA-380 AC1: opens as another member of the set only when the address asks for it, else as its admin', () => {
		expect(signedInAs(`?as=${other}`)).toBe(other);
		expect(signedInAs('?stub=empty')).toBeUndefined();
		expect(new StubHousehold({ me: other }).me).toBe(other);
		expect(new StubHousehold({ me: 'nobody' }).me).toBe(adminOf().id);
		expect(new StubHousehold().me).toBe(adminOf().id);
	});

	it('starts empty only when the address asks for it', () => {
		expect(startsEmpty('?stub=empty')).toBe(true);
		expect(startsEmpty('?stub=full')).toBe(false);
		expect(startsEmpty('')).toBe(false);
	});
});

describe('MA-95 AC1: Home opens on its review states from the address', () => {
	it('MA-95 AC1: ?home= picks the state, and anything else is Home as it is', () => {
		expect(homeReviewOf('?home=net-fell')).toEqual({ moved: 'net-fell' });
		expect(homeReviewOf('?home=first-day')).toEqual({ day: 'first-day', moved: 'first-day' });
		expect(homeReviewOf('?home=whatever')).toEqual({});
		expect(homeReviewOf('')).toEqual({});
	});
});
