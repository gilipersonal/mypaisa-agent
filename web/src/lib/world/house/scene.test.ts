/* The home being paid for in 3D (MA-504) with three.js itself, all but its renderer, which needs a browser: what stands
 * in the scene at one moment. How it looks is judged in a browser. */
import * as three from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Three } from '../types.ts';
import { keepHouse } from './keeper.ts';
import { solidHouse } from './scene.ts';
import { FakeRenderer, houseData, housePage, loan, type HousePage } from './testing.ts';
import type { House, HouseOptions } from './types.ts';

const T = { ...three, WebGLRenderer: FakeRenderer } as unknown as Three;
const lost = vi.fn();
let page: HousePage;
let house: House;

function open(over: Partial<HouseOptions> = {}, fade = false): void {
	const o = page.options({ calm: true, ...over });
	const keeper = keepHouse(o);
	keeper.stand(() => solidHouse(T, { host: o.host, night: o.night, before: null, fade, lost }));
	({ house } = keeper);
}
beforeEach(() => {
	page = housePage();
	FakeRenderer.made = [];
	lost.mockClear();
	vi.stubGlobal('devicePixelRatio', 3);
});
afterEach(() => {
	house.free();
	vi.unstubAllGlobals();
});

function renderer(): FakeRenderer {
	const last = FakeRenderer.made.at(-1);
	if (!last) throw new Error('no renderer');
	return last;
}
const drawn = (): number => renderer().render.mock.calls.length;
const scene = (): three.Scene => renderer().render.mock.calls.at(-1)?.[0] as three.Scene;
const find = (name: string): three.Object3D | undefined => scene().getObjectByName(name);
const go = (month: number): void => {
	house.month(month);
	page.run(32);
};
/** Where each loan's cloth is, from its foot, and how high. */
function bands(): { foot: number; high: number }[] {
	const all = find('cloth');
	if (!(all instanceof three.InstancedMesh)) return [];
	const place = new three.Matrix4();
	return Array.from({ length: all.count }, (_, i) => {
		all.getMatrixAt(i, place);
		const [at, size] = [
			new three.Vector3().setFromMatrixPosition(place),
			new three.Vector3().setFromMatrixScale(place)
		];
		return { foot: at.y, high: size.y };
	});
}
const cloths = (): number[] => bands().map(({ high }) => high);
const standing = (): number => cloths().filter((high) => high > 0.01).length;
/** How light the panes of a storey are, all together. */
function light(id: string): number {
	const panes = find(`storey-${id}`)?.getObjectByName('panes');
	if (!(panes instanceof three.InstancedMesh)) return NaN;
	return Array.from(panes.instanceColor?.array ?? []).reduce((sum, x) => sum + x, 0);
}

describe('the 3D house', () => {
	it('MA-504: a loan that has ended has no cloth, and with the last of them the flag flies and the crane has gone', () => {
		open();
		expect(standing()).toBe(3);
		expect([find('flag')?.visible, find('crane')?.visible]).toEqual([false, true]);
		go(12);
		expect(standing()).toBe(2);
		go(60);
		expect(find('cloth')?.parent?.visible).toBe(false);
		expect([find('flag')?.visible, find('crane')?.visible]).toEqual([true, false]);
		go(0);
		expect([standing(), find('flag')?.visible, find('crane')?.visible]).toEqual([3, false, true]);
	});
	it('MA-504 R1-a2: each loan’s cloth is as high as what is owed on it, in a house 10 high, and hangs on the one under it', () => {
		open();
		const near = (all: number[]): number[] => all.map((n) => Math.round(n * 100) / 100);
		expect(near(cloths())).toEqual([5, 2, 1]);
		expect(near(bands().map(({ foot }) => foot))).toEqual([0, 5, 7]);
		go(30);
		expect(near(cloths())).toEqual([2.5, 0.33, 0]);
	});
	it('MA-504: hidden is even: every loan’s cloth is as high', () => {
		open({ even: true });
		const highs = cloths();
		expect(highs).toHaveLength(3);
		for (const high of highs) expect(high).toBeCloseTo(highs[0] ?? NaN);
	});
	it('MA-504: windows light as the cloth goes past them', () => {
		open({ night: true });
		const before = light('property');
		go(60);
		expect(light('property')).toBeGreaterThan(before);
	});
	it('MA-504: one person’s part: the cloth is lifted off, and back again', () => {
		open();
		house.part({ property: 0.4, pensions: 1 });
		page.run(32);
		expect(find('cloth')?.parent?.visible).toBe(false);
		house.part(null);
		page.run(32);
		expect(find('cloth')?.parent?.visible).toBe(true);
	});
	it('MA-504: a wall goes pale from where their part ends: three.js still has the places its paint is changed in', () => {
		open();
		const wall = find('property')?.children[0];
		const paint = (wall as three.Mesh | undefined)?.material as three.Material;
		const { vertexShader, fragmentShader } = three.ShaderLib.lambert;
		const shader = { uniforms: {} as Record<string, three.IUniform>, vertexShader, fragmentShader };
		const given = shader as unknown as three.WebGLProgramParametersWithUniforms;
		paint.onBeforeCompile(given, renderer() as unknown as three.WebGLRenderer);
		expect(shader.vertexShader).toContain('vWx = (modelMatrix');
		expect(shader.fragmentShader).toContain('diffuseColor.rgb = mix(diffuseColor.rgb, uPale');
		house.part({ property: 0.5 });
		page.run(32);
		expect(shader.uniforms.uFade?.value).toBe(1);
		expect(shader.uniforms.uCut?.value).toBeGreaterThan(-3);
		expect(shader.uniforms.uCut?.value).toBeLessThan(3);
		expect(paint.customProgramCacheKey()).toContain('house-wall');
	});
	it('MA-504: as a loan ends its cloth falls to the ground and the crane goes round once', () => {
		open({ calm: false });
		go(11);
		house.month(12);
		page.run(48);
		const fall = find('fall');
		const from = fall?.position.y ?? 0;
		expect(fall?.visible).toBe(true);
		page.run(560);
		expect(fall?.position.y).toBeLessThan(from);
		page.run(1500);
		expect(fall?.visible).toBe(false);
	});
	it('MA-504: it arrives from the ground up', () => {
		open({ calm: false });
		house.arrive();
		page.run(90);
		expect(find('storey-property')?.scale.y).toBeGreaterThan(find('storey-deposits')?.scale.y ?? 9);
		page.run(1200);
		expect(find('storey-cash')?.scale.y).toBe(1);
	});
	it('MA-504: shadows are drawn again only for what throws one', () => {
		open();
		const { shadowMap } = renderer();
		expect(shadowMap.needsUpdate).toBe(true);
		shadowMap.needsUpdate = false;
		house.pad({ bottom: 200 });
		page.run(32);
		expect(shadowMap.needsUpdate).toBe(false);
		go(5);
		expect(shadowMap.needsUpdate).toBe(true);
	});
	it('MA-504: nothing owned is a plot and its crane, with no house and no flag', () => {
		open({ data: houseData({ parts: [] }) });
		expect([find('plot') !== undefined, find('flag'), find('cloth'), find('crane')?.visible]).toEqual([
			true, undefined, undefined, true
		]); // prettier-ignore
	});
	it('MA-504: owing nothing there is neither cloth nor crane', () => {
		open({ data: houseData({ loans: [] }) });
		expect([find('cloth'), find('crane')?.children.length, find('flag')?.visible]).toEqual([undefined, 0, true]);
	});
	it('MA-504: under cloth from side to side, its ground floor low, it still stands', () => {
		page = housePage(1440, 800);
		const parts = [...houseData().parts].reverse();
		open({ data: houseData({ parts, wide: 1, loans: [loan('a', 1, 60)] }), pad: { right: 700 } });
		expect(standing()).toBe(1);
	});
});

