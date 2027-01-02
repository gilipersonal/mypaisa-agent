// The engine whole, in Node: who draws and when, the finger on it, the frames it asks for, and what it gives back.
import * as three from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStuff } from '#lib/world/stuff.ts';
import type { Three } from '#lib/world/types.ts';
import type { Kit, Means } from './open.ts';
import { openSolid } from './solid.ts';
import { fiveStops, notedPainter, PageNode, throughPage, type Part } from './testing.ts';
import type { Shape, SolidBody, Stuff, Subject, Through, ThroughOptions } from './types.ts';

class Renderer {
	static made: Renderer[] = [];
	static fails = false;
	readonly domElement = new PageNode('canvas');
	readonly shadowMap = { enabled: false, type: 0, autoUpdate: true, needsUpdate: false };
	localClippingEnabled = false;
	readonly setClearColor = vi.fn();
	readonly setPixelRatio = vi.fn();
	readonly setSize = vi.fn();
	readonly render = vi.fn();
	readonly dispose = vi.fn();
	readonly forceContextLoss = vi.fn();
	gone = false;
	constructor() {
		if (Renderer.fails) throw new Error('no graphics');
		Renderer.made.push(this);
	}
	getContext(): { isContextLost: () => boolean } {
		return { isContextLost: () => this.gone };
	}
}
const T = { ...three, WebGLRenderer: Renderer } as unknown as Three;

/** A box for the house, a small one for the key, and a wall that is put away and cut off. */
function body(s: Stuff, freed: () => void = () => undefined): SolidBody {
	const [ground, still, fixed] = [new s.T.Group(), new s.T.Group(), new s.T.Group()];
	const skin = new s.T.MeshStandardMaterial({ map: new s.T.Texture() });
	const house = new s.T.Mesh(new s.T.BoxGeometry(2, 2, 2), skin);
	house.position.y = 1;
	house.userData = { part: 'house' };
	const post = new s.T.Mesh(new s.T.BoxGeometry(0.4, 1, 0.4), skin);
	post.position.set(4.2, 0.5, 0);
	post.userData = { place: 1 };
	const away = new s.T.Mesh(new s.T.BoxGeometry(9, 9, 0.1), skin);
	away.position.z = 6;
	away.visible = false;
	const cut = new s.T.MeshStandardMaterial({ clippingPlanes: [new s.T.Plane(new s.T.Vector3(0, -1, 0), -50)] });
	const wall = new s.T.Mesh(new s.T.BoxGeometry(9, 9, 0.1), cut);
	wall.position.z = 5;
	still.add(house, away, wall);
	ground.add(post);
	return { ground, still, fixed, move: vi.fn(), free: freed };
}
const box = (part: string, d: string): Shape => ({ tag: 'path', at: { d, 'data-part': part }, kids: [] });
const PRESSABLE: Partial<Subject<Part>> = {
	partOf: (node) => {
		const { part } = (node as { userData: { part?: Part } }).userData;
		return part ?? null;
	},
	placeOf: (node) => {
		const { place } = (node as { userData: { place?: number | string } }).userData;
		return place === undefined ? null : Number(place);
	}
};

