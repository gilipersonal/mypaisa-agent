/** MA-37 (cs, cdraw): a file in the chat session. A file goes now or fails at once: offline, or when its upload stops,
 * nothing was kept or read and it stays with Try again, never in the outbox and never sent again by itself (typed
 * words still wait). A PDF's password goes once to the transport and is kept nowhere. */
import { QueryClient } from '@tanstack/query-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { StreamFrame } from '#lib/api/stream.ts';
import { chatKeys } from '#lib/api/queries.ts';
import { StubAuditSource } from '#lib/stub/audit.ts';
import { HouseholdClock } from '#lib/stub/clock.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { retryGone } from '#lib/components/chat/thread.ts';
import { FakeTransport, type Clock } from './fake.ts';
import { STUB_PASSWORD } from './test-fixtures.ts';
import { attach } from './files.ts';
import { Outbox, type KeyValue } from './outbox.ts';
import { ChatSession, type Connectivity } from './session.svelte.ts';
import type { Timeline } from './timeline.ts';
import type { CardAction, ChatTransport, Outgoing } from './transport.ts';

const NOW = new Date(Date.UTC(2026, 11, 2, 10, 5));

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

/** A transport whose uploads stop while `down`; it records what it was sent. */
class Wire implements ChatTransport {
	sent: Outgoing[] = [];
	down = false;
	emit: (frame: StreamFrame) => void = () => undefined;
	connect(onFrame: (frame: StreamFrame) => void) {
		this.emit = onFrame;
		return () => undefined;
	}
	send(message: Outgoing) {
		if (this.down) return Promise.reject(new Error('stopped'));
		this.sent.push(message);
		this.emit({ id: undefined, event: 'message', data: { id: message.id, role: 'member', text: message.text } });
		return Promise.resolve();
	}
	choose() {
		return Promise.resolve();
	}
	tap(_card: string, _action: CardAction) {
		return Promise.resolve();
	}
	stop() {
		return Promise.resolve();
	}
}

function memory(): KeyValue & { map: Map<string, string> } {
	const map = new Map<string, string>();
	return {
		map,
		getItem: (k) => map.get(k) ?? null,
		setItem: (k, v) => void map.set(k, v),
		removeItem: (k) => void map.delete(k)
	};
}

function rig(transport: ChatTransport = new Wire(), up = true) {
	const queries = new QueryClient();
	const net = new Net();
	net.up = up;
	const store = memory();
	let n = 0;
	const session = new ChatSession(queries, transport, new Outbox(store), net, {
		now: () => NOW,
		newId: () => `id${String((n += 1))}`
	});
	return { queries, net, store, session, transport };
}

const factsheet = () =>
	attach(new File([new Uint8Array(486 * 1024)], 'Balanced-factsheet.pdf', { type: 'application/pdf' }));

afterEach(() => {
	vi.restoreAllMocks();
});

describe('MA-37 AC1: the File object is kept until Send', () => {
	it('MA-37 AC1: the upload carries the file itself; the conversation carries only its name and description', async () => {
		const wire = new Wire();
		const r = rig(wire);
		r.session.start();
		const held = factsheet();
		r.session.attachment = held;
		await r.session.send('Add this one to my holdings');
		expect(wire.sent[0]?.upload).toBe(held.file);
		expect(wire.sent[0]?.file).toEqual({ name: 'Balanced-factsheet.pdf', meta: 'PDF · 486 KB' });
		expect(r.session.attachment).toBeUndefined();
		expect(r.session.timeline.messages[0]?.file).toStrictEqual({
			name: 'Balanced-factsheet.pdf',
			meta: 'PDF · 486 KB'
		});
	});
});

