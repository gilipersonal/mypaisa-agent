import { QueryClient } from '@tanstack/query-core';
import { describe, expect, it } from 'vitest';
import { chatKeys } from '#lib/api/queries.ts';
import type { StreamFrame } from '#lib/api/stream.ts';
import { isQuestionCard } from '#lib/cards/flow.ts';
import { isConfirmCard } from '#lib/cards/kinds.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { FakeTransport, type Clock } from './fake.ts';
import { Outbox, type KeyValue } from './outbox.ts';
import { ChatSession, type Connectivity } from './session.svelte.ts';
import { applyFrame, clearWaiting, emptyTimeline, markWaiting, type Timeline } from './timeline.ts';

/** A clock that runs only when told. */
function manual(): Clock & { run(): void } {
	let queue: { fn: () => void; live: boolean }[] = [];
	return {
		now: () => new Date(2026, 9, 26, 9, 30),
		later(fn) {
			const job = { fn, live: true };
			queue.push(job);
			return () => (job.live = false);
		},
		run() {
			for (let i = 0; i < 50 && queue.length > 0; i += 1) {
				const jobs = queue;
				queue = [];
				for (const job of jobs) if (job.live) job.fn();
			}
		}
	};
}

class Net implements Connectivity {
	up = true;
	fns = new Map<string, Set<() => void>>();
	online = () => this.up;
	addEventListener(type: string, fn: () => void) {
		if (!this.fns.has(type)) this.fns.set(type, new Set());
		this.fns.get(type)?.add(fn);
	}
	removeEventListener(type: string, fn: () => void) {
		this.fns.get(type)?.delete(fn);
	}
	go(up: boolean) {
		this.up = up;
		for (const fn of this.fns.get(up ? 'online' : 'offline') ?? []) fn();
	}
}

function memory(): KeyValue {
	const map = new Map<string, string>();
	return {
		getItem: (k) => map.get(k) ?? null,
		setItem: (k, v) => void map.set(k, v),
		removeItem: (k) => void map.delete(k)
	};
}

/** The chat as the shell builds it: the fake transport on the stub household, the session, the outbox. */
function chat(scenario?: 'resumed') {
	const clock = manual();
	const household = new StubHousehold();
	const fake = new FakeTransport(clock, 1, 1, household, undefined, scenario);
	const queries = new QueryClient();
	const net = new Net();
	const store = memory();
	let n = 0;
	const session = new ChatSession(queries, fake, new Outbox(store), net, {
		now: () => clock.now(),
		newId: () => `m${String((n += 1))}`,
		later: () => () => undefined
	});
	session.start();
	const timeline = () => queries.getQueryData<Timeline>(chatKeys.timeline) ?? emptyTimeline();
	const cards = () => timeline().messages.flatMap((m) => m.cards ?? []);
	const open = () =>
		cards()
			.filter(isQuestionCard)
			.findLast((c) => c.body.state === 'open');
	const settle = async () => {
		await new Promise((resolve) => setTimeout(resolve, 0));
		clock.run();
	};
	return { clock, household, fake, session, net, store, timeline, cards, open, settle };
}