let page: ReturnType<typeof throughPage>;
let openThrough: typeof import('./open.ts').openThrough;
let made: Through<Part> | null = null;
beforeEach(async () => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
	vi.spyOn(console, 'warn').mockImplementation(() => undefined);
	page = throughPage();
	Renderer.made = [];
	Renderer.fails = false;
	// what it keeps from one page to the next is forgotten between two tests
	vi.resetModules();
	({ openThrough } = await import('./open.ts'));
});
afterEach(() => {
	made?.free();
	made = null;
	vi.useRealTimers();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

/** What the browser answers, each given when the test says. */
function means(able = true) {
	let give: (kit: Kit) => void = () => undefined;
	let fail: (why: unknown) => void = () => undefined;
	let go: (() => void) | null = null;
	const stop = vi.fn(() => {
		go = null;
	});
	const all: Means = {
		able: () => able,
		load: () =>
			new Promise((yes, no) => {
				[give, fail] = [yes, no];
			}),
		idle: (f) => {
			go = f;
			return stop;
		},
		later: (f, ms) => {
			const timer = setTimeout(f, ms);
			return () => {
				clearTimeout(timer);
			};
		}
	};
	const quiet = () => vi.advanceTimersByTimeAsync(0);
	return {
		all,
		stop,
		async come(kit: Partial<Kit> = {}) {
			go?.();
			give({ three: T, open: openSolid, stuff: makeStuff, ...kit });
			await quiet();
		},
		async break() {
			go?.();
			fail(new Error('offline'));
			await quiet();
		}
	};
}
function open(over: Partial<Subject<Part>> = {}, o: Partial<ThroughOptions> = {}, m = means(false)) {
	const through = openThrough(
		fiveStops({ solid: (s) => body(s), ...PRESSABLE, ...over }),
		{ host: page.el, night: false, calm: false, hidden: false, ...o },
		m.all
	);
	made = through;
	const said: [string, unknown][] = [];
	for (const event of ['stop', 'part', 'kind', 'grab'] as const)
		through.on(event, (value) => said.push([event, value]));
	return { through, said, m };
}
const wearing = (name: string): number => page.host.all(name).length;
const press = (x: number, y: number, more: object = {}): void => {
	for (const event of ['pointerdown', 'pointerup', 'click']) page.host.fire(event, { clientX: x, clientY: y, ...more });
};

describe('who draws', () => {
	it('MA-501: 3D that comes within a blink is the first thing seen', async () => {
		const { through, said, m } = open({}, {}, means());
		expect(wearing('thr-wait')).toBe(1);
		await m.come();
		expect(through.flat).toBe(false);
		expect([wearing('thr-flat'), wearing('thr-canvas'), wearing('thr-come')]).toEqual([0, 1, 0]);
		expect(said).toEqual([['kind', 'solid']]);
	});
	it('MA-501: 3D that comes late rises over the drawn one, which then goes', async () => {
		const { through, said, m } = open({}, {}, means());
		await vi.advanceTimersByTimeAsync(420);
		expect([through.flat, wearing('thr-wait')]).toEqual([true, 0]);
		await m.come();
		expect([wearing('thr-flat'), wearing('thr-come')]).toEqual([1, 1]);
		through.night(true);
		page.resize(500, 300);
		page.run(32);
		await vi.advanceTimersByTimeAsync(400);
		expect(wearing('thr-flat')).toBe(0);
		expect(said.map(([, kind]) => kind)).toEqual(['flat', 'solid']);
	});
	it('MA-501: the next page opens in 3D at once', async () => {
		const first = open({}, {}, means());
		await first.m.come();
		first.through.free();
		const { through } = open({}, {}, means());
		expect(through.flat).toBe(false);
		expect(wearing('thr-wait')).toBe(0);
	});
	it('MA-501: with no graphics, no network, or a picture that cannot be built, it is drawn', async () => {
		expect(open().through.flat).toBe(true);
		made?.free();
		const offline = open({}, {}, means());
		await offline.m.break();
		expect([offline.through.flat, wearing('thr-wait')]).toEqual([true, 0]);
		offline.through.free();
		const broken = open({ solid: fiveStops().solid }, {}, means());
		await broken.m.come();
		expect(broken.through.flat).toBe(true);
		expect(Renderer.made.at(-1)?.dispose).toHaveBeenCalled();
		broken.through.free();
		Renderer.fails = true;
		expect(open({}, {}, means()).through.flat).toBe(true);
	});
	it('MA-501: graphics that are lost leave the drawn one where it stood', async () => {
		const { through, said, m } = open({}, {}, means());
		await m.come();
		void through.go(0);
		page.run(100);
		const was = through.here;
		const [renderer] = Renderer.made;
		if (renderer) renderer.gone = true;
		renderer?.domElement.fire('webglcontextlost');
		expect([through.flat, through.here]).toEqual([true, was]);
		expect(renderer?.forceContextLoss).not.toHaveBeenCalled();
		page.run(1200);
		await vi.advanceTimersByTimeAsync(0);
		expect(through.here).toBe(0);
		expect(said).toContainEqual(['kind', 'flat']);
	});
	it('MA-501: a picture that breaks while it is drawn, or in the other light, is drawn flat', async () => {
		for (const how of ['draw', 'night'] as const) {
			const noted = notedPainter('solid');
			noted.painter[how] = () => {
				throw new Error('broken');
			};
			const { through, m } = open({}, {}, means());
			if (!through.flat) break;
			await m.come({ open: () => noted.painter });
			through.night(true);
			page.run(40);
			expect(through.flat).toBe(true);
			expect(noted.said).toContain('free');
			through.free();
			vi.resetModules();
			({ openThrough } = await import('./open.ts'));
		}
	});
	it('MA-501: a fault in the drawn one is not hidden', () => {
		const draw = (): Shape[] => {
			throw new Error('no such part');
		};
		expect(() => openThrough(fiveStops({ flat: () => ({ draw }) }), options(), means(false).all)).toThrow(
			'no such part'
		);
	});
	it('MA-501: the browser itself is asked, once', async () => {
		const ask = vi.fn(() => ({ matches: false }));
		vi.stubGlobal('matchMedia', ask);
		vi.stubGlobal('navigator', { connection: { saveData: false } });
		const graphics = vi
			.spyOn(PageNode.prototype, 'getContext')
			.mockReturnValue({ drawImage: () => undefined, getExtension: () => ({ loseContext: vi.fn() }) } as never);
		const first = openThrough(fiveStops(), options());
		expect([first.flat, wearing('thr-wait')]).toEqual([true, 1]);
		first.free();
		openThrough(fiveStops(), options()).free();
		expect(graphics).toHaveBeenCalledTimes(1);
		const cancel = vi.fn();
		vi.stubGlobal('requestIdleCallback', () => 7);
		vi.stubGlobal('cancelIdleCallback', cancel);
		openThrough(fiveStops(), options()).free();
		expect(cancel).toHaveBeenCalledWith(7);
		vi.stubGlobal('navigator', { connection: { saveData: true } });
		const saving = openThrough(fiveStops(), options());
		expect(wearing('thr-wait')).toBe(0);
		saving.free();
		await vi.advanceTimersByTimeAsync(0);
	});
	const options = (): ThroughOptions => ({ host: page.el, night: false, calm: false, hidden: false });
});

describe('the 3D canvas', () => {
	it('MA-501: shadows are drawn again only when something they fall from has moved', async () => {
		const { through, m } = open({}, {}, means());
		await m.come();
		page.run(40);
		const [renderer] = Renderer.made;
		void through.near('house');
		page.run(200);
		expect(renderer?.shadowMap.needsUpdate).toBe(false);
		await through.near(null, 0);
		void through.go(2);
		page.run(100);
		expect(renderer?.shadowMap.needsUpdate).toBe(true);
	});
	it('MA-501: the night is built anew and comes over the day', async () => {
		const { through, m } = open({}, {}, means());
		await m.come();
		page.run(40);
		through.night(true);
		through.night(true);
		const was = page.host.all('thr-was').find((node) => node instanceof PageNode);
		expect(was).toBeDefined();
		was?.fades[0]?.();
		await vi.advanceTimersByTimeAsync(0);
		expect(wearing('thr-was')).toBe(0);
	});
	it('MA-501: with Reduce Motion the night is simply there', async () => {
		const { through, m } = open({}, { calm: true }, means());
		await vi.advanceTimersByTimeAsync(420);
		await m.come();
		expect(wearing('thr-flat')).toBe(0);
		through.night(true);
		expect(wearing('thr-was')).toBe(0);
	});
	it('MA-501: frames that come late cost it pixels, then its shadows', async () => {
		const { through, m } = open({}, {}, means());
		await m.come();
		let late = 0;
		const now = performance.now();
		vi.stubGlobal('performance', { now: () => now + (late += 40) });
		vi.stubGlobal('devicePixelRatio', 3);
		for (let i = 0; i < 30; i++) {
			void through.go(i % 5);
			page.run(64);
		}
		const ratios = Renderer.made[0]?.setPixelRatio.mock.calls.map(([to]) => to as number) ?? [];
		expect(Math.min(...ratios)).toBeLessThan(1.5);
	});
	it('MA-501: a press finds what is seen, not what is put away or cut off', async () => {
		const { through, said, m } = open({}, {}, means());
		await m.come();
		page.run(40);
		const foot = through.foot();
		press(foot.x, foot.y - 20);
		press(5, 5);
		expect(said.filter(([event]) => event === 'part')).toEqual([
			['part', 'house'],
			['part', null]
		]);
	});
	it('MA-501: everything made for it is given back, once', async () => {
		const freed = vi.fn();
		const geometries = vi.spyOn(three.BufferGeometry.prototype, 'dispose');
		const textures = vi.spyOn(three.Texture.prototype, 'dispose');
		const { through, m } = open({ solid: (s) => body(s, freed) }, {}, means());
		await m.come();
		page.run(40);
		const going = through.go(0);
		page.run(40);
		through.free();
		through.free();
		await going;
		const [renderer] = Renderer.made;
		expect([freed, renderer?.dispose, renderer?.forceContextLoss].map((f) => f?.mock.calls.length)).toEqual([1, 1, 1]);
		expect(geometries.mock.calls.length).toBeGreaterThanOrEqual(4);
		expect(textures).toHaveBeenCalled();
		expect([page.held(), page.waiting(), page.host.childNodes.length]).toEqual([0, false, 0]);
	});
});

describe('the drawn one', () => {
	it('MA-501: only what has changed touches the page', () => {
		const same = box('key', 'M1 1Z');
		const night = vi.fn();
		const { through } = open({
			flat: (on) => {
				night(on);
				return {
					draw: (pose) => [
						same,
						{ ...box('house', `M${String(pose.pos)} 0Z`), kids: pose.pos === 3 ? [box('key', 'M0 0Z')] : [] },
						...(pose.pos === 3 ? [box('house', 'M9 9Z')] : []),
						{ tag: pose.pos === 3 ? 'circle' : 'rect', at: pose.pos === 3 ? { r: 1.234 } : { x: 2 }, kids: [] }
					]
				};
			}
		});
		const paper = (page.host.all('thr-flat')[0]?.firstChild ?? null) as PageNode | null;
		const [key, house] = paper?.childNodes ?? [];
		expect(paper?.childNodes).toHaveLength(4);
		void through.go(1, 0);
		page.run(20);
		expect(paper?.childNodes).toHaveLength(3);
		expect(paper?.childNodes[0]).toBe(key);
		expect(paper?.childNodes[1]).toBe(house);
		expect(house?.attributes.get('d')).toBe('M1 0Z');
		expect(house?.childNodes).toHaveLength(0);
		expect(paper?.childNodes[2]?.tag).toBe('rect');
		through.night(true);
		expect(night.mock.calls).toEqual([[false], [true]]);
		expect(wearing('wf-night')).toBe(1);
	});
	it('MA-501: a press answers with the part, or goes to the place', () => {
		const { through, said } = open({
			flat: () => ({ draw: () => [box('house', 'M0 0Z'), { tag: 'path', at: { 'data-place': 1 }, kids: [] }] })
		});
		const paper = page.host.all('thr-flat')[0]?.firstChild;
		page.under.node = paper?.childNodes[0] ?? null;
		press(210, 130);
		page.under.node = paper?.childNodes[1] ?? null;
		press(210, 130);
		expect(said).toContainEqual(['part', 'house']);
		expect(through.to).toBe(1);
	});
});

describe('the finger on it', () => {
	const drag = (dx: number, dy = 0, more: object = {}): void => {
		page.host.fire('pointerdown', { clientX: 200, clientY: 150, ...more });
		for (let i = 1; i <= 5; i++) {
			page.host.fire('pointermove', { clientX: 200 + (dx * i) / 5, clientY: 150 + (dy * i) / 5, ...more });
			page.run(16);
		}
	};
	it('MA-501: more sideways than down turns it, and the click that ends it is taken', () => {
		const { through, said } = open();
		drag(120);
		expect(page.host.classList.has('is-held')).toBe(true);
		expect(through.here).toBeLessThan(3);
		page.host.fire('pointerup', { clientX: 320, clientY: 150 });
		expect(page.host.classList.has('is-held')).toBe(false);
		expect(page.host.fire('click').preventDefault).toHaveBeenCalled();
		expect(page.host.fire('click').preventDefault).not.toHaveBeenCalled();
		page.run(1200);
		expect(said.map(([event]) => event)).toEqual(['grab', 'stop']);
		expect(said.some(([event]) => event === 'part')).toBe(false);
	});
	it('MA-504 QA-h1: a tap is one press, and only its click says it, for what opens under the finger would get that', () => {
		const { said } = open();
		const at = { clientX: 200, clientY: 150 };
		const presses = () => said.filter(([event]) => event === 'part').length;
		const lift = (): void => {
			page.host.fire('pointerdown', at);
			page.host.fire('pointerup', at);
		};
		lift();
		expect(presses()).toBe(0);
		page.host.fire('click', at);
		page.host.fire('click', at);
		expect(presses()).toBe(1);
		// Safari gave the tap to the button beside it: that one acts, and the picture does not too
		lift();
		expect(page.host.fire('click', { ...at, target: new PageNode('button') }).preventDefault).not.toHaveBeenCalled();
		// a tap with no click is none, and the next finger does not say it
		lift();
		page.host.fire('pointerdown', { target: new PageNode('input') });
		page.host.fire('click', at);
		expect(presses()).toBe(1);
	});
	it('MA-501: more down than sideways is the page being scrolled', () => {
		const { through, said } = open();
		drag(20, 120);
		page.host.fire('pointerup');
		expect([through.here, said]).toEqual([3, []]);
	});
	it('MA-501: a second finger, a right button and a pointer taken away do nothing', () => {
		const { through, said } = open();
		page.host.fire('pointerdown', { pointerType: 'mouse', button: 2 });
		page.host.fire('pointerdown', { clientX: 200, clientY: 150 });
		page.host.fire('pointerdown', { pointerId: 2 });
		page.host.fire('pointermove', { pointerId: 2, clientX: 400 });
		page.host.fire('pointerup', { pointerId: 2 });
		page.host.fire('pointercancel', { clientX: 200, clientY: 150 });
		expect([through.here, said]).toEqual([3, []]);
		drag(60);
		page.host.fire('pointercancel');
		page.run(1000);
		expect(through.here).toBe(3);
	});
	it('MA-501 R1-f206: a mouse let go outside the picture turns nothing when it comes back', () => {
		const { through, said } = open();
		const mouse = { pointerType: 'mouse', button: 0 };
		page.host.fire('pointerdown', { ...mouse, buttons: 1, clientX: 397, clientY: 150 });
		for (const clientX of [380, 200]) {
			page.host.fire('pointermove', { ...mouse, buttons: 0, clientX, clientY: 150 });
			page.run(16);
		}
		expect([through.here, said, page.host.classList.has('is-held')]).toEqual([3, [], false]);
		// one that was turning it already lets go of it, and it settles on a date
		page.host.fire('pointerdown', { ...mouse, buttons: 1, clientX: 200, clientY: 150 });
		page.host.fire('pointermove', { ...mouse, buttons: 1, clientX: 290, clientY: 150 });
		page.host.fire('pointermove', { ...mouse, buttons: 0, clientX: 380, clientY: 150 });
		page.run(1000);
		expect(page.host.classList.has('is-held')).toBe(false);
		expect(said.map(([event]) => event)).toEqual(['grab', 'stop']);
		expect(Number.isInteger(through.here)).toBe(true);
	});
	it('MA-501: a slider over it keeps its own drags, and a button its own press', () => {
		const { through, said } = open();
		const [slider, button] = [new PageNode('i'), new PageNode('button')];
		slider.setAttribute('role', 'slider');
		page.host.append(slider, button);
		drag(120, 0, { target: slider });
		expect(through.here).toBe(3);
		press(200, 150, { target: button });
		expect(said).toEqual([]);
		drag(120, 0, { target: button });
		expect(through.here).toBeLessThan(3);
	});
	it('MA-501: two fingers sideways on a trackpad turn it, and up and down scroll the page', () => {
		const { through, said } = open();
		expect(page.host.fire('wheel', { deltaX: 2, deltaY: 30 }).preventDefault).not.toHaveBeenCalled();
		for (let i = 0; i < 6; i++) page.host.fire('wheel', { deltaX: -20, deltaY: 0, deltaMode: 0 });
		expect(through.here).toBeLessThan(3);
		page.host.fire('wheel', { deltaX: -1, deltaY: 0, deltaMode: 1 });
		vi.advanceTimersByTime(100);
		page.run(1200);
		expect(said.at(-1)?.[0]).toBe('stop');
		page.host.fire('wheel', { deltaX: -20, deltaY: 0 });
		expect(page.host.fire('dragstart').preventDefault).toHaveBeenCalled();
	});
	it('MA-501: a press on a date turns to it, and one on a small part finds it', () => {
		const { through, said } = open();
		const key = through.at('key');
		press(key.x + 4, key.y - 4);
		expect(said).toEqual([['part', 'key']]);
		const date = through.at(2);
		press(date.x, date.y + 6);
		expect(through.to).toBe(2);
	});
});

describe('the frames it asks for', () => {
	it('MA-501: none at rest, and none once it has come to rest', () => {
		const { through } = open();
		expect(page.run(100)).toBe(1);
		expect(page.waiting()).toBe(false);
		void through.go(1);
		expect(page.run(2000)).toBeLessThan(100);
		expect(page.waiting()).toBe(false);
	});
	it('MA-501: out of sight, or behind another tab, what was moving is put down and nothing is drawn', async () => {
		const { through } = open();
		for (const away of [
			(on: boolean) => {
				page.scroll(!on);
			},
			(on: boolean) => {
				page.turnTab(on);
			}
		]) {
			const going = through.go(through.here === 0 ? 4 : 0);
			page.run(50);
			away(true);
			await going;
			expect(through.here).toBe(through.to);
			expect(page.run(200)).toBe(0);
			away(false);
			expect(page.run(200)).toBe(1);
		}
	});
	it('MA-501: a box that changes its size is drawn before it is seen, and one with none is not', () => {
		const frames = vi.fn();
		const { through } = open();
		through.on('frame', frames);
		page.resize(500, 320);
		page.resize(500, 320);
		expect(frames).toHaveBeenCalledTimes(1);
		page.resize(0, 0);
		void through.go(0);
		expect([through.here, page.waiting()]).toEqual([0, false]);
	});
});

describe('what it is told', () => {
	it('MA-501: the arrival waits until there is something to see', async () => {
		const { through, m } = open({}, {}, means());
		const there = vi.fn();
		void through.arrive().then(there);
		page.run(1000);
		expect(through.here).toBe(3);
		await m.come();
		expect(through.here).toBeLessThan(3);
		page.run(1000);
		await vi.advanceTimersByTimeAsync(0);
		expect(there).toHaveBeenCalled();
	});
	it('MA-501: told twice, or freed before, no wait is left hanging', async () => {
		const { through } = open({}, {}, means());
		const waits = [through.arrive(), through.arrive()];
		through.free();
		await Promise.all(waits);
		const calm = open({}, { calm: true }, means());
		await calm.through.arrive();
	});
	it('MA-501: all it can be asked is passed on, and after it is freed it says nothing', () => {
		const { through, said } = open();
		const frames = vi.fn();
		const off = through.on('frame', frames);
		through.track(1);
		through.fit({ top: 30 });
		through.light(['house']);
		through.hide(true);
		through.redraw();
		page.run(500);
		expect(frames).toHaveBeenCalled();
		off();
		frames.mockClear();
		through.track(2);
		page.run(50);
		expect(frames).not.toHaveBeenCalled();
		expect([through.close, through.hour < 1]).toEqual([null, true]);
		expect(through.at(2).front).toBe(true);
		through.free();
		said.length = 0;
		void through.go(0);
		expect(said).toEqual([]);
	});
	it('MA-501: freed by what it has just said, it draws no more', () => {
		const { through } = open();
		through.on('move', () => {
			through.free();
		});
		void through.go(0);
		page.run(100);
		expect(page.held()).toBe(0);
	});
});
