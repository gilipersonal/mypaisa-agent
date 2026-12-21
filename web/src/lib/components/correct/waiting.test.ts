import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { memberKeys } from '#lib/api/queries.ts';
import type { WealthSource } from '#lib/api/wealth.ts';
import { AppSession } from '#lib/auth/session.ts';
import { Outbox, type KeyValue } from '#lib/chat/outbox.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { SCENES } from '#lib/stub/figures-v5.ts';
import { adminOf, nonAdmins } from '#lib/stub/oracle.ts';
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
/** The household's admin and a member who is not one, from household-v5. */
const ADMIN = adminOf().id;
const MEMBER = nonAdmins()[0]?.id ?? '';
/** Eating out's plan as the figure set holds it (the scenes' November close), and a correction to it. */
const EATING = SCENES.budget_close.plan.find((r) => r.category === 'Eating out')?.plan ?? 0;
const PLAN = { target: 'budget' as const, id: 'plan:Eating out', value: String(EATING + 40), seen: String(EATING) };
const WORDS = `£${String(EATING)} → £${String(EATING + 40)} a month`;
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
		// MA-185: the session is the api's; A is signed in as the members answer names A
		const session = new AppSession({
			store,
			baseUrl: 'http://api.test',
			fetch: () => Promise.reject(new Error('no api'))
		});
		session.queries.setQueryData(memberKeys.all, { me: ADMIN, members: [] });
		const a = page(store, h, ADMIN, false);
		a.q.queue(FIGURE, { to: 'budget', correction: PLAN }, WORDS, 'the plan');
		new Outbox(store).add({ id: 'm1', text: 'Paid the plumber £120', at: '2026-11-06T10:09:00.000Z' });
		expect(seen(a.q, true)).toContain(LINE);
		a.stop();
		// signing out (or the session ending) forgets what A queued and did not send: the corrections and the chat's outbox
		session.forget();
		expect(new CorrectionOutbox(store).list()).toEqual([]);
		expect(new Outbox(store).list()).toEqual([]);
		session.queries.setQueryData(memberKeys.all, { me: MEMBER, members: [] });
		const b = page(store, h, MEMBER, true);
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
		const a = page(store, h, ADMIN, false);
		a.q.queue(FIGURE, { to: 'budget', correction: PLAN }, WORDS, 'the plan');
		a.stop();
		// another admin on the same browser, online: A's correction stays A's, unsent, and B's own does not replace it
		const b = page(store, h, 'priya', true);
		await settle();
		expect(h.budgetEdits).toEqual([]);
		expect(b.q.pending).toEqual([]);
		expect(seen(b.q, true)).not.toContain(LINE);
		b.w.set(false);
		b.q.queue(
			FIGURE,
			{ to: 'budget', correction: { ...PLAN, value: '250' } },
			`£${String(EATING)} → £250 a month`,
			'the plan'
		);
		expect(new CorrectionOutbox(store).list().map((p) => p.member)).toEqual([ADMIN, 'priya']);
		b.w.set(true);
		await settle();
		expect(h.budgetEdits).toHaveLength(1);
		expect(new CorrectionOutbox(store).list().map((p) => p.member)).toEqual([ADMIN]);
		b.stop();
		// A signs in again: their own correction is theirs to see and send
		const back = page(store, h, ADMIN, false);
		expect(back.q.waiting(FIGURE)?.words).toBe(WORDS);
		expect(seen(back.q, true)).toContain(LINE);
		back.stop();
	});

	it('MA-201 S1: a member who is not an admin never sees the waiting line or Don’t send, nor a refusal', async () => {
		const store = memory();
		const h = new StubHousehold();
		const source = new StubWealthSource(h);
		const w = net(false);
		const q = new CorrectionQueue(new CorrectionOutbox(store), source, () => undefined, w, MEMBER);
		q.start();
		q.queue(FIGURE, { to: 'budget', correction: PLAN }, WORDS, 'the plan');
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

describe('MA-459: a record’s waiting and saved lines', () => {
	const cases = [
		{ field: 'event.17.amount', value: '512.37', seen: '500', words: '£500 → £512.37' },
		{ field: 'account_number', value: '112233445577', seen: '112233445566', words: '1122 3344 5566 → 1122 3344 5577' }
	];
	const answered = { version: 47, changed: true, by: 'Mira', day: 'Mon 21 Dec', time: '09:52' };

	for (const { words, ...c } of cases)
		it(`MA-459 AC27: under Hide amounts no figure shows while it waits, unanswered or saved (${c.field})`, async () => {
			const key = `record:isa:${c.field}`;
			const w = net(false);
			let answers = false;
			const source = {
				correctRecord: () => (answers ? Promise.resolve(answered) : Promise.reject(new TypeError('Failed to fetch')))
			} as unknown as WealthSource;
			const q = new CorrectionQueue(new CorrectionOutbox(memory()), source, () => undefined, w, ADMIN);
			q.start();
			q.queue(
				key,
				{ to: 'record', correction: { recordId: 'isa', ...c, id: 's1' } },
				words,
				'the figure',
				'Elm ISA · it'
			);
			const drawn = (hide: boolean) =>
				render(WaitingCases, { props: { admin: true, queue: q, figure: key, hide } }).body;
			const check = (says: string) => {
				expect(drawn(false)).toContain(says);
				expect(drawn(false)).toContain(words);
				expect(drawn(true)).toContain(says);
				expect(drawn(true)).toContain('•••• → ');
				for (const figure of words.split(' → ')) expect(drawn(true)).not.toContain(figure);
			};
			check('You’re offline.');
			w.set(true);
			await settle();
			check('MyPaisa did not answer.');
			expect(drawn(false)).not.toContain('You’re offline.');
			answers = true;
			w.set(false);
			w.set(true);
			await settle();
			check('when you were back online');
			expect(drawn(false)).toContain('Mira · Mon 21 Dec 09:52 · in place');
			expect(drawn(false)).not.toContain('Open in Audit');
			// only where the pencil is
			expect(render(WaitingCases, { props: { admin: false, queue: q, figure: key } }).body).not.toContain('Elm ISA');
		});
});
