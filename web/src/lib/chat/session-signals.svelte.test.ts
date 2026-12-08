/** MA-35: the frames the door acts on beside the conversation reach the shell: Hide amounts, the pause, the setup's
 * currency, and the owner's /invite. Anything else is the timeline's alone. */
import { QueryClient } from '@tanstack/query-core';
import { describe, expect, it } from 'vitest';
import type { StreamFrame } from '#lib/api/stream.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { StubPause } from '#lib/stub/pause.ts';
import { FakeTransport } from './fake.ts';
import { Outbox } from './outbox.ts';
import { ChatSession } from './session.svelte.ts';
import type { ChatTransport } from './transport.ts';

class Wire implements ChatTransport {
	emit: (frame: StreamFrame) => void = () => undefined;
	connect(onFrame: (frame: StreamFrame) => void) {
		this.emit = onFrame;
		return () => undefined;
	}
	send = () => Promise.resolve();
	choose = () => Promise.resolve();
	tap = () => Promise.resolve();
	stop = () => Promise.resolve();
}

const net = { online: () => true, addEventListener: () => undefined, removeEventListener: () => undefined };

describe('MA-35 AC4 AC5: the session hands the door its signals', () => {
	it('MA-35 AC4: privacy, household.paused, settings.currency and open go to the shell; the rest do not', () => {
		const wire = new Wire();
		const got: [string, unknown][] = [];
		const session = new ChatSession(new QueryClient(), wire, new Outbox(undefined), net, {
			signal: (event, data) => got.push([event, data])
		});
		session.start();
		wire.emit({ id: 1, event: 'privacy', data: { on: true } });
		wire.emit({ id: 2, event: 'household.paused', data: { paused: false } });
		wire.emit({ id: 3, event: 'settings.currency', data: { currency: 'INR' } });
		wire.emit({ id: 4, event: 'open', data: { page: 'admin/people' } });
		wire.emit({ id: 5, event: 'delta', data: { turn_id: 'x', text: 'hi' } });
		wire.emit({ id: 6, event: 'privacy', data: null });
		expect(got).toEqual([
			['privacy', { on: true }],
			['household.paused', { paused: false }],
			['settings.currency', { currency: 'INR' }],
			['open', { page: 'admin/people' }]
		]);
	});

	it('MA-35 AC4: with no shell listening, a signal is applied to nothing and breaks nothing', () => {
		const wire = new Wire();
		const session = new ChatSession(new QueryClient(), wire, new Outbox(undefined), net);
		session.start();
		expect(() => {
			wire.emit({ id: 1, event: 'privacy', data: { on: true } });
		}).not.toThrow();
	});
});

describe('MA-35 AC5: “pause” typed offline waits in the outbox', () => {
	it('MA-35 AC5: nothing is paused until the connection is back; then it goes once, and pauses', async () => {
		let up = false;
		const fns = new Map<string, () => void>();
		const offlineNet = {
			online: () => up,
			addEventListener: (type: string, fn: () => void) => fns.set(type, fn),
			removeEventListener: () => undefined
		};
		const map = new Map<string, string>();
		const kv = {
			getItem: (k: string) => map.get(k) ?? null,
			setItem: (k: string, v: string) => map.set(k, v),
			removeItem: (k: string) => map.delete(k)
		};
		const pause = new StubPause();
		const jobs: (() => void)[] = [];
		const clock = {
			now: () => new Date('2026-12-02T21:10:00Z'),
			later: (fn: () => void) => {
				jobs.push(fn);
				return () => undefined;
			}
		};
		const fake = new FakeTransport(clock, 1, 1, new StubHousehold(), undefined, undefined, { pause });
		const outbox = new Outbox(kv);
		const session = new ChatSession(new QueryClient(), fake, outbox, offlineNet, { newId: () => 'p1' });
		session.start();
		await session.send('pause');
		expect(outbox.list().map((p) => p.text)).toEqual(['pause']);
		expect(session.timeline.messages.at(-1)).toMatchObject({ text: 'pause', delivery: 'waiting' });
		expect(pause.get()).toBeUndefined();
		up = true;
		fns.get('online')?.();
		await Promise.resolve();
		await Promise.resolve();
		while (jobs.length > 0) jobs.shift()?.();
		expect(outbox.list()).toEqual([]);
		expect(pause.get()?.at).toBe('2026-12-02T21:10:00.000Z');
	});
});
