/* Which picture of the home being paid for goes up, and when (MA-504): 3D if it comes in a blink, the flat one meanwhile
 * or for good. */
import * as three from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeNode } from '../flat/testing.ts';
import type { Three } from '../types.ts';
import type { Means } from './open.ts';
import { solidHouse } from './scene.ts';
import { FakeRenderer, housePage, type HousePage } from './testing.ts';
import type { House, HouseOptions } from './types.ts';

const T = { ...three, WebGLRenderer: FakeRenderer } as unknown as Three;
const real = { three: T, make: solidHouse };
let page: HousePage;
let house: House | null = null;
let openHouse: typeof import('./open.ts').openHouse;
let GRACE: number;
const warned = vi.fn();

beforeEach(async () => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
	vi.stubGlobal('console', { ...console, warn: warned });
	warned.mockClear();
	FakeRenderer.made = [];
	page = housePage();
	// a fresh one each time: it keeps 3D once it is here
	vi.resetModules();
	({ openHouse, GRACE_MS: GRACE } = await import('./open.ts'));
});
afterEach(() => {
	house?.free();
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

const tags = (): string[] => page.host.childNodes.map(({ tag }) => tag).filter((tag) => tag !== 'div');
/** 3D on its way: `come` brings it, `fail` does not. */
function onItsWay() {
	let come: () => void = vi.fn();
	let fail: (why: Error) => void = vi.fn();
	const load: Means['load'] = () =>
		new Promise((yes, no) => {
			come = () => {
				yes(real);
			};
			fail = no;
		});
	return {
		means: { able: () => true, load },
		come: () => {
			come();
			return Promise.resolve().then(() => undefined);
		},
		fail: () => {
			fail(new Error('offline'));
			return Promise.resolve().then(() => undefined);
		}
	};
}
function open(means: Partial<Means>, over: Partial<HouseOptions> = {}): House {
	house = openHouse(page.options(over), means);
	return house;
}

describe('the home being paid for opens', () => {
	it('MA-504: 3D that comes in a blink is all that is ever seen, over the sky that waited', async () => {
		const { means, come } = onItsWay();
		const ready = vi.fn();
		const it = open(means);
		it.on('ready', ready);
		expect([tags(), ready.mock.calls.length]).toEqual([[], 0]);
		expect(String(page.host.style.background)).toContain('linear-gradient');
		await come();
		expect([tags(), it.real, page.host.style.background, ready.mock.calls.length]).toEqual([['canvas'], true, '', 1]);
		vi.advanceTimersByTime(2000);
		expect(tags()).toEqual(['canvas']);
	});
	it('MA-504: where it takes longer the flat one stands in, and 3D comes up over it', async () => {
		const { means, come } = onItsWay();
		const it = open(means);
		vi.advanceTimersByTime(GRACE - 1);
		expect(tags()).toEqual([]);
		vi.advanceTimersByTime(1);
		expect([tags(), it.real]).toEqual([['svg'], false]);
		await come();
		expect([[...tags()].sort(), it.real]).toEqual([['canvas', 'svg'], true]);
		vi.advanceTimersByTime(1000);
		expect(tags()).toEqual(['canvas']);
	});
	it('MA-504: with Reduce Motion it does not fade: one is there, then the other', async () => {
		const { means, come } = onItsWay();
		open(means, { calm: true });
		vi.advanceTimersByTime(GRACE);
		await come();
		vi.advanceTimersByTime(1);
		expect(tags()).toEqual(['canvas']);
		expect(FakeRenderer.made[0]?.domElement.animate).not.toHaveBeenCalled();
	});
	it('MA-504: the second time it is opened 3D is there at once', async () => {
		const { means, come } = onItsWay();
		open(means);
		await come();
		house?.free();
		const load = vi.fn<Means['load']>();
		expect(open({ able: () => true, load }).real).toBe(true);
		expect(load).not.toHaveBeenCalled();
	});
	it('MA-504: what cannot draw 3D never fetches it', () => {
		const load = vi.fn<Means['load']>();
		const it = open({ able: () => false, load });
		expect([tags(), it.real, load.mock.calls.length]).toEqual([['svg'], false, 0]);
	});
	it('MA-504: 3D that cannot be fetched leaves the flat one, before the wait is over or after', async () => {
		const early = onItsWay();
		open(early.means);
		await early.fail();
		expect(tags()).toEqual(['svg']);
		house?.free();
		const late = onItsWay();
		open(late.means);
		vi.advanceTimersByTime(GRACE);
		await late.fail();
		expect([tags(), warned.mock.calls.length]).toEqual([['svg'], 2]);
	});
	it('MA-504: graphics lost, the flat one stands in the same month', async () => {
		const { means, come } = onItsWay();
		const it = open(means);
		await come();
		it.month(12);
		FakeRenderer.made[0]?.domElement.fire('webglcontextlost');
		expect([tags(), it.real, it.at('car').seen, it.at('mortgage').seen]).toEqual([['svg'], false, false, true]);
	});
	it('MA-504: 3D that breaks as it goes up leaves the flat one', async () => {
		const { means } = onItsWay();
		const make = () => {
			throw new Error('no graphics');
		};
		const it = open({ ...means, load: () => Promise.resolve({ three: T, make }) });
		await Promise.resolve().then(() => undefined);
		expect([tags(), it.real]).toEqual([['svg'], false]);
	});
	it('MA-504: freed while it waits, nothing goes up later', async () => {
		const { means, come, fail } = onItsWay();
		open(means).free();
		await come();
		vi.advanceTimersByTime(2000);
		expect(tags()).toEqual([]);
		open(means).free();
		await fail();
		expect([tags(), warned.mock.calls.length]).toEqual([[], 0]);
	});
});

describe('asked of the browser', () => {
	const lose = vi.fn();
	function browser(webgl: boolean, saves = false, prefers = false): void {
		vi.stubGlobal('navigator', { connection: { saveData: saves } });
		vi.stubGlobal('matchMedia', () => ({ matches: prefers }));
		const context = webgl ? { getExtension: () => ({ loseContext: lose }) } : null;
		const createElement = (tag: string): FakeNode => Object.assign(new FakeNode(tag), { getContext: () => context });
		Object.assign(document, { createElement });
	}
	it('MA-504: no WebGL 2, or data saved: the flat one, for good', async () => {
		for (const [webgl, saves, prefers] of [
			[false, false, false],
			[true, true, false],
			[true, false, true]
		] as const) {
			// the graphics are asked once: each of these is another browser
			vi.resetModules();
			({ openHouse } = await import('./open.ts'));
			browser(webgl, saves, prefers);
			expect(open({}).real).toBe(false);
			expect(tags()).toEqual(['svg']);
			house?.free();
		}
	});
	it('MA-504: with WebGL 2 it fetches three.js itself, and gives back the one it asked with', async () => {
		browser(true);
		const it = open({});
		expect([tags(), lose.mock.calls.length]).toEqual([[], 1]);
		vi.advanceTimersByTime(GRACE);
		expect(tags()).toEqual(['svg']);
		await Promise.all([import('three'), import('./scene.ts')]);
		await Promise.resolve().then(() => undefined);
		// Node has no graphics for the real renderer, so the flat one stays
		await vi.waitFor(() => {
			expect(warned).toHaveBeenCalled();
		});
		expect(it.real).toBe(false);
	});
});
