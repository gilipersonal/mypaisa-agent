import { describe, expect, it } from 'vitest';
import type { PlanBlock, PlanBody } from '#lib/cards/plan.ts';
import type { WaysBody } from '#lib/cards/ways.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { addedPlanItems, standingPlans } from '#lib/stub/plan-state.ts';
import { seedEvening } from '#lib/stub/ways.ts';
import { FakeTransport, PREVIEW_REPLY, type Clock } from './fake.ts';
import { applyFrame, emptyTimeline, type ChatMessage, type Timeline } from './timeline.ts';
import type { CardAction } from './transport.ts';

/** A clock that runs only when told, on the household's day. */
function manual(): Clock & { run(): void } {
	let queue: { fn: () => void; live: boolean }[] = [];
	return {
		now: () => new Date('2026-10-26T20:43:00'),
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

async function feesSaved(r: Rig) {
	const turn = await r.say("£4,000 a month from Jan 2029 for my kid's schooling");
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
			'Saved, with its audit row. It leaves you £19,058 short over 50 months; code found three ways to cover it.'
		);
		const b = ways(msg);
		expect(b).toMatchObject({
			over: 'Cover the gap',
			title: 'Three ways, best fit first',
			sub: '£19,058 short, Jan 2029 to Feb 2035',
			apply: true
		});
		expect(b.lock).toBeUndefined();
		expect(b.ways.map((w) => [w.rank, w.title, w.open, w.fold])).toEqual([
			[1, 'Start a school fees pot this month', true, false],
			[2, 'Spend less on holidays, eating out and shopping from Jan 2029', false, true],
			[3, 'Take the gap from Balanced (ISA)', false, true]
		]);
		expect(b.ways.map((w) => w.effects.map((e) => e.t))).toEqual([
			['2046 · £2,441,000', '0 months under £500'],
			['2046 · £2,549,000', '0 months under £500'],
			['2046 · £2,421,000', '0 months under £500']
		]);
		expect(b.ways[0]?.why).toMatch(/^It uses the room in today’s budget/);
		expect(b.more).toMatchObject({ label: 'Two more ways', open: false });
		expect(b.more?.ways.map((m) => [m.title, m.confirm])).toEqual([
			['Start the fees in Jan 2032 instead', true],
			['Pause the Parag Parikh SIP (₹10,000 a month) from Jan 2029', false]
		]);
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
		expect(standingPlans(r.household ?? new StubHousehold()).find((p) => p.id === 'schooling')?.start).toBe('2029-01');
	});

	it('offers no ways when the plan is not as the set has it', async () => {
		const r = rig();
		const turn = await r.say("£4,000 a month from Jan 2029 for my kid's schooling");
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
			'Done. November’s budget now puts £690 into the School fees pot, and the Projection has run again.'
		);
		const b = plan(done);
		expect(b).toMatchObject({
			over: 'Applied · way 1 of 3',
			done: true,
			title: 'Start a school fees pot this month',
			sub: '£690 a month, Nov 2026 to Dec 2028, drawn Jan 2029 to Feb 2035',
			links: [{ action: 'go.budget', label: 'See November’s budget' }]
		});
		expect(b.blocks.filter((x) => x.kind === 'kv').map((x) => [x.k, x.v])).toEqual([
			['November’s planned surplus', '£2,636 → £1,946'],
			['Months under £500', '50 → 0']
		]);
		expect(auds(b).map((a) => a.undo)).toEqual(['pot', 'pot']);
		expect(auds(b)[1]?.t).toBe(
			'Audit · November’s budget changed · School fees pot £690 added; planned surplus £2,636 → £1,946 · Arun · Mon 26 Oct 20:43 · in the chat'
		);
		expect(b.tech?.lines).toContain('Projection run Mon 26 Oct 20:43');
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
			'Nothing was saved. Start a school fees pot this month is applied already; its card has Undo.'
		);
		expect(r.household?.rearrangements).toHaveLength(1);
	});

	it('applies ways 2 and 3 with one audit row each and no budget button', async () => {
		const r = rig();
		const msg = await feesSaved(r);
		await r.tap(cardOf(msg)?.id ?? '', 'way.trim');
		const b = plan(agent(r.timeline).at(-1));
		expect(agent(r.timeline).at(-1)?.text).toBe(
			'Done: spend less on holidays, eating out and shopping from Jan 2029. The Projection has run again.'
		);
		expect(b.over).toBe('Applied · way 2 of 3');
		expect(b.blocks.find((x) => x.kind === 'kv' && x.k === '2046 middle path')).toMatchObject({
			v: '£2,441,000 → £2,549,000'
		});
		expect(auds(b)).toHaveLength(1);
		expect(b.links).toBeUndefined();
	});

	it('says the Budget page’s line when See November’s budget is tapped; the door goes there', async () => {
		const r = rig();
		const msg = await feesSaved(r);
		await r.tap(cardOf(msg)?.id ?? '', 'way.pot');
		await r.tap(cardOf(agent(r.timeline).at(-1))?.id ?? '', 'go.budget');
		expect(member(r.timeline).at(-1)).toBe('See November’s budget');
		await r.tap('any', 'go.elsewhere');
		expect(member(r.timeline).at(-1)).toBe('See November’s budget');
	});

	it('ignores a way of the other gap, an unknown card, and a session with no household', async () => {
		const r = rig();
		const msg = await feesSaved(r);
		await r.tap(cardOf(msg)?.id ?? '', 'way.wedding-isa');
		await r.tap('nowhere', 'way.pot');
		expect(r.household?.rearrangements).toHaveLength(0);
		const bare = rig(null);
		await bare.say('Can we afford the wedding?');
		expect(agent(bare.timeline).at(-1)?.text).toBe('There’s no plan for a wedding in Arun’s plan yet.');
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
			'Undone. The school fees stay in the plan, and November’s planned surplus is £2,636 again.'
		);
		const b = plan(undone);
		expect(b).toMatchObject({
			over: 'Undone',
			title: 'No school fees pot',
			links: [{ action: 'ways.floor', label: 'See the three ways' }]
		});
		expect(auds(b)[0]?.t).toMatch(/^Audit · Undone · School fees pot, £690 a month from Nov 2026/);
		expect(b.blocks.find((x) => x.kind === 'flag')).toMatchObject({
			t: '▼ Under your £500 floor in 50 months, Jan 2029 to Feb 2035'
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

	it('the wedding leaves cash short; way 1 applied, then undone, as board S5 draws it', async () => {
		const h = new StubHousehold();
		seedEvening(h, 'pot');
		const r = rig(h);
		const turn = await r.say('£20,000 for my sister’s wedding in Mar 2027');
		expect(agent(r.timeline).at(-1)?.text).toBe('I’ll add that as a plan item. One thing first.');
		expect(plan(agent(r.timeline).at(-1))).toMatchObject({
			over: 'New plan item',
			title: 'Sister’s wedding',
			sub: '£20,000, once, in Mar 2027'
		});
		await r.chip(turn, 'paid:budget');
		const impact = plan(agent(r.timeline).at(-1));
		expect(impact).toMatchObject({
			over: 'Not saved yet',
			title: 'Sister’s wedding, £20,000 in Mar 2027',
			sub: 'Once, from the monthly budget, then cash'
		});
		const bars = impact.blocks.find((x) => x.kind === 'bars');
		expect(bars).toMatchObject({ variant: 'cash', span: 0.86, legend: { flag: 'Below zero' } });
		expect(bars?.kind === 'bars' && bars.flagged.filter(Boolean).length).toBe(9);
		expect(bars?.kind === 'bars' && bars.aria).toMatch(/£21,948 in January, £8,444 after the wedding in March/);
		expect(impact.blocks.find((x) => x.kind === 'flag')).toMatchObject({
			t: '▼ Cash goes £19,871 below zero in Jun 2027, when the extension is paid; back above zero in Mar 2028'
		});
		await r.tap(`${turn}.impact.0.card`, 'confirm');
		const saved = plan(agent(r.timeline).find((m) => m.id === `${turn}.impact.0`));
		expect(saved.sub).toBe('2046 middle path ▼ £35,000 · cash below zero Jun 2027 to Feb 2028');
		const offered = lastWays(r.timeline);
		expect(offered?.text).toBe(
			'Saved, with its audit row. It leaves cash £19,871 short in Jun 2027, when the extension is paid; code found three ways to cover it.'
		);
		expect(ways(offered)).toMatchObject({
			over: 'Cover the shortfall',
			sub: '£19,871 short in Jun 2027, when the extension is paid; back above zero in Mar 2028'
		});
		expect(ways(offered).more).toBeUndefined();
		expect(ways(offered).ways[0]?.effects.map((e) => e.t)).toEqual(['2046 · £2,840,000', 'Cash never below zero']);

		await r.tap(cardOf(offered)?.id ?? '', 'way.wedding-isa');
		const done = agent(r.timeline).at(-1);
		expect(done?.text).toBe('Done. Balanced (ISA) covers June’s shortfall; the Projection has run again.');
		expect(
			plan(done)
				.blocks.filter((x) => x.kind === 'kv')
				.map((x) => [x.k, x.v])
		).toEqual([
			['Cash in Jun 2027', '−£19,871 → £0'],
			['2046 middle path', '£2,862,000 → £2,840,000']
		]);
		await r.tap(cardOf(done)?.id ?? '', 'undo.wedding-isa');
		const undone = agent(r.timeline).at(-1);
		expect(undone?.text).toBe('Undone. The wedding stays in the plan, and cash is flagged again in Jun 2027.');
		expect(plan(undone)).toMatchObject({
			title: 'Balanced (ISA) no longer pays the shortfall',
			sub: 'The wedding stays in the plan; cash is flagged again',
			links: [{ action: 'ways.cash', label: 'See the three ways' }]
		});
		// the wedding stays, a one-off on the Plans view and the Net worth view
		const wedding = standingPlans(h).find((p) => p.id === 'wedding');
		expect(wedding).toMatchObject({ kind: 'one_off', name: 'Sister’s wedding', effect: 'Once · money out · Family' });
		expect(addedPlanItems(h).find((p) => p.id === 'wedding')).toMatchObject({ when: 'Once, Mar 2027' });
	});

	it('says the preview holds no run for a wedding not as the set has it', async () => {
		const r = rig();
		const turn = await r.say('£20,000 for my sister’s wedding in Mar 2027');
		await r.say('the monthly budget');
		expect(plan(agent(r.timeline).at(-1)).blocks.map((b) => b.kind)).toEqual(['foot']);
		await r.tap(`${turn}.impact.0.card`, 'confirm');
		expect(agent(r.timeline).at(-1)?.text).toBe('Saved, with its audit row.');
	});
});

describe('MA-263 AC4: a member who is not an admin asking sees the ways and saves nothing', () => {
	it('shows the wedding’s ways with a lock where Confirm would be (board S6)', async () => {
		const h = new StubHousehold({ me: 'asha' });
		seedEvening(h, 'wedding');
		const r = rig(h);
		await r.say('Can we afford the wedding?');
		const msg = agent(r.timeline).at(-1);
		expect(msg?.text).toBe(
			'It’s in Arun’s plan: £20,000 in Mar 2027. Cash goes £19,871 below zero in Jun 2027, when the extension is paid, and is back above zero in Mar 2028. These are the ways code found.'
		);
		const b = ways(msg);
		expect(b).toMatchObject({
			over: 'Ways code found',
			lock: 'Only Arun can apply a way. Nothing here is saved; ask him, or ask me what any of them does.',
			apply: false
		});
		expect(b.ways.map((w) => w.fold)).toEqual([false, false, false]);
		await r.tap(cardOf(msg)?.id ?? '', 'way.wedding-isa');
		expect(agent(r.timeline).at(-1)?.text).toBe('Nothing was saved. Only an admin applies a way.');
		expect(h.rearrangements.filter((x) => x.gap === 'cash')).toHaveLength(0);
	});

	it('shows the floor’s ways too, with no Confirm on the two more', async () => {
		const h = new StubHousehold({ me: 'asha' });
		h.addPlan({
			id: 'schooling',
			effect: 'new_flow',
			what: 'School fees',
			type: 'spend',
			ccy: 'GBP',
			amount: '4000',
			start: '2029-01',
			end: '2041-07',
			growth: '4.5',
			paidFrom: 'The monthly budget',
			words: 'x',
			by: 'arun',
			at: new Date(),
			asSet: true
		});
		const r = rig(h);
		await r.say('Can we afford the school fees?');
		expect(agent(r.timeline).at(-1)?.text).toMatch(/under the £500 floor in 50 months, £19,058 short/);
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
			'It’s in Arun’s plan, and nothing it leaves short shows in the preview’s stored run. Start a school fees pot this month is applied, so it is covered.'
		);
		await r.say('Can we afford the wedding?');
		expect(agent(r.timeline).at(-1)?.text).toBe('There’s no plan for a wedding in Arun’s plan yet.');
		await r.tap('ways.again', 'ways.cash');
		expect(agent(r.timeline).at(-1)?.text).toBe(
			'Nothing is short as the plans stand now, so there are no ways to show.'
		);
		await r.say('Can we afford a holiday?');
		expect(agent(r.timeline).at(-1)?.text).toBe(PREVIEW_REPLY);
	});

	it('refuses the wedding as a plan item to a member', async () => {
		const r = rig(new StubHousehold({ me: 'asha' }));
		await r.say('£20,000 for my sister’s wedding in Mar 2027');
		expect(plan(agent(r.timeline).at(-1)).title).toBe('Plans are Arun’s');
		expect(r.household?.plans).toHaveLength(0);
	});
});
