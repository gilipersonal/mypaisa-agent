// MA-496: the paper is cut by hand and always the same way: one loan has one mountain, whoever looks and however often.
import { describe, expect, it } from 'vitest';
import { cloudsOf, ghostOf, groundOf, hillsOf, ringsOf, seaOf, starsOf, ticksOf } from './air.ts';
import { isCliff, leavesOf, tornAt } from './cliff.ts';
import { cutOwn, cutSheet, faceIn, ticksIn } from './cut.ts';
import { layOut, ownOf, type Lay } from './lay.ts';
import { household, payoffs, straight, TODAY } from './made.ts';
import { dye, edgeOver, footprints, mountain, outline, printOf, reliefOf, scatter, seedOf } from './paper.ts';
import { smallOf } from './small.ts';

const SIZES = [
	{ width: 320, height: 420 },
	{ width: 390, height: 520 },
	{ width: 1156, height: 632 },
	{ width: 1500, height: 700 }
];
/** Every path a range is drawn from. */
function paths(lay: Lay): string[] {
	const cuts = lay.sheets.flatMap((s, j) => [cutSheet(lay, j), cutOwn(lay, s, ownOf(lay, s))]);
	const folds = cuts.flatMap((c) => (c?.inside ? [...c.inside.folds, { feet: c.inside.past?.feet ?? '' }] : []));
	const strings = folds.flatMap((f) => Object.values(f).filter((q): q is string => typeof q === 'string'));
	const sea = seaOf(lay);
	const ground = groundOf(lay);
	return [
		...cuts.flatMap((c) => (c ? [c.up, c.low, c.body, ...(c.inside?.leaves ?? [])] : [])),
		...strings,
		...hillsOf(lay).flatMap((h) => [h.line, h.faces]),
		...sea.waves,
		sea.road,
		...Object.values(ground),
		cloudsOf(lay),
		starsOf(lay),
		ticksIn(lay)
	];
}
/** The corners of a path of straight lines. */
const corners = (d: string): [number, number][] =>
	[...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);

