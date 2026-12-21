import { describe, expect, it } from 'vitest';
import { ApiError } from '#lib/api/client.ts';
import type { WealthSource } from '#lib/api/wealth.ts';
import type { KeyValue } from '#lib/chat/outbox.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { SCENES } from '#lib/stub/figures-v5.ts';
import { adminOf } from '#lib/stub/oracle.ts';
import { StubWealthSource } from '#lib/stub/source.ts';
import { buildBudget } from '#lib/stub/budget-page.ts';
import { CorrectionOutbox } from '#lib/wealth/correct-outbox.ts';
import type { Kept, RecordCorrection } from '#lib/wealth/records.ts';
import { recordKey, recordName, SaveId } from './record-correcting.ts';
import { CorrectionQueue, provideCorrections, useCorrections } from './queue.svelte.ts';

function memory(): KeyValue {
	const data = new Map<string, string>();
	return {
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
		},
		count: () => (fns.online?.length ?? 0) + (fns.offline?.length ?? 0)
	};
}

const at = (h: number, m: number) => () => new Date(2026, 11, 2, h, m);
const settle = () => new Promise((r) => setTimeout(r, 0));
/** The household's admin, from household-v5. */
const ADMIN = adminOf().id;
/** Eating out's plan as the figure set holds it (the scenes' November close), and a correction to it. */
const EATING = SCENES.budget_close.plan.find((r) => r.category === 'Eating out')?.plan ?? 0;
const PLAN = { target: 'budget' as const, id: 'plan:Eating out', value: String(EATING + 40), seen: String(EATING) };
const WORDS = `£${String(EATING)} → £${String(EATING + 40)} a month`;
const plan = (h: StubHousehold) =>
	buildBudget(h, { view: 'household', currency: 'GBP' }, new Date(2026, 11, 2, 10, 9)).details.find(
		(d) => d.line === 'spending'
	);

