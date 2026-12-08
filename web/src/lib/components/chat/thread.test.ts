import { QueryClient } from '@tanstack/query-core';
import { describe, expect, it, vi } from 'vitest';
import { FakeTransport, type Clock } from '#lib/chat/fake.ts';
import { Outbox, type KeyValue } from '#lib/chat/outbox.ts';
import { ChatSession } from '#lib/chat/session.svelte.ts';
import type { ChatMessage, Timeline } from '#lib/chat/timeline.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { StubPause } from '#lib/stub/pause.ts';
import type { QuestionCard } from '#lib/cards/flow.ts';
import { suggestionsFor } from '#lib/chat/chips.ts';
import {
	chipAction,
	focusAfterAnswer,
	freshThread,
	holdsOffline,
	openQuestion,
	spokenChange,
	typedOffline,
	waitingFor,
	type Spoken
} from './thread.ts';

const at = '2026-11-05T20:41:00Z';
const msg = (over: Partial<ChatMessage>): ChatMessage => ({ id: 'm', role: 'member', at, text: 'hi', ...over });

describe('a new conversation', () => {
	it('starts empty and keeps the stream’s place', () => {
		const t: Timeline = {
			lastEventId: 42,
			messages: [msg({ id: 'a', delivery: 'sent' }), msg({ id: 'a', role: 'agent', phase: 'done' })]
		};
		expect(freshThread(t)).toEqual({ lastEventId: 42, messages: [] });
	});

	it('keeps what is still waiting or going', () => {
		const waiting = msg({ id: 'w', delivery: 'waiting' });
		const sending = msg({ id: 's', delivery: 'sending' });
		const t: Timeline = { lastEventId: 3, messages: [msg({ id: 'x', delivery: 'sent' }), waiting, sending] };
		expect(freshThread(t).messages).toEqual([waiting, sending]);
	});
});

describe('a tap while offline', () => {
	it('holds a Confirm', () => {
		expect(holdsOffline('confirm', false)).toBe(true);
	});

	it('lets a Confirm through online, and every other tap either way', () => {
		expect(holdsOffline('confirm', true)).toBe(false);
		expect(holdsOffline('edit', false)).toBe(false);
		expect(holdsOffline('cancel', false)).toBe(false);
		expect(holdsOffline('checkin.type', false)).toBe(false);
	});

	it('MA-263 AC2: holds a way’s Confirm and an Undo, and lets Show them again and Go through', () => {
		expect(holdsOffline('way.pot', false)).toBe(true);
		expect(holdsOffline('undo.pot', false)).toBe(true);
		expect(holdsOffline('way.pot', true)).toBe(false);
		expect(holdsOffline('ways.floor', false)).toBe(false);
		expect(holdsOffline('go.budget', false)).toBe(false);
	});
});

function memory(): KeyValue {
	const map = new Map<string, string>();
	return {
		getItem: (k) => map.get(k) ?? null,
		setItem: (k, v) => void map.set(k, v),
		removeItem: (k) => void map.delete(k)
	};
}

describe('MA-35 AC5: the pause card’s Resume and Try again, tapped offline', () => {
	it('MA-35 AC5: offline they are the member’s typed words, once; online they are the card’s own taps', () => {
		expect(typedOffline('basics.resume', false)).toMatchObject({ text: 'resume' });
		expect(typedOffline('basics.again', false)).toMatchObject({ text: 'pause' });
		expect(typedOffline('basics.resume', true)).toBeUndefined();
		expect(typedOffline('basics.show', false)).toBeUndefined();
		expect(typedOffline('basics.again', false)?.same.test('/pause')).toBe(true);
	});

	it('MA-35 AC5: with the network off, the card’s Resume resumes nothing until the connection is back', async () => {
		const queue: (() => void)[] = [];
		const clock: Clock = {
			now: () => new Date('2026-12-02T21:10:00Z'),
			later: (fn) => {
				queue.push(fn);
				return () => undefined;
			}
		};
		const run = () => {
			while (queue.length > 0) queue.shift()?.();
		};
		const pause = new StubPause();
		pause.pause({ by: 'someone', at: '2026-12-02T20:00:00Z' });
		const h = new StubHousehold();
		const fake = new FakeTransport(clock, 1, 1, h, undefined, undefined, { pause });
		let up = false;
		const fns: Record<string, (() => void)[]> = { online: [], offline: [] };
		const net = {
			online: () => up,
			addEventListener: (t: 'online' | 'offline', fn: () => void) => void fns[t]?.push(fn),
			removeEventListener: () => undefined
		};
		const session = new ChatSession(new QueryClient(), fake, new Outbox(memory()), net, {
			now: () => clock.now(),
			newId: () => `id${String(queue.length)}${String(Math.random())}`,
			later: () => () => undefined
		});
		const stop = session.start();
		run();
		// as ChatPanel does: offline, the card's Resume (and a second tap) go through the outbox as "resume"
		for (const tap of ['basics.resume', 'basics.resume'] as const) {
			const typed = typedOffline(tap, session.online);
			if (typed) await session.command(typed.text, typed.same);
		}
		run();
		expect(pause.get()).toBeDefined();
		expect(session.timeline.messages.filter((m) => m.delivery === 'waiting').map((m) => m.text)).toEqual(['resume']);
		up = true;
		for (const fn of fns.online ?? []) fn();
		await vi.waitFor(() => {
			run();
			expect(pause.get()).toBeUndefined();
		});
		stop();
	});
});

