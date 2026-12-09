/** MA-40 (board Web v4 · What changed this week, d1 and "offered as a chip"): the question brings one card, read first;
 * the reply after a change the member confirmed offers it as the leading chip, and one cancelled never does. */
import { describe, expect, it } from 'vitest';
import { isChangesCard } from '#lib/cards/changes.ts';
import type { CardEnvelope } from '#lib/cards/types.ts';
import { HouseholdClock } from '#lib/stub/clock.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { CHANGED_FOLLOW, CHANGES_ASK, CHANGES_QUESTION, READING_AUDIT, WHAT_CHANGED, changesCard } from './changes.ts';
import { suggestionsFor } from './chips.ts';
import { DONE_REPLY, FakeTransport, type Clock } from './fake.ts';
import { applyFrame, emptyTimeline, type Timeline } from './timeline.ts';

/** A clock that runs only when told: 10:05 in London on the stub's day, built with Date.UTC, never the machine's. */
function manual(): Clock & { run(): void; next(): void } {
	let queue: { fn: () => void; live: boolean }[] = [];
	return {
		now: () => new Date(Date.UTC(2026, 11, 2, 10, 5)),
		later(fn) {
			const job = { fn, live: true };
			queue.push(job);
			return () => (job.live = false);
		},
		/** One step: the jobs waiting now, not the ones they queue. */
		next() {
			const jobs = queue;
			queue = [];
			for (const job of jobs) if (job.live) job.fn();
		},
		run() {
			for (let i = 0; i < 200 && queue.length > 0; i += 1) this.next();
		}
	};
}

function rig(household?: StubHousehold) {
	const clock = manual();
	const days = new HouseholdClock('2026-12-02', clock.now());
	const fake = new FakeTransport(clock, 1, 1, household, undefined, undefined, { days });
	let timeline: Timeline = emptyTimeline();
	fake.connect((f) => {
		timeline = applyFrame(timeline, f, () => clock.now());
	});
	clock.run();
	return {
		clock,
		fake,
		get timeline() {
			return timeline;
		}
	};
}

const env = (type: string, body: unknown): CardEnvelope => ({ type, version: 1, id: 'c', fallback: 'x', body });

describe('MA-40 AC1: “What changed this week?” in the chat', () => {
	it('MA-40 AC1: the chip’s question and the typed phrasings ask for the card; other questions do not', () => {
		for (const ask of [
			CHANGES_QUESTION,
			'what changed this week?',
			'What changed?',
			'what’s changed',
			"What's changed this week",
			'What has changed?',
			'changes this week',
			'The changes this week?'
		])
			expect(CHANGES_ASK.test(ask), ask).toBe(true);
		for (const other of ['What’s our net worth?', 'What’s due this week?', 'portfolio', 'I changed my mind', 'Help'])
			expect(CHANGES_ASK.test(other), other).toBe(false);
	});

	it('MA-40 AC1: get_audit is read first (the reading line), then the card comes in whole, with no figure of its own', async () => {
		const r = rig(new StubHousehold());
		await r.fake.send({ id: 'm1', text: 'what changed this week?' });
		r.clock.next(); // the agent's think
		expect(r.timeline.messages.at(-1)).toMatchObject({ role: 'agent', phase: 'reading', text: READING_AUDIT });
		r.clock.run();
		const reply = r.timeline.messages.at(-1);
		expect(reply).toMatchObject({ role: 'agent', phase: 'done', text: '' });
		const card = reply?.cards?.[0];
		expect(card && isChangesCard(card)).toBe(true);
		// the range is Audit's last seven days; the time is the household's clock, when it was asked
		expect(card?.body).toEqual({ range: 'last_7_days', at: '10:05' });
		expect(card?.fallback).not.toMatch(/[£₹$€]\s?\d/);
		// Audit and the rows' pages are the door's: tapping them says nothing in the conversation
		await r.fake.tap(card?.id ?? '', 'go.audit');
		r.clock.run();
		expect(r.timeline.messages).toHaveLength(2);
	});

	it('MA-40 AC1: the envelope is refused unless it names the seven days and when it was asked', () => {
		expect(changesCard('t1', '09:12')).toMatchObject({ type: 'changes', id: 't1.changes', body: { at: '09:12' } });
		expect(isChangesCard(env('changes', { range: 'last_7_days', at: '10:05' }))).toBe(true);
		expect(isChangesCard(env('changes', { range: 'all', at: '10:05' }))).toBe(false);
		expect(isChangesCard(env('changes', { range: 'last_7_days' }))).toBe(false);
		expect(isChangesCard(env('changes', null))).toBe(false);
		expect(isChangesCard(env('figure', { range: 'last_7_days', at: '10:05' }))).toBe(false);
	});
});