describe('MA-201 AC3: offline corrections, for every page at once', () => {
	it('MA-201 AC3: Save offline keeps it waiting; back online it is sent once, with when, and the pages read again', async () => {
		const h = new StubHousehold();
		const w = net(false);
		let reads = 0;
		const store = memory();
		const q = new CorrectionQueue(
			new CorrectionOutbox(store),
			new StubWealthSource(h, at(10, 9)),
			() => (reads += 1),
			w,
			ADMIN,
			at(10, 9),
			() => 'c1'
		);
		const stop = q.start();
		expect(q.online).toBe(false);
		q.queue('budget:plan:Eating out', { to: 'budget', correction: PLAN }, WORDS, 'the plan');
		expect(q.waiting('budget:plan:Eating out')?.at).toBe(new Date(2026, 11, 2, 10, 9).toISOString());
		expect(h.budgetEdits).toEqual([]);
		// a reload still has it
		expect(new CorrectionOutbox(store).list().map((p) => p.id)).toEqual(['c1']);
		w.set(true);
		await settle();
		expect(q.waiting('budget:plan:Eating out')).toBeUndefined();
		expect(q.result('budget:plan:Eating out')).toEqual({ sent: '10:09' });
		expect(q.head('budget:plan:Eating out')).toBe('Sent at 10:09, when you were back online');
		expect(h.budgetEdits).toHaveLength(1);
		expect(reads).toBe(1);
		const rows = plan(h);
		expect(rows?.kind === 'spending' && rows.rows.find((r) => r.id === 'Eating out')?.saved?.audit).toBe(
			`Audit · Eating out · plan ${WORDS}, from December · ${adminOf().name} · Wed 2 Dec 10:09 · in place`
		);
		// sent once: a second online sends nothing again
		w.set(false);
		w.set(true);
		await settle();
		expect(h.budgetEdits).toHaveLength(1);
		q.forget('budget:plan:Eating out');
		q.forget('budget:plan:Eating out');
		expect(q.head('budget:plan:Eating out')).toBe('Saved');
		stop();
		expect(w.count()).toBe(0);
	});

	it('MA-201 AC3: refused if the record moved while it waited, with the figure it has now; nothing is saved', async () => {
		const h = new StubHousehold();
		const w = net(false);
		const source = new StubWealthSource(h, at(10, 9));
		// a record's correction goes to the api, which refuses with a 409 (MA-459)
		const direct = source.correctRecord.bind(source);
		source.correctRecord = (c) =>
			direct(c).catch(() => Promise.reject(new ApiError(409, 'figure_moved', 'it is £420,000 now')));
		const q = new CorrectionQueue(new CorrectionOutbox(memory()), source, () => undefined, w, ADMIN, at(10, 9));
		q.start();
		const home = { recordId: 'home', field: 'value', value: '428000', seen: '415000', id: 'r1' };
		q.queue(recordKey(home), { to: 'record', correction: home }, '£415,000 → £428,000', 'the value');
		const growth = { target: 'assumption' as const, id: 'valuation_cagr', value: '6.5', seen: '6' };
		q.queue('assumption:valuation_cagr', { to: 'projection', correction: growth }, '6% → 6.5%', 'the assumption');
		q.queue('budget:plan:Eating out', { to: 'budget', correction: PLAN }, WORDS, 'the plan');
		// meanwhile, at another door, each record moves
		await direct({ recordId: 'home', field: 'value', value: '420000', seen: '415000', id: 'r2' });
		await source.correctProjection({ target: 'assumption', id: 'valuation_cagr', value: '7' });
		await source.correctBudget({ target: 'budget', id: 'plan:Eating out', value: '200' });
		w.set(true);
		await settle();
		expect(q.pending).toEqual([]);
		const reason = (key: string) => {
			const r = q.result(key);
			return r && 'refused' in r ? r.refused : undefined;
		};
		expect(reason('record:home:value')).toContain('so it must be read again');
		expect(reason('assumption:valuation_cagr')).toMatch(/ changed while this waited\. It is 7%/);
		expect(reason('budget:plan:Eating out')).toBe('the figure changed while this waited. It is £200 a month now.');
		expect(h.assets.find((a) => a.id === 'home')?.value).toBe(420000);
		expect(q.head('record:home:value')).toBe('Changed at another door');
	});

	it('MA-201 AC3: Don’t send takes it back, and what waited from an earlier visit goes once the page starts online', async () => {
		const h = new StubHousehold();
		const store = memory();
		const off = new CorrectionQueue(
			new CorrectionOutbox(store),
			new StubWealthSource(h),
			() => undefined,
			net(false),
			ADMIN
		);
		off.start();
		const p = off.queue('budget:plan:Eating out', { to: 'budget', correction: PLAN }, 'w', 'the plan');
		off.drop(p.id);
		expect(off.pending).toEqual([]);
		off.queue('budget:plan:Eating out', { to: 'budget', correction: PLAN }, 'w', 'the plan');
		const later = new CorrectionQueue(
			new CorrectionOutbox(store),
			new StubWealthSource(h),
			() => undefined,
			net(true),
			ADMIN
		);
		later.start();
		await settle();
		expect(h.budgetEdits).toHaveLength(1);
		expect(later.pending).toEqual([]);
		await later.flush();
		expect(h.budgetEdits).toHaveLength(1);
	});

	it('is provided only inside the shell', () => {
		expect(() => useCorrections()).toThrow();
		const q = new CorrectionQueue(
			new CorrectionOutbox(undefined),
			{} as WealthSource,
			() => undefined,
			net(true),
			ADMIN
		);
		expect(() => {
			provideCorrections(q);
		}).toThrow();
	});
});

/** The api's correction route alone: what it was sent, and the answer or refusal of each call in turn. */
function route(...answers: (Kept | Error)[]) {
	const sent: RecordCorrection[] = [];
	const source = {
		correctRecord: (c: RecordCorrection) => {
			sent.push(c);
			const a = answers[Math.min(sent.length, answers.length) - 1];
			return a instanceof Error ? Promise.reject(a) : Promise.resolve(a);
		}
	} as unknown as WealthSource;
	return { sent, source };
}
const TOOK: Kept = { version: 47, changed: true, by: adminOf().name, day: 'Mon 21 Dec', time: '09:52' };
const PAID = { recordId: 'isa', field: 'event.17.amount', value: '512.37', seen: '500', id: 'save-1' };
const PAID_KEY = recordKey(PAID);
const lineOf = (q: CorrectionQueue) => {
	const r = q.result(PAID_KEY);
	return r && 'sent' in r ? r.line : undefined;
};

