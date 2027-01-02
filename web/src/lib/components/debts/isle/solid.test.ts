/* three.js itself, all but its renderer, which needs a browser: a made-up one notes what it is asked to draw. What it
 * draws is looked at in a browser. */
import * as three from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeNode } from '#lib/world/flat/testing.ts';
import { debtThing } from '#lib/world/debts.ts';
import { makeStuff } from '#lib/world/stuff.ts';
import type { Three } from '#lib/world/types.ts';
import { sideOf } from './lens.ts';
import { openSolid } from './solid.ts';
import type { Shot, Solid } from './solid.ts';

/** What was in sight when it was drawn. */
interface Seen {
	things: string[];
	turn: number;
	sun: string;
	window: number | null;
}
let seen: Seen[] = [];
let contextGone = false;
let renderer: Renderer;

class Renderer {
	readonly domElement = new FakeNode('canvas');
	readonly shadowMap = { enabled: false, type: 0 };
	readonly setPixelRatio = vi.fn();
	readonly setClearColor = vi.fn();
	readonly setScissorTest = vi.fn();
	readonly setScissor = vi.fn();
	readonly setViewport = vi.fn();
	readonly setSize = vi.fn();
	readonly dispose = vi.fn();
	readonly forceContextLoss = vi.fn(() => {
		this.domElement.fire('webglcontextlost');
	});
	constructor() {
		// eslint-disable-next-line @typescript-eslint/no-this-alias -- the test looks at the one that was made
		renderer = this;
	}
	getContext(): { isContextLost: () => boolean } {
		return { isContextLost: () => contextGone };
	}
	render(scene: three.Scene, camera: three.PerspectiveCamera): void {
		const holds = scene.children.filter((one): one is three.Group => one instanceof three.Group && one.visible);
		const sun = scene.children.find((one): one is three.DirectionalLight => one instanceof three.DirectionalLight);
		seen.push({
			things: holds.map((hold) => hold.children[0]?.name ?? ''),
			turn: holds[0]?.rotation.y ?? 0,
			sun: sun?.color.getHexString() ?? '',
			window: camera.view?.enabled ? camera.view.width : null
		});
	}
}
const kit = {
	three: { ...three, WebGLRenderer: Renderer } as unknown as Three,
	stuff: makeStuff,
	thing: vi.fn(debtThing)
};
const lost = vi.fn();

const pen = {
	drawImage: vi.fn(),
	globalCompositeOperation: '',
	imageSmoothingEnabled: true,
	imageSmoothingQuality: ''
};
const canvasOf = (width: number, context: object | null = pen): HTMLCanvasElement =>
	({ width, height: width, getContext: () => context }) as unknown as HTMLCanvasElement;
const shotOf = (more: Partial<Shot> = {}): Shot => ({
	what: 'car_loan',
	tone: 'c4',
	nth: 0,
	night: false,
	pale: false,
	turn: 0,
	hour: 0,
	tight: false,
	...more
});

let solid: Solid;
beforeEach(() => {
	seen = [];
	contextGone = false;
	vi.clearAllMocks();
	solid = openSolid(kit, lost);
});
afterEach(() => {
	solid.free();
});

