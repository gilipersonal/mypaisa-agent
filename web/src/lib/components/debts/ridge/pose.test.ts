// MA-496: the sheets fold and lift by transform alone, and nothing ever parts from what it lies on.
import { describe, expect, it } from 'vitest';
import { layOut, type LayInput } from './lay.ts';
import { household, straight, TODAY } from './made.ts';
import { fall, glideOut, inOut, Pose, rise, swellOf } from './pose.ts';

/** Where a transform puts a point. */
function put(matrix: string, x: number, y: number): { x: number; y: number } {
	const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = matrix.slice(7, -1).split(',').map(Number);
	return { x: a * x + c * y + e, y: b * x + d * y + f };
}
function stood(o: LayInput, a: readonly number[], lift: readonly number[] = []): Pose {
	const pose = new Pose(layOut(o));
	pose.stances.forEach((_, j) => {
		pose.stances[j] = { a: a[j] ?? 1, lift: lift[j] ?? 0, swell: 1 };
	});
	return pose;
}
/** The furthest any sheet stands from what is under it, over the months it is there. */
function gap(pose: Pose): number {
	const { lay } = pose;
	let most = 0;
	lay.sheets.forEach((s, j) => {
		if (!j) return;
		for (let i = 0; i < s.last; i++) {
			const x = lay.x(lay.t[i] ?? 0);
			let h = 0;
			for (let q = 0; q < j; q++) h += (lay.sheets[q]?.v[i] ?? 0) * (pose.stances[q]?.a ?? 1);
			most = Math.max(most, Math.abs(put(pose.inRange(j), x, lay.y(s.under[i] ?? 0)).y - (lay.ground - h * lay.k)));
		}
	});
	return most;
}

