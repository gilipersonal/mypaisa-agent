import { describe, expect, it } from 'vitest';
import {
	bearing,
	betweenPoses,
	fitted,
	focalOf,
	hopPose,
	islePose,
	NARROW,
	project,
	ringPose,
	thingPose,
	turnFor,
	type Glass,
	type Scenery
} from './camera.ts';
import { angleAt, LAND, layOf, ringOf, roomOf, scaleOf, standOf } from './ring.ts';

/** The pictures the pages have: a phone's under its figures and above its sheet, a tablet's, a laptop's and a wide desk's
 * beside its card. */
const SCREENS: [string, number, number, [number, number, number, number]][] = [
	['a small phone', 320, 568, [230, 0, 130, 0]],
	['a phone', 390, 844, [300, 0, 150, 0]],
	['a phone on its side', 844, 390, [70, 0, 60, 0]],
	['a tablet', 768, 900, [220, 0, 110, 0]],
	['a laptop', 1116, 736, [200, 344, 110, 0]],
	['a wide desk', 1600, 860, [200, 360, 110, 0]]
];
const glassOf = ([, w, h, [top, right, bottom, left]]: (typeof SCREENS)[number]): Glass => {
	const pad = { top, right, bottom, left };
	return { w, h, pad, room: roomOf({ w, h }, pad) };
};
const PARTS = [1, 0.31, 0.27, 0.19, 0.034];
const scale = scaleOf(PARTS, [0.35]);
const radii = PARTS.map((p) => scale.land(p, 0));
const ring = ringOf(radii);
const sceneryOf = (glass: Glass, more: Partial<Scenery> = {}): Scenery => ({
	ring,
	lay: layOf(glass.room, ring.reach),
	glass,
	radii,
	tops: [6, 7, 5, 5, 4],
	even: 0,
	floor: -9,
	row: 2,
	sun: false,
	...more
});
const inside = (glass: Glass, p: { x: number; y: number }, by = 1): void => {
	const { pad, room } = glass;
	expect(p.x).toBeGreaterThanOrEqual(pad.left - by);
	expect(p.x).toBeLessThanOrEqual(pad.left + room.w + by);
	expect(p.y).toBeGreaterThanOrEqual(pad.top - by);
	expect(p.y).toBeLessThanOrEqual(pad.top + room.h + by);
};

