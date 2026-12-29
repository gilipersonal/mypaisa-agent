import * as three from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dice, makeStuff } from './stuff.ts';
import type { PaintStep, PaintTone } from './types.ts';

const TONES: PaintTone[] = [
	'c1',
	'c2',
	'c3',
	'c4',
	'c5',
	'stone',
	'sand',
	'leaf',
	'cream',
	'ink',
	'glass',
	'gold',
	'water'
];

/** A page whose tokens are these, told apart by the theme an element names. */
function pageWith(tokens: Record<string, Record<string, string>>) {
	const left: object[] = [];
	const createElement = () => {
		const element = { className: '', hidden: false, remove: () => left.splice(left.indexOf(element), 1) };
		return element;
	};
	vi.stubGlobal('document', { createElement, body: { append: (element: object) => left.push(element) } });
	vi.stubGlobal('getComputedStyle', ({ className }: { className: string }) => ({
		getPropertyValue: (name: string) => tokens[className]?.[name] ?? ''
	}));
	return left;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('the paint', () => {
	it('MA-497: every tone has every step by day and by night, from its darkest to its palest', () => {
		const bright = ({ r, g, b }: three.Color) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
		const steps: PaintStep[] = ['dark', 'deep', 'base', 'lit', 'pale', 'wash'];
		for (const night of [false, true]) {
			const s = makeStuff(three, night);
			for (const tone of TONES.filter((t) => t !== 'cream' && t !== 'ink')) {
				const ways = steps.map((step) => bright(s.paint(tone, step)));
				expect(ways, `${tone} ${String(night)}`).toEqual([...ways].sort((a, b) => a - b));
			}
			expect(`#${s.paint('c1').getHexString()}`).toBe(night ? '#d8492c' : '#c2381f');
		}
	});

	it('MA-497: the paint is read from the tokens of its own theme, and nothing is left on the page', () => {
		const left = pageWith({
			't-light': { '--mp-chart-2': ' #010203', '--mp-chart-3': 'rgba(0, 0, 0, 0.5)' },
			't-dark': { '--mp-chart-2': '#FFFFFF', '--mp-chart-4': '#040506' }
		});
		const day = makeStuff(three, false);
		expect(day.paint('c2').getHexString()).toBe('010203');
		expect(day.paint('c3').getHexString(), 'a value that is no plain colour is left').toBe('1d7a3e');
		const night = makeStuff(three, true);
		expect(night.paint('gold').getHexString()).toBe('040506');
		expect(night.paint('c2').getHexString(), 'no token for this one by night').toBe('3f6fe0');
		expect(left).toHaveLength(0);
	});

	it('MA-497: a colour handed out is its own, so mixing it changes nobody else’s', () => {
		const s = makeStuff(three, false);
		s.paint('c1').set('#000000');
		expect(s.paint('c1').getHexString()).toBe('c2381f');
	});
});

describe('the dice', () => {
	it('MA-497: the same word scatters the same way, another word another way, always from 0 to 1', () => {
		const roll = (word: string) => Array.from({ length: 200 }, dice(word));
		expect(roll('isle home')).toEqual(roll('isle home'));
		expect(roll('isle home')).not.toEqual(roll('isle cash'));
		const all = roll('any');
		expect(Math.min(...all)).toBeGreaterThanOrEqual(0);
		expect(Math.max(...all)).toBeLessThan(1);
		expect(all.reduce((sum, x) => sum + x, 0) / all.length).toBeCloseTo(0.5, 1);
	});
});

describe('the builder', () => {
	const meshes = (group: three.Object3D) =>
		group.children.filter((one): one is three.Mesh => one instanceof three.Mesh);
	const boxOf = (node: three.Object3D) => new three.Box3().setFromObject(node);

	it('MA-497: many solids are poured into one mesh, and glass and lamps into one each', () => {
		const night = makeStuff(three, true);
		const all = night
			.build()
			.box(1, 1, 1)
			.drum(1, 0.5, 1)
			.ball(1, { clear: true })
			.box(1, 1, 1, { glow: true })
			.done('lamp');
		expect(all.name).toBe('lamp');
		expect(meshes(all).map((m) => night.skins.indexOf(m.material as three.Material))).toEqual([0, 1, 2]);
		expect(meshes(all).map((m) => [m.castShadow, m.receiveShadow])).toEqual([
			[true, true],
			[false, false],
			[false, true]
		]);
		/* By day a lamp is off: painted like what it hangs on, and one draw fewer. */
		const day = makeStuff(three, false).build().box(1, 1, 1).box(1, 1, 1, { glow: true }).done();
		expect(meshes(day)).toHaveLength(1);
	});

	it('MA-497: every solid stands on its foot, where and as large as it was told', () => {
		const s = makeStuff(three, false);
		const build = () => s.build();
		const around = (node: three.Object3D) => {
			const { min, max } = boxOf(node);
			return [...min.toArray(), ...max.toArray()].map((x) => Math.round(x * 1000) / 1000 + 0);
		};
		expect(around(build().box(2, 3, 4).done())).toEqual([-1, 0, -2, 1, 3, 2]);
		expect(
			around(
				build()
					.box(2, 3, 4, { at: [1, 1, 1], scale: 2 })
					.done()
			)
		).toEqual([-1, 1, -3, 3, 7, 5]);
		expect(around(build().roof(2, 1, 4).done())).toEqual([-1, 0, -2, 1, 1, 2]);
		const slab: [number, number][] = [
			[0, 0],
			[2, 0],
			[2, 3],
			[0, 3]
		];
		expect(around(build().slab(slab, 0.5).done())).toEqual([0, 0, 0, 2, 0.5, 3]);
		const jar: [number, number][] = [
			[1, 0],
			[2, 1],
			[1, 3]
		];
		expect(around(build().turned(jar, { sides: 4 }).done())).toEqual([-2, 0, -2, 2, 3, 2]);
		expect(
			around(
				build()
					.drum(1, 0, 2, { sides: 4, turn: [Math.PI, 0, 0] })
					.done()
			)
		).toEqual([-1, -2, -1, 1, 0, 1]);
	});

	it('MA-497: a solid turns from its colour at the foot to its second at the top, and roughness varies its facets', () => {
		const s = makeStuff(three, false);
		const build = () => s.build();
		const colours = (node: three.Object3D) => {
			const geometry = meshes(node)[0]?.geometry;
			const at = geometry?.getAttribute('position');
			const colour = geometry?.getAttribute('color');
			if (!at || !colour) throw new Error('nothing was built');
			return Array.from({ length: at.count }, (_, i) => ({ y: at.getY(i), red: colour.getX(i) }));
		};
		const black = new three.Color(0, 0, 0);
		const red = new three.Color(1, 0, 0);
		for (const { y, red: seen } of colours(build().box(1, 2, 1, { col: black, top: red }).done()))
			expect(seen).toBeCloseTo(y / 2);
		const shades = colours(
			build()
				.ball(1, { col: new three.Color(0.5, 0, 0), rough: 0.1 })
				.done()
		);
		expect(new Set(shades.map(({ red: r }) => r)).size).toBeGreaterThan(10);
		expect(shades.every(({ red: r }) => r >= 0.45 - 1e-6 && r <= 0.55 + 1e-6)).toBe(true);
	});

	it('MA-497: facets are flat unless a solid is soft, and one turned inside out is refused', () => {
		const s = makeStuff(three, false);
		const build = () => s.build();
		const normals = (soft: boolean) => {
			const geometry = meshes(build().ball(1, { soft }).done())[0]?.geometry;
			const normal = geometry?.getAttribute('normal');
			return normal
				? new three.Vector3().fromBufferAttribute(normal, 0).dot(new three.Vector3().fromBufferAttribute(normal, 1))
				: 0;
		};
		expect(normals(false)).toBeCloseTo(1);
		expect(normals(true)).toBeLessThan(0.999);
		expect(() => build().box(1, 1, 1, { scale: [-1, 1, 1] })).toThrow('inside out');
	});

	it('MA-497: the pieces are freed as they are poured, the caller’s own shape is not', () => {
		const shape = new three.BoxGeometry();
		const freed = vi.fn();
		shape.addEventListener('dispose', freed);
		const b = makeStuff(three, false)
			.build()
			.add(shape, { at: [1, 0, 0] });
		expect(meshes(b.add(shape).done())[0]?.geometry.getAttribute('position').count).toBe(72);
		expect(freed).not.toHaveBeenCalled();
		expect(shape.getAttribute('position').count, 'and it is as it was').toBe(24);
		expect(b.done().children, 'nothing is poured twice').toHaveLength(0);
	});
});

describe('the light', () => {
	it('MA-497: the sun goes from the left to the right as the months pass, always above and in front', () => {
		for (const night of [false, true]) {
			const scene = new three.Scene();
			const rig = makeStuff(three, night).light(scene, 5);
			expect(scene.children).toHaveLength(3);
			const ways = [0, 0.25, 0.5, 0.75, 1].map((hour) => {
				rig.set(hour, { x: 1, y: 2, z: 3 });
				return rig.dir.clone();
			});
			expect(ways[0]?.x).toBeLessThan(0);
			expect(ways[4]?.x).toBeGreaterThan(0);
			expect(ways.every(({ y, z }) => y > 0 && z > 0)).toBe(true);
			expect(rig.sun.target.position.toArray()).toEqual([1, 2, 3]);
			expect(rig.sun.position.distanceTo(rig.sun.target.position)).toBeCloseTo(20);
			expect(rig.sun.shadow.camera.right, 'its shadow reaches as far as it was told').toBe(5);
		}
	});
});
