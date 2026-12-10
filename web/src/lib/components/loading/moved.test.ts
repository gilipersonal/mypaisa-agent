import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WASH_MS, moved } from './moved.ts';

function node() {
	const classes = new Set<string>();
	return {
		classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) },
		getBoundingClientRect: () => ({}),
		classes
	};
}

describe('MA-390 AC4: a refetch washes only the figures that moved', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	it('never washes the first figure, or one that did not change', () => {
		const n = node();
		const a = moved(n as unknown as HTMLElement, '£444,951');
		a.update('£444,951');
		expect(n.classes.has('mp-moved')).toBe(false);
	});

	it('washes a changed figure for 1.8 s, then lets it go', () => {
		const n = node();
		const a = moved(n as unknown as HTMLElement, '£444,951');
		a.update('£445,359');
		expect(n.classes.has('mp-moved')).toBe(true);
		vi.advanceTimersByTime(WASH_MS);
		expect(n.classes.has('mp-moved')).toBe(false);
	});

	it('starts the wash again when it moves again, and stops its timer when it goes', () => {
		const n = node();
		const a = moved(n as unknown as HTMLElement, 1);
		a.update(2);
		vi.advanceTimersByTime(WASH_MS - 100);
		a.update(3);
		vi.advanceTimersByTime(200);
		expect(n.classes.has('mp-moved')).toBe(true);
		a.destroy();
		vi.advanceTimersByTime(WASH_MS);
		expect(n.classes.has('mp-moved')).toBe(true);
	});
});
