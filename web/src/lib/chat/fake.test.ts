import { describe, expect, it } from 'vitest';
import type { StreamFrame } from '#lib/api/stream.ts';
import { isFigureCard } from '#lib/cards/kinds.ts';
import { convert } from '#lib/formatting/fx.ts';
import { CURRENCIES, formatMoney } from '#lib/formatting/money.ts';
import { dayLabel, shortDay } from '#lib/stub/dates.ts';
import { inDisplay } from '#lib/stub/display.ts';
import { SCENES } from '#lib/stub/figures-v5.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { MEMBERS, V5, adminOf, assetOf, expectAt, figuresWith, nameOf, scenesWith } from '#lib/stub/oracle.ts';
import { buildOverview } from '#lib/stub/overview.ts';
import { HOUSEHOLD } from '#lib/stub/sums.ts';
import {
	DONE_REPLY,
	FakeTransport,
	PREVIEW_REPLY,
	WHOSE_ASK,
	dueReply,
	isDueAsk,
	isLiquidAsk,
	isNetWorthAsk,
	liquidReply,
	realClock,
	type Clock
} from './fake.ts';
import { applyFrame, emptyTimeline, type Timeline } from './timeline.ts';

/** A clock that runs only when told. */
function manual(): Clock & { run(): void } {
	let queue: { fn: () => void; live: boolean }[] = [];
	return {
		now: () => new Date('2026-12-02T09:40:00Z'),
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

/** The set's admin, and Joint: the owners of the household's shared home. */
const ADMIN = adminOf();
const JOINT = assetOf('home').owners.map(([id]) => nameOf(id));

function rig(household?: StubHousehold) {
	const clock = manual();
	const fake = new FakeTransport(clock, 1, 1, household);
	const frames: StreamFrame[] = [];
	let timeline: Timeline = emptyTimeline();
	const stop = fake.connect((f) => {
		frames.push(f);
		timeline = applyFrame(timeline, f, () => clock.now());
	});
	return {
		clock,
		fake,
		frames,
		stop,
		get timeline() {
			return timeline;
		}
	};
}

describe('the fake transport', () => {
	it('refuses a message while not connected', async () => {
		await expect(new FakeTransport().send({ id: 'a', text: 'hi' })).rejects.toThrow('not connected');
	});

	it('walks the first record of board 2b: one question, the card, Confirm, Saved', async () => {
		const r = rig();
		await r.fake.send({ id: 'm1', text: '£5,000 in Monzo savings' });
		r.clock.run();
		expect(r.timeline.messages.at(-1)).toMatchObject({
			role: 'agent',
			text: WHOSE_ASK,
			chips: [...MEMBERS.map((m) => ({ id: m.id, label: m.name })), { id: 'joint', label: 'Joint' }]
		});
		await r.fake.choose('m1', ADMIN.id);
		r.clock.run();
		const card = r.timeline.messages.at(-1)?.cards?.[0];
		expect(card?.body).toMatchObject({
			state: 'open',
			rows: [{ value: `${ADMIN.name}, all of it` }, { value: '£5,000, from your message' }, {}, {}]
		});
		await r.fake.tap(card?.id ?? '', 'confirm');
		r.clock.run();
		expect(r.timeline.messages.find((m) => m.cards)?.cards?.[0]?.body).toMatchObject({
			state: 'saved',
			rows: [{}, { value: '£5,000' }]
		});
		expect(r.timeline.messages.at(-1)?.text).toBe(DONE_REPLY);
		expect(r.timeline.messages.find((m) => m.chips)?.chosen).toBe(ADMIN.id);
	});

	it('keeps the confirmed record in the stub household and tells every open door, once the card is saved', async () => {
		const clock = manual();
		const household = new StubHousehold();
		const fake = new FakeTransport(clock, 1, 1, household);
		const events: string[] = [];
		fake.connect((f) => events.push(f.event));
		await fake.send({ id: 'm1', text: '£5,000 in Monzo savings' });
		clock.run();
		await fake.choose('m1', 'joint');
		clock.run();
		// MA-197: with the household the draft card registers it (board 1a), and Joint asks the shares next.
		await fake.choose('m1', 'half');
		clock.run();
		const before = household.assets.length;
		expect(household.assets).toHaveLength(before);
		await fake.tap('m1.draft', 'confirm');
		expect(household.assets).toHaveLength(before + 1);
		// MA-40 (doffer): then the reply a confirmed change gets, which offers What changed
		expect(events.slice(-3)).toEqual(['card', 'records.changed', 'message']);
		expect(household.assets.at(-1)).toMatchObject({
			id: SCENES.first_record.record.id,
			value: 5000,
			owners: assetOf('home').owners
		});
		expect(household.lastChange).toMatchObject({ recordId: 'monzo_savings', how: 'added in the chat' });
		expect(household.lastChange?.at).toEqual(clock.now());
	});

	it('reopens whose on Edit, and leaves nothing saved on Cancel', async () => {
		const r = rig();
		await r.fake.send({ id: 'm1', text: '£1,250.50 in monzo savings' });
		r.clock.run();
		await r.fake.choose('m1', 'joint');
		r.clock.run();
		const cardId = r.timeline.messages.at(-1)?.cards?.[0]?.id ?? '';
		expect(r.timeline.messages.at(-1)?.cards?.[0]?.body).toMatchObject({
			rows: [{ value: `${JOINT.join(' and ')}, half each` }, { value: '£1,250.50, from your message' }, {}, {}]
		});
		await r.fake.tap(cardId, 'edit');
		expect(r.timeline.messages.at(-1)?.chips).toHaveLength(MEMBERS.length + 1);
		expect(r.timeline.messages.at(-1)).toMatchObject({ text: WHOSE_ASK });
		await r.fake.tap(cardId, 'cancel');
		expect(r.timeline.messages.find((m) => m.cards)?.cards?.[0]?.body).toMatchObject({
			state: 'cancelled',
			over: 'New savings account · not saved'
		});
	});

	it('ignores a choice or a tap it has no draft for', async () => {
		const r = rig();
		await r.fake.choose('nope', ADMIN.id);
		await r.fake.send({ id: 'm1', text: '£5 in Monzo savings' });
		r.clock.run();
		await r.fake.choose('m1', 'nobody');
		await r.fake.tap('nope', 'confirm');
		expect(r.timeline.messages.map((m) => m.role)).toEqual(['member', 'agent']);
	});

	it('streams words, then the finished reply with the engine figure', async () => {
		const r = rig();
		await r.fake.send({ id: 'q', text: 'What can we get at quickly now?' });
		r.clock.run();
		expect(r.frames.filter((f) => f.event === 'delta').length).toBeGreaterThan(10);
		const reply = r.timeline.messages.at(-1);
		expect(reply).toMatchObject({ text: liquidReply(new StubHousehold()), phase: 'done' });
		expect(reply?.cards?.[0]?.body).toMatchObject({
			value: { amount: String(expectAt('start').liquid_gbp), currency: 'GBP' }
		});
		expect(reply?.cards?.[0]?.body).not.toHaveProperty('was');
	});

	it('answers net worth and what is due, each with its source', async () => {
		const r = rig();
		await r.fake.send({ id: 'n', text: "What's our net worth?" });
		await r.fake.send({ id: 'd', text: "What's due this week?" });
		r.clock.run();
		const agent = r.timeline.messages.filter((m) => m.role === 'agent');
		expect(agent[0]?.cards?.[0]?.body).toMatchObject({ value: { amount: String(expectAt('start').net_gbp) } });
		expect(agent[0]?.cards?.[0]?.fallback).toBe(
			`Net worth, household: ${formatMoney(String(expectAt('start').net_gbp), 'GBP', { whole: true })}.`
		);
		expect(agent[1]?.meta).toBe('From the registry: what is due');
		expect(agent[1]?.text).toBe(dueReply(new StubHousehold()));
	});

	it('MA-37 AC3: net worth, what is liquid and what is due are read only as asks, never as words typed for a card (R2-f1)', () => {
		for (const ask of [
			'Net worth',
			'net worth.',
			'What’s our net worth?',
			'what is our net worth',
			'What moved our net worth today?'
		])
			expect(isNetWorthAsk(ask), ask).toBe(true);
		for (const ask of ['What can we get at quickly now?', 'How liquid are we', 'Liquid now'])
			expect(isLiquidAsk(ask), ask).toBe(true);
		for (const ask of ['What’s due this week?', "what's due", 'Due this week', 'Is anything due today?'])
			expect(isDueAsk(ask), ask).toBe(true);
		// a card's answers: an account, an amount, a name, a rate, a word
		for (const typed of [
			'GIA',
			'£1,000',
			'Joint',
			'quickly please',
			'the overdue one',
			'Residual',
			'Net worth fund ISA'
		])
			expect([isNetWorthAsk(typed), isLiquidAsk(typed), isDueAsk(typed)], typed).toEqual([false, false, false]);
	});

	it('MA-380 AC2: once the first record is kept, net worth and liquid say what they were before it, as the oracle has them', async () => {
		const household = new StubHousehold();
		const r = rig(household);
		await r.fake.send({ id: 'm1', text: '£5,000 in Monzo savings' });
		r.clock.run();
		await r.fake.choose('m1', ADMIN.id);
		r.clock.run();
		await r.fake.tap('m1.draft', 'confirm');
		r.clock.run();
		await r.fake.send({ id: 'n', text: "What's our net worth?" });
		await r.fake.send({ id: 'q', text: 'What can we get at quickly now?' });
		r.clock.run();
		const replies = r.timeline.messages.filter((m) => m.role === 'agent' && (m.id === 'n' || m.id === 'q'));
		const cards = replies.map((m) => m.cards?.[0]?.body);
		const [start, after] = [expectAt('start'), expectAt('after_first_record')];
		expect(cards[0]).toMatchObject({
			value: { amount: String(after.net_gbp) },
			was: { value: { amount: String(start.net_gbp) }, why: 'before the new savings' }
		});
		expect(cards[1]).toMatchObject({
			value: { amount: String(after.liquid_gbp) },
			was: { value: { amount: String(start.liquid_gbp) } }
		});
		expect(replies[1]?.text).toMatch(/, the new savings among them, /);
	});

	it('MA-488: net worth and liquid are Home’s own figures in every currency, before and after a saved record', async () => {
		const household = new StubHousehold();
		const r = rig(household);
		const home = () =>
			(['net', 'liquid'] as const).map((what) =>
				CURRENCIES.map((currency) => ({
					amount: String(inDisplay(household, HOUSEHOLD, currency)[what]),
					currency
				}))
			);
		const asked = async (id: string) => {
			await r.fake.send({ id: `n${id}`, text: "What's our net worth?" });
			await r.fake.send({ id: `q${id}`, text: 'What can we get at quickly now?' });
			r.clock.run();
			return ['n', 'q'].map((x) => {
				const card = r.timeline.messages.find((m) => m.role === 'agent' && m.id === x + id)?.cards?.[0];
				if (!card || !isFigureCard(card)) throw new Error('no figure was sent');
				return card.body;
			});
		};
		const start = home();
		// Home's net worth in rupees is its records' own sum, and the pounds converted are not
		expect(start[0]?.[1]?.amount).not.toBe(convert(start[0]?.[0]?.amount ?? '', 'GBP', 'INR', household.rates));
		expect(buildOverview(household, HOUSEHOLD, 'INR').hero.net).toMatchObject(start[0]?.[1] ?? {});
		const before = await asked('1');
		expect(before.map((b) => b.each)).toEqual(start);
		expect(before.map((b) => b.was)).toEqual([undefined, undefined]);

		await r.fake.send({ id: 'm1', text: '£5,000 in Monzo savings' });
		r.clock.run();
		await r.fake.choose('m1', ADMIN.id);
		r.clock.run();
		await r.fake.tap('m1.draft', 'confirm');
		r.clock.run();
		const after = await asked('2');
		expect(after.map((b) => b.each)).toEqual(home());
		expect(after.map((b) => b.was?.each)).toEqual(start);
		// the pounds the card has always sent are the same figure
		expect(after.map((b) => b.value)).toEqual(after.map((b) => b.each?.[0]));
	});

	it('MA-380 AC2: words what is due this week and what unlocks next from the scenes and the records', () => {
		const h = new StubHousehold();
		const home = assetOf('home');
		const due = dueReply(h);
		expect(due).toMatch(/^Three things this week: /);
		expect(due).toContain(`the valuation of ${home.name} is due on ${dayLabel(home.valuation_due ?? '')}`);
		const pune = assetOf('pune');
		expect(due).toContain(`the valuation of ${pune.name} has been due since ${shortDay(pune.valuation_due ?? '')}`);
		const emi = SCENES.check_ins.find((c) => c.record === SCENES.emi.record);
		expect(due).toContain(`the ${emi?.what ?? ''} of ${emi?.amount ?? ''} is due on ${dayLabel(SCENES.emi.due)}`);
		// A planted fault: the check-ins moved past the week, and nothing is due.
		const later = new StubHousehold({
			scenes: scenesWith((s) => {
				for (const c of s.check_ins) c.when = '2027-01-15T09:00';
			})
		});
		expect(dueReply(later)).toBe('Nothing is due this week.');
		const liquid = liquidReply(h);
		expect(liquid).toMatch(
			/^Money you could get at within days: \d+ cash and savings accounts, and \d+ funds and shares if you sold them\. /
		);
		// The first deposit to unlock after today (the set's term deposit that matures on 10 Dec), and the pensions' age.
		const next = assetOf('fixed_deposit_3');
		const unlocks = `${nameOf(next.owners[0]?.[0] ?? '')}’s ${next.name} unlocks on ${dayLabel(next.matures ?? '')}`;
		const age = Math.min(...V5.assets.flatMap((a) => (a.unlocks_at === undefined ? [] : [a.unlocks_at])));
		expect(liquid.endsWith(`${unlocks}; the pensions not until ${String(age)}.`)).toBe(true);
		// A planted fault: no record unlocks at an age, and the pensions are not named.
		const none = new StubHousehold({
			figures: figuresWith((set) => {
				for (const a of set.assets) delete a.unlocks_at;
			})
		});
		expect(liquidReply(none).endsWith(`${unlocks}.`)).toBe(true);
	});

	it('MA-380 AC2: with nothing fixed to unlock and nothing to sell, the pensions lead the sentence', () => {
		const age = Math.min(...V5.assets.flatMap((a) => (a.unlocks_at === undefined ? [] : [a.unlocks_at])));
		const cashOnly = new StubHousehold({
			figures: figuresWith((set) => {
				set.assets = set.assets.filter(
					(a) => a.kind === 'cash' || a.kind === 'savings_account' || a.unlocks_at !== undefined
				);
			})
		});
		expect(liquidReply(cashOnly)).toMatch(
			new RegExp(
				`^Money you could get at within days: \\d+ cash and savings accounts\\. The pensions not until ${String(age)}\\.$`
			)
		);
	});

	it('MA-380 AC2: a check-in on a record with no valuation due and no amount says its words and its day', () => {
		const emi = SCENES.check_ins.find((c) => c.record === SCENES.emi.record);
		const plain = new StubHousehold({
			scenes: scenesWith((s) => {
				s.check_ins = s.check_ins.filter((c) => c.record === SCENES.emi.record).map((c) => ({ ...c, amount: '' }));
			})
		});
		expect(dueReply(plain)).toBe(`One thing this week: the ${emi?.what ?? ''} is due on ${dayLabel(SCENES.emi.due)}.`);
	});

	it('says it is a preview when asked anything off its script, and Stop keeps what was written', async () => {
		const r = rig();
		await r.fake.send({ id: 'h', text: 'hello' });
		r.clock.run();
		expect(r.timeline.messages.at(-1)?.text).toBe(PREVIEW_REPLY);
		// Stop before the clock runs: the reply never starts, and the member's message stays.
		const s = rig();
		await s.fake.send({ id: 'x', text: 'anything' });
		await s.fake.stop('x');
		s.clock.run();
		expect(s.timeline.messages.map((m) => m.role)).toEqual(['member']);
	});

	it('MA-37 AC2: a file is kept, then a file it does not know is kept and not read', async () => {
		const r = rig();
		await r.fake.send({ id: 'f', text: "October's card statement", file: { name: 's.pdf', meta: 'PDF · 486 KB' } });
		r.clock.run();
		expect(r.timeline.messages[0]?.file).toEqual({ name: 's.pdf', meta: 'PDF · 486 KB' });
		expect(r.timeline.messages[0]?.meta).toMatch(/^\d\d:\d\d · kept in Files$/);
		expect(r.timeline.messages.at(-1)).toMatchObject({ role: 'agent', meta: 'Nothing read · nothing saved' });
	});

	it('stops delivering once disconnected', async () => {
		const r = rig();
		await r.fake.send({ id: 'q', text: 'What can we get at quickly now?' });
		r.stop();
		r.clock.run();
		expect(r.frames.map((f) => f.event)).toEqual(['message']);
	});

	it('runs on the real clock too', async () => {
		let fired = false;
		const cancel = realClock.later(() => (fired = true), 1);
		await new Promise((r) => setTimeout(r, 10));
		expect(fired).toBe(true);
		realClock.later(() => (fired = false), 1)();
		await new Promise((r) => setTimeout(r, 10));
		expect(fired).toBe(true);
		cancel();
		expect(realClock.now()).toBeInstanceOf(Date);
	});
});
