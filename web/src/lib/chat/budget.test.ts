import { describe, expect, it } from 'vitest';
import type { StreamFrame } from '#lib/api/stream.ts';
import { isPlanCard, type PlanBlock, type PlanBody } from '#lib/cards/plan.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { BUDGET_DAY, categoryOf, changeKey, openMonth, pay } from '#lib/stub/budget-plan.ts';
import { dayLabel } from '#lib/stub/dates.ts';
import { PLANS, SCENES } from '#lib/stub/figures-v5.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { V5, adminOf, figuresWith, nonAdmins } from '#lib/stub/oracle.ts';
import { seedEvening } from '#lib/stub/ways.ts';
import { FakeTransport, PREVIEW_REPLY, type Clock } from './fake.ts';
import { applyFrame, emptyTimeline, type ChatMessage, type Timeline } from './timeline.ts';
import type { CardAction } from './transport.ts';

/** A clock that runs only when told, set to a minute of the budget's morning. */
function manual(start = '08:14'): Clock & { run(): void; set(hm: string): void } {
	let queue: { fn: () => void; live: boolean }[] = [];
	let now = new Date(`${BUDGET_DAY}T${start}:00`);
	return {
		now: () => now,
		set(hm) {
			now = new Date(`${BUDGET_DAY}T${hm}:00`);
		},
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

function rig(household = potHousehold()) {
	const clock = manual();
	const fake = new FakeTransport(clock, 1, 1, household);
	const frames: StreamFrame[] = [];
	let timeline: Timeline = emptyTimeline();
	fake.connect((f) => {
		frames.push(f);
		timeline = applyFrame(timeline, f, () => clock.now());
	});
	let n = 0;
	return {
		household,
		clock,
		frames,
		say: async (text: string) => {
			n += 1;
			await fake.send({ id: `m${String(n)}`, text });
			clock.run();
			return `m${String(n)}`;
		},
		chip: async (turn: string, chip: string) => {
			await fake.choose(turn, chip);
			clock.run();
		},
		tap: async (cardId: string, action: CardAction) => {
			await fake.tap(cardId, action);
			clock.run();
		},
		get timeline() {
			return timeline;
		}
	};
}

function potHousehold(options: ConstructorParameters<typeof StubHousehold>[0] = {}) {
	const h = new StubHousehold(options);
	seedEvening(h, 'pot');
	return h;
}

const cards = (t: Timeline) => t.messages.flatMap((m) => (m.cards ?? []).filter(isPlanCard));
const last = (t: Timeline) => cards(t).at(-1);
const body = (t: Timeline): PlanBody => {
	const card = last(t);
	if (!card) throw new Error('no card');
	return card.body;
};
const kv = (b: PlanBody) =>
	b.blocks.filter((x): x is Extract<PlanBlock, { kind: 'kv' }> => x.kind === 'kv').map((x) => `${x.k}: ${x.v}`);
const feet = (b: PlanBody) =>
	b.blocks.filter((x): x is Extract<PlanBlock, { kind: 'foot' }> => x.kind === 'foot').map((x) => x.t);
const agentText = (t: Timeline) => t.messages.filter((m: ChatMessage) => m.role === 'agent').map((m) => m.text);

/** An amount as the cards write it: "£4,250", "−£2,404". */
const gbp = (n: number) => `${n < 0 ? '−' : ''}${formatMoney(String(Math.abs(n)), 'GBP', { whole: true })}`;
const pct = (r: number) => `${String(Math.round(r * 1000) / 10)}%`;
const DAY = dayLabel(BUDGET_DAY);
const CLOSE = SCENES.budget_close;
const ADMIN = adminOf();
const MEMBER = nonAdmins().find((m) => (m.salary_net_month_gbp?.[BUDGET_DAY.slice(0, 4)] ?? 0) > 0);
const LIVING = V5.budget.living_costs.items;
const FOOD = LIVING.Food ?? 0;
const EATING = LIVING['Eating out'] ?? 0;
const TRAVEL = LIVING.Travel ?? 0;
const closed = (name: string) => CLOSE.plan.find((p) => p.category === name);
const POT = PLANS.forecast.R2.months_2026?.[0]?.to_pot ?? 0;
/** The open month's spending plan and planned surplus, the pot in it, as the close was planned (MA-380). */
const SPEND = CLOSE.spend_plan;
const SURPLUS = CLOSE.surplus_plan - POT;
const COUNT = CLOSE.plan.length;
const salary = (id: string) => V5.members.find((m) => m.id === id)?.salary_net_month_gbp?.[BUDGET_DAY.slice(0, 4)] ?? 0;

describe('MA-96 AC1: "plan £700 a month for food" (board 7)', () => {
	it('shows the change with the open month’s sums before → after, then keeps it on Confirm with its audit row', async () => {
		const r = rig();
		await r.say('plan £700 a month for food');
		expect(agentText(r.timeline).at(-1)).toBe(`Food is ${gbp(FOOD)} a month now. Here is the change.`);
		const open = body(r.timeline);
		expect(open).toMatchObject({
			over: 'Not saved yet',
			title: 'Food, £700 a month',
			sub: `From December, the open month. November is closed and keeps ${gbp(closed('Food')?.plan ?? 0)}.`,
			acts: ['confirm', 'edit', 'cancel']
		});
		expect(kv(open)).toEqual([
			`Plan, a month: ${gbp(FOOD)} → £700`,
			`December’s spending plan: ${gbp(SPEND)} → ${gbp(SPEND - FOOD + 700)}`,
			`December’s planned surplus: ${gbp(SURPLUS)} → ${gbp(SURPLUS + FOOD - 700)}`
		]);
		expect(feet(open)).toEqual([
			`It still rises with UK prices, 2.5% a year. November’s food came to ${gbp(closed('Food')?.actual ?? 0)}.`,
			'The Budget forecast and the Projection run again when you confirm.'
		]);
		expect(categoryOf(r.household, 'Food')?.plan).toBe(FOOD);
		const id = last(r.timeline)?.id ?? '';
		await r.tap(id, 'confirm');
		expect(categoryOf(r.household, 'Food')?.plan).toBe(700);
		expect(r.frames.some((f) => f.event === 'records.changed')).toBe(true);
		expect(r.timeline.messages.some((m) => m.role === 'member' && m.text === 'Confirm')).toBe(true);
		expect(agentText(r.timeline).at(-1)).toBe('Saved, with its audit row. The Budget forecast has run again with it.');
		const saved = body(r.timeline);
		expect(saved).toMatchObject({
			over: 'Budget changed',
			done: true,
			title: 'Food, £700 a month from December',
			sub: `Still rising with UK prices, 2.5% a year · December’s planned surplus is now ${gbp(SURPLUS + FOOD - 700)}`
		});
		expect(saved.blocks).toEqual([
			{
				kind: 'aud',
				t: `Audit · Budget plan changed · Food ${gbp(FOOD)} → £700 a month from December · ${ADMIN.name} · ${DAY} 08:14 · in the chat`,
				undo: 'b1'
			}
		]);
		expect(saved.tech?.lines).toContain('source_text: “plan £700 a month for food”');
		expect(saved.tech?.lines).toContain(`amount: ${gbp(FOOD)} → £700 a month · from Dec 2026`);
		// The card it came from keeps no buttons, so it cannot be confirmed twice.
		expect(cards(r.timeline).find((c) => c.id === id)?.body).toMatchObject({ over: 'Confirmed', acts: [] });
		await r.tap(id, 'confirm');
		expect(r.household.budgetEdits).toHaveLength(1);
	});

	it('Undo takes it back, says so, and the saved card keeps its row without Undo (board 21)', async () => {
		const r = rig();
		await r.say('plan £700 a month for food');
		await r.tap(last(r.timeline)?.id ?? '', 'confirm');
		const savedId = last(r.timeline)?.id ?? '';
		r.clock.set('08:26');
		await r.tap(savedId, 'undo.b1');
		expect(categoryOf(r.household, 'Food')?.plan).toBe(FOOD);
		expect(agentText(r.timeline).at(-1)).toBe(
			`Undone. Food is ${gbp(FOOD)} a month again, and the Budget forecast has run again.`
		);
		const undone = body(r.timeline);
		expect(undone).toMatchObject({ over: 'Undone', title: `Food, ${gbp(FOOD)} a month again` });
		expect(kv(undone)).toEqual([
			`Plan, a month: £700 → ${gbp(FOOD)}`,
			`December’s spending plan: ${gbp(SPEND - FOOD + 700)} → ${gbp(SPEND)}`,
			`December’s planned surplus: ${gbp(SURPLUS + FOOD - 700)} → ${gbp(SURPLUS)}`
		]);
		expect(undone.blocks.at(-1)).toEqual({
			kind: 'aud',
			t: `Audit · Undone · Food plan £700 → ${gbp(FOOD)} a month from December · ${ADMIN.name} · ${DAY} 08:26 · in the chat`
		});
		expect(cards(r.timeline).find((c) => c.id === savedId)?.body.blocks[0]).not.toHaveProperty('undo');
		await r.tap(savedId, 'undo.b1');
		expect(agentText(r.timeline).at(-1)).toBe('Nothing to undo. Nothing standing to undo.');
	});

	it('Cancel saves nothing; Change asks for the amount again', async () => {
		const r = rig();
		await r.say('plan £500 a month for travel.');
		const first = last(r.timeline)?.id ?? '';
		expect(body(r.timeline).sub).toBe(
			`From December, the open month. November is closed and keeps ${gbp(closed('Travel')?.plan ?? TRAVEL)}.`
		);
		await r.tap(first, 'cancel');
		expect(cards(r.timeline).find((c) => c.id === first)?.body).toMatchObject({
			over: 'Cancelled · nothing was saved',
			blocks: []
		});
		await r.say('plan £500 a month for travel');
		await r.tap(last(r.timeline)?.id ?? '', 'edit');
		expect(agentText(r.timeline).at(-1)).toBe('Say it again with the new amount: “plan £… a month for travel”.');
		expect(r.household.budgetEdits).toHaveLength(0);
	});
});

describe('MA-96 AC1: a new category and its inflation key, asked in chips (board 8)', () => {
	it('asks what it is called and what it rises with, then confirms it as one more category', async () => {
		const r = rig();
		const turn = await r.say("plan £60 a month for the kid's swimming lessons");
		expect(agentText(r.timeline).at(-1)).toBe(
			'No category covers that yet, so this would be a new one. Two things first.'
		);
		const q = body(r.timeline);
		expect(q).toMatchObject({
			over: 'New category',
			title: 'Swimming lessons, £60 a month',
			sub: 'From December. Take-home, as every amount is.'
		});
		const chips = q.blocks
			.filter((b): b is Extract<PlanBlock, { kind: 'q' }> => b.kind === 'q')
			.map((b) => b.chips.map((c) => c.label));
		expect(chips).toEqual([
			['Kids’ activities', 'Swimming lessons', 'Another name'],
			['UK 2.5% a year', 'UK school fees 4.5% a year', 'Nothing: it stays as it is']
		]);
		await r.chip(turn, 'name:kids');
		expect(cards(r.timeline).find((c) => c.id === `${turn}.questions`)?.body.blocks[0]).toMatchObject({
			chosen: 'kids'
		});
		await r.chip(turn, 'key:UK');
		expect(cards(r.timeline).find((c) => c.id === `${turn}.questions`)?.body).toMatchObject({
			over: 'Answered',
			title: 'Kids’ activities',
			sub: '£60 a month from December'
		});
		const confirm = body(r.timeline);
		expect(confirm).toMatchObject({
			title: 'Kids’ activities, £60 a month',
			sub: 'A new category, from December. It rises with UK prices, 2.5% a year.'
		});
		expect(kv(confirm)).toEqual([
			`December’s spending plan: ${gbp(SPEND)} → ${gbp(SPEND + 60)}`,
			`Categories: ${String(COUNT)} → ${String(COUNT + 1)}`,
			`December’s planned surplus: ${gbp(SURPLUS)} → ${gbp(SURPLUS - 60)}`
		]);
		r.clock.set('08:17');
		await r.tap(last(r.timeline)?.id ?? '', 'confirm');
		expect(COUNT + 1).toBe(10);
		expect(agentText(r.timeline).at(-1)).toBe('Saved, with its audit row. Budget has a tenth category.');
		expect(body(r.timeline)).toMatchObject({
			over: 'Added to the budget',
			title: 'Kids’ activities, £60 a month from December',
			sub: `Rises with UK prices, 2.5% a year · December’s planned surplus is now ${gbp(SURPLUS - 60)}`
		});
		expect(openMonth(r.household).count).toBe(COUNT + 1);
		// Its Undo takes the category out again.
		await r.tap(last(r.timeline)?.id ?? '', 'undo.b1');
		expect(body(r.timeline)).toMatchObject({
			title: 'Kids’ activities, taken out of the budget',
			sub: 'From December. It was never in November.'
		});
		expect(kv(body(r.timeline))[0]).toBe(`Categories: ${String(COUNT + 1)} → ${String(COUNT)}`);
	});

	it('MA-37 AC3: the name’s ask leaves the words typed for a newer draft to it, and takes the name once it is the newest (R2-f1)', async () => {
		const r = rig();
		const turn = await r.say('plan £30 a month for my gym');
		await r.chip(turn, 'name:another');
		const monzo = await r.say('£5,000 in Monzo savings');
		const draft = () => r.timeline.messages.find((m) => m.id === monzo && m.role === 'agent')?.cards?.[0];
		expect(draft()?.body).toMatchObject({ question: { key: 'whose' } });
		await r.say('Joint');
		expect(draft()?.body).toMatchObject({ question: { key: 'shares' } });
		await r.tap(`${monzo}.draft`, 'cancel');
		await r.say('“Fitness”');
		await r.chip(turn, 'key:none');
		await r.tap(last(r.timeline)?.id ?? '', 'confirm');
		expect(categoryOf(r.household, 'Fitness')).toMatchObject({ plan: 30, key: 'none' });
		expect(categoryOf(r.household, 'Joint')).toBeUndefined();
	});

	it('takes a name typed after "Another name", and a category with no key', async () => {
		const r = rig();
		const turn = await r.say('plan £30 a month for my gym');
		await r.chip(turn, 'name:another');
		expect(agentText(r.timeline).at(-1)).toBe('What should it be called? Type the name.');
		await r.say('“Fitness”');
		await r.chip(turn, 'key:none');
		expect(body(r.timeline).sub).toBe('A new category, from December. It stays as it is: nothing raises it.');
		await r.tap(last(r.timeline)?.id ?? '', 'confirm');
		expect(categoryOf(r.household, 'Fitness')).toMatchObject({ plan: 30, key: 'none' });
		expect(body(r.timeline).sub).toBe(`It stays as it is · December’s planned surplus is now ${gbp(SURPLUS - 30)}`);
		// A chip on a finished card does nothing more.
		await r.chip(turn, 'key:UK');
		expect(categoryOf(r.household, 'Fitness')?.key).toBe('none');
	});

	it('guesses the key a category’s words point to, among the household’s keys', async () => {
		const r = rig();
		const keys = async (words: string) => {
			await r.say(words);
			return body(r.timeline).blocks.flatMap((b) => (b.kind === 'q' && b.id === 'key' ? b.chips.map((c) => c.id) : []));
		};
		// household-v5 keeps no health key, so a health category is offered the UK's.
		expect(Object.keys(PLANS.settings.inflation_keys)).not.toContain('UK health');
		expect(await keys('plan £40 a month for the dentist')).toEqual(['UK', 'none']);
		expect(await keys('plan £40 a month for gifts to Pune')).toEqual(['UK', 'India', 'none']);
		expect(await keys('plan £40 a month for tuition')).toEqual(['UK', 'UK school fees', 'none']);
		expect(await keys('plan £40 a month for flowers')).toEqual(['UK', 'none']);
	});
});

describe('MA-96 AC1: "my salary is now £4,600 a month" (board 9)', () => {
	it('starts with the open month’s pay, keeps the history, and moves the surplus after the morning', async () => {
		const r = rig();
		r.household.addPlan({
			id: 'salary_step',
			effect: 'change_flow',
			what: `${ADMIN.name}’s salary`,
			type: 'income',
			ccy: 'GBP',
			amount: '5500',
			start: '2028-09',
			growth: '4.8',
			words: 'my salary goes to £5,500 a month from Sep 2028',
			by: ADMIN.id,
			at: new Date(`${BUDGET_DAY}T07:53:00`),
			asSet: true
		});
		for (const [words, hm] of [
			['plan £220 a month for eating out', '08:12'],
			['plan £700 a month for food', '08:14']
		] as const) {
			r.clock.set(hm);
			await r.say(words);
			await r.tap(last(r.timeline)?.id ?? '', 'confirm');
		}
		const turn = await r.say("plan £60 a month for the kid's swimming lessons");
		await r.chip(turn, 'name:kids');
		await r.chip(turn, 'key:UK');
		r.clock.set('08:17');
		await r.tap(last(r.timeline)?.id ?? '', 'confirm');
		r.clock.set('08:20');
		await r.say('my salary is now £4,600 a month');
		const was = salary(ADMIN.id);
		const seen = CLOSE.current_statement.recognised.find((x) => x.what === `Salary · ${ADMIN.name}`);
		expect(agentText(r.timeline).at(-1)).toBe(
			`November’s statement shows ${gbp(seen?.amount_gbp ?? 0)} came in on ${dayLabel(seen?.date ?? '')}, so the change starts with December’s pay.`
		);
		const morning = SURPLUS - (220 - EATING) - (700 - FOOD) - 60;
		const open = body(r.timeline);
		expect(open.title).toBe(`${ADMIN.name}’s salary, £4,600 a month`);
		expect(kv(open)).toEqual([
			`Take-home, a month: ${gbp(was)} → £4,600`,
			`December’s income: ${gbp(CLOSE.income_gbp)} → ${gbp(CLOSE.income_gbp - was + 4600)}`,
			`December’s planned surplus: ${gbp(morning)} → ${gbp(morning - was + 4600)}`
		]);
		expect(feet(open)[0]).toBe(`Your history keeps ${gbp(was)} to Nov 2026, and the step to £5,500 in Sep 2028 stays.`);
		r.clock.set('08:21');
		await r.tap(last(r.timeline)?.id ?? '', 'confirm');
		const income = CLOSE.income_gbp - was + 4600;
		expect(body(r.timeline)).toMatchObject({
			over: 'Income changed',
			title: `${ADMIN.name}’s salary, £4,600 a month from December`,
			sub: `December’s planned surplus is now ${gbp(morning - was + 4600)} · ${pct((morning - was + 4600) / income)} of take-home`
		});
		expect(body(r.timeline).tech?.lines).toEqual(
			expect.arrayContaining([
				`history kept: ${BUDGET_DAY.slice(0, 4)} to Nov 2026 ${gbp(was)}`,
				'plan item kept: set to £5,500 from Sep 2028',
				'Budget forecast and Projection run 08:17 → 08:21'
			])
		);
		expect(pay(r.household, ADMIN.id)?.amount).toBe(4600);
		await r.tap(last(r.timeline)?.id ?? '', 'undo.b4');
		expect(kv(body(r.timeline))).toEqual([
			`Take-home, a month: £4,600 → ${gbp(was)}`,
			`December’s income: ${gbp(income)} → ${gbp(CLOSE.income_gbp)}`,
			`December’s planned surplus: ${gbp(morning - was + 4600)} → ${gbp(morning)}`
		]);
	});
});

describe('MA-96 AC1: a member who is not an admin is refused, nothing saved (board 16)', () => {
	it('says whose income is, what Budget still shows, and what it can do instead', async () => {
		const r = rig(potHousehold({ me: MEMBER?.id ?? '' }));
		const turn = await r.say('my salary is now £3,200 a month');
		const refused = body(r.timeline);
		expect(refused).toMatchObject({
			over: 'Not saved',
			title: `Income is ${ADMIN.name}’s to change`,
			sub: 'Your salary at £3,200 a month, your words'
		});
		expect(refused.blocks[0]).toEqual({
			kind: 'lock',
			t: `Income is an admin’s to change; ${ADMIN.name} is one. Nothing is saved, and Budget still shows your salary as ${gbp(salary(MEMBER?.id ?? ''))} a month.`
		});
		expect(refused.links).toEqual([
			{ action: 'ask.tell', label: `Tell ${ADMIN.name}`, primary: true },
			{ action: 'ask.whatif', label: 'Show it as a what-if' }
		]);
		await r.tap(`${turn}.refused`, 'ask.tell');
		expect(agentText(r.timeline).at(-1)).toBe(
			`This is a preview: ${ADMIN.name} hears “my salary is now £3,200 a month” once MyPaisa is connected. Nothing is saved.`
		);
		expect(cards(r.timeline).find((c) => c.id === `${turn}.refused`)?.body.links).toBeUndefined();
		const plan = await r.say('plan £700 a month for food');
		expect(body(r.timeline)).toMatchObject({
			title: `The budget is ${ADMIN.name}’s to change`,
			sub: 'Food, £700 a month, your words'
		});
		await r.tap(`${plan}.refused`, 'ask.whatif');
		expect(agentText(r.timeline).at(-1)).toBe(
			'This is a preview: a what-if runs once MyPaisa is connected. Nothing in the budget moves.'
		);
		await r.tap('no-such-card', 'ask.tell');
		expect(r.household.budgetEdits).toHaveLength(0);
	});

	it('leaves anything else to the rest of the chat, and says nothing with no household', async () => {
		const r = rig();
		await r.say('what is the weather');
		expect(agentText(r.timeline).at(-1)).toBe(PREVIEW_REPLY);
		const bare = new FakeTransport(manual(), 1, 1);
		const frames: StreamFrame[] = [];
		bare.connect((f) => frames.push(f));
		await bare.send({ id: 'x', text: 'plan £700 a month for food' });
		expect(frames.length).toBe(1);
	});
});

describe('MA-96 AC1: the budget flows’ edges', () => {
	it('takes pounds said for a category planned in rupees at the day’s rate, in its own currency', async () => {
		// household-v5 plans nothing in rupees: plant one rupee line in the open month to show it keeps its currency.
		const set = figuresWith((raw) => {
			const month = raw.budget.months[0];
			if (!month) throw new Error('The set has no budget month.');
			month.lines = [
				...month.lines,
				{
					id: 'line_inr',
					month: month.month,
					member_id: ADMIN.id,
					label: 'Money sent to India',
					category: 'Family support, India',
					flow: 'spend',
					ccy: 'INR',
					amount: 25000
				}
			];
		});
		const r = rig(potHousehold({ figures: set }));
		const rupees = Math.round(300 * V5.fx.rates.GBPINR);
		const inr = (n: number) => formatMoney(String(n), 'INR', { whole: true });
		await r.say('plan £300 a month for family support, india');
		expect(body(r.timeline).title).toBe(`Family support, India, ${inr(rupees)} a month`);
		expect(kv(body(r.timeline))[0]).toBe(`Plan, a month: ${inr(25000)} → ${inr(rupees)}`);
		await r.tap(last(r.timeline)?.id ?? '', 'confirm');
		expect(categoryOf(r.household, 'Family support, India')).toMatchObject({ plan: rupees, gbp: 300, ccy: 'INR' });
	});

	it('says why a Confirm is not saved when the budget moved under it, and takes the name its words gave', async () => {
		const r = rig();
		await r.say('plan £700 a month for food');
		const first = last(r.timeline)?.id ?? '';
		await r.say('plan £700 a month for food');
		await r.tap(last(r.timeline)?.id ?? '', 'confirm');
		await r.tap(first, 'confirm');
		expect(cards(r.timeline).find((c) => c.id === first)?.body.over).toBe('Not saved · That is its plan already.');
		const turn = await r.say('plan £20 a month for chess club');
		expect(body(r.timeline).blocks[0]).toMatchObject({
			chips: [{ id: 'said', label: 'Chess club' }, { id: 'another' }]
		});
		await r.chip(turn, 'name:said');
		await r.chip(turn, 'key:nope');
		await r.tap(last(r.timeline)?.id ?? '', 'confirm');
		expect(cards(r.timeline).at(-1)?.body.over).toBe('Not saved · There is no such key.');
	});

	it('plans a category the chat added, with no key and nothing in the closed month, and its key may be tapped first', async () => {
		const r = rig();
		const turn = await r.say('plan £30 a month for pilates');
		await r.chip(turn, 'key:none');
		// The key is kept on the questions card while the name is still to come; no Confirm card yet.
		const q = cards(r.timeline).find((c) => c.id === `${turn}.questions`)?.body;
		expect(q?.over).toBe('New category');
		expect(q?.blocks[0]).not.toHaveProperty('chosen');
		expect(q?.blocks[1]).toMatchObject({ id: 'key', chosen: 'none' });
		expect(cards(r.timeline).some((c) => c.id === `${turn}.confirm.card`)).toBe(false);
		await r.chip(turn, 'name:said');
		await r.tap(last(r.timeline)?.id ?? '', 'confirm');
		expect(categoryOf(r.household, 'Pilates')).toMatchObject({ plan: 30, key: 'none' });

		await r.say('plan £40 a month for pilates');
		const open = body(r.timeline);
		expect(open).toMatchObject({ title: 'Pilates, £40 a month', sub: 'From December, the open month.' });
		expect(kv(open)[0]).toBe('Plan, a month: £30 → £40');
		expect(feet(open)[0]).toBe('It still rises with nothing: it stays as it is.');
		expect(open.tech?.lines).toContain('inflation_key: none, unchanged · take-home');
		await r.tap(last(r.timeline)?.id ?? '', 'confirm');
		expect(categoryOf(r.household, 'Pilates')?.plan).toBe(40);
		expect(body(r.timeline).sub).toBe(
			`Still rising with nothing: it stays as it is · December’s planned surplus is now ${gbp(SURPLUS - 40)}`
		);
	});

	it('ignores a chip that is neither a name nor a key, and asks again', async () => {
		const r = rig();
		const turn = await r.say('plan £25 a month for flowers');
		await r.chip(turn, 'colour:red');
		const q = cards(r.timeline).find((c) => c.id === `${turn}.questions`)?.body;
		expect(q).toMatchObject({ over: 'New category', title: 'Flowers, £25 a month' });
		expect(q?.blocks.some((b) => 'chosen' in b)).toBe(false);
		expect(r.household.budgetEdits).toHaveLength(0);
	});

	it('shows a surplus that goes below nothing with its minus sign', async () => {
		const r = rig();
		const big = SURPLUS + FOOD + 1000;
		await r.say(`plan ${gbp(big)} a month for food`);
		expect(kv(body(r.timeline))).toEqual([
			`Plan, a month: ${gbp(FOOD)} → ${gbp(big)}`,
			`December’s spending plan: ${gbp(SPEND)} → ${gbp(SPEND - FOOD + big)}`,
			`December’s planned surplus: ${gbp(SURPLUS)} → −£1,000`
		]);
	});

	it('a salary’s Change saves nothing and asks for the salary again; with no step planned, none is kept', async () => {
		const r = rig();
		await r.say('my salary is now £4,600 a month');
		const open = body(r.timeline);
		expect(feet(open)[0]).toBe(`Your history keeps ${gbp(salary(ADMIN.id))} to Nov 2026.`);
		expect(open.tech?.lines.some((l) => l.startsWith('plan item kept'))).toBe(false);
		await r.tap(last(r.timeline)?.id ?? '', 'edit');
		expect(agentText(r.timeline).at(-1)).toBe('Say it again with the new amount: “my salary is now £… a month”.');
		expect(pay(r.household, ADMIN.id)?.amount).toBe(salary(ADMIN.id));
		expect(r.household.budgetEdits).toHaveLength(0);
	});

	it('undoes a plan change after the category it changed was taken out', async () => {
		const r = rig();
		const turn = await r.say('plan £30 a month for pilates');
		await r.chip(turn, 'name:said');
		await r.chip(turn, 'key:UK');
		await r.tap(last(r.timeline)?.id ?? '', 'confirm');
		await r.say('plan £40 a month for pilates');
		await r.tap(last(r.timeline)?.id ?? '', 'confirm');
		await r.tap('any', 'undo.b1');
		expect(categoryOf(r.household, 'Pilates')).toBeUndefined();
		await r.tap('any', 'undo.b2');
		expect(agentText(r.timeline).at(-1)).toBe(
			'Undone. Pilates is £30 a month again, and the Budget forecast has run again.'
		);
		expect(body(r.timeline)).toMatchObject({ over: 'Undone', title: 'Pilates, £30 a month again' });
		expect(body(r.timeline).blocks.at(-1)).toEqual({
			kind: 'aud',
			t: `Audit · Undone · Pilates plan £40 → £30 a month from December · ${ADMIN.name} · ${DAY} 08:14 · in the chat`
		});
		expect(r.household.budgetEdits.every((e) => e.undone)).toBe(true);
	});

	it('undoes an in-place change by its id, with its own audit row', async () => {
		const r = rig();
		const key = changeKey(r.household, 'Food', 'India', 'in place', new Date(`${BUDGET_DAY}T08:25:00`));
		await r.tap('any', `undo.${key.id}`);
		expect(body(r.timeline)).toMatchObject({ over: 'Undone', title: 'As it was', sub: 'From December.' });
		expect(categoryOf(r.household, 'Food')?.key).toBe('UK');
	});
});