describe('a device that cannot keep up', () => {
	/** Each frame comes `ms` after it was asked for. */
	function slowly(ms: number, frames: number): void {
		page.run(64);
		let time = 1e6;
		const next: ((t: number) => void)[] = [];
		vi.stubGlobal('performance', { now: () => time });
		vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => next.push(f));
		for (let i = 0; i < frames; i++) {
			house.month(i % 2);
			time += ms;
			next.shift()?.(time);
		}
	}
	it('MA-504: it gets fewer pixels, then a smaller shadow, and no more than that', () => {
		open();
		const { setPixelRatio } = renderer();
		expect(setPixelRatio.mock.calls).toEqual([[2]]);
		slowly(50, 60);
		expect(setPixelRatio.mock.calls).toEqual([[2], [1.5], [1.15]]);
		const sun = (): three.DirectionalLight | undefined =>
			scene().children.find((one) => one instanceof three.DirectionalLight);
		expect(sun()?.shadow.mapSize.x).toBe(1024);
		house.hide(true);
		expect(sun()?.shadow.mapSize.x).toBe(1024);
	});
	it('MA-504: one that keeps up, or was only away, keeps them all', () => {
		open();
		slowly(10, 30);
		slowly(900, 30);
		expect(renderer().setPixelRatio).toHaveBeenCalledTimes(1);
	});
});

describe('its canvas', () => {
	it('MA-504: it comes up over the flat house, and not when nothing was there', () => {
		open();
		expect(renderer().domElement.animate).not.toHaveBeenCalled();
		house.free();
		open({}, true);
		expect(renderer().domElement.animate).toHaveBeenCalledTimes(1);
	});
	it('MA-504: the same size again does not wipe it', () => {
		open();
		const { setSize } = renderer();
		const before = setSize.mock.calls.length;
		house.pad({ bottom: 210 });
		house.fit();
		expect(setSize).toHaveBeenCalledTimes(before);
		page.resize(400, 760);
		expect(setSize).toHaveBeenCalledTimes(before + 1);
	});
	it('MA-504: its graphics lost, it says so; freed, it gives them back and says nothing', () => {
		open();
		const { domElement, dispose, forceContextLoss } = renderer();
		const e = domElement.fire('webglcontextlost');
		expect(e.preventDefault).toHaveBeenCalled();
		expect(lost).toHaveBeenCalledTimes(1);
		const mesh = find('cloth') as three.InstancedMesh;
		const gone = vi.fn();
		mesh.geometry.addEventListener('dispose', gone);
		house.free();
		domElement.fire('webglcontextlost');
		expect(lost).toHaveBeenCalledTimes(1);
		expect([gone, dispose, forceContextLoss].every((f) => f.mock.calls.length > 0)).toBe(true);
		expect(page.host.childNodes).toEqual([]);
		expect(drawn()).toBeGreaterThan(0);
	});
});