describe('MA-459: a record’s correction, sent to the api', () => {
	it('MA-459 AC27: kept when the api does not answer, sent again with the same id, and its line is the answer’s', async () => {
		const { sent, source } = route(new TypeError('Failed to fetch'), new ApiError(503, 'http_503', ''), TOOK);
		const w = net(false);
		const q = new CorrectionQueue(new CorrectionOutbox(memory()), source, () => undefined, w, ADMIN, at(10, 9));
		const stop = q.start();
		q.queue(PAID_KEY, { to: 'record', correction: PAID }, '£500 → £512.37', 'the figure', 'Elm ISA · paid in');
		expect(q.waiting(PAID_KEY)?.id).toBe('save-1');
		expect(q.unanswered('save-1')).toBe(false);
		for (const calls of [1, 2]) {
			w.set(true);
			await settle();
			expect(sent).toHaveLength(calls);
			expect(q.waiting(PAID_KEY)?.id).toBe('save-1');
			expect(q.unanswered('save-1')).toBe(true);
			w.set(false);
			expect(q.unanswered('save-1')).toBe(false);
		}
		w.set(true);
		await settle();
		expect(sent.map((c) => c.id)).toEqual(['save-1', 'save-1', 'save-1']);
		expect(q.waiting(PAID_KEY)).toBeUndefined();
		expect(lineOf(q)?.audit).toBe(
			`Audit · Elm ISA · paid in £500 → £512.37 · ${adminOf().name} · Mon 21 Dec 09:52 · in place`
		);
		stop();
	});

	it('MA-459 AC27: two tabs send one id', async () => {
		const { sent, source } = route(TOOK);
		const store = memory();
		const nets = [net(false), net(false)];
		const tabs = nets.map(
			(w) => new CorrectionQueue(new CorrectionOutbox(store), source, () => undefined, w, ADMIN, at(10, 9))
		);
		tabs[0]?.queue(PAID_KEY, { to: 'record', correction: PAID }, '£500 → £512.37', 'the figure');
		for (const tab of tabs) tab.start();
		for (const w of nets) w.set(true);
		await settle();
		expect(sent).toHaveLength(2);
		expect(new Set(sent.map((c) => c.id))).toEqual(new Set(['save-1']));
	});

	it('MA-459 AC27: one left by a version that wrote no id is sent under its own', async () => {
		const { sent, source } = route(TOOK);
		const store = memory();
		const { id: _none, ...old } = PAID;
		const left = { id: 'old-1', member: ADMIN, key: PAID_KEY, at: '2026-12-20T10:00:00.000Z', words: 'w', what: 'it' };
		store.setItem('mp.correct.outbox', JSON.stringify([{ ...left, send: { to: 'record', correction: old } }]));
		const q = new CorrectionQueue(new CorrectionOutbox(store), source, () => undefined, net(true), ADMIN);
		q.start();
		await settle();
		expect(sent.map((c) => c.id)).toEqual(['old-1']);
	});

	it('MA-459 AC27: a correction the open page saved takes the place of one still waiting', () => {
		const { source } = route(TOOK);
		const store = memory();
		const q = new CorrectionQueue(new CorrectionOutbox(store), source, () => undefined, net(false), ADMIN);
		q.queue(PAID_KEY, { to: 'record', correction: PAID }, '£500 → £512.37', 'the figure');
		q.taken(PAID_KEY);
		expect(q.waiting(PAID_KEY)).toBeUndefined();
		expect(new CorrectionOutbox(store).list()).toEqual([]);
		q.taken(PAID_KEY);
	});

	it('MA-459 AC27: one id per Save: the same for the same change sent again, new for any other and once done', () => {
		let n = 0;
		const ids = new SaveId(() => `s${String((n += 1))}`);
		expect([ids.for(PAID), ids.for({ ...PAID })]).toEqual(['s1', 's1']);
		expect(ids.for({ ...PAID, value: '513' })).toBe('s2');
		expect(ids.for({ ...PAID, value: '513', seen: '505' })).toBe('s3');
		ids.done();
		expect(ids.for({ ...PAID, value: '513', seen: '505' })).toBe('s4');
		expect(new SaveId().for(PAID)).toMatch(/^[0-9a-f-]{36}$/);
		expect(recordName({ label: 'Value of Home, Reading' })).toBe('Home, Reading');
	});
});
