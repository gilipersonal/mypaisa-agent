import { afterEach, describe, expect, it, vi } from 'vitest';
import { PageWidth, TWO_SIDES_FROM, pageWidthOf } from './page-width.svelte.ts';

describe('MA-473 AC1: a detail page has two sides from a page of 900 px', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('takes the sidebar off the window from 1024 px: 1148 is the narrowest with two sides, a page of 900', () => {
		expect(TWO_SIDES_FROM).toBe(900);
		expect(pageWidthOf(1148)).toBe(900);
		expect(pageWidthOf(1147)).toBe(899);
		expect(pageWidthOf(1023)).toBe(1023);
		expect(pageWidthOf(390)).toBe(390);
	});

	it('MA-473 AC4: is one column with no window to read, and on every phone', () => {
		expect(new PageWidth().wide).toBe(false);
		vi.stubGlobal('window', { innerWidth: 390 });
		expect(new PageWidth().wide).toBe(false);
		vi.stubGlobal('window', { innerWidth: 1440 });
		expect(new PageWidth().wide).toBe(true);
	});

	it('starts from the window, less the sidebar, before the page is drawn', () => {
		expect(new PageWidth(1148).wide).toBe(true);
		expect(new PageWidth(1147).wide).toBe(false);
		expect(new PageWidth(1440).width).toBe(1192);
		expect(new PageWidth(600).wide).toBe(false);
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
		expect(w.wide).toBe(false);
		seen?.([{ contentRect: { width: 912 } }]);
		expect(w.wide).toBe(true);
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
