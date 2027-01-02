// MA-502: what this device keeps of what was looked at: ids alone, and not past a sign-out.
import { describe, expect, it } from 'vitest';
import type { KeyValue } from '#lib/chat/outbox.ts';
import { dropLate, keepLate, lateOf } from './late.ts';

function kept(held: Record<string, string> = {}) {
	const map = new Map(Object.entries(held));
	const store: KeyValue = {
		getItem: (k) => map.get(k) ?? null,
		setItem: (k, v) => void map.set(k, v),
		removeItem: (k) => void map.delete(k)
	};
	return { map, store };
}
const blocked: KeyValue = {
	getItem: () => { throw new Error('blocked'); },
	setItem: () => { throw new Error('blocked'); },
	removeItem: () => { throw new Error('blocked'); }
}; // prettier-ignore

describe('MA-502: looked at lately', () => {
	it('MA-502: the newest is first, each once, and no more than eight are kept', () => {
		const { store, map } = kept();
		for (const id of ['a', 'b', 'a']) keepLate(store, 'assets', id);
		expect(lateOf(store, 'assets')).toEqual(['a', 'b']);
		expect(lateOf(store, 'debts')).toEqual([]);
		for (let i = 0; i < 12; i++) keepLate(store, 'debts', String(i));
		expect(lateOf(store, 'debts')).toHaveLength(8);
		expect([...map.keys()].sort()).toEqual(['mp.find.assets', 'mp.find.debts']);
	});

	it('MA-502: a sign-out drops both pages’', () => {
		const { store, map } = kept();
		keepLate(store, 'assets', 'a');
		keepLate(store, 'debts', 'b');
		dropLate(store);
		expect(map.size).toBe(0);
	});

	it('MA-502: what is not ours, or a storage that is blocked, is as if nothing was kept', () => {
		expect(lateOf(kept({ 'mp.find.assets': '{"a":1}' }).store, 'assets')).toEqual([]);
		expect(lateOf(kept({ 'mp.find.assets': '[1,"a"' }).store, 'assets')).toEqual([]);
		expect(lateOf(kept({ 'mp.find.assets': '[1,"a"]' }).store, 'assets')).toEqual(['a']);
		expect(keepLate(blocked, 'assets', 'a')).toEqual(['a']);
		expect(lateOf(undefined, 'assets')).toEqual([]);
		expect(() => {
			dropLate(blocked);
		}).not.toThrow();
	});
});
