import { describe, expect, it } from 'vitest';
import type { PlanBlock, PlanBody } from '#lib/cards/plan.ts';
import type { WaysBody } from '#lib/cards/ways.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { dayLabel } from '#lib/stub/dates.ts';
import { PLANS } from '#lib/stub/figures-v5.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { V5, adminOf, nonAdmins } from '#lib/stub/oracle.ts';
import { addedPlanItems, standingPlans } from '#lib/stub/plan-state.ts';
import {
	CASH_WAYS,
	FLOOR_WAYS,
	GAPS,
	MONTH_NAME,
	NOVEMBER,
	PLANNED_SURPLUS,
	pctOf,
	seedEvening,
	weddingCash
} from '#lib/stub/ways.ts';
import { monthLabel } from '#lib/wealth/correct.ts';
import { FakeTransport, PREVIEW_REPLY, type Clock } from './fake.ts';
import { applyFrame, emptyTimeline, type ChatMessage, type Timeline } from './timeline.ts';
import type { CardAction } from './transport.ts';

/** A clock that runs only when told, on the household's day. */
function manual(): Clock & { run(): void } {
	let queue: { fn: () => void; live: boolean }[] = [];
	return {
		now: () => new Date(`${V5.clock.today}T20:43:00`),
		later(fn) {
			const job = { fn, live: true };
			queue.push(job);
			return () => (job.live = false);
		},
		run() {
			while (queue.length > 0) {
				const jobs = queue;
				queue = [];
				for (const job of jobs) if (job.live) job.fn();
			}
		}
	};
}

function rig(given: StubHousehold | null = new StubHousehold()) {
	const household = given ?? undefined;
	const clock = manual();
	const fake = new FakeTransport(clock, 1, 1, household);
	let timeline: Timeline = emptyTimeline();
	const events: string[] = [];
	fake.connect((f) => {
		events.push(f.event);
		timeline = applyFrame(timeline, f, () => clock.now());
	});
	let n = 0;
	return {
		household,
		events,
		get timeline() {
			return timeline;
		},
		async say(text: string) {
			n += 1;
			await fake.send({ id: `m${String(n)}`, text });
			clock.run();
			return `m${String(n)}`;
		},
		async chip(turn: string, chip: string) {
			await fake.choose(turn, chip);
			clock.run();
		},
		async tap(cardId: string, action: CardAction) {
			await fake.tap(cardId, action);
			clock.run();
		}
	};
}

type Rig = ReturnType<typeof rig>;
const agent = (t: Timeline) => t.messages.filter((m) => m.role === 'agent');
const member = (t: Timeline) => t.messages.filter((m) => m.role === 'member').map((m) => m.text);
const cardOf = (m: ChatMessage | undefined) => m?.cards?.[0];
const ways = (m: ChatMessage | undefined) => cardOf(m)?.body as WaysBody;
const plan = (m: ChatMessage | undefined) => cardOf(m)?.body as PlanBody;
const auds = (b: PlanBody) => b.blocks.filter((x): x is Extract<PlanBlock, { kind: 'aud' }> => x.kind === 'aud');
const lastWays = (t: Timeline) => agent(t).findLast((m) => cardOf(m)?.type === 'ways');