describe('MA-496: the cut paper', () => {
	it.each(SIZES)('MA-496: at $width wide the same loans give the same paths, and every one can be drawn', (size) => {
		const one = paths(layOut(household(1, { ...size, now: TODAY + 30 })));
		expect(paths(layOut(household(1, { ...size, now: TODAY + 30 })))).toEqual(one);
		for (const d of one) expect(d).not.toMatch(/NaN|Infinity|undefined|null|e-/);
	});

	it('MA-496: the top edge is the data: a corner at each month where the line bends', () => {
		// one that ends alone: two that end together step down side by side
		const lay = layOut(straight({ sheets: straight().sheets.slice(0, 1) }));
		const top = corners(cutSheet(lay, 0)?.up ?? '');
		expect(top[0]).toEqual([-6, Number(lay.y(0.6).toFixed(1))]);
		expect(top.at(-1)?.[0]).toBeCloseTo(lay.shore, 0);
		expect(top.at(-1)?.[1]).toBeCloseTo(lay.ground, 0);
		for (const [x, y] of top.slice(1)) {
			const month = ((x - lay.left) / (lay.shore - lay.left)) * 40;
			expect(y).toBeCloseTo(lay.y(0.6 * (1 - month / 40)), 0);
		}
	});

	it('MA-496: a sheet lies on the one under it, along the whole of it', () => {
		const lay = layOut(household());
		lay.sheets.forEach((s, j) => {
			if (!j) return;
			const low = corners(cutSheet(lay, j)?.low ?? '');
			const below = lay.t.map((m, i) => [lay.x(m), lay.y(s.under[i] ?? 0)] as const);
			const at = edgeOver(
				below.map((q) => q[0]),
				below.map((q) => q[1])
			);
			const until = lay.x(lay.t[s.last - 1] ?? 0);
			for (const [x, y] of low) if (x > 0 && x < until) expect(Math.abs(y - at(x))).toBeLessThan(0.6);
		});
	});

	it('MA-496: a sheet thick enough to hold land has its own, wherever it lies; a thin one is plain paper', () => {
		const lay = layOut(household());
		const thick = (j: number): number => {
			const s = lay.sheets[j];
			return s ? Math.max(...lay.t.slice(0, s.last + 1).map((_, i) => (s.v[i] ?? 0) * lay.k)) : 0;
		};
		expect(cutSheet(lay, 0)?.inside?.folds.length).toBeGreaterThan(2);
		lay.sheets.forEach((_, j) => {
			expect(cutSheet(lay, j)?.inside === null).toBe(thick(j) < 12);
		});
		expect(cutSheet(lay, 99)).toBeNull();
		expect([11.9, 12, 30, 90, 90].map((tall, i) => reliefOf(tall, i < 4))).toEqual([
			null,
			'foot',
			'small',
			'big',
			'small'
		]);
		// lifted out it is a mountain, however thin it lay
		const car = lay.sheets.find((s) => s.id === 'car');
		if (!car) throw new Error('no car loan');
		expect(cutOwn(lay, car, ownOf(lay, car)).inside?.folds.length).toBeGreaterThan(2);
	});

	it('MA-496: only a past has steps', () => {
		expect(cutSheet(layOut(household()), 0)?.inside?.past).toBeNull();
		const walked = layOut(household(1, { now: TODAY + 60 }));
		expect(cutSheet(walked, 0)?.inside?.past?.feet).toMatch(/^M/);
	});

	it('MA-496: two loans of one kind that lie on each other have another land, not only another shade', () => {
		const lay = layOut(payoffs({ width: 1156, height: 632 }));
		const [jaipur, lotus] = [1, 2].map((j) => cutSheet(lay, j)?.inside?.folds ?? []);
		expect(jaipur?.length).toBeGreaterThan(2);
		expect(lotus?.length).toBeGreaterThan(1);
		// high ground with snow on it in one; in the other tables, with the beds of the rock across them
		expect(jaipur?.some((f) => f.snowLit !== '')).toBe(true);
		expect(jaipur?.every((f) => f.beds === '')).toBe(true);
		expect(lotus?.some((f) => f.beds !== '')).toBe(true);
		for (const nth of [0, 1, 2, 3])
			expect(
				mountain({
					cut: 'small',
					nth,
					seed: 3,
					x0: 0,
					x1: 400,
					ground: 200,
					top: () => 100,
					cliff: true,
					snow: 56,
					pines: 9
				}).every((f) => f.body !== '')
			).toBe(true);
	});

	it('MA-496: the folds stay inside the mountain and snow lies only high up', () => {
		const top = (x: number): number => 100 + x * 0.5;
		const folds = mountain({
			cut: 'big',
			seed: 7,
			x0: 34,
			x1: 780,
			ground: 500,
			top,
			cliff: false,
			snow: 240,
			pines: 13
		});
		expect(folds.map((f) => f.n)).toEqual([0, 1, 2, 3, 4]);
		for (const f of folds)
			for (const [x, y] of corners(f.edge)) if (x > 40 && x < 780) expect(y).toBeGreaterThan(top(x) - 1);
		for (const f of folds) for (const [, y] of corners(f.snowLit)) expect(y).toBeLessThan(500);
		expect(folds.some((f) => f.pines !== '')).toBe(true);
		const bare = mountain({
			cut: 'foot',
			seed: 7,
			x0: 0,
			x1: 200,
			ground: 60,
			top: () => 20,
			cliff: true,
			snow: 0,
			pines: 0
		});
		expect(bare.every((f) => f.snowLit === '' && f.pines === '')).toBe(true);
	});

	it('MA-496: a word is always the same number, and the scatter always the same row', () => {
		expect(seedOf('mortgage')).toBe(seedOf('mortgage'));
		expect(seedOf('mortgage')).not.toBe(seedOf('car'));
		const [a, b] = [scatter(5), scatter(5)];
		for (let i = 0; i < 50; i++) {
			const q = a();
			expect(q).toBe(b());
			expect(q >= 0 && q < 1).toBe(true);
		}
	});

	it('MA-496: two of a kind have another shade and another print; a kind nobody knows is still paper', () => {
		expect(new Set([0, 1, 2, 3].map((n) => dye('c5', n))).size).toBe(4);
		expect([0, 1, 2, 3, 4].map(printOf)).toEqual([0, 1, 2, 3, 0]);
		expect(dye('c4', 0)).toContain('--rz-c4');
		expect(dye('c4', 0)).toContain('dim-warm');
		expect(dye(undefined, 2)).toBe('--c:var(--rz-c0)');
	});

	it('MA-496: one that stays runs to the edge, and a past too short for a step has none', () => {
		const flat = outline({ t: [0, 1, 2], x: (m) => m * 100, top: () => 40, foot: () => 90, last: 2 });
		expect(corners(flat.up).at(-1)).toEqual([200, 40]);
		expect(footprints(0, 100, () => 50, true)).toMatch(/^M/);
		expect(footprints(0, 10, () => 50, false)).toBe('');
	});

	it('MA-496: the plan runs on over the water when it ends later, and there is none without one', () => {
		expect(ghostOf(layOut(straight()))).toBeNull();
		const lay = layOut(straight({ ghost: { t: [TODAY, TODAY + 40, TODAY + 50], v: [1, 0.2, 0], say: '' } }));
		const line = corners(ghostOf(lay)?.line ?? '');
		expect(line.at(-1)?.[0]).toBeGreaterThan(lay.shore + 10);
		expect(line.at(-1)?.[1]).toBeCloseTo(lay.ground, 0);
	});

	it('MA-496: the years are ticked in January, every fifth one longer, and the rings go inwards to the sun', () => {
		const ticks = ticksOf((m) => m - TODAY, TODAY, TODAY + 60, 0);
		expect([...ticks.matchAll(/v(\d)/g)].map((m) => m[1])).toEqual(['5', '5', '5', '9', '5']);
		const rings = ringsOf(layOut(straight({ width: 1156 }))).map((r) => r.r);
		expect(rings).toEqual([...rings].sort((a, b) => b - a));
	});
});