describe('MA-37 AC2: a file not sent', () => {
	it('MA-37 AC2: offline, a file fails at once and never goes to the outbox; typed words still wait', async () => {
		const wire = new Wire();
		const r = rig(wire, false);
		r.session.start();
		r.session.attachment = factsheet();
		await r.session.send('Add this one to my holdings');
		await r.session.send('What’s due this week?');
		const [file, words] = r.session.timeline.messages;
		expect(file).toMatchObject({ delivery: 'failed', failure: 'offline' });
		expect(words).toMatchObject({ delivery: 'waiting' });
		const outbox = [...r.store.map.values()].join('');
		expect(outbox).toContain('What’s due this week?');
		expect(outbox).not.toContain('Balanced-factsheet.pdf');
		// back online: the words go by themselves; the file never does
		r.net.go(true);
		await vi.waitFor(() => {
			expect(wire.sent.map((m) => m.text)).toEqual(['What’s due this week?']);
		});
		expect(r.session.timeline.messages[0]).toMatchObject({ delivery: 'failed', failure: 'offline' });
		// Try again sends the same file, as the same message
		await r.session.retry(file?.id ?? '');
		expect(wire.sent.at(-1)).toMatchObject({ id: file?.id, file: { name: 'Balanced-factsheet.pdf' } });
		expect(wire.sent.at(-1)?.upload).toBeInstanceOf(File);
		expect(r.session.timeline.messages[0]?.failure).toBeUndefined();
		// a second Try again has nothing left to send
		await r.session.retry(file?.id ?? '');
		expect(wire.sent.filter((m) => m.id === file?.id)).toHaveLength(1);
	});

	it('MA-37 AC2: the upload that stops says so, and Try again while still offline fails again at once', async () => {
		const wire = new Wire();
		wire.down = true;
		const r = rig(wire);
		r.session.start();
		r.session.attachment = factsheet();
		await r.session.send('');
		const id = r.session.timeline.messages[0]?.id ?? '';
		expect(r.session.timeline.messages[0]).toMatchObject({ delivery: 'failed', failure: 'stopped' });
		r.net.go(false);
		await r.session.retry(id);
		expect(r.session.timeline.messages[0]).toMatchObject({ delivery: 'failed', failure: 'offline' });
		r.net.go(true);
		wire.down = false;
		await r.session.retry(id);
		expect(r.session.timeline.messages[0]?.delivery).toBe('sent');
	});

	it('MA-37 AC2: after Try again the focus goes to the composer only once its button has gone (R2-f6)', async () => {
		const wire = new Wire();
		wire.down = true;
		const r = rig(wire);
		r.session.start();
		r.session.attachment = factsheet();
		await r.session.send('');
		const id = r.session.timeline.messages[0]?.id ?? '';
		// stopped again, or offline: Try again stays, and so does the focus on it
		await r.session.retry(id);
		expect(retryGone(r.session.timeline.messages, id)).toBe(false);
		r.net.go(false);
		await r.session.retry(id);
		expect(retryGone(r.session.timeline.messages, id)).toBe(false);
		// sent: the button has gone, so the composer takes the focus
		r.net.go(true);
		wire.down = false;
		await r.session.retry(id);
		expect(retryGone(r.session.timeline.messages, id)).toBe(true);
	});

	it('MA-37 AC6: Read it into a card is his own message; offline it fails at once', async () => {
		const wire = new Wire();
		const r = rig(wire, false);
		r.session.start();
		await r.session.readFile('told');
		expect(r.session.timeline.messages[0]).toMatchObject({ text: 'Read it into a card', failure: 'offline' });
		r.net.go(true);
		await r.session.readFile('told');
		expect(wire.sent.at(-1)).toMatchObject({ text: 'Read it into a card', read: 'told' });
	});
});

describe('MA-37 AC4: the password is sent once and kept nowhere', () => {
	function stub() {
		const clock: Clock = {
			now: () => NOW,
			later: (fn) => {
				queueMicrotask(fn);
				return () => undefined;
			}
		};
		const household = new StubHousehold();
		const days = new HouseholdClock(household.today, NOW);
		const fake = new FakeTransport(clock, 1, 1, household, undefined, undefined, {
			days,
			files: new StubAuditSource({ household, days, now: () => NOW })
		});
		return rig(fake);
	}

	it('MA-37 AC4: not in the timeline, the query cache, the session’s public fields, its attachment, the outbox, localStorage or a log', async () => {
		const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((k) =>
			vi.spyOn(console, k).mockImplementation(() => undefined)
		);
		const local = memory();
		vi.stubGlobal('localStorage', local);
		const r = stub();
		r.session.start();
		r.session.attachment = attach(
			new File([new Uint8Array(96 * 1024)], 'SBI-PPF-statement.pdf', { type: 'application/pdf' })
		);
		await r.session.send('');
		await vi.waitFor(() => {
			expect(r.session.timeline.messages.some((m) => m.secret === 'SBI-PPF-statement.pdf')).toBe(true);
		});
		expect(await r.session.unlock('wrong-one')).toBe(true);
		await vi.waitFor(() => {
			expect(r.session.timeline.messages.some((m) => m.id.endsWith('.wrong.1'))).toBe(true);
		});
		expect(await r.session.unlock(STUB_PASSWORD)).toBe(true);
		await vi.waitFor(() => {
			expect(r.session.timeline.messages.some((m) => m.cards?.some((c) => c.id.endsWith('.open.file')))).toBe(true);
		});
		// the member's own line says it was sent and not kept, and holds no password
		const sent = r.session.timeline.messages.filter((m) => m.secretSent);
		expect(sent).toHaveLength(2);
		expect(sent.every((m) => m.text === '')).toBe(true);
		for (const secret of [STUB_PASSWORD, 'wrong-one']) {
			expect(JSON.stringify(r.queries.getQueryData<Timeline>(chatKeys.timeline))).not.toContain(secret);
			expect(
				JSON.stringify(
					r.queries
						.getQueryCache()
						.getAll()
						.map((q) => q.state.data)
				)
			).not.toContain(secret);
			expect(JSON.stringify(Object.entries(r.session))).not.toContain(secret);
			expect(JSON.stringify([r.session.attachment])).not.toContain(secret);
			expect([...r.store.map.values()].join('')).not.toContain(secret);
			expect([...local.map.values()].join('')).not.toContain(secret);
			for (const log of logs) expect(JSON.stringify(log.mock.calls)).not.toContain(secret);
		}
		vi.unstubAllGlobals();
	});

	it('MA-37 AC4: offline, or with nothing asked, a password is not sent', async () => {
		const r = stub();
		r.session.start();
		expect(await r.session.unlock('anything')).toBe(false);
		r.session.attachment = attach(
			new File([new Uint8Array(96 * 1024)], 'SBI-PPF-statement.pdf', { type: 'application/pdf' })
		);
		await r.session.send('');
		await vi.waitFor(() => {
			expect(r.session.timeline.messages.some((m) => m.secret)).toBe(true);
		});
		expect(await r.session.unlock('')).toBe(false);
		r.net.go(false);
		expect(await r.session.unlock(STUB_PASSWORD)).toBe(false);
		expect(r.session.timeline.messages.some((m) => m.secretSent)).toBe(false);
	});
});
