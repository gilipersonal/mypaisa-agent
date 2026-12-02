import { describe, expect, it } from 'vitest';
import type { WealthSource } from '#lib/api/wealth.ts';
import type { KeyValue } from '#lib/chat/outbox.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { StubWealthSource } from '#lib/stub/source.ts';
import { buildBudget } from '#lib/stub/budget-page.ts';
import { CorrectionOutbox } from '#lib/wealth/correct-outbox.ts';
import { recordKey } from './record-correcting.ts';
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

const at = (h: number, m: number) => () => new Date(2026, 10, 6, h, m);
const settle = () => new Promise((r) => setTimeout(r, 0));
const PLAN = { target: 'budget' as const, id: 'plan:Eating out', value: '220', seen: '180' };
const plan = (h: StubHousehold) =>
	buildBudget(h, { view: 'household', currency: 'GBP' }, new Date(2026, 10, 6, 10, 9)).details.find(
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
			'arun',
			at(10, 9),
			() => 'c1'
		);
		const stop = q.start();
		expect(q.online).toBe(false);
		q.queue('budget:plan:Eating out', { to: 'budget', correction: PLAN }, '£180 → £220 a month', 'the plan');
		expect(q.waiting('budget:plan:Eating out')?.at).toBe(new Date(2026, 10, 6, 10, 9).toISOString());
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
			'Audit · Eating out · plan £180 → £220 a month, from November · Arun · Fri 6 Nov 10:09 · in place'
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
		const q = new CorrectionQueue(new CorrectionOutbox(memory()), source, () => undefined, w, 'arun', at(10, 9));
		q.start();
		const home = { recordId: 'home', field: 'value', value: '428000', seen: '415000' };
		q.queue(recordKey(home), { to: 'record', correction: home }, '£415,000 → £428,000', 'the value');
		const salary = { target: 'assumption' as const, id: 'pay_arun', value: '4.8', seen: '4.17' };
		q.queue('assumption:pay_arun', { to: 'projection', correction: salary }, '4.17% → 4.8%', 'the assumption');
		q.queue('budget:plan:Eating out', { to: 'budget', correction: PLAN }, '£180 → £220 a month', 'the plan');
		// meanwhile, at another door, each record moves
		await source.correctRecord({ recordId: 'home', field: 'value', value: '420000', seen: '415000' });
		await source.correctProjection({ target: 'assumption', id: 'pay_arun', value: '5' });
		await source.correctBudget({ target: 'budget', id: 'plan:Eating out', value: '200' });
		w.set(true);
		await settle();
		expect(q.pending).toEqual([]);
		const reason = (key: string) => {
			const r = q.result(key);
			return r && 'refused' in r ? r.refused : undefined;
		};
		expect(reason('record:home:value')).toContain('It was £415,000 here and is £420,000 now');
		expect(reason('assumption:pay_arun')).toBe('Arun’s salary growth changed while this waited. It is 5% now.');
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
			'arun'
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
			'arun'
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
			'arun'
		);
		expect(() => {
			provideCorrections(q);
		}).toThrow();
	});
});