describe('MA-496: the cliff, where loans are cleared at once', () => {
	it.each(SIZES)('MA-496: at $width wide its height is still the data at every month, to the last', (size) => {
		const lay = layOut(payoffs(size));
		lay.sheets.forEach((s, j) => {
			const cut = cutSheet(lay, j);
			const up = corners(cut?.up ?? '');
			for (let i = 0; i < s.last; i++) {
				const at = up.find(([x]) => Math.abs(x - lay.x(lay.t[i] ?? 0)) < 0.06);
				expect(at?.[1]).toBeCloseTo(lay.y(s.over[i] ?? 0), 0);
			}
			// all it does besides is inside the one month in which it comes down
			const [from, to] = [lay.x(lay.t[s.last - 1] ?? 0), lay.x(lay.t[s.last] ?? 0)];
			for (const [x] of up.slice(s.last + 1)) {
				expect(x).toBeGreaterThanOrEqual(from - 0.06);
				expect(x).toBeLessThanOrEqual(to + 0.06);
			}
		});
	});

	it('MA-496: it is one tear through all that end there: each begins where the one over it stops', () => {
		const lay = layOut(payoffs({ width: 1156, height: 632 }));
		const ends = [1, 2, 3].map((j) => {
			const face = faceIn(lay, j);
			if (!face) throw new Error('no cliff');
			for (let i = 1; i < face.length; i++) expect(face[i]?.[1]).toBeGreaterThan(face[i - 1]?.[1] ?? 0);
			return { top: face[0], foot: face.at(-1) };
		});
		expect(ends[1]?.foot).toEqual(ends[0]?.top);
		expect(ends[2]?.foot).toEqual(ends[1]?.top);
		// the lowest comes down onto what is left, and the thin one runs out in a slope
		expect(ends[0]?.foot?.[1]).toBeCloseTo(lay.y(lay.sheets[1]?.under[51] ?? 0), 5);
		expect(faceIn(lay, 0)).toBeNull();
		expect(cutSheet(lay, 1)?.inside?.leaves).toHaveLength(3);
		expect(cutSheet(lay, 0)?.inside?.leaves ?? []).toEqual([]);
	});

	it('MA-496: the land runs on into the cliff, and does not sink to the ground just before it', () => {
		const lay = layOut(payoffs({ width: 1156, height: 632 }));
		for (const j of [1, 2, 3]) {
			const s = lay.sheets[j];
			const folds = cutSheet(lay, j)?.inside?.folds ?? [];
			expect(folds.length).toBeGreaterThan(1);
			const foot = lay.y(s?.under[50] ?? 0);
			for (const f of folds) expect(corners(f.edge).at(-1)?.[1]).toBeLessThan(foot + 1);
		}
	});

	it('MA-496: there is none under a loan that goes on, nor in a line that comes down slowly', () => {
		const lay = layOut(straight());
		// two that run out together share one plain step; the one that ends alone has its own line
		expect(lay.sheets.map((_, j) => faceIn(lay, j)?.length)).toEqual([2, 2, undefined]);
		const under = payoffs();
		const [car, ...others] = under.sheets;
		if (!car) throw new Error('no car loan');
		const covered = layOut({ ...under, sheets: [...others, car] });
		expect(faceIn(covered, 0)).toBeNull();
		expect(isCliff({ from: [0, 0], to: [4, 200] })).toBe(true);
		expect(isCliff({ from: [0, 0], to: [200, 40] })).toBe(false);
		expect(leavesOf([], 1, true)).toEqual([]);
		expect(tornAt([], 4)).toBe(0);
	});

	it('MA-496: hidden, three times the amounts give the same paper to the last corner, cliff and land', () => {
		const more = { hidden: true, width: 1156, height: 632 };
		const { sheets } = payoffs(more);
		const times = sheets.map((s, j) => ({ ...s, v: s.v.map((q) => q * (j + 3)) }));
		expect(paths(layOut(payoffs({ ...more, sheets: times })))).toEqual(paths(layOut(payoffs(more))));
	});
});