describe('MA-40 AC3: What changed, offered as a chip', () => {
	it('MA-40 AC3: the chip is What changed, with the history glyph, leading; then Net worth, What’s due and Help', () => {
		expect(WHAT_CHANGED).toEqual({ label: 'What changed', run: CHANGES_QUESTION, icon: 'history', lead: true });
		const reply = {
			id: 'd',
			role: 'agent' as const,
			at: '2026-12-02T09:41:00Z',
			text: DONE_REPLY,
			phase: 'done' as const,
			follow: [...CHANGED_FOLLOW]
		};
		const chips = suggestionsFor([reply], { admin: true, paused: false });
		expect(chips.map((c) => [c.label, c.lead ?? false])).toEqual([
			['What changed', true],
			['Net worth', false],
			['What’s due', false],
			['Help', false]
		]);
		// a member who is not an admin gets the same row: every chip in it only asks
		expect(suggestionsFor([reply], { admin: false, paused: false }).map((c) => c.label)).toEqual(
			chips.map((c) => c.label)
		);
		// paused, Resume leads, as b1 draws it
		expect(suggestionsFor([reply], { admin: true, paused: true })[0]?.label).toBe('Resume');
	});

	it('MA-40 AC3: the reply after a change confirmed (the chat’s own Monzo savings) carries it', async () => {
		const r = rig();
		await r.fake.send({ id: 'm1', text: '£5,000 in Monzo savings' });
		r.clock.run();
		await r.fake.choose('m1', 'akash');
		r.clock.run();
		const card = r.timeline.messages.at(-1)?.cards?.[0];
		await r.fake.tap(card?.id ?? '', 'confirm');
		r.clock.run();
		expect(r.timeline.messages.at(-1)).toMatchObject({ text: DONE_REPLY, follow: CHANGED_FOLLOW });
	});

	it('MA-40 AC3: a change cancelled writes nothing, so its reply offers no What changed', async () => {
		const r = rig();
		await r.fake.send({ id: 'm1', text: '£5,000 in Monzo savings' });
		r.clock.run();
		await r.fake.choose('m1', 'akash');
		r.clock.run();
		const card = r.timeline.messages.at(-1)?.cards?.[0];
		await r.fake.tap(card?.id ?? '', 'cancel');
		r.clock.run();
		expect(r.timeline.messages.some((m) => m.text === DONE_REPLY)).toBe(false);
		expect(r.timeline.messages.some((m) => m.follow?.some((f) => f.label === 'What changed'))).toBe(false);
	});

	it('MA-40 AC3: a draft confirmed and written on the stub household gets the same reply; one cancelled does not', async () => {
		const confirmed = rig(new StubHousehold());
		await confirmed.fake.send({ id: 'm1', text: '£5,000 in Monzo savings' });
		confirmed.clock.run();
		const draft = confirmed.timeline.messages.at(-1)?.cards?.[0];
		expect(draft?.type).toBe('draft');
		await confirmed.fake.choose('m1', 'akash');
		confirmed.clock.run();
		await confirmed.fake.tap(draft?.id ?? '', 'confirm');
		confirmed.clock.run();
		expect(confirmed.timeline.messages.at(-1)).toMatchObject({ text: DONE_REPLY, follow: CHANGED_FOLLOW });

		const cancelled = rig(new StubHousehold());
		await cancelled.fake.send({ id: 'm1', text: '£5,000 in Monzo savings' });
		cancelled.clock.run();
		const other = cancelled.timeline.messages.at(-1)?.cards?.[0];
		await cancelled.fake.tap(other?.id ?? '', 'cancel');
		cancelled.clock.run();
		expect(cancelled.timeline.messages.some((m) => m.text === DONE_REPLY)).toBe(false);
		// a Confirm on a draft not yet ready writes nothing, so it brings no reply either
		const early = rig(new StubHousehold());
		await early.fake.send({ id: 'm1', text: '£5,000 in Monzo savings' });
		early.clock.run();
		await early.fake.tap(early.timeline.messages.at(-1)?.cards?.[0]?.id ?? '', 'confirm');
		early.clock.run();
		expect(early.timeline.messages.some((m) => m.text === DONE_REPLY)).toBe(false);
	});
});
