import { describe, expect, it } from 'vitest';
import type { KeyValue } from '#lib/chat/outbox.ts';
import { CorrectionOutbox, type PendingCorrection } from './correct-outbox.ts';

function memory(): KeyValue & { data: Map<string, string> } {
	const data = new Map<string, string>();
	return {
		data,
		getItem: (k) => data.get(k) ?? null,
		setItem: (k, v) => void data.set(k, v),
		removeItem: (k) => void data.delete(k)
	};
}

const blocked: KeyValue = {
	getItem: () => {
		throw new Error('blocked');
	},
	setItem: () => {
		throw new Error('blocked');
	},
	removeItem: () => {
		throw new Error('blocked');
	}
};

const plan = (id: string, value = '220', at = '2026-10-26T10:05:00.000Z'): PendingCorrection => ({
	id,
	key: 'budget:plan:Eating out',
	at,
	words: '£180 → £220 a month',
	what: 'the plan',
	send: { to: 'budget', correction: { target: 'budget', id: 'plan:Eating out', value, seen: '180' } }
});

const value = (id: string): PendingCorrection => ({
	id,
	key: 'record:home:value',
	at: '2026-10-26T10:06:00.000Z',
	words: '£415,000 → £428,000',
	what: 'the value',
	send: { to: 'record', correction: { recordId: 'home', field: 'value', value: '428000', seen: '415000' } }
});

describe('MA-201 AC3: a correction saved offline waits in this browser and is sent once', () => {
	it('MA-201 AC3: kept with its clock across a reload; a second word for the same figure replaces the first', () => {
		const store = memory();
		const box = new CorrectionOutbox(store);
		box.add(plan('a'));
		box.add(value('b'));
		box.add(plan('c', '240'));
		const again = new CorrectionOutbox(store).list();
		expect(again.map((p) => p.id)).toEqual(['b', 'c']);
		expect(again[1]?.at).toBe('2026-10-26T10:05:00.000Z');
		box.remove('b');
		box.remove('c');
		expect(store.data.size).toBe(0);
	});

	it('MA-201 AC3: sent oldest first, each once, even when the connection comes back twice', async () => {
		const box = new CorrectionOutbox(memory());
		box.add(plan('a'));
		box.add(value('b'));
		const sent: string[] = [];
		let release: () => void = () => undefined;
		const slow = new Promise<void>((r) => (release = r));
		const first = box.flush(
			async (p) => {
				sent.push(p.id);
				if (p.id === 'a') await slow;
			},
			() => false
		);
		expect(
			await box.flush(
				() => Promise.resolve(),
				() => false
			)
		).toEqual([]);
		release();
		const done = await first;
		expect(sent).toEqual(['a', 'b']);
		expect(done.map((o) => ('sent' in o ? o.pending.id : 'refused'))).toEqual(['a', 'b']);
		expect(box.list()).toEqual([]);
		expect(
			await box.flush(
				() => Promise.reject(new Error('never')),
				() => false
			)
		).toEqual([]);
	});

	it('MA-201 AC3: refused if the record moved meanwhile: it leaves with the reason and the rest still go', async () => {
		const box = new CorrectionOutbox(memory());
		box.add(plan('a'));
		box.add(value('b'));
		const done = await box.flush(
			(p) =>
				p.id === 'a'
					? Promise.reject(new Error('the figure changed while this waited. It is £200 a month now.'))
					: Promise.resolve(),
			() => false
		);
		expect(done).toEqual([
			{ pending: plan('a'), refused: 'the figure changed while this waited. It is £200 a month now.' },
			{ pending: value('b'), sent: true }
		]);
		expect(box.list()).toEqual([]);
		const odd = new CorrectionOutbox(memory());
		odd.add(plan('x'));
		expect(
			await odd.flush(
				() => Promise.reject(new Error('plain')),
				() => false
			)
		).toMatchObject([{ refused: 'plain' }]);
		odd.add(plan('y'));
		expect(
			await odd.flush(
				// eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- a reason that is not an Error
				() => Promise.reject('a bare reason'),
				() => false
			)
		).toMatchObject([{ refused: 'a bare reason' }]);
	});

	it('MA-201 AC3: when the connection goes again mid-send, nothing is refused and the rest waits', async () => {
		const box = new CorrectionOutbox(memory());
		box.add(plan('a'));
		box.add(value('b'));
		const done = await box.flush(
			() => Promise.reject(new TypeError('Failed to fetch')),
			() => true
		);
		expect(done).toEqual([]);
		expect(box.list().map((p) => p.id)).toEqual(['a', 'b']);
	});

	it('reads nothing it cannot trust, and lives for the page when storage is missing or blocked', () => {
		const store = memory();
		store.setItem('mp.correct.outbox', 'not json');
		expect(new CorrectionOutbox(store).list()).toEqual([]);
		store.setItem('mp.correct.outbox', JSON.stringify({ id: 'a' }));
		expect(new CorrectionOutbox(store).list()).toEqual([]);
		store.setItem(
			'mp.correct.outbox',
			JSON.stringify([plan('a'), { ...plan('b'), send: { to: 'elsewhere', correction: {} } }, null, { id: 'c' }])
		);
		expect(new CorrectionOutbox(store).list().map((p) => p.id)).toEqual(['a']);
		store.setItem('mp.correct.outbox', JSON.stringify([{ ...plan('d'), send: { to: 'budget', correction: null } }]));
		expect(new CorrectionOutbox(store).list()).toEqual([]);
		const none = new CorrectionOutbox(undefined);
		none.add(plan('a'));
		expect(none.list()).toEqual([]);
		const shut = new CorrectionOutbox(blocked);
		shut.add(plan('a'));
		shut.remove('a');
		expect(shut.list()).toEqual([]);
	});
});