describe('MA-496: the range in small', () => {
	const { t, sheets } = household();
	const small = { t, sheets, width: 164, height: 78, most: 1.25, hidden: false };

	it('MA-496: it is to the scale it is given, so two of them can be told apart by eye', () => {
		const high = (most: number): number =>
			78 - (corners(smallOf({ ...small, most }).sheets.at(-1)?.edge.up ?? '')[0]?.[1] ?? 0);
		expect(high(2.5)).toBeCloseTo(high(1.25) / 2, 0);
	});

	it('MA-496: hidden, it is level steps to its own height, whatever the scale says', () => {
		const a = smallOf({ ...small, hidden: true });
		expect(smallOf({ ...small, hidden: true, most: 9 })).toEqual(a);
	});

	it('MA-496: with no sun, no room or nothing owed it is still drawn', () => {
		expect(smallOf({ ...small, sun: false }).sun).toBeNull();
		expect(smallOf({ ...small, sheets: [] }).sheets).toEqual([]);
		for (const o of [
			small,
			{ ...small, height: 20 },
			{ ...small, height: 160, width: 300 },
			{ ...small, t: [], sheets: [], most: 0 }
		]) {
			const s = smallOf(o);
			expect(JSON.stringify(s)).not.toMatch(/NaN|null,"y|Infinity/);
		}
		expect(smallOf({ ...small, height: 160 }).sheets[0]?.folds?.some((f) => f.snowLit !== '')).toBe(true);
	});

	it('MA-496: it is cut as the large one is: land where there is room for it, one tear, and plain paper where not', () => {
		const { t, sheets } = payoffs();
		const card = { t, sheets, width: 164, height: 78, most: 1, hidden: false };
		const [car, jaipur, lotus] = smallOf(card).sheets;
		expect(car?.folds).toBeNull();
		expect(jaipur?.folds?.some((f) => f.snowLit !== '')).toBe(true);
		expect(lotus?.folds?.some((f) => f.beds !== '')).toBe(true);
		expect(corners(jaipur?.edge.up ?? '').length).toBeGreaterThan(55);
		const times = sheets.map((s, j) => ({ ...s, v: s.v.map((q) => q * (j + 3)) }));
		expect(smallOf({ ...card, sheets: times, hidden: true })).toEqual(smallOf({ ...card, hidden: true }));
	});
});
