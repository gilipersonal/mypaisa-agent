// MA-489, MA-501: a graph arrives once, when it is first in sight.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { arrive } from './graph-arrive.ts';

afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

describe('MA-501 R1-b1: a graph’s arrival', () => {
	it('waits until it is in sight, plays, and leaves nothing behind', () => {
		vi.useFakeTimers();
		let see: (on: boolean) => void = () => undefined;
		const gone = vi.fn();
		vi.stubGlobal(
			'IntersectionObserver',
			class {
				constructor(seen: (entries: { isIntersecting: boolean }[]) => void) {
					see = (on) => {
						seen([{ isIntersecting: on }]);
					};
				}
				observe = vi.fn();
				disconnect = gone;
			}
		);
		const node = { dataset: {} } as HTMLElement;
		const leave = arrive(node);
		expect(node.dataset.arrive).toBe('wait');
		see(false);
		expect(node.dataset.arrive).toBe('wait');
		see(true);
		expect([node.dataset.arrive, gone.mock.calls.length]).toEqual(['go', 1]);
		vi.runAllTimers();
		expect(node.dataset.arrive).toBeUndefined();
		leave?.();
		expect(gone).toHaveBeenCalledTimes(2);
	});

	it('is simply there where the browser cannot say', () => {
		vi.stubGlobal('IntersectionObserver', undefined);
		const node = { dataset: {} } as HTMLElement;
		expect([arrive(node), node.dataset.arrive]).toEqual([undefined, undefined]);
	});
});