describe('the one renderer', () => {
	it('MA-496: draws the thing that is asked for alone, from its best side and turned as told', () => {
		solid.draw(canvasOf(240), shotOf());
		solid.draw(canvasOf(240), shotOf({ what: 'bnpl', tone: 'c1', turn: 1 }));
		expect(seen.map(({ things }) => things)).toEqual([['car_loan'], ['bnpl']]);
		expect(seen[0]?.turn).toBeCloseTo(sideOf({ what: 'car_loan' }), 5);
		expect(seen[1]?.turn).toBeCloseTo(sideOf({ what: 'bnpl' }) + 1, 5);
	});

	it('MA-496: builds a thing once for each look and each theme, however often it is drawn', () => {
		expect(solid.has(shotOf())).toBe(false);
		for (let i = 0; i < 9; i++) solid.draw(canvasOf(240), shotOf({ turn: i, hour: i / 9 }));
		expect(kit.thing).toHaveBeenCalledTimes(1);
		expect(solid.has(shotOf({ turn: 3 }))).toBe(true);
		expect(solid.has(shotOf({ night: true }))).toBe(false);
		expect(solid.has(shotOf({ nth: 1 }))).toBe(false);
		expect(solid.has(shotOf({ pale: true }))).toBe(false);
		expect(solid.has(shotOf({ where: 'IN' }))).toBe(false);
		expect(solid.has(shotOf({ form: 'flat' }))).toBe(false);
		solid.draw(canvasOf(240), shotOf({ night: true }));
		expect(kit.thing).toHaveBeenCalledTimes(2);
	});

	it('MA-496: the light grows warm towards the last month, and by night it is the moon’s', () => {
		solid.draw(canvasOf(240), shotOf());
		solid.draw(canvasOf(240), shotOf({ hour: 1 }));
		solid.draw(canvasOf(240), shotOf({ night: true }));
		const [noon, evening, night] = seen.map(({ sun }) => new three.Color(`#${sun}`));
		if (!noon || !evening || !night) throw new Error('not drawn');
		expect(evening.b / evening.r).toBeLessThan(noon.b / noon.r);
		expect(night.b).toBeGreaterThan(night.r);
	});

	it('MA-496: a small one is drawn larger and copied down, a large one as it is, and none past what a phone holds', () => {
		const drawnAt = (px: number): number => {
			solid.draw(canvasOf(px), shotOf());
			return (renderer.setViewport.mock.lastCall as unknown as number[])[2] ?? 0;
		};
		expect([96, 300, 600, 900, 2400].map(drawnAt)).toEqual([288, 600, 900, 900, 1600]);
		// the paper only ever grows, and only when it must
		expect(renderer.setSize.mock.calls.map(([side]) => side as number)).toEqual([384, 640, 1024, 1600]);
		expect(pen.globalCompositeOperation).toBe('copy');
		expect(pen.drawImage.mock.lastCall?.slice(1)).toEqual([0, 0, 1600, 1600, 0, 0, 2400, 2400]);
	});

	it('MA-496: one that stands still fills its square, one that turns keeps its place in it', () => {
		solid.draw(canvasOf(96), shotOf({ what: 'credit_card', tone: 'owed', tight: true }));
		solid.draw(canvasOf(96), shotOf({ what: 'credit_card', tone: 'owed' }));
		const [still, turning] = seen;
		expect(still?.window).toBeGreaterThan(500);
		expect(still?.window).toBeLessThan(900);
		expect(turning?.window).toBeNull();
	});

	it('MA-496: graphics that are lost are told, on the event and on the next picture', () => {
		const e = renderer.domElement.fire('webglcontextlost');
		expect(e.preventDefault).toHaveBeenCalled();
		expect(lost).toHaveBeenCalledTimes(1);
		contextGone = true;
		expect(() => {
			solid.draw(canvasOf(96), shotOf());
		}).toThrow('lost');
		contextGone = false;
		expect(() => {
			solid.draw(canvasOf(96, null), shotOf());
		}).toThrow('canvases');
	});

	it('MA-496: everything is given back, and giving back is not called a loss', () => {
		const freed = vi.fn();
		const real = kit.thing.getMockImplementation() ?? debtThing;
		let solids = 0;
		kit.thing.mockImplementation((s, o) => {
			const model = real(s, o);
			model.node.traverse((one) => {
				if (!(one instanceof three.Mesh)) return;
				solids++;
				(one as three.Mesh).geometry.addEventListener('dispose', freed);
			});
			return model;
		});
		for (const night of [false, true]) solid.draw(canvasOf(96), shotOf({ night }));
		solid.free();
		expect(solids).toBeGreaterThan(2);
		expect(freed).toHaveBeenCalledTimes(solids);
		expect(renderer.dispose).toHaveBeenCalled();
		expect(renderer.forceContextLoss).toHaveBeenCalledTimes(1);
		expect(lost).not.toHaveBeenCalled();
		expect(solid.has(shotOf())).toBe(false);
		// one whose graphics were taken has nothing left to give
		contextGone = true;
		solid.free();
		expect(renderer.forceContextLoss).toHaveBeenCalledTimes(1);
		kit.thing.mockImplementation(real);
	});
});