describe('MA-39 the flows in the chat', () => {
	it('MA-39 AC1: runs through the fake transport the shell uses, a tapped answer with no bubble of its own', async () => {
		const c = chat();
		await c.session.send('I want to log a transaction');
		await c.settle();
		await c.session.answer(c.open()?.id ?? '', 'flow.bought');
		await c.settle();
		expect(c.timeline().messages.map((m) => m.role)).toEqual(['member', 'agent']);
		expect(c.open()?.body.title).toBe('Into which holding?');
	});

	it('MA-39 AC7: offline, a tapped answer waits with a clock, goes once when back, and the next question comes', async () => {
		const c = chat();
		await c.session.send('I put £200 into Balanced');
		await c.settle();
		const when = c.open()?.id ?? '';
		c.net.go(false);
		await c.session.answer(when, 'flow.today');
		await c.settle();
		expect(c.timeline().messages.find((m) => m.cards?.some((x) => x.id === when))?.waiting).toEqual({
			[when]: 'flow.today'
		});
		expect(c.open()?.id).toBe(when); // nothing went: the question is still the transport's open one
		expect(c.timeline().messages.filter((m) => m.role === 'member')).toHaveLength(1); // no bubble
		c.net.go(true);
		await c.settle();
		await c.settle();
		expect(c.session.back).toEqual({ at: '09:30', sent: 1 });
		expect(c.timeline().messages.some((m) => m.waiting)).toBe(false);
		expect(cards(c).some((x) => isConfirmCard(x) && x.body.state === 'open')).toBe(true);
	});

	it('MA-39 AC7: offline, a card’s own controls are not answers to hold: Cancel goes at once', async () => {
		const c = chat();
		await c.session.send('I want to log a transaction');
		await c.settle();
		c.net.go(false);
		await c.session.answer(c.open()?.id ?? '', 'flow.cancel');
		expect(c.open()).toBeUndefined();
		expect(c.timeline().messages.some((m) => m.waiting)).toBe(false);
	});

	it('MA-39 AC7: a flow’s answer that waited from an earlier visit makes no bubble when the chat starts again', () => {
		const store = memory();
		new Outbox(store).add({
			id: 'a1',
			text: '',
			at: '2026-10-26T09:30:00Z',
			answer: { card: 'x', action: 'flow.today' }
		});
		const queries = new QueryClient();
		const net = new Net();
		net.up = false;
		const fake = new FakeTransport(manual(), 1, 1, new StubHousehold(), undefined, undefined);
		new ChatSession(queries, fake, new Outbox(store), net).start();
		expect(queries.getQueryData<Timeline>(chatKeys.timeline)?.messages ?? []).toEqual([]);
	});

	it('MA-39 AC5: a message from a page says which page under it (MA-80)', async () => {
		const c = chat();
		await c.session.send('Update Flat, Pune’s value', 'Flat, Pune');
		await c.settle();
		expect(c.timeline().messages[0]).toMatchObject({ role: 'member', meta: 'from Flat, Pune’s page' });
		expect(c.open()?.body.title).toBe('What’s Flat, Pune worth now?');
	});

	it('MA-39 AC7: opens on the resumed board’s moment when the address asks for it', async () => {
		const c = chat('resumed');
		await c.settle();
		expect(c.open()?.body.title).toBe('How much, in pounds?');
		await c.session.tap(c.open()?.id ?? '', 'flow.cancel');
		expect(c.open()).toBeUndefined();
	});
});

function cards(c: ReturnType<typeof chat>) {
	return c.cards();
}

describe('MA-39 the timeline’s seams', () => {
	const question = { type: 'question', version: 1, id: 'q', fallback: 'q', body: {} };
	const frame = (data: Record<string, unknown>): StreamFrame => ({ id: undefined, event: 'message', data });

	it('MA-39 AC7: marks a card’s answer as waiting, and clears it once sent', () => {
		let t = applyFrame(emptyTimeline(), frame({ id: 'a', role: 'agent', text: '', cards: [question] }));
		t = markWaiting(t, 'q', 'flow.today');
		expect(t.messages[0]?.waiting).toEqual({ q: 'flow.today' });
		t = markWaiting(t, 'q', 'flow.yesterday');
		expect(clearWaiting(t, 'other')).toEqual(t);
		t = clearWaiting(t, 'q');
		expect(t.messages[0]).not.toHaveProperty('waiting');
		const two = clearWaiting({ ...t, messages: t.messages.map((m) => ({ ...m, waiting: { q: '1', r: '2' } })) }, 'q');
		expect(two.messages[0]?.waiting).toEqual({ r: '2' });
	});

	it('MA-39 AC3: a message sent again with no cards clears the ones it had; one that never had any stays without', () => {
		let t = applyFrame(emptyTimeline(), frame({ id: 'a', role: 'agent', text: '', cards: [question] }));
		t = applyFrame(t, frame({ id: 'a', role: 'agent', text: '', cards: [] }));
		expect(t.messages[0]?.cards).toEqual([]);
		const plain = applyFrame(emptyTimeline(), frame({ id: 'b', role: 'agent', text: 'hi', cards: [] }));
		expect(plain.messages[0]).not.toHaveProperty('cards');
	});

	it('MA-39 AC7: keeps the door a member’s message was sent from', () => {
		const t = applyFrame(
			emptyTimeline(),
			frame({ id: 'm', role: 'member', text: 'x', meta: '20:40 · in the iPhone app', meta_icon: 'phone' })
		);
		expect(t.messages[0]).toMatchObject({ meta: '20:40 · in the iPhone app', metaIcon: 'phone' });
	});
});
