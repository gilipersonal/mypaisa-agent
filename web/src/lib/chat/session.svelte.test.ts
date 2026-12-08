import { QueryClient, QueryObserver } from '@tanstack/query-core';
import { describe, expect, it, vi } from 'vitest';
import { chatKeys, chatTimelineQuery, wealthKeys } from '#lib/api/queries.ts';
import type { StreamFrame } from '#lib/api/stream.ts';
import { Outbox, type KeyValue } from './outbox.ts';
import { ChatSession, provideChat, useChat, type Connectivity } from './session.svelte.ts';
import type { Timeline } from './timeline.ts';
import type { CardAction, ChatTransport, Outgoing } from './transport.ts';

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

class Echo implements ChatTransport {
	sent: Outgoing[] = [];
	stopped: string[] = [];
	chosen: string[] = [];
	tapped: string[] = [];
	fail = false;
	emit: (frame: StreamFrame) => void = () => undefined;
	connect(onFrame: (frame: StreamFrame) => void) {
		this.emit = onFrame;
		return () => (this.emit = () => undefined);
	}
	send(message: Outgoing) {
		if (this.fail) return Promise.reject(new Error('down'));
		this.sent.push(message);
		this.emit({ id: undefined, event: 'message', data: { id: message.id, role: 'member', text: message.text } });
		return Promise.resolve();
	}
	choose(messageId: string, chipId: string) {
		this.chosen.push(`${messageId}:${chipId}`);
		return Promise.resolve();
	}
	tap(cardId: string, action: CardAction) {
		this.tapped.push(`${cardId}:${action}`);
		return Promise.resolve();
	}
	stop(turnId: string) {
		this.stopped.push(turnId);
		return Promise.resolve();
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

function rig(up = true) {
	const queries = new QueryClient();
	const net = new Net();
	net.up = up;
	const transport = new Echo();
	const store = memory();
	let n = 0;
	const clears: (() => void)[] = [];
	const session = new ChatSession(queries, transport, new Outbox(store), net, {
		now: () => new Date('2026-10-26T18:24:00'),
		newId: () => `id${String((n += 1))}`,
		later: (fn) => {
			clears.push(fn);
			return () => undefined;
		}
	});
	const timeline = () => queries.getQueryData<Timeline>(chatKeys.timeline);
	return { queries, net, transport, store, session, timeline, clears };
}

describe('the chat session', () => {
	it('sends a message and shows it at once, then as taken', async () => {
		const r = rig();
		const stop = r.session.start();
		await r.session.send('  Hello  ');
		expect(r.transport.sent).toEqual([{ id: 'id1', text: 'Hello', at: new Date('2026-10-26T18:24:00').toISOString() }]);
		expect(r.timeline()?.messages[0]).toMatchObject({ text: 'Hello', delivery: 'sent' });
		await r.session.send('   ');
		expect(r.transport.sent).toHaveLength(1);
		stop();
	});

	it('sends the waiting file with the words, then clears it', async () => {
		const r = rig();
		r.session.start();
		r.session.attachment = { name: 's.pdf', meta: 'PDF · 1 KB' };
		await r.session.send('');
		expect(r.transport.sent[0]?.file).toEqual({ name: 's.pdf', meta: 'PDF · 1 KB' });
		expect(r.session.attachment).toBeUndefined();
	});

	it('keeps what is typed offline, then sends it once when the connection is back, and says so', async () => {
		const r = rig(false);
		r.session.start();
		expect(r.session.online).toBe(false);
		await r.session.send("What's due this week?");
		expect(r.transport.sent).toEqual([]);
		expect(r.timeline()?.messages[0]).toMatchObject({ delivery: 'waiting' });
		r.net.go(true);
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(r.transport.sent.map((m) => m.text)).toEqual(["What's due this week?"]);
		expect(r.timeline()?.messages[0]).toMatchObject({
			delivery: 'sent',
			sentLate: 'Sent at 18:24, when the connection came back'
		});
		expect(r.session.back).toEqual({ at: '18:24', sent: 1 });
		for (const fn of r.clears) fn();
		expect(r.session.back).toBeUndefined();
		r.net.go(false);
		expect(r.session.online).toBe(false);
	});

	it('shows what waited from an earlier visit and sends it on start', async () => {
		const first = rig(false);
		first.session.start();
		await first.session.send('kept');
		const later = new ChatSession(new QueryClient(), first.transport, new Outbox(first.store), first.net, {
			now: () => new Date('2026-10-26T18:24:00')
		});
		first.net.up = true;
		later.start();
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(first.transport.sent.map((m) => m.text)).toEqual(['kept']);
	});

	it('keeps a message the transport refused, as waiting', async () => {
		const r = rig();
		r.session.start();
		r.transport.fail = true;
		await r.session.send('later');
		expect(r.timeline()?.messages[0]).toMatchObject({ delivery: 'waiting' });
		r.transport.fail = false;
		await r.session.flush();
		expect(r.transport.sent.map((m) => m.text)).toEqual(['later']);
	});

	it('passes choices and taps through, and Stop ends the streaming turn where it is', async () => {
		const r = rig();
		r.session.start();
		await r.session.choose('m', 'joint');
		await r.session.tap('c', 'confirm');
		await r.session.stop();
		expect(r.transport.stopped).toEqual([]);
		r.transport.emit({ id: 1, event: 'delta', data: { turn_id: 't', text: 'half ' } });
		await r.session.stop();
		expect(r.transport.chosen).toEqual(['m:joint']);
		expect(r.transport.tapped).toEqual(['c:confirm']);
		expect(r.transport.stopped).toEqual(['t']);
		expect(r.session.timeline.messages[0]).toMatchObject({ text: 'half ', phase: 'done' });
	});

	it('reads an empty conversation before any frame, through its query', async () => {
		const r = rig();
		expect(r.session.timeline).toEqual({ messages: [], lastEventId: 0 });
		expect(await chatTimelineQuery().queryFn()).toEqual({ messages: [], lastEventId: 0 });
	});

	it('reads the wealth pages again when the stream says a record changed, and only then', async () => {
		const r = rig();
		let reads = 0;
		const read = () => {
			reads += 1;
			return Promise.resolve(reads);
		};
		const observer = new QueryObserver(r.queries, {
			queryKey: [...wealthKeys.overview('household', 'GBP')],
			queryFn: read,
			staleTime: Number.POSITIVE_INFINITY
		});
		const unsubscribe = observer.subscribe(() => undefined);
		await vi.waitFor(() => {
			expect(reads).toBe(1);
		});
		const stop = r.session.start();
		r.transport.emit({ id: 1, event: 'message', data: { id: 'a', role: 'agent', text: 'Hello' } });
		await Promise.resolve();
		expect(reads).toBe(1);
		r.transport.emit({ id: 2, event: 'records.changed', data: { record_id: 'monzo_savings', reason: 'added' } });
		await vi.waitFor(() => {
			expect(reads).toBe(2);
		});
		expect(r.timeline()?.lastEventId).toBe(2);
		unsubscribe();
		stop();
	});

	it('is provided only inside the shell', () => {
		expect(() => useChat()).toThrow();
		expect(() => {
			provideChat(rig().session);
		}).toThrow();
	});

	it('uses the real clock and ids by default', async () => {
		const net = new Net();
		const session = new ChatSession(new QueryClient(), new Echo(), new Outbox(undefined), net, { backMs: 1 });
		session.start();
		net.go(false);
		await session.send('x');
		net.go(true);
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(session.back).toBeUndefined();
		expect(session.timeline.messages[0]?.id).toMatch(/^[0-9a-f-]{36}$/);
	});
});

/** A session with the door's signals recorded, on a window whose connection the test turns off and on. */
function signalled(up: boolean) {
	const r = rig(up);
	const signals: [string, Record<string, unknown>][] = [];
	let n = 0;
	const session = new ChatSession(r.queries, r.transport, new Outbox(r.store), r.net, {
		now: () => new Date('2026-12-02T21:10:00Z'),
		newId: () => `s${String((n += 1))}`,
		later: () => () => undefined,
		signal: (event, data) => signals.push([event, data])
	});
	return { ...r, session, signals };
}

describe('MA-35 AC4: Hide amounts acts at once on this browser, online or offline', () => {
	it('MA-35 AC4: with the network off, /privacy and “hide amounts” hide at once; the words still wait for the chat', async () => {
		const r = signalled(false);
		const stop = r.session.start();
		await r.session.send('/privacy');
		expect(r.signals).toEqual([['privacy', { on: true }]]);
		expect(r.transport.sent).toEqual([]);
		expect(r.session.timeline.messages.map((m) => [m.text, m.delivery])).toEqual([['/privacy', 'waiting']]);
		await r.session.send('show amounts');
		await r.session.send('hide the amounts');
		expect(r.signals.map(([, d]) => d.on)).toEqual([true, false, true]);
		// online, the browser acts at once too, before the chat answers
		r.net.go(true);
		await r.session.send('Show amounts.');
		expect(r.signals.at(-1)).toEqual(['privacy', { on: false }]);
		// a file sent with words is not a setting
		r.session.attachment = { name: 'a.pdf', meta: 'PDF' };
		await r.session.send('hide amounts');
		expect(r.signals).toHaveLength(4);
		stop();
	});
});

describe('MA-35 AC5: a Resume tapped offline waits once, as “resume” typed', () => {
	it('MA-35 AC5: offline, a second tap queues nothing while one waits; it goes once when back', async () => {
		const r = signalled(false);
		const stop = r.session.start();
		const resume = /^\/?resume\.?$/i;
		expect(await r.session.command('resume', resume)).toBe(true);
		expect(await r.session.command('resume', resume)).toBe(false);
		expect(await r.session.command('Resume', resume)).toBe(false);
		expect(r.session.timeline.messages.filter((m) => m.delivery === 'waiting').map((m) => m.text)).toEqual(['resume']);
		r.net.go(true);
		await vi.waitFor(() => {
			expect(r.transport.sent.map((m) => m.text)).toEqual(['resume']);
		});
		// online, once the last one is answered, a new tap sends again
		r.transport.emit({ id: undefined, event: 'message', data: { id: 'reply1', role: 'agent', text: 'Back on.' } });
		expect(await r.session.command('resume', resume)).toBe(true);
		expect(r.transport.sent).toHaveLength(2);
		stop();
	});

	it('MA-35 AC5: online, a double-click on Resume sends one “resume” until it is answered (R2-f53)', async () => {
		const r = signalled(true);
		const stop = r.session.start();
		const resume = /^\/?resume\.?$/i;
		// the second tap lands while the first is still sending
		const first = r.session.command('resume', resume);
		const second = r.session.command('resume', resume);
		expect(await first).toBe(true);
		expect(await second).toBe(false);
		// and while it is sent but not yet answered
		expect(await r.session.command('Resume', resume)).toBe(false);
		expect(r.transport.sent.map((m) => m.text)).toEqual(['resume']);
		// an answer lets the next tap through
		r.transport.emit({ id: undefined, event: 'message', data: { id: 'reply', role: 'agent', text: 'Back on.' } });
		expect(await r.session.command('resume', resume)).toBe(true);
		expect(r.transport.sent).toHaveLength(2);
		// another command is not held back by this one
		expect(await r.session.command('pause', /^\/?pause\.?$/i)).toBe(true);
		stop();
	});
});
