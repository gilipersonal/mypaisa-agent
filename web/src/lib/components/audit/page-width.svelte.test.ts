import { afterEach, describe, expect, it, vi } from 'vitest';
import { PageWidth } from './page-width.svelte.ts';

describe('MA-184 AC1: the list and its detail stand side by side from a page of 900 px', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('starts from the window, less the sidebar, before the page is drawn', () => {
		expect(new PageWidth(1148).split).toBe(true);
		expect(new PageWidth(1147).split).toBe(false);
		expect(new PageWidth(1440).width).toBe(1192);
		expect(new PageWidth(600).split).toBe(false);
	});

	it('follows the page as it is resized, and stops', () => {
		let seen: ((entries: { contentRect: { width: number } }[]) => void) | undefined;
		const disconnect = vi.fn();
		vi.stubGlobal(
			'ResizeObserver',
			class {
				constructor(fn: (entries: { contentRect: { width: number } }[]) => void) {
					seen = fn;
				}
				observe() {
					return undefined;
				}
				disconnect = disconnect;
			}
		);
		const w = new PageWidth(1440);
		const main = { clientWidth: 776 } as HTMLElement;
		const stop = w.follow(main);
		expect(w.width).toBe(776);
		expect(w.split).toBe(false);
		seen?.([{ contentRect: { width: 912 } }]);
		expect(w.split).toBe(true);
		seen?.([]);
		expect(w.width).toBe(912);
		stop();
		expect(disconnect).toHaveBeenCalledOnce();
	});

	it('does nothing with no page to follow, or no observer to follow it with', () => {
		const w = new PageWidth(1440);
		w.follow(null)();
		expect(w.width).toBe(1192);
		vi.stubGlobal('ResizeObserver', undefined);
		w.follow({ clientWidth: 600 } as HTMLElement)();
		expect(w.width).toBe(600);
	});
});