describe('framing', () => {
	it('MA-497: a point the camera looks at is the middle of what the page leaves clear', () => {
		const glass = glassOf(['', 1000, 700, [100, 300, 50, 20]]);
		const pose = { x: 2, y: 1, z: -3, up: 0.3, far: 40, yaw: 0, across: 0 };
		const p = project({ x: 2, y: 1, z: -3 }, pose, glass);
		expect([p.x, p.y, p.d]).toEqual([20 + 680 / 2, 100 + 550 / 2, 40]);
		expect(p.k).toBeCloseTo(focalOf(glass) / 40, 9);
	});
	it('MA-497: it stands as near as it can with every point in the room', () => {
		const glass = glassOf(SCREENS[4] ?? ['', 1000, 700, [0, 0, 0, 0]]);
		const points = [
			{ x: -4, y: 0, z: 2 },
			{ x: 9, y: 0, z: -3 },
			{ x: 1, y: 7, z: 0 }
		];
		const pose = fitted(points, glass, { up: 0.3 });
		for (const p of points) inside(glass, project(p, pose, glass), 0.05);
		const near = { ...pose, far: pose.far * 0.97 };
		expect(
			points.some((p) => {
				const { x, y } = project(p, near, glass);
				return (
					x < glass.pad.left ||
					x > glass.pad.left + glass.room.w ||
					y < glass.pad.top ||
					y > glass.pad.top + glass.room.h
				);
			})
		).toBe(true);
	});

	for (const screen of SCREENS) {
		const glass = glassOf(screen);
		const view = sceneryOf(glass);
		it(`MA-497: on ${screen[0]} the island in front, and the ground before it, are whole in the picture`, () => {
			for (let i = 0; i < 5; i++) {
				const pose = ringPose(i, view);
				const own = standOf(
					i,
					ring,
					view.lay,
					{ r: radii[i] ?? 0, part: 1, lift: 0 },
					{ turn: angleAt(ring, i), near: 0, even: 0 }
				);
				inside(glass, project({ x: own.x - own.r, y: own.y, z: own.z }, pose, glass));
				inside(glass, project({ x: own.x + own.r, y: own.y, z: own.z }, pose, glass));
				inside(glass, project({ x: own.x, y: own.y + ((view.tops[i] ?? 0) * own.r) / LAND, z: own.z }, pose, glass));
				inside(glass, { x: glass.w / 3, y: project({ x: 0, y: view.floor, z: view.lay.rz + 2 }, pose, glass).y });
			}
		});
		it(`MA-497: on ${screen[0]} every island is met at one size close to, and fills the room`, () => {
			const lay = view.lay;
			const pose = islePose(6, lay, glass);
			const l = project({ x: -LAND, y: 0, z: 0 }, pose, glass);
			const r = project({ x: LAND, y: 0, z: 0 }, pose, glass);
			inside(glass, l);
			inside(glass, r);
			inside(glass, project({ x: 0, y: 6, z: 0 }, pose, glass));
			const top = project({ x: 0, y: 6, z: 0 }, pose, glass).y;
			const fills = Math.max(
				(r.x - l.x) / glass.room.w,
				(project({ x: 0, y: 0, z: LAND }, pose, glass).y - top) / glass.room.h
			);
			expect(fills).toBeGreaterThan(0.6);
		});
		it(`MA-497: on ${screen[0]} one thing has the picture, wherever on its island it stands`, () => {
			for (const at of [
				[0, 0, 0],
				[3.4, 0.2, -1],
				[-3, 0, 2.4],
				[0.4, 1.2, -4]
			] as const) {
				const thing = { at, h: 1.8, r: 0.9 };
				const pose = thingPose(thing, view.lay, glass);
				const c = Math.cos(pose.yaw);
				const s = Math.sin(pose.yaw);
				const x = at[0] * c + at[2] * s;
				const z = -at[0] * s + at[2] * c;
				inside(glass, project({ x, y: at[1], z }, pose, glass));
				inside(glass, project({ x, y: at[1] + 1.8, z }, pose, glass));
				expect(pose.far).toBeLessThan(islePose(6, view.lay, glass).far);
			}
		});
	}

	it('MA-497: on a phone a neighbour may run out at the side, on a desk each is seen', () => {
		const wide = glassOf(['', 1600, 860, [200, 360, 110, 0]]);
		const view = sceneryOf(wide);
		const pose = ringPose(0, view);
		for (const i of [1, 4]) {
			const s = standOf(i, ring, view.lay, { r: radii[i] ?? 0, part: 1, lift: 0 }, { turn: 0, near: 0, even: 0 });
			inside(wide, project({ x: s.x, y: s.y, z: s.z }, pose, wide));
		}
	});
	it('MA-497: with its own sun the picture keeps a little sky for it', () => {
		const glass = glassOf(['', 390, 844, [300, 0, 150, 0]]);
		const [bare, sunny] = [false, true].map((sun) => ringPose(0, sceneryOf(glass, { sun })));
		expect(sunny?.far).toBeGreaterThan(bare?.far ?? 1e9);
	});
	it('MA-497: one island alone, and none, are framed too', () => {
		const glass = glassOf(['', 390, 844, [300, 0, 150, 0]]);
		for (const some of [[LAND], [LAND, 2], []]) {
			const own = ringOf(some);
			const pose = ringPose(
				0,
				sceneryOf(glass, { ring: own, radii: some, lay: layOf(glass.room, own.reach), row: null })
			);
			expect(Object.values(pose).every(Number.isFinite)).toBe(true);
		}
	});
	it('MA-497: a phone hides more of the rock under the island than a desk', () => {
		const lay = layOf({ w: 600, h: 600, wide: 0.5 }, ring.reach);
		const at = (w: number): number => {
			const glass = glassOf(['', w, 600, [0, 0, 0, 0]]);
			const pose = islePose(3, lay, glass);
			return project({ x: 0, y: -LAND, z: 0 }, pose, glass).y;
		};
		expect(at(NARROW - 1)).toBeGreaterThan(at(NARROW));
	});
});

describe('from one to the next', () => {
	const a = { x: 0, y: 0, z: 0, up: 0.2, far: 10, yaw: 0, across: -3 };
	const b = { x: 4, y: 2, z: 1, up: 0.4, far: 40, yaw: 1, across: 3 };
	it('MA-497: the camera goes in even steps of what is seen, not of distance', () => {
		expect(betweenPoses(a, b, 0)).toEqual({ ...a, far: expect.closeTo(10, 9) as number });
		expect(betweenPoses(a, b, 0.5).far).toBeCloseTo(20, 9);
	});
	it('MA-497: between two things it draws back, more when they are far apart, and is at each at either end', () => {
		const near = { ...b, far: 10, across: -2.9 };
		expect(hopPose(a, b, 0).far).toBeCloseTo(10, 9);
		expect(hopPose(a, b, 1).far).toBeCloseTo(40, 9);
		expect(hopPose(a, { ...b, far: 10 }, 0.5).far).toBeGreaterThan(hopPose(a, near, 0.5).far);
	});
	it('MA-497: things are met from left to right, and an island turns less than all the way to one', () => {
		expect(bearing([-3, 0, 0])).toBeLessThan(bearing([0, 0, 1]));
		expect(bearing([0, 0, 1])).toBeLessThan(bearing([3, 0, 0]));
		expect(turnFor([3, 0, 0])).toBeLessThan(0);
		expect(Math.abs(turnFor([5, 0, -5]))).toBeLessThan(0.9);
	});
});