describe('MA-496: how the sheets stand', () => {
	it('MA-496: standing, every sheet is where the figures put it', () => {
		const pose = stood(household(), []);
		pose.lay.sheets.forEach((_, j) => {
			expect(pose.inRange(j)).toBe('matrix(1.00000,0.00000,0.00000,1.00000,0.00000,0.00000)');
		});
		expect(gap(pose)).toBeLessThan(1e-6);
	});

	it('MA-496: folded at any height, straight sheets lie exactly on each other', () => {
		for (const a of [[0.3], [1, 0.02], [0.5, 0.2, 0.9], [0.01, 0.01, 0.01]])
			expect(gap(stood(straight(), a))).toBeLessThan(0.02);
	});

	it('MA-496: the household folds with nothing parting by more than a hair', () => {
		const n = household().sheets.length;
		for (let gone = 0; gone < n; gone++) {
			const a = Array.from({ length: n }, (_, j) => (j >= n - gone ? 0.02 : 1));
			expect(gap(stood(household(), a))).toBeLessThan(1.5);
		}
	});

	it('MA-496: the walker stands on the paper: its height is what the sheets have left standing', () => {
		const pose = stood(straight(), [1, 0.5, 0]);
		const { lay } = pose;
		expect(pose.y(TODAY)).toBeCloseTo(lay.ground - (0.6 + 0.15) * lay.k, 6);
		expect(pose.y(TODAY + 40)).toBeCloseTo(lay.ground, 6);
	});

	it('MA-496: a sheet on its way out begins exactly where it lies and ends as its own mountain', () => {
		for (const o of [household(), straight({ near: { t: TODAY + 8, share: 0.5 } })]) {
			const { lay } = new Pose(layOut(o));
			lay.sheets.forEach((s, j) => {
				const pose = stood(o, []);
				const own = pose.own(s);
				const corner = (i: number) => {
					const m = lay.t[i] ?? 0;
					return { m, x: own.x(m), y: lay.ground - (s.v[i] ?? 0) * own.k };
				};
				const here = corner(0);
				const from = put(pose.asOwn(j), here.x, here.y);
				expect(from.x).toBeCloseTo(lay.x(here.m), 1);
				pose.stances[j] = { a: 1, lift: 1, swell: 1 };
				expect(pose.asOwn(j)).toBe('matrix(1.00000,0.00000,0.00000,1.00000,0.00000,0.00000)');
				for (const i of [0, s.last - 1]) expect(pose.y(corner(i).m)).toBeCloseTo(corner(i).y, 6);
				expect(pose.x(own.end)).toBeCloseTo(lay.shore, 6);
			});
		}
	});

	it('MA-496: straight sheets leave without a jump: the first frame of the lift is where the last of the range was', () => {
		const pose = stood(straight(), []);
		const { lay } = pose;
		lay.sheets.forEach((s, j) => {
			const own = pose.own(s);
			for (const i of [0, 4, s.last]) {
				const m = lay.t[i] ?? 0;
				const at = put(pose.asOwn(j), own.x(m), lay.ground - (s.v[i] ?? 0) * own.k);
				expect(at.x).toBeCloseTo(lay.x(m), 1);
				expect(at.y).toBeCloseTo(lay.y(s.over[i] ?? 0), 1);
			}
		});
	});

	it('MA-496: x and month are each other, near or not, and a finger past the end is at the end', () => {
		for (const lift of [[], [0, 1], [0, 0.4]]) {
			const pose = stood(straight({ near: { t: TODAY + 12, share: 0.6 } }), [], lift);
			for (const m of [TODAY, TODAY + 3, TODAY + 12, TODAY + 27.5, TODAY + 40])
				expect(pose.month(pose.x(m))).toBeCloseTo(m, 3);
			expect(pose.month(-50)).toBe(TODAY);
			expect(pose.month(9999)).toBe(TODAY + 40);
		}
		const pose = stood(straight(), [], [0, 0, 1]);
		expect(pose.limit('car')).toBe(TODAY + 20);
		expect(pose.limit(null)).toBe(TODAY + 40);
		expect(pose.month(9999, pose.limit('car'))).toBe(TODAY + 20);
	});

	it('MA-496: a flag stands on the paper at its month, goes out with its loan, and stands back with the rest', () => {
		const flag = { id: 'car', t: TODAY + 20 };
		const other = { id: 'flat', t: TODAY + 30 };
		const still = stood(straight(), []);
		expect(still.foot(flag)).toEqual({ x: still.lay.x(flag.t), y: still.y(flag.t) });
		const out = stood(straight(), [], [0, 0, 1]);
		expect(out.foot(flag).x).toBeCloseTo(out.lay.shore, 6);
		expect(out.foot(flag).y).toBeCloseTo(out.lay.ground, 6);
		const back = out.lay.ground - out.foot(other).y;
		expect(back).toBeCloseTo((still.lay.ground - still.foot(other).y) * 0.84, 6);
		expect(out.lifting?.s.id).toBe('car');
	});

	it('MA-496: a finger finds the sheet under it, a thin one too, and none in the sky or the ground', () => {
		const pose = stood(straight(), []);
		const { lay } = pose;
		const mid = (j: number): number => lay.y(((lay.sheets[j]?.under[0] ?? 0) + (lay.sheets[j]?.over[0] ?? 0)) / 2);
		const x = lay.x(TODAY);
		expect([0, 1, 2].map((j) => pose.hit(x, mid(j), null))).toEqual(['house', 'flat', 'car']);
		expect(pose.hit(x, lay.ground + 20, null)).toBeNull();
		expect(pose.hit(x, 20, null)).toBeNull();
		expect(pose.hit(x, mid(0), 'car')).toBe('car');
		expect(pose.hit(x, lay.ground + 20, 'car')).toBeNull();
		expect(pose.asOwn(9)).toBe('none');
	});

	it('MA-496: every move begins where it was and ends where it goes', () => {
		for (const ease of [inOut, fall, rise, glideOut]) {
			expect(ease(0)).toBeCloseTo(0, 6);
			expect(ease(1)).toBeCloseTo(1, 6);
			let was = ease(0);
			for (let p = 0; p <= 1; p += 1 / 240) {
				expect(Math.abs(ease(p) - was)).toBeLessThan(0.05);
				was = ease(p);
			}
		}
		expect([swellOf(0), swellOf(1)].map((q) => Number(q.toFixed(6)))).toEqual([1, 1]);
		expect(swellOf(0.75)).toBeCloseTo(1.05, 6);
	});
});
