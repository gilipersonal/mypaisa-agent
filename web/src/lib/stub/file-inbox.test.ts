/** MA-37 AC6: a member's file kept and not read waits on this browser for the admin: only what Files lists. */
import { describe, expect, it } from 'vitest';
import type { KeyValue } from '#lib/chat/outbox.ts';
import { FileInbox, type InboxFile } from './file-inbox.ts';

const FILE: InboxFile = {
	id: 'chat-1',
	name: 'SIPP-Vanguard-Nov.png',
	kind: 'Screenshot',
	shape: '1170 × 2532',
	kb: 402,
	sentBy: 'mashu',
	at: '2026-12-02T10:12',
	words: 'My SIPP’s value this month',
	pages: ['/audit/sipp.svg']
};

function memory(): KeyValue & { map: Map<string, string> } {
	const map = new Map<string, string>();
	return {
		map,
		getItem: (k) => map.get(k) ?? null,
		setItem: (k, v) => void map.set(k, v),
		removeItem: (k) => void map.delete(k)
	};
}

describe('MA-37 AC6: a member’s file waits for the admin', () => {
	it('MA-37 AC6: is kept, read back on another page of the same browser, and goes once read', () => {
		const store = memory();
		new FileInbox(store).add(FILE);
		const other = new FileInbox(store);
		expect(other.list()).toEqual([FILE]);
		other.add({ ...FILE, words: '' });
		expect(other.list()).toHaveLength(1);
		other.remove('chat-1');
		expect(new FileInbox(store).list()).toEqual([]);
	});

	it('MA-37 AC6: reads nothing it cannot trust, and lasts the page when storage is blocked', () => {
		const store = memory();
		store.map.set('mp.stub.files', 'not json');
		expect(new FileInbox(store).list()).toEqual([]);
		store.map.set('mp.stub.files', '{"a":1}');
		expect(new FileInbox(store).list()).toEqual([]);
		store.map.set('mp.stub.files', JSON.stringify([FILE, { ...FILE, kb: '402' }, null]));
		expect(new FileInbox(store).list()).toEqual([FILE]);
		const blocked: KeyValue = {
			getItem: () => {
				throw new Error('blocked');
			},
			setItem: () => {
				throw new Error('blocked');
			},
			removeItem: () => undefined
		};
		const inbox = new FileInbox(blocked);
		inbox.add(FILE);
		expect(inbox.list()).toEqual([FILE]);
		expect(new FileInbox().list()).toEqual([]);
	});
});