describe('MA-35 AC1: what the composer says while the conversation waits', () => {
	const card = (id: string, body: Record<string, unknown>, type = 'question') => ({
		type,
		version: 1,
		id,
		fallback: id,
		body
	});
	const agent = (cards: unknown[]): ChatMessage => msg({ id: 'a', role: 'agent', phase: 'done', cards } as never);

	it('MA-35 AC1: a question’s own words, an answer saving, an open Confirm that names its words; else nothing', () => {
		const open = card('q', {
			over: 'o',
			title: 't',
			state: 'open',
			answers: [{ id: 'x', label: 'X' }],
			placeholder: 'P'
		});
		const saving = card('f', { over: 'o', title: 't', state: 'folded', answers: [], fold: { rows: [], saving: true } });
		const saved = card('f', { over: 'o', title: 't', state: 'folded', answers: [], fold: { rows: [] } });
		const confirm = card(
			'c',
			{ over: 'o', title: 't', rows: [], state: 'open', placeholder: 'Or say what to change' },
			'confirm'
		);
		const plain = card('c', { over: 'o', title: 't', rows: [], state: 'open' }, 'confirm');
		expect(waitingFor([agent([open])])).toBe('P');
		expect(waitingFor([agent([saving])])).toBe('Saving your answer…');
		expect(waitingFor([agent([saved])])).toBeUndefined();
		expect(waitingFor([agent([confirm])])).toBe('Or say what to change');
		expect(waitingFor([agent([plain])])).toBeUndefined();
		expect(waitingFor([agent([open, saving])])).toBe('Saving your answer…');
		expect(openQuestion([agent([open, saving])])).toBe('q');
		expect(openQuestion([agent([saved])])).toBeUndefined();
	});
});

describe('MA-35 AC1: the focus and the spoken words as the setup moves (review round 2)', () => {
	const question = (id: string, state: 'open' | 'folded', saving = false): QuestionCard => ({
		type: 'question',
		version: 1,
		id,
		fallback: id,
		body: {
			over: 'Setup · 1 of 3',
			title: 'Which currency should totals be in?',
			state,
			answers: state === 'open' ? [{ id: 'GBP', label: 'Pounds (GBP)' }] : [],
			...(state === 'folded' ? { fold: { rows: [{ label: 'Base currency', value: 'Pounds (GBP)' }], saving } } : {})
		}
	});
	const turn = (cards: QuestionCard[]): ChatMessage => ({ id: 'setup', role: 'agent', at: '', text: '', cards });

	it('MA-35 AC1: an answer tapped: its fold while it saves, then the next question, or the composer at the end (R2-f50)', () => {
		// the tapped question still open: nothing moves yet
		expect(
			focusAfterAnswer([turn([question('setup.currency.1', 'open')])], 'setup', 'setup.currency.1')
		).toBeUndefined();
		// saving: the fold takes it
		expect(focusAfterAnswer([turn([question('setup.fold', 'folded', true)])], 'setup', 'setup.currency.1')).toEqual({
			kind: 'fold',
			id: 'setup.fold'
		});
		// saved, with the next question asked: the next question's first answer takes it
		expect(
			focusAfterAnswer(
				[turn([question('setup.fold', 'folded'), question('setup.hold.2', 'open')])],
				'setup',
				'setup.currency.1'
			)
		).toEqual({ kind: 'next' });
		// saved, and none to come: the composer
		expect(focusAfterAnswer([turn([question('setup.fold', 'folded')])], 'setup', 'setup.often.3')).toEqual({
			kind: 'composer'
		});
	});

	it('MA-35 AC1: the polite region speaks only what changed in a reply sent again (R2-f51)', () => {
		const welcome = 'Welcome to MyPaisa. Three questions to set up.';
		const first: Spoken = { id: 'setup', parts: [welcome, 'Setup · 1 of 3: Which currency? Pounds (GBP).'] };
		expect(spokenChange(undefined, first)).toBe(`${welcome} Setup · 1 of 3: Which currency? Pounds (GBP).`);
		const saving: Spoken = { id: 'setup', parts: [welcome, 'Base currency: Pounds (GBP). Saving your answer…'] };
		expect(spokenChange(first, saving)).toBe('Base currency: Pounds (GBP). Saving your answer…');
		expect(spokenChange(saving, saving)).toBe('');
		// another reply is spoken whole
		expect(spokenChange(saving, { id: 'm2', parts: ['Amounts shown again on this browser.', ''] })).toBe(
			'Amounts shown again on this browser.'
		);
	});
});

describe('MA-35 AC5: the Resume chip resumes through the pause (review round 2)', () => {
	it('MA-35 AC5: the chip’s Resume and Help’s /resume go to the pause, as the line’s Resume does (R2-f54)', () => {
		const chip = suggestionsFor([], { admin: true, paused: true }).find((c) => c.label === 'Resume');
		expect(chip).toBeDefined();
		expect(chipAction(chip?.run ?? '')).toBe('resume');
		expect(chipAction('/resume')).toBe('resume');
		expect(chipAction('chat.file')).toBe('file');
		expect(chipAction('chat.add')).toBe('add');
		expect(chipAction('What’s our net worth?')).toBe('send');
		expect(chipAction('resume the digest')).toBe('send');
	});
});
