import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { StubSession } from '#lib/auth/session.ts';
import { Outbox, type KeyValue } from '#lib/chat/outbox.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { StubWealthSource } from '#lib/stub/source.ts';
import { TestIDs } from '#lib/test-ids.ts';
import { CorrectionOutbox } from '#lib/wealth/correct-outbox.ts';
import { CorrectionQueue } from './queue.svelte.ts';
import WaitingCases from './WaitingCases.svelte';

function memory(): KeyValue & { data: Map<string, string> } {
	const data = new Map<string, string>();
	return {
		data,
		getItem: (k) => data.get(k) ?? null,
		setItem: (k, v) => void data.set(k, v),
		removeItem: (k) => void data.delete(k)
	};
}

/** A window whose connection a test turns off and on. */
function net(start: boolean) {
	let online = start;
	const fns: Record<string, (() => void)[]> = { online: [], offline: [] };
	return {
		online: () => online,
		addEventListener: (type: 'online' | 'offline', fn: () => void) => void fns[type]?.push(fn),
		removeEventListener: (type: 'online' | 'offline', fn: () => void) => {
			fns[type] = (fns[type] ?? []).filter((f) => f !== fn);
		},
		set(on: boolean) {
			online = on;
			for (const fn of fns[on ? 'online' : 'offline'] ?? []) fn();
		}
	};
}

const settle = () => new Promise((r) => setTimeout(r, 0));
const FIGURE = 'budget:plan:Eating out';
const PLAN = { target: 'budget' as const, id: 'plan:Eating out', value: '220', seen: '180' };
const LINE = `data-testid="${TestIDs.correctWaiting}"`;

/** One browser's page for whoever is signed in: the shell's queue, started as the shell starts it. */
function page(store: KeyValue, h: StubHousehold, member: string, online: boolean) {
	const w = net(online);
	const q = new CorrectionQueue(new CorrectionOutbox(store), new StubWealthSource(h), () => undefined, w, member);
	const stop = q.start();
	return { q, w, stop };
}

const seen = (q: CorrectionQueue, admin: boolean) =>
	render(WaitingCases, { props: { admin, queue: q, figure: FIGURE } }).body;

describe('MA-201 S1: an offline correction belongs to the member who saved it, not the browser', () => {
	it('MA-201 S1: A queues offline and signs out; B signs in and goes online: nothing is sent and B sees no waiting line', async () => {
		const store = memory();
		const h = new StubHousehold();
		const session = new StubSession(store);
		session.signIn('apple', 'arun');
		const a = page(store, h, 'arun', false);
		a.q.queue(FIGURE, { to: 'budget', correction: PLAN }, '£180 → £220 a month', 'the plan');
		new Outbox(store).add({ id: 'm1', text: 'Paid the plumber £120', at: '2026-11-06T10:09:00.000Z' });
		expect(seen(a.q, true)).toContain(LINE);
		a.stop();
		session.signOut();
		// what A queued and did not send left with A: the corrections and the chat's outbox
		expect(new CorrectionOutbox(store).list()).toEqual([]);
		expect(new Outbox(store).list()).toEqual([]);
		session.signIn('google', 'asha');
		const b = page(store, h, 'asha', true);
		await settle();
		expect(h.budgetEdits).toEqual([]);
		expect(b.q.pending).toEqual([]);
		expect(seen(b.q, false)).not.toContain(LINE);
		expect(seen(b.q, true)).not.toContain(LINE);
		b.stop();
	});

	it('MA-201 S1: a correction left by a session that never signed out is never sent by the next member, nor shown to them', async () => {
		const store = memory();
		const h = new StubHousehold();
		const a = page(store, h, 'arun', false);
		a.q.queue(FIGURE, { to: 'budget', correction: PLAN }, '£180 → £220 a month', 'the plan');
		a.stop();
		// another admin on the same browser, online: A's correction stays A's, unsent, and B's own does not replace it
		const b = page(store, h, 'priya', true);
		await settle();
		expect(h.budgetEdits).toEqual([]);
		expect(b.q.pending).toEqual([]);
		expect(seen(b.q, true)).not.toContain(LINE);
		b.w.set(false);
		b.q.queue(FIGURE, { to: 'budget', correction: { ...PLAN, value: '250' } }, '£180 → £250 a month', 'the plan');
		expect(new CorrectionOutbox(store).list().map((p) => p.member)).toEqual(['arun', 'priya']);
		b.w.set(true);
		await settle();
		expect(h.budgetEdits).toHaveLength(1);
		expect(new CorrectionOutbox(store).list().map((p) => p.member)).toEqual(['arun']);
		b.stop();
		// A signs in again: their own correction is theirs to see and send
		const back = page(store, h, 'arun', false);
		expect(back.q.waiting(FIGURE)?.words).toBe('£180 → £220 a month');
		expect(seen(back.q, true)).toContain(LINE);
		back.stop();
	});

	it('MA-201 S1: a member who is not an admin never sees the waiting line or Don’t send, nor a refusal', async () => {
		const store = memory();
		const h = new StubHousehold();
		const source = new StubWealthSource(h);
		const w = net(false);
		const q = new CorrectionQueue(new CorrectionOutbox(store), source, () => undefined, w, 'asha');
		q.start();
		q.queue(FIGURE, { to: 'budget', correction: PLAN }, '£180 → £220 a month', 'the plan');
		expect(seen(q, true)).toContain('Don’t send');
		const member = seen(q, false);
		expect(member).not.toContain(LINE);
		expect(member).not.toContain('Don’t send');
		expect(member).not.toContain('Waiting to send');
		// refused once back online: the admin's row says so, the member's says nothing
		await source.correctBudget({ target: 'budget', id: 'plan:Eating out', value: '200' });
		w.set(true);
		await settle();
		expect(seen(q, true)).toContain('Not sent');
		expect(seen(q, false)).not.toContain(LINE);
	});
});