const DAY = dayLabel(V5.clock.today);
const ADMIN = adminOf();
const OTHER = nonAdmins()[0]?.id ?? '';
const FEES = PLANS.plans.schooling;
const WEDDING = PLANS.evening2.wedding;
const FLOOR = PLANS.settings.floor_gbp_month;
const gbp = (n: number) => `${n < 0 ? '−' : ''}${formatMoney(String(Math.abs(n)), 'GBP', { whole: true })}`;
const curly = (t: string) => t.replace(/'/g, '’');
const lower = (t: string) => `${t.charAt(0).toLowerCase()}${t.slice(1)}`;
const SCHOOL = FEES.source_text;
const WEDDING_WORDS = curly(WEDDING.plan.source_text);
const [POT, TRIM, ISA] = FLOOR_WAYS;
const [WEDDING_ISA] = CASH_WAYS;
const floorSub = `${gbp(GAPS.floor.total)} short, ${GAPS.floor.first} to ${GAPS.floor.last}`;
const cashSub = `${gbp(GAPS.cash.short)} short by ${GAPS.cash.last}, from ${GAPS.cash.month}; back above zero in ${GAPS.cash.back}`;

async function feesSaved(r: Rig) {
	const turn = await r.say(SCHOOL);
	await r.chip(turn, 'end:jul2041');
	await r.chip(turn, 'growth:prior');
	await r.chip(turn, 'paid:budget');
	await r.tap(`${turn}.impact.0.card`, 'confirm');
	return lastWays(r.timeline);
}

describe('MA-263 AC1: the ways to cover the gap, once the plan is saved with its own Confirm', () => {
	it('lists three ways best fit first, each with its changes, effects and Confirm, two more folded', async () => {
		const r = rig();
		const msg = await feesSaved(r);
		expect(msg?.text).toBe(
			`Saved, with its audit row. It leaves you ${gbp(GAPS.floor.total)} short over ${String(GAPS.floor.months)} months; code found three ways to cover it.`
		);
		const b = ways(msg);
		expect(b).toMatchObject({
			over: 'Cover the gap',
			title: 'Three ways, best fit first',
			sub: floorSub,
			apply: true
		});
		expect(b.lock).toBeUndefined();
		expect(b.ways.map((w) => [w.rank, w.title, w.open, w.fold])).toEqual(
			PLANS.rearrange.options.map((o, i) => [o.rank, curly(o.title), i === 0, i > 0])
		);
		// each says it covers the gap only where the set says it does
		expect(b.ways.map((w) => w.effects.map((e) => [e.t, e.tone]))).toEqual(
			PLANS.rearrange.options.map((o) => [
				[`2046 · ${gbp(o.effect.middle_path['2046'] ?? 0)}`, 'neutral'],
				o.covers
					? [`Covers the ${gbp(GAPS.floor.total)} gap`, 'good']
					: [`${gbp(o.drawn)} of the ${gbp(GAPS.floor.total)} gap`, 'neutral']
			])
		);
		expect(b.ways[0]?.why).toBe(curly(PLANS.rearrange.options[0]?.why ?? ''));
		expect(b.more).toMatchObject({ label: 'Two more ways', open: false });
		expect(b.more?.ways.map((m) => [m.title, m.confirm])).toEqual(
			PLANS.rearrange.more.map((m, i) => [curly(m.title), i === 0])
		);
		expect(cardOf(msg)?.fallback).toMatch(/^Three ways, best fit first: 1\. Start a school fees pot/);
		// nothing is saved by showing them
		expect(r.household?.rearrangements).toHaveLength(0);
	});

	it('opens the two more ways when asked, the three then in brief (board S1)', async () => {
		const r = rig();
		await feesSaved(r);
		await r.say('What are the other two?');
		const msg = agent(r.timeline).at(-1);
		expect(msg?.text).toBe(
			'Two more ways code found. Neither is in the first three: one moves the fees’ start, the other is too small on its own.'
		);
		const b = ways(msg);
		expect(b.more?.open).toBe(true);
		expect(b.ways.every((w) => !w.open && !w.fold)).toBe(true);
	});

	it('says plainly when nothing is short, and moves no start on way 4', async () => {
		const r = rig();
		await r.say('What are the other two?');
		expect(agent(r.timeline).at(-1)?.text).toMatch(/^Nothing is short under your floor just now/);
		const msg = await feesSaved(r);
		await r.tap(cardOf(msg)?.id ?? '', 'way.later');
		expect(member(r.timeline).at(-1)).toBe('Confirm way 4');
		expect(agent(r.timeline).at(-1)?.text).toMatch(/^Moving the fees’ start changes the plan item itself/);
		expect(r.household?.rearrangements).toHaveLength(0);
		expect(standingPlans(r.household ?? new StubHousehold()).find((p) => p.id === FEES.id)?.start).toBe(FEES.start);
	});

	it('offers no ways when the plan is not as the set has it', async () => {
		const r = rig();
		const turn = await r.say(SCHOOL);
		await r.chip(turn, 'end:none');
		await r.chip(turn, 'growth:prior');
		await r.chip(turn, 'paid:budget');
		await r.tap(`${turn}.impact.0.card`, 'confirm');
		expect(agent(r.timeline).at(-1)?.text).toBe('Saved, with its audit row.');
		expect(lastWays(r.timeline)).toBeUndefined();
	});
});

describe('MA-263 AC2: an admin’s Confirm applies a way, this month’s budget included', () => {
	it('collapses the way into its applied card with two audit rows, each with Undo', async () => {
		const r = rig();
		const msg = await feesSaved(r);
		await r.tap(cardOf(msg)?.id ?? '', 'way.pot');
		expect(member(r.timeline).at(-1)).toBe('Confirm way 1');
		const done = agent(r.timeline).at(-1);
		expect(done?.text).toBe(
			`Done. ${MONTH_NAME}’s budget now puts ${gbp(NOVEMBER.to_pot)} into the School fees pot, and the Projection has run again.`
		);
		const b = plan(done);
		expect(b).toMatchObject({
			over: 'Applied · way 1 of 3',
			done: true,
			title: POT?.title,
			sub: `${gbp(NOVEMBER.to_pot)} a month from ${NOVEMBER.month}, drawn ${GAPS.floor.first} to ${GAPS.floor.last}`,
			links: [{ action: 'go.budget', label: `See ${MONTH_NAME}’s budget` }]
		});
		expect(b.blocks.filter((x) => x.kind === 'kv').map((x) => [x.k, x.v])).toEqual([
			[`${MONTH_NAME}’s planned surplus`, `${gbp(PLANNED_SURPLUS.before)} → ${gbp(PLANNED_SURPLUS.after)}`],
			['The gap', `${gbp(GAPS.floor.total)}, all of it`]
		]);
		expect(auds(b).map((a) => a.undo)).toEqual(['pot', 'pot']);
		expect(auds(b)[1]?.t).toMatch(new RegExp(` · ${ADMIN.name} · ${DAY} 20:43 · in the chat$`));
		expect(auds(b)[1]?.t).toContain(`planned surplus ${gbp(PLANNED_SURPLUS.before)} → ${gbp(PLANNED_SURPLUS.after)}`);
		expect(b.tech?.lines).toContain(`Projection run ${DAY} 20:43`);
		expect(r.household?.standingWay('floor')?.id).toBe('pot');
		expect(r.events).toContain('records.changed');
		// the ways card in place: no more Confirms, and which way was applied
		const shown = ways(agent(r.timeline).find((m) => m.id === msg?.id));
		expect(shown.apply).toBe(false);
		expect(shown.done).toBe('Applied: way 1, at 20:43. Its card below has Undo.');
	});

	it('refuses a second way while one stands, and says why', async () => {
		const r = rig();
		const msg = await feesSaved(r);
		const id = cardOf(msg)?.id ?? '';
		await r.tap(id, 'way.pot');
		await r.tap(id, 'way.isa');
		expect(agent(r.timeline).at(-1)?.text).toBe(
			`Nothing was saved. ${POT?.title ?? ''} is applied already; its card has Undo.`
		);
		expect(r.household?.rearrangements).toHaveLength(1);
	});

	it('applies ways 2 and 3 with one audit row each and no budget button', async () => {
		const r = rig();
		const msg = await feesSaved(r);
		await r.tap(cardOf(msg)?.id ?? '', 'way.trim');
		const b = plan(agent(r.timeline).at(-1));
		expect(agent(r.timeline).at(-1)?.text).toBe(`Done: ${lower(TRIM?.title ?? '')}. The Projection has run again.`);
		expect(b.over).toBe('Applied · way 2 of 3');
		expect(b.blocks.find((x) => x.kind === 'kv' && x.k === '2046 middle path')).toMatchObject({
			v: `${gbp(TRIM?.before2046 ?? 0)} → ${gbp(TRIM?.mp2046 ?? 0)}`
		});
		expect(ISA?.covers).toBe(true);
		expect(auds(b)).toHaveLength(1);
		expect(b.links).toBeUndefined();
	});

	it('says the Budget page’s line when See this month’s budget is tapped; the door goes there', async () => {
		const r = rig();
		const msg = await feesSaved(r);
		await r.tap(cardOf(msg)?.id ?? '', 'way.pot');
		await r.tap(cardOf(agent(r.timeline).at(-1))?.id ?? '', 'go.budget');
		expect(member(r.timeline).at(-1)).toBe(`See ${MONTH_NAME}’s budget`);
		await r.tap('any', 'go.elsewhere');
		expect(member(r.timeline).at(-1)).toBe(`See ${MONTH_NAME}’s budget`);
	});

	it('ignores a way of the other gap, an unknown card, and a session with no household', async () => {
		const r = rig();
		const msg = await feesSaved(r);
		await r.tap(cardOf(msg)?.id ?? '', 'way.wedding-isa');
		await r.tap('nowhere', 'way.pot');
		expect(r.household?.rearrangements).toHaveLength(0);
		const bare = rig(null);
		await bare.say('Can we afford the wedding?');
		expect(agent(bare.timeline).at(-1)?.text).toBe(`There’s no plan for a wedding in ${ADMIN.name}’s plan yet.`);
		const fresh = rig();
		await fresh.say('Can we afford the school fees?');
		expect(agent(fresh.timeline).at(-1)?.text).toBe(`There’s no plan for school fees in ${ADMIN.name}’s plan yet.`);
	});
});

describe('MA-263 AC3: Undo after a way is applied, with its audit row', () => {
	it('undoes the pot: the applied card keeps its rows without Undo, and the ways are a tap away', async () => {
		const r = rig();
		const msg = await feesSaved(r);
		await r.tap(cardOf(msg)?.id ?? '', 'way.pot');
		const applied = agent(r.timeline).at(-1);
		await r.tap(cardOf(applied)?.id ?? '', 'undo.pot');
		expect(member(r.timeline).at(-1)).toBe('Undo');
		const undone = agent(r.timeline).at(-1);
		expect(undone?.text).toBe(
			`Undone. The school fees stay in the plan, and ${MONTH_NAME}’s planned surplus is ${gbp(PLANNED_SURPLUS.before)} again.`
		);
		const b = plan(undone);
		expect(b).toMatchObject({
			over: 'Undone',
			title: 'No school fees pot',
			links: [{ action: 'ways.floor', label: 'See the three ways' }]
		});
		expect(auds(b)[0]?.t).toMatch(
			new RegExp(`^Audit · Undone · School fees pot, ${gbp(NOVEMBER.to_pot)} a month from ${NOVEMBER.month}`)
		);
		expect(b.blocks.find((x) => x.kind === 'flag')).toMatchObject({
			t: `▼ Under your ${gbp(FLOOR)} floor in ${String(GAPS.floor.months)} months, ${GAPS.floor.first} to ${GAPS.floor.last}`
		});
		const was = plan(agent(r.timeline).find((m) => m.id === applied?.id));
		expect(auds(was).every((a) => a.undo === undefined)).toBe(true);
		expect(was.links).toBeUndefined();
		expect(r.household?.standingWay('floor')).toBeUndefined();

		await r.tap(cardOf(undone)?.id ?? '', 'ways.floor');
		expect(agent(r.timeline).at(-1)?.text).toBe('These are the ways code found, best fit first.');
		expect(ways(agent(r.timeline).at(-1)).apply).toBe(true);

		// a second Undo says it was undone already
		await r.tap(cardOf(applied)?.id ?? '', 'undo.pot');
		expect(agent(r.timeline).at(-1)?.text).toBe('Nothing to undo. It was undone at 20:43.');
	});

	it('undoes way 2 in its own words, and asked again while a way stands, says it is covered', async () => {
		const r = rig();
		const msg = await feesSaved(r);
		await r.tap(cardOf(msg)?.id ?? '', 'way.trim');
		const applied = agent(r.timeline).at(-1);
		await r.say('Can we afford the school fees?');
		expect(agent(r.timeline).at(-1)?.text).toBe(
			`It’s in ${ADMIN.name}’s plan, and nothing it leaves short shows in the preview’s stored run. ${TRIM?.title ?? ''} is applied, so it is covered.`
		);
		await r.tap(cardOf(applied)?.id ?? '', 'undo.trim');
		const undone = agent(r.timeline).at(-1);
		expect(undone?.text).toBe(
			'Undone. The school fees stay in the plan, and the surplus is flagged again under your floor.'
		);
		expect(plan(undone).title).toBe(`${TRIM?.title ?? ''}: undone`);
	});

	it('the wedding leaves cash short; way 1 applied, then undone, as board S5 draws it', async () => {
		const h = new StubHousehold();
		seedEvening(h, 'pot');
		const r = rig(h);
		const turn = await r.say(WEDDING_WORDS);
		const what = curly(WEDDING.plan.what);
		const amount = gbp(WEDDING.plan.amount ?? 0);
		const when = monthLabel(WEDDING.plan.start);
		expect(agent(r.timeline).at(-1)?.text).toBe('I’ll add that as a plan item. One thing first.');
		expect(plan(agent(r.timeline).at(-1))).toMatchObject({
			over: 'New plan item',
			title: what,
			sub: `${amount}, once, in ${when}`
		});
		await r.chip(turn, 'paid:budget');
		const impact = plan(agent(r.timeline).at(-1));
		expect(impact).toMatchObject({
			over: 'Not saved yet',
			title: `${what}, ${amount} in ${when}`,
			sub: 'Once, from the monthly budget, then cash'
		});
		const cash = weddingCash();
		const bars = impact.blocks.find((x) => x.kind === 'bars');
		expect(bars).toMatchObject({ variant: 'cash', span: 0.86, legend: { flag: 'Below zero' } });
		expect(bars?.kind === 'bars' && bars.values).toEqual(cash.map((m) => String(m.cash)));
		expect(bars?.kind === 'bars' && bars.flagged.filter(Boolean).length).toBe(cash.filter((m) => m.cash < 0).length);
		const paid = cash.find((m) => m.month === when);
		expect(bars?.kind === 'bars' && bars.aria).toContain(
			`${gbp(cash[0]?.cash ?? 0)} in ${cash[0]?.month ?? ''}, ${gbp(paid?.cash ?? 0)} after the wedding in ${when}`
		);
		expect(impact.blocks.find((x) => x.kind === 'flag')).toMatchObject({
			t: `▼ Cash goes ${gbp(GAPS.cash.short)} below zero by ${GAPS.cash.last}, from ${GAPS.cash.month}; back above zero in ${GAPS.cash.back}`
		});
		await r.tap(`${turn}.impact.0.card`, 'confirm');
		const saved = plan(agent(r.timeline).find((m) => m.id === `${turn}.impact.0`));
		const drop = (WEDDING.middle_path_before['2046'] ?? 0) - (WEDDING.middle_path_after['2046'] ?? 0);
		expect(saved.sub).toBe(`2046 middle path ▼ ${gbp(drop)} · cash below zero ${GAPS.cash.month} to ${GAPS.cash.last}`);
		const offered = lastWays(r.timeline);
		expect(offered?.text).toBe(
			`Saved, with its audit row. It leaves cash ${gbp(GAPS.cash.short)} short by ${GAPS.cash.last}; code found two ways to cover it.`
		);
		expect(ways(offered)).toMatchObject({
			over: 'Cover the shortfall',
			title: 'Two ways, best fit first',
			sub: cashSub
		});
		expect(ways(offered).more).toBeUndefined();
		expect(ways(offered).ways[0]?.effects.map((e) => e.t)).toEqual([
			`2046 · ${gbp(WEDDING_ISA?.mp2046 ?? 0)}`,
			'Cash never below zero'
		]);

		await r.tap(cardOf(offered)?.id ?? '', 'way.wedding-isa');
		const done = agent(r.timeline).at(-1);
		expect(done?.text).toBe('Done. Balanced (ISA) pays the shortfall; the Projection has run again.');
		expect(plan(done).over).toBe('Applied · way 1 of 2');
		expect(
			plan(done)
				.blocks.filter((x) => x.kind === 'kv')
				.map((x) => [x.k, x.v])
		).toEqual([
			[`Cash in ${GAPS.cash.month}`, `${gbp(-GAPS.cash.short)} → £0`],
			['2046 middle path', `${gbp(WEDDING_ISA?.before2046 ?? 0)} → ${gbp(WEDDING_ISA?.mp2046 ?? 0)}`]
		]);
		await r.tap(cardOf(done)?.id ?? '', 'undo.wedding-isa');
		const undone = agent(r.timeline).at(-1);
		expect(undone?.text).toBe(
			`Undone. The wedding stays in the plan, and cash is flagged again in ${GAPS.cash.month}.`
		);
		expect(plan(undone)).toMatchObject({
			title: 'Balanced (ISA) no longer pays the shortfall',
			sub: 'The wedding stays in the plan; cash is flagged again',
			links: [{ action: 'ways.cash', label: 'See the two ways' }]
		});
		// the wedding stays, a one-off on the Plans view and the Net worth view
		const wedding = standingPlans(h).find((p) => p.id === WEDDING.plan.id);
		expect(wedding).toMatchObject({
			kind: 'one_off',
			name: what,
			effect: `Once · money out · ${WEDDING.plan.category}`
		});
		expect(addedPlanItems(h).find((p) => p.id === WEDDING.plan.id)).toMatchObject({ when: `Once, ${when}` });
	});

	it('says the preview holds no run for a wedding not as the set has it', async () => {
		const r = rig();
		const turn = await r.say(WEDDING_WORDS);
		await r.say('the monthly budget');
		expect(plan(agent(r.timeline).at(-1)).blocks.map((b) => b.kind)).toEqual(['foot']);
		await r.tap(`${turn}.impact.0.card`, 'confirm');
		expect(agent(r.timeline).at(-1)?.text).toBe('Saved, with its audit row.');
	});
});

describe('MA-263 AC4: a member who is not an admin asking sees the ways and saves nothing', () => {
	it('shows the wedding’s ways with a lock where Confirm would be (board S6)', async () => {
		const h = new StubHousehold({ me: OTHER });
		seedEvening(h, 'wedding');
		const r = rig(h);
		await r.say('Can we afford the wedding?');
		const msg = agent(r.timeline).at(-1);
		expect(msg?.text).toBe(
			`It’s in ${ADMIN.name}’s plan: ${gbp(WEDDING.plan.amount ?? 0)} in ${monthLabel(WEDDING.plan.start)}. Cash goes ${gbp(GAPS.cash.short)} below zero by ${GAPS.cash.last}, and is back above zero in ${GAPS.cash.back}. These are the ways code found.`
		);
		const b = ways(msg);
		expect(b).toMatchObject({
			over: 'Ways code found',
			lock: `Only ${ADMIN.name} can apply a way. Nothing here is saved; ask ${ADMIN.name}, or ask me what any of them does.`,
			apply: false
		});
		expect(b.ways.map((w) => w.fold)).toEqual(CASH_WAYS.map(() => false));
		await r.tap(cardOf(msg)?.id ?? '', 'way.wedding-isa');
		expect(agent(r.timeline).at(-1)?.text).toBe('Nothing was saved. Only an admin applies a way.');
		expect(h.rearrangements.filter((x) => x.gap === 'cash')).toHaveLength(0);
	});

	it('shows the floor’s ways too, with no Confirm on the two more', async () => {
		const h = new StubHousehold({ me: OTHER });
		h.addPlan({
			id: FEES.id,
			effect: 'new_flow',
			what: curly(FEES.what),
			type: 'spend',
			ccy: 'GBP',
			amount: String(FEES.amount),
			start: FEES.start,
			end: FEES.end ?? '',
			growth: pctOf(FEES.growth?.pct),
			paidFrom: 'The monthly budget',
			words: 'x',
			by: ADMIN.id,
			at: new Date(),
			asSet: true
		});
		const r = rig(h);
		await r.say('Can we afford the school fees?');
		expect(agent(r.timeline).at(-1)?.text).toBe(
			`It’s in ${ADMIN.name}’s plan: ${gbp(FEES.amount ?? 0)} a month from ${monthLabel(FEES.start)}. It leaves the surplus under the ${gbp(FLOOR)} floor in ${String(GAPS.floor.months)} months, ${gbp(GAPS.floor.total)} short. These are the ways code found.`
		);
		expect(ways(agent(r.timeline).at(-1)).more?.ways.every((m) => !m.confirm)).toBe(true);
		await r.say('What are the other two?');
		expect(ways(agent(r.timeline).at(-1)).apply).toBe(false);
		await r.tap(cardOf(agent(r.timeline).at(-1))?.id ?? '', 'way.later');
		expect(agent(r.timeline).at(-1)?.text).toBe('Only an admin can move a plan’s start. Nothing is saved.');
	});

	it('says when a plan is covered or not there, and leaves other words to the rest', async () => {
		const h = new StubHousehold();
		seedEvening(h, 'pot');
		const r = rig(h);
		await r.say('Can we afford the school fees?');
		expect(agent(r.timeline).at(-1)?.text).toBe(
			`It’s in ${ADMIN.name}’s plan, and nothing it leaves short shows in the preview’s stored run. ${POT?.title ?? ''} is applied, so it is covered.`
		);
		await r.say('Can we afford the wedding?');
		expect(agent(r.timeline).at(-1)?.text).toBe(`There’s no plan for a wedding in ${ADMIN.name}’s plan yet.`);
		await r.tap('ways.again', 'ways.cash');
		expect(agent(r.timeline).at(-1)?.text).toBe(
			'Nothing is short as the plans stand now, so there are no ways to show.'
		);
		await r.say('Can we afford a holiday?');
		expect(agent(r.timeline).at(-1)?.text).toBe(PREVIEW_REPLY);
	});

	it('refuses the wedding as a plan item to a member', async () => {
		const r = rig(new StubHousehold({ me: OTHER }));
		await r.say(WEDDING_WORDS);
		expect(plan(agent(r.timeline).at(-1)).title).toBe(`Plans are ${ADMIN.name}’s`);
		expect(r.household?.plans).toHaveLength(0);
	});
});
