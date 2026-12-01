import { describe, expect, it } from 'vitest';
import type { StreamFrame } from '#lib/api/stream.ts';
import { isPlanCard, type PlanBlock, type PlanBody } from '#lib/cards/plan.ts';
import { categoryOf, changeKey, november, pay } from '#lib/stub/budget-plan.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { seedEvening } from '#lib/stub/ways.ts';
import { FakeTransport, PREVIEW_REPLY, type Clock } from './fake.ts';
import { applyFrame, emptyTimeline, type ChatMessage, type Timeline } from './timeline.ts';
import type { CardAction } from './transport.ts';

/** A clock that runs only when told, set to a minute of the Friday morning. */
function manual(start = '08:14'): Clock & { run(): void; set(hm: string): void } {
	let queue: { fn: () => void; live: boolean }[] = [];
	let now = new Date(`2026-11-06T${start}:00`);
	return {
		now: () => now,
		set(hm) {
			now = new Date(`2026-11-06T${hm}:00`);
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

function potHousehold(options: { me?: string } = {}) {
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

describe('MA-96 AC1: "plan £700 a month for groceries" (board 7)', () => {
	it('shows the change with November’s sums before → after, then keeps it on Confirm with its audit row', async () => {
		const r = rig();
		await r.say('plan £700 a month for groceries');
		expect(agentText(r.timeline).at(-1)).toBe('Groceries is £650 a month now. Here is the change.');
		const open = body(r.timeline);
		expect(open).toMatchObject({
			over: 'Not saved yet',
			title: 'Groceries, £700 a month',
			sub: 'From November, the open month. October is closed and keeps £650.',
			acts: ['confirm', 'edit', 'cancel']
		});
		expect(kv(open)).toEqual([
			'Plan, a month: £650 → £700',
			'November’s spending plan: £2,682 → £2,732',
			'November’s planned surplus: £1,946 → £1,896'
		]);
		expect(feet(open)).toEqual([
			'It still rises with UK prices, 2.5% a year. October’s groceries came to £702.',
			'The Budget forecast and the Projection run again when you confirm.'
		]);
		expect(categoryOf(r.household, 'Groceries')?.plan).toBe(650);
		const id = last(r.timeline)?.id ?? '';
		await r.tap(id, 'confirm');
		expect(categoryOf(r.household, 'Groceries')?.plan).toBe(700);
		expect(r.frames.some((f) => f.event === 'records.changed')).toBe(true);
		expect(r.timeline.messages.some((m) => m.role === 'member' && m.text === 'Confirm')).toBe(true);
		expect(agentText(r.timeline).at(-1)).toBe('Saved, with its audit row. The Budget forecast has run again with it.');
		const saved = body(r.timeline);
		expect(saved).toMatchObject({
			over: 'Budget changed',
			done: true,
			title: 'Groceries, £700 a month from November',
			sub: 'Still rising with UK prices, 2.5% a year · November’s planned surplus is now £1,896'
		});
		expect(saved.blocks).toEqual([
			{
				kind: 'aud',
				t: 'Audit · Budget plan changed · Groceries £650 → £700 a month from November · Arun · Fri 6 Nov 08:14 · in the chat',
				undo: 'b1'
			}
		]);
		expect(saved.tech?.lines).toContain('source_text: “plan £700 a month for groceries”');
		// The card it came from keeps no buttons, so it cannot be confirmed twice.
		expect(cards(r.timeline).find((c) => c.id === id)?.body).toMatchObject({ over: 'Confirmed', acts: [] });
		await r.tap(id, 'confirm');
		expect(r.household.budgetEdits).toHaveLength(1);
	});

	it('Undo takes it back, says so, and the saved card keeps its row without Undo (board 21)', async () => {
		const r = rig();
		await r.say('plan £700 a month for groceries');
		await r.tap(last(r.timeline)?.id ?? '', 'confirm');
		const savedId = last(r.timeline)?.id ?? '';
		r.clock.set('08:26');
		await r.tap(savedId, 'undo.b1');
		expect(categoryOf(r.household, 'Groceries')?.plan).toBe(650);
		expect(agentText(r.timeline).at(-1)).toBe(
			'Undone. Groceries is £650 a month again, and the Budget forecast has run again.'
		);
		const undone = body(r.timeline);
		expect(undone).toMatchObject({ over: 'Undone', title: 'Groceries, £650 a month again' });
		expect(kv(undone)).toEqual([
			'Plan, a month: £700 → £650',
			'November’s spending plan: £2,732 → £2,682',
			'November’s planned surplus: £1,896 → £1,946'
		]);
		expect(undone.blocks.at(-1)).toEqual({
			kind: 'aud',
			t: 'Audit · Undone · Groceries plan £700 → £650 a month from November · Arun · Fri 6 Nov 08:26 · in the chat'
		});
		expect(cards(r.timeline).find((c) => c.id === savedId)?.body.blocks[0]).not.toHaveProperty('undo');
		await r.tap(savedId, 'undo.b1');
		expect(agentText(r.timeline).at(-1)).toBe('Nothing to undo. Nothing standing to undo.');
	});

	it('Cancel saves nothing; Change asks for the amount again', async () => {
		const r = rig();
		await r.say('plan £500 a month for shopping.');
		const first = last(r.timeline)?.id ?? '';
		expect(body(r.timeline).sub).toBe('From November, the open month. October is closed and keeps £250.');
		await r.tap(first, 'cancel');
		expect(cards(r.timeline).find((c) => c.id === first)?.body).toMatchObject({
			over: 'Cancelled · nothing was saved',
			blocks: []
		});
		await r.say('plan £500 a month for shopping');
		await r.tap(last(r.timeline)?.id ?? '', 'edit');
		expect(agentText(r.timeline).at(-1)).toBe('Say it again with the new amount: “plan £… a month for shopping”.');
		expect(r.household.budgetEdits).toHaveLength(0);
	});
});

describe('MA-96 AC1: a new category and its inflation key, asked in chips (board 8)', () => {
	it('asks what it is called and what it rises with, then confirms it as the thirteenth category', async () => {
		const r = rig();
		const turn = await r.say("plan £60 a month for the kid's swimming lessons");
		expect(agentText(r.timeline).at(-1)).toBe(
			'No category covers that yet, so this would be a new one. Two things first.'
		);
		const q = body(r.timeline);
		expect(q).toMatchObject({
			over: 'New category',
			title: 'Swimming lessons, £60 a month',
			sub: 'From November. Take-home, as every amount is.'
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
			title: 'Kids’ activities'
		});
		const confirm = body(r.timeline);
		expect(confirm).toMatchObject({
			title: 'Kids’ activities, £60 a month',
			sub: 'A new category, from November. It rises with UK prices, 2.5% a year.'
		});
		expect(kv(confirm)).toEqual([
			'November’s spending plan: £2,682 → £2,742',
			'Categories: 12 → 13',
			'November’s planned surplus: £1,946 → £1,886'
		]);
		r.clock.set('08:17');
		await r.tap(last(r.timeline)?.id ?? '', 'confirm');
		expect(agentText(r.timeline).at(-1)).toBe('Saved, with its audit row. Budget has a thirteenth category.');
		expect(body(r.timeline)).toMatchObject({
			over: 'Added to the budget',
			title: 'Kids’ activities, £60 a month from November',
			sub: 'Rises with UK prices, 2.5% a year · November’s planned surplus is now £1,886'
		});
		expect(november(r.household).count).toBe(13);
		// Its Undo takes the category out again.
		await r.tap(last(r.timeline)?.id ?? '', 'undo.b1');
		expect(body(r.timeline)).toMatchObject({ title: 'Kids’ activities, taken out of the budget' });
		expect(kv(body(r.timeline))[0]).toBe('Categories: 13 → 12');
	});

	it('takes a name typed after "Another name", and a category with no key', async () => {
		const r = rig();
		const turn = await r.say('plan £30 a month for my gym');
		await r.chip(turn, 'name:another');
		expect(agentText(r.timeline).at(-1)).toBe('What should it be called? Type the name.');
		await r.say('“Fitness”');
		await r.chip(turn, 'key:none');
		expect(body(r.timeline).sub).toBe('A new category, from November. It stays as it is: nothing raises it.');
		await r.tap(last(r.timeline)?.id ?? '', 'confirm');
		expect(categoryOf(r.household, 'Fitness')).toMatchObject({ plan: 30, key: 'none' });
		expect(body(r.timeline).sub).toBe('It stays as it is · November’s planned surplus is now £1,916');
		// A chip on a finished card does nothing more.
		await r.chip(turn, 'key:UK');
		expect(categoryOf(r.household, 'Fitness')?.key).toBe('none');
	});

	it('guesses the key a category’s words point to', async () => {
		const r = rig();
		const keys = async (words: string) => {
			await r.say(words);
			return body(r.timeline).blocks.flatMap((b) => (b.kind === 'q' && b.id === 'key' ? b.chips.map((c) => c.id) : []));
		};
		expect(await keys('plan £40 a month for the dentist')).toEqual(['UK', 'UK health', 'none']);
		expect(await keys('plan £40 a month for gifts to Pune')).toEqual(['UK', 'India', 'none']);
		expect(await keys('plan £40 a month for tuition')).toEqual(['UK', 'UK school fees', 'none']);
		expect(await keys('plan £40 a month for flowers')).toEqual(['UK', 'none']);
	});
});

describe('MA-96 AC1: "my salary is now £4,600 a month" (board 9)', () => {
	it('starts with November’s pay, keeps the history, and moves the surplus to £2,046 after the morning', async () => {
		const r = rig();
		r.household.addPlan({
			id: 'salary_step',
			effect: 'change_flow',
			what: 'Arun’s salary',
			type: 'income',
			ccy: 'GBP',
			amount: '5500',
			start: '2028-09',
			growth: '4.8',
			words: 'my salary goes to £5,500 a month from Sep 2028',
			by: 'arun',
			at: new Date('2026-11-05T20:53:00'),
			asSet: true
		});
		for (const [words, hm] of [
			['plan £220 a month for eating out', '08:12'],
			['plan £700 a month for groceries', '08:14']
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
		expect(agentText(r.timeline).at(-1)).toBe(
			'October’s statement shows £4,350 came in on Wed 28 Oct, so the change starts with November’s pay.'
		);
		const open = body(r.timeline);
		expect(open.title).toBe('Arun’s salary, £4,600 a month');
		expect(kv(open)).toEqual([
			'Take-home, a month: £4,350 → £4,600',
			'November’s income: £7,560 → £7,810',
			'November’s planned surplus: £1,796 → £2,046'
		]);
		expect(feet(open)[0]).toBe('Your history keeps £4,350 to Oct 2026, and the step to £5,500 in Sep 2028 stays.');
		r.clock.set('08:21');
		await r.tap(last(r.timeline)?.id ?? '', 'confirm');
		expect(body(r.timeline)).toMatchObject({
			over: 'Income changed',
			title: 'Arun’s salary, £4,600 a month from November',
			sub: 'November’s planned surplus is now £2,046 · 26.2% of take-home'
		});
		expect(body(r.timeline).tech?.lines).toEqual(
			expect.arrayContaining([
				'history kept: 2025 to Oct 2026 £4,350',
				'plan item kept: set to £5,500 from Sep 2028',
				'Budget forecast and Projection run 08:17 → 08:21'
			])
		);
		expect(pay(r.household, 'arun')?.amount).toBe(4600);
		await r.tap(last(r.timeline)?.id ?? '', 'undo.b4');
		expect(kv(body(r.timeline))).toEqual([
			'Take-home, a month: £4,600 → £4,350',
			'November’s income: £7,810 → £7,560',
			'November’s planned surplus: £2,046 → £1,796'
		]);
	});
});

describe('MA-96 AC1: a member who is not an admin is refused, nothing saved (board 16)', () => {
	it('says whose income is, what Budget still shows, and what it can do instead', async () => {
		const r = rig(potHousehold({ me: 'asha' }));
		const turn = await r.say('my salary is now £3,200 a month');
		const refused = body(r.timeline);
		expect(refused).toMatchObject({
			over: 'Not saved',
			title: 'Income is Arun’s to change',
			sub: 'Your salary at £3,200 a month, your words'
		});
		expect(refused.blocks[0]).toEqual({
			kind: 'lock',
			t: 'Income is an admin’s to change; Arun is one. Nothing is saved, and Budget still shows your salary as £3,050 a month.'
		});
		expect(refused.links).toEqual([
			{ action: 'ask.tell', label: 'Tell Arun', primary: true },
			{ action: 'ask.whatif', label: 'Show it as a what-if' }
		]);
		await r.tap(`${turn}.refused`, 'ask.tell');
		expect(agentText(r.timeline).at(-1)).toBe(
			'This is a preview: Arun hears “my salary is now £3,200 a month” once MyPaisa is connected. Nothing is saved.'
		);
		expect(cards(r.timeline).find((c) => c.id === `${turn}.refused`)?.body.links).toBeUndefined();
		const plan = await r.say('plan £700 a month for groceries');
		expect(body(r.timeline)).toMatchObject({
			title: 'The budget is Arun’s to change',
			sub: 'Groceries, £700 a month, your words'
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
		await bare.send({ id: 'x', text: 'plan £700 a month for groceries' });
		expect(frames.length).toBe(1);
	});
});

describe('MA-96 AC1: the budget flows’ edges', () => {
	it('takes pounds said for a category planned in rupees at the day’s rate, in its own currency', async () => {
		const r = rig();
		await r.say('plan £300 a month for family support, india');
		expect(body(r.timeline).title).toBe('Family support, India, ₹33,750 a month');
		expect(kv(body(r.timeline))[0]).toBe('Plan, a month: ₹25,000 → ₹33,750');
		await r.tap(last(r.timeline)?.id ?? '', 'confirm');
		expect(categoryOf(r.household, 'Family support, India')).toMatchObject({ plan: 33750, gbp: 300 });
	});

	it('says why a Confirm is not saved when the budget moved under it, and takes the name its words gave', async () => {
		const r = rig();
		await r.say('plan £700 a month for groceries');
		const first = last(r.timeline)?.id ?? '';
		await r.say('plan £700 a month for groceries');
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

	it('plans a category the chat added, with no key and nothing in October, and its key may be tapped first', async () => {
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
		expect(open).toMatchObject({ title: 'Pilates, £40 a month', sub: 'From November, the open month.' });
		expect(kv(open)[0]).toBe('Plan, a month: £30 → £40');
		expect(feet(open)[0]).toBe('It still rises with nothing: it stays as it is.');
		expect(open.tech?.lines).toContain('inflation_key: none, unchanged · take-home');
		await r.tap(last(r.timeline)?.id ?? '', 'confirm');
		expect(categoryOf(r.household, 'Pilates')?.plan).toBe(40);
		expect(body(r.timeline).sub).toBe(
			'Still rising with nothing: it stays as it is · November’s planned surplus is now £1,906'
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
		await r.say('plan £5,000 a month for groceries');
		expect(kv(body(r.timeline))).toEqual([
			'Plan, a month: £650 → £5,000',
			'November’s spending plan: £2,682 → £7,032',
			'November’s planned surplus: £1,946 → −£2,404'
		]);
	});

	it('a salary’s Change saves nothing and asks for the salary again; with no step planned, none is kept', async () => {
		const r = rig();
		await r.say('my salary is now £4,600 a month');
		const open = body(r.timeline);
		expect(feet(open)[0]).toBe('Your history keeps £4,350 to Oct 2026.');
		expect(open.tech?.lines.some((l) => l.startsWith('plan item kept'))).toBe(false);
		await r.tap(last(r.timeline)?.id ?? '', 'edit');
		expect(agentText(r.timeline).at(-1)).toBe('Say it again with the new amount: “my salary is now £… a month”.');
		expect(pay(r.household, 'arun')?.amount).toBe(4350);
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
			t: 'Audit · Undone · Pilates plan £40 → £30 a month from November · Arun · Fri 6 Nov 08:14 · in the chat'
		});
		expect(r.household.budgetEdits.every((e) => e.undone)).toBe(true);
	});

	it('undoes an in-place change by its id, with its own audit row', async () => {
		const r = rig();
		const key = changeKey(r.household, 'Health', 'UK', 'in place', new Date('2026-11-06T08:25:00'));
		await r.tap('any', `undo.${key.id}`);
		expect(body(r.timeline)).toMatchObject({ over: 'Undone', title: 'As it was' });
		expect(categoryOf(r.household, 'Health')?.key).toBe('UK health');
	});
});
