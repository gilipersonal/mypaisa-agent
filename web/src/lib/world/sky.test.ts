import { readFileSync } from 'node:fs';
import * as three from 'three';
import { describe, expect, it } from 'vitest';
import type { Glass } from './camera.ts';
import { roomOf } from './ring.ts';
import { arcAt, blend, css, groundCss, makeSky, rgb, skyAt, sunRadius, TOKENS, type SkyNow } from './sky.ts';

const pad = { top: 200, right: 300, bottom: 100, left: 0 };
const glass: Glass = { w: 1100, h: 700, pad, room: roomOf({ w: 1100, h: 700 }, pad) };
/** How bright a colour is to the eye, near enough to compare two. */
const bright = (c: readonly number[]): number => 0.21 * (c[0] ?? 0) + 0.72 * (c[1] ?? 0) + 0.07 * (c[2] ?? 0);

describe('the sky is made of the app’s own colours', () => {
	const sheet = readFileSync(new URL('../styles/tokens.css', import.meta.url), 'utf8');
	const dark = sheet.indexOf('.t-dark {');
	const token = (name: string, from: number): string => {
		const at = sheet.indexOf(`--mp-${name}:`, from);
		expect(at).toBeGreaterThan(0);
		return sheet
			.slice(at + name.length + 6)
			.trimStart()
			.slice(0, 7);
	};
	it('MA-497: each one it is mixed from is still the token of that name', () => {
		expect(dark).toBeGreaterThan(0);
		expect(TOKENS).toEqual({
			accent: token('accent', 0),
			blue: token('chart-2', 0),
			brown: token('chart-4', 0),
			violet: token('chart-5', 0),
			coral: token('coral', 0),
			cream: token('pause-bg', 0),
			gold: token('chart-4', dark),
			ink: token('hero', 0),
			ink2: token('hero-2', 0),
			black: token('bg', dark)
		});
	});
});

describe('the hours', () => {
	it('MA-497: every month has a sky, and none jumps from the last', () => {
		for (const night of [false, true]) {
			let was = skyAt(night, 0);
			for (let t = 0; t <= 1.0001; t += 0.01) {
				const now = skyAt(night, t);
				for (const list of [now.sky, now.land, now.cloud])
					for (const c of list) for (const v of c) expect(v >= 0 && v <= 1).toBe(true);
				now.sky.forEach((c, i) => {
					expect(Math.abs(bright(c) - bright(was.sky[i] ?? c))).toBeLessThan(0.02);
				});
				was = now;
			}
		}
	});
	it('MA-497: the day is light and the night dark, and the last evening is warmer than this morning', () => {
		expect(bright(skyAt(false, 0).sky[1])).toBeGreaterThan(0.6);
		expect(bright(skyAt(true, 0).sky[1])).toBeLessThan(0.2);
		const warm = ([r, , b]: readonly [number, number, number]): number => r - b;
		expect(warm(skyAt(false, 1).sky[2])).toBeGreaterThan(warm(skyAt(false, 0).sky[2]));
	});
	it('MA-497: before anything is drawn the page has the same sky, top to horizon', () => {
		const way = groundCss(false, 0);
		expect(way.startsWith(`linear-gradient(${css(skyAt(false, 0).sky[0])},`)).toBe(true);
		expect(way).toContain(`${css(skyAt(false, 0).sky[3])} 80%`);
		expect(css(blend(rgb('#000000'), rgb('#ffffff'), 0.5))).toBe('rgb(128,128,128)');
	});
});

describe('the sun’s way', () => {
	it('MA-497: it goes up and over from left to right, inside what the page leaves clear', () => {
		const at = [0, 0.25, 0.5, 0.75, 1].map((t) => arcAt(t, glass));
		at.slice(1).forEach((p, i) => {
			expect(p.x).toBeGreaterThan(at[i]?.x ?? 0);
		});
		expect(at[2]?.y).toBeLessThan(at[0]?.y ?? 0);
		expect(at[0]?.y).toBeCloseTo(at[4]?.y ?? 0, 9);
		expect(at[0]?.x).toBe(34);
		expect(at[4]?.x).toBe(1100 - 300 - 34);
		// a month before the first or past the last is held at the end
		expect(arcAt(-1, glass)).toEqual(at[0]);
		expect(arcAt(2, glass)).toEqual(at[4]);
	});
	it('MA-497: the sun is never too small to see or too large for a phone', () => {
		expect(sunRadius(roomOf({ w: 200, h: 700 }, { top: 0, right: 0, bottom: 0, left: 0 }))).toBe(15);
		expect(sunRadius(glass.room)).toBe(25);
	});
});

describe('the sheet and the clouds', () => {
	const now = (more: Partial<SkyNow> = {}): SkyNow => ({
		hour: skyAt(false, 0),
		glass,
		sun: { x: 40, y: 230 },
		dawn: 0,
		pan: 0,
		zoom: 0,
		near: 0,
		ground: 500,
		here: 500,
		rx: 9,
		rz: 8,
		density: 1.5,
		...more
	});
	const uniforms = (sky: ReturnType<typeof makeSky>) => {
		const mesh = sky.scene.children[0] as three.Mesh<three.PlaneGeometry, three.ShaderMaterial>;
		return mesh.material.uniforms as unknown as { uSun: { value: three.Vector4 }; uDisc: { value: number } };
	};
	const places = (sky: ReturnType<typeof makeSky>): number[][] =>
		[...sky.scene.children.slice(1), ...sky.among].map((c) => [...c.position.toArray(), ...c.scale.toArray()]);

	it('MA-497: it draws the sun where it is told, and none where there is none', () => {
		const sky = makeSky(three, false, true);
		sky.show(now());
		const sun = uniforms(sky).uSun.value;
		expect(sun.toArray()).toEqual([40, 230, 25, 1]);
		sky.show(now({ sun: null }));
		expect(sun.w).toBe(0);
		expect(uniforms(makeSky(three, true, false)).uDisc.value).toBe(0);
	});
	it('MA-497: the clouds slide as the ring turns, the near ones more, and come round again', () => {
		const sky = makeSky(three, false, true);
		sky.show(now());
		const before = places(sky);
		sky.show(now({ pan: 0.5 }));
		const after = places(sky);
		expect(before.flat().every(Number.isFinite)).toBe(true);
		const moved = after.map((p, i) => Math.abs((p[0] ?? 0) - (before[i]?.[0] ?? 0)));
		expect(moved.every((m) => m > 0)).toBe(true);
		for (let pan = -20; pan < 20; pan += 1.3) {
			sky.show(now({ pan }));
			for (const [x] of places(sky)) expect(Math.abs(x ?? 0)).toBeLessThan(2200);
		}
	});
	it('MA-497: close to an island the clouds among the ring are gone', () => {
		const sky = makeSky(three, true, true);
		sky.show(now({ near: 0, hour: skyAt(true, 0) }));
		expect(sky.among.every((c) => c.visible)).toBe(true);
		sky.show(now({ near: 1, here: 640 }));
		expect(sky.among.some((c) => c.visible)).toBe(false);
	});
});
