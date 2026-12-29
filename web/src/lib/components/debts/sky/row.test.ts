// MA-496: where the islands hang over the range: beside their own flags, clear of the paper and of the page's words, in one
// size, and a finger moves them one to one.
import { describe, expect, it } from 'vitest';
import { between, give, held, HOOK, layRow, part, poseOf, sprung, squareOf, stepOf, TOP, WIDE } from './row.ts';
import type { Foot, RowRoom } from './row.ts';

/** A range that falls from 322 at the left to the ground, 471, at 604. */
const paper = (x: number): number => 322 + 149 * Math.min(1, Math.max(0, x / 604)) ** 2;
const flag = (x: number): Foot => ({ x, y: paper(x) });
const NINE = [62, 104, 104, 222, 300, 300, 341, 341, 604].map(flag);
const desk = (feet: (Foot | null)[] = NINE): RowRoom => ({
	w: 1116,
	h: 632,
	pad: { top: 100, right: 350, bottom: 40, left: 0 },
	feet,
	roof: paper
});
const phone = (feet: (Foot | null)[] = [40, 52, 52, 120, 170, 170, 190, 190, 328].map(flag)): RowRoom => ({
	w: 390,
	h: 520,
	pad: { top: 100, right: 0, bottom: 34, left: 0 },
	feet,
	roof: (x) => paper(x * 1.8)
});
const poses = (room: RowRoom, at: number, near = 0, free = 0) => {
	const row = layRow(room);
	return room.feet.map((_, i) => poseOf(row, room, i, free, { at, near, here: 1 }));
};
const hookOf = (p: { x: number; rest: number; square: number }) => ({ x: p.x, y: p.rest + HOOK * p.square });

describe('MA-496: the front one hangs by its flag', () => {
	it('MA-496: the first chains come down to their flags and do not run along the ridge', () => {
		for (const at of [0, 1]) {
			const p = poses(desk(), at)[at];
			if (!p) throw new Error('nothing is in front');
			const hook = hookOf(p);
			const foot = NINE[at] ?? flag(0);
			// the drawing's first chain was 370 px long over a drop of a few
			expect(hook.x - foot.x).toBeLessThan(150);
			expect(foot.y - hook.y).toBeGreaterThan(48);
		}
	});

	it('MA-496: it goes along with the walk, never by more than half a step, so a swipe never carries it the wrong way', () => {
		for (const room of [desk(), phone(), desk([62, 604].map(flag))]) {
			const row = layRow(room);
			row.homes.slice(1).forEach((x, i) => {
				expect(Math.abs(x - (row.homes[i] ?? 0))).toBeLessThanOrEqual(row.step * 0.5 + 1);
			});
			for (let at = 0; at < row.n - 1; at += 0.05) {
				const i = Math.round(at);
				const x = (w: number) => poseOf(row, room, i, 0, { at: w, near: 0, here: 1 }).x;
				expect(x(at + 0.01)).toBeLessThan(x(at));
				expect(stepOf(row, room, at, 0)).toBeGreaterThanOrEqual(90);
			}
		}
	});

	it('MA-496: over its own flag where the sky is deep enough for the walker to pass under, beside it where it is not', () => {
		const alone = (x: number) => (layRow(desk([flag(x)])).homes[0] ?? 0) - x;
		expect(Math.abs(alone(560))).toBeLessThan(70);
		expect(layRow(desk()).homes[0]).toBeGreaterThan(62 + 48);
	});

	it('MA-496: every one is drawn at one size, whatever the loan and whichever is in front', () => {
		const row = layRow(desk());
		const fronts = NINE.map((_, i) => poseOf(row, desk(), i, 0, { at: i, near: 0, here: 1 }).square);
		expect(new Set(fronts.map((s) => s.toFixed(3))).size).toBe(1);
	});

	it('MA-496: no island is ever in the paper or over the words at the top', () => {
		for (const room of [desk(), phone(), desk([...NINE.slice(0, 8), null])])
			for (let at = 0; at <= 8; at += 0.25)
				for (const free of [0, 0.5, 1])
					for (const p of poses(room, at, 0, free)) {
						if (p.seen < 0.05) continue;
						expect(p.y + HOOK * p.square).toBeLessThan(room.roof(p.x));
						expect(p.y - TOP * p.square).toBeGreaterThan(room.pad.top - 12);
					}
	});

	it('MA-496: the others are smaller and paler the further they are, and gone before the page’s card', () => {
		const all = poses(desk(), 0);
		const seen = all.map((p) => p.seen);
		expect(seen[0]).toBe(1);
		expect(seen[1]).toBeGreaterThan(seen[2] ?? 1);
		expect(all[1]?.square).toBeGreaterThan(all[2]?.square ?? 0);
		expect(seen[8]).toBe(0);
		for (const p of all) if (p.seen > 0) expect(p.x - p.half).toBeLessThan(1116 - 350);
	});

	it('MA-496: a phone has one neighbour looking in, and a smaller one never fills it', () => {
		expect(poses(phone(), 3).filter((p) => p.seen > 0.3)).toHaveLength(3);
		expect(squareOf(phone()) * WIDE).toBeLessThanOrEqual(390 * 0.5);
	});

	it('MA-496: one with no end hangs furthest right, from nothing', () => {
		const row = layRow(desk([...NINE.slice(0, 8), null]));
		expect(row.homes[8]).toBe(Math.max(...row.homes));
	});
});

