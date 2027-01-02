/* Whether this device can have 3D (MA-501): one answer, asked of its graphics once, for every picture there is. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { throughPage } from '../components/through/testing.ts';
import { FakeNode } from './flat/testing.ts';
import { housePage } from './house/testing.ts';

let can: typeof import('./able.ts');
const asked = vi.fn();
const lose = vi.fn();
/** A browser with graphics or none, and a reader who saves data or asks for less of it. */
function browser(o: { webgl?: boolean; saves?: boolean; less?: boolean } = {}): void {
	const context = (o.webgl ?? true) ? { getExtension: () => ({ loseContext: lose }) } : null;
	const getContext = (kind: string, how: unknown): typeof context => {
		asked(kind, how);
		return context;
	};
	const createElement = (tag: string): FakeNode => Object.assign(new FakeNode(tag), { getContext });
	vi.stubGlobal('navigator', { connection: { saveData: o.saves ?? false } });
	vi.stubGlobal('matchMedia', () => ({ matches: o.less ?? false }));
	if (typeof document === 'undefined') vi.stubGlobal('document', { createElement });
	else Object.assign(document, { createElement });
}
beforeEach(async () => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
	vi.stubGlobal('window', globalThis);
	asked.mockClear();
	lose.mockClear();
	// what it remembers is forgotten between two tests
	vi.resetModules();
	can = await import('./able.ts');
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('whether this device can have 3D', () => {
	it('MA-501 R1-f208: with WebGL 2 that is not a slow one, and what it asked with is given back', () => {
		browser();
		expect(can.able()).toBe(true);
		expect(asked).toHaveBeenCalledWith('webgl2', { failIfMajorPerformanceCaveat: true });
		expect(lose).toHaveBeenCalledTimes(1);
	});
	it('MA-501 R1-f208: the graphics are asked once and remembered, whichever they are', async () => {
		for (const webgl of [true, false]) {
			vi.resetModules();
			can = await import('./able.ts');
			asked.mockClear();
			browser({ webgl });
			const first = can.able();
			browser({ webgl: !webgl });
			expect([first, can.able(), can.able()]).toEqual([webgl, webgl, webgl]);
			expect(asked).toHaveBeenCalledTimes(1);
		}
	});
	it('MA-501 R1-f208: a reader who saves data is heard each time, and the graphics are not asked for then', () => {
		browser({ saves: true });
		expect(can.able()).toBe(false);
		browser({ less: true });
		expect(can.able()).toBe(false);
		expect(asked).not.toHaveBeenCalled();
		browser();
		expect(can.able()).toBe(true);
		browser({ saves: true });
		expect(can.able()).toBe(false);
	});
	it('MA-501 R1-f208: the islands, Home’s house, a loan’s island and a record’s own all go by it', async () => {
		vi.doMock('./flat/flat.ts', () => ({
			drawnWorld: ({ host }: { host: HTMLElement }) => {
				host.append(document.createElement('div'));
				return { on: () => undefined, free: () => undefined };
			}
		}));
		const night = false;
		const calm = true;
		const hidden = false;
		const page = throughPage();
		browser();
		const { openWorld } = await import('./open.ts');
		openWorld({ host: page.el, isles: [], stones: [], night, calm, hidden }).free();
		const { openThrough } = await import('../components/through/open.ts');
		const { fiveStops } = await import('../components/through/testing.ts');
		openThrough(fiveStops(), { host: page.el, night, calm, hidden }).free();
		const { BROWSER } = await import('../components/debts/isle/plastic.ts');
		expect(BROWSER.able()).toBe(true);
		const home = housePage();
		browser();
		const { openHouse } = await import('./house/open.ts');
		openHouse(home.options({})).free();
		vi.doUnmock('./flat/flat.ts');
		expect(asked).toHaveBeenCalledTimes(1);
	});
});

describe('what waits its turn', () => {
	it('MA-501 R1-f208: comes after its time, or when the page is quiet, and can be called off', () => {
		vi.stubGlobal('requestIdleCallback', undefined);
		const f = vi.fn();
		can.later(f, 10);
		can.later(f, 10)();
		can.idle(f);
		can.idle(f)();
		vi.advanceTimersByTime(49);
		expect(f).toHaveBeenCalledTimes(1);
		vi.advanceTimersByTime(1);
		expect(f).toHaveBeenCalledTimes(2);
		const [ask, cancel] = [vi.fn(() => 7), vi.fn()];
		vi.stubGlobal('requestIdleCallback', ask);
		vi.stubGlobal('cancelIdleCallback', cancel);
		can.idle(f)();
		expect(ask).toHaveBeenCalledWith(f, { timeout: 300 });
		expect(cancel).toHaveBeenCalledWith(7);
	});
});
