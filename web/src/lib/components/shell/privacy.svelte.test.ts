import { describe, expect, it } from 'vitest';
import type { KeyValue } from '#lib/chat/outbox.ts';
import { PrivacyMode, providePrivacy, usePrivacy } from './privacy.svelte.ts';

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

describe('privacy mode', () => {
	it('starts off, and keeps the choice in this browser', () => {
		const store = memory();
		const mode = new PrivacyMode(store);
		expect(mode.on).toBe(false);
		mode.toggle();
		expect(mode.on).toBe(true);
		expect(new PrivacyMode(store).on).toBe(true);
		mode.toggle();
		expect(store.data.size).toBe(0);
		expect(new PrivacyMode(store).on).toBe(false);
	});

	it('works for the page alone when storage is missing or blocked', () => {
		const none = new PrivacyMode(undefined);
		none.toggle();
		expect(none.on).toBe(true);
		const mode = new PrivacyMode(blocked);
		expect(mode.on).toBe(false);
		mode.toggle();
		expect(mode.on).toBe(true);
		mode.toggle();
		expect(mode.on).toBe(false);
	});

	it('MA-388 AC4: a masked document holds it on, whatever the member chose, and stores nothing', () => {
		const store = memory();
		const mode = new PrivacyMode(store);
		const release = mode.hold();
		expect(mode.on).toBe(true);
		expect(mode.forced).toBe(true);
		expect(store.data.size).toBe(0);
		mode.toggle();
		expect(mode.on).toBe(true);
		const second = mode.hold();
		release();
		release();
		expect(mode.on).toBe(true);
		second();
		expect(mode.on).toBe(false);
		expect(mode.forced).toBe(false);
		expect(store.data.size).toBe(0);
	});

	it('MA-388 AC4: the member’s own choice stands when the hold is released', () => {
		const store = memory();
		const mode = new PrivacyMode(store);
		mode.set(true);
		const release = mode.hold();
		release();
		expect(mode.on).toBe(true);
		expect(new PrivacyMode(store).on).toBe(true);
	});

	it('QA2-h6: a press on the eye that can show nothing is counted, and leaves the reader’s own choice as it was', () => {
		const store = memory();
		const mode = new PrivacyMode(store);
		mode.toggle();
		expect([mode.on, mode.refused]).toEqual([true, 0]);
		const release = mode.hold();
		mode.toggle();
		mode.toggle();
		expect([mode.on, mode.refused, store.getItem('mp.privacy')]).toEqual([true, 2, '1']);
		release();
		mode.toggle();
		expect([mode.on, mode.refused]).toEqual([false, 2]);
	});

	it('is provided only inside the shell', () => {
		expect(() => usePrivacy()).toThrow();
		expect(() => {
			providePrivacy(new PrivacyMode(undefined));
		}).toThrow();
	});
});