describe('MA-496: near, free and arriving', () => {
	it('MA-496: near, it is larger and goes to where its flag has gone, and the others stand back', () => {
		// the lifted mountain fills the range: its flag is at the far end, on the ground
		const room = desk(NINE.map((f, i) => (i === 1 ? { x: 604, y: 471 } : f)));
		const near = poses(room, 1, 1);
		const far = poses(desk(), 1);
		expect(near[1]?.square).toBeGreaterThan(far[1]?.square ?? 0);
		expect(Math.abs((near[1]?.x ?? 0) - 604)).toBeLessThan(60);
		expect(near[2]?.seen).toBeLessThan(0.4);
	});

	it('MA-496: let go, it rises, and its chain still hangs from where it was', () => {
		const tied = poses(desk(), 0)[0];
		const free = poses(desk(), 0, 0, 1)[0];
		expect(free?.y).toBeLessThan((tied?.y ?? 0) - 8);
		expect(Math.abs((free?.rest ?? 0) - (tied?.rest ?? 0))).toBeLessThan(5);
	});

	it('MA-496: arriving they come up from below, the front one first', () => {
		const row = layRow(desk());
		const here = (h: number, i: number) => poseOf(row, desk(), i, 0, { at: 0, near: 0, here: h });
		expect(here(0, 0).seen).toBe(0);
		expect(here(0.4, 0).seen).toBeGreaterThan(here(0.4, 3).seen);
		expect(here(0.3, 0).y).toBeGreaterThan(here(1, 0).y);
	});
});

describe('MA-496: the small sums', () => {
	it('MA-496: a row has two ends and gives a little past each', () => {
		expect(give(-5, 9)).toBeGreaterThan(-0.23);
		expect(give(-5, 9)).toBeLessThan(0);
		expect(give(13, 9)).toBeLessThan(8.23);
		expect(give(4.5, 9)).toBe(4.5);
	});

	it('MA-496: between two places it goes smoothly and never past either', () => {
		expect(between([], 0)).toBe(0);
		expect(between([7], 3)).toBe(7);
		const places = [0, 10, 100, 90];
		expect(between(places, 1)).toBe(10);
		for (let w = 0; w <= 3; w += 0.05) {
			expect(between(places, w)).toBeGreaterThanOrEqual(0);
			expect(between(places, w)).toBeLessThanOrEqual(100);
		}
	});

	it('MA-496: two that are too far apart come together, the one that is held least the most', () => {
		const [a = 0, b = 0] = held([0, 100], [9, 1], 40);
		expect(b - a).toBeCloseTo(40, 1);
		expect(a).toBeCloseTo(6, 0);
		expect(held([5, 8], [1, 1], 40)).toEqual([5, 8]);
	});

	it('MA-496: what rises goes past its place once, by a hair', () => {
		expect(sprung(0)).toBe(0);
		expect(sprung(1)).toBe(1);
		const most = Math.max(...Array.from({ length: 100 }, (_, i) => sprung(i / 100)));
		expect(most).toBeGreaterThan(1);
		expect(most).toBeLessThan(1.03);
		expect(part(0.5, 0, 1)).toBe(0.5);
	});
});
