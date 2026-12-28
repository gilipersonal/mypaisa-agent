import { describe, expect, it } from 'vitest';
import { deposit } from './steps-samples.ts';
import { liftOf, spread, stairsOf, ticksOf, topOf, type StairsAsk } from './steps-stairs.ts';

const stairs = (count: number, ask: Partial<StairsAsk> = {}) => {
	const sheet = deposit(count);
	return stairsOf(sheet.picture.draw, { masked: false, trying: false, ...ask });
};
const at = (count: number, stop: number) => {
	const whatIf = deposit(count).trail?.whatIf;
	return { trying: true, whatIf, tried: whatIf?.stops[stop]?.steps };
};

describe('MA-489 1a: where a deposit’s stairs stand', () => {
	it('a year or less has tall steps, and past that they are flights of four', () => {
		expect(stairs(1)).toMatchObject({ single: true, flights: 1 });
		expect(stairs(4)).toMatchObject({ single: true, flights: 1 });
		expect(stairs(5)).toMatchObject({ single: false, flights: 2 });
		expect(stairs(12)).toMatchObject({ single: false, flights: 3 });
	});

	it.each([1, 2, 4, 5, 12, 20, 40])('%i quarters all stand on one another, never too thin to see', (count) => {
		const { own, foot, height } = stairs(count);
		expect(own).toHaveLength(count);
		for (const [i, step] of own.entries()) {
			const under = own[i - 1];
			expect(step.h).toBeGreaterThanOrEqual(2);
			expect(step.y).toBeGreaterThanOrEqual(under ? under.y + under.h - 0.01 : foot);
		}
		expect(topOf(own, foot)).toBeLessThan(height);
	});

	it('a step is as tall as the interest it adds, so a later one is taller', () => {
		const { own } = stairs(12);
		expect(own[11]?.h).toBeGreaterThan(own[0]?.h ?? 0);
	});

	it('hidden, or with no height sent, every step is one height', () => {
		const { putY, ...bare } = deposit(12).picture.draw;
		expect(putY).toBeDefined();
		for (const same of [stairs(12, { masked: true }), stairsOf(bare, { masked: false, trying: false })])
			expect(new Set(same.own.map((s) => s.h.toFixed(6))).size).toBe(1);
	});

	it('a rate tried climbs or sinks, and the record’s own rate stands where the record does', () => {
		const top = (stop: number) => topOf(stairs(12, at(12, stop)).now, 84);
		const own = topOf(stairs(12, at(12, 1)).own, 84);
		expect(top(0)).toBeLessThan(own - 5);
		expect(top(1)).toBeCloseTo(own, 0);
		expect(top(2)).toBeGreaterThan(own + 5);
		expect(top(2)).toBeLessThan(stairs(12, at(12, 2)).height);
	});

	it('hidden, a rate tried moves nothing', () => {
		const { now, own, height } = stairs(12, { ...at(12, 2), masked: true });
		expect(now).toEqual(own);
		expect(height).toBe(stairs(12).height);
	});

	it('steps of another length than the record’s are not drawn', () => {
		const { now, own } = stairs(12, { ...at(12, 2), tried: at(8, 2).tried });
		expect(now).toEqual(own);
	});

	it('with no quarter at all it stands on what was put in', () => {
		expect(topOf([], 84)).toBe(84);
		expect(stairsOf({ kind: 'steps', steps: [], gone: 0, days: 0 }, { masked: false, trying: false }).own).toEqual([]);
	});
});

describe('MA-489 1a: what a key lights on the stairs', () => {
	const lit = (key: string | undefined, count = 12) => liftOf(key, stairs(count), 2);
	const lights = (key: string, count = 12) => lit(key, count).on.flatMap((on, i) => (on ? [i] : []));

	it('nothing pressed lights and lifts nothing', () => {
		expect(lit(undefined).on).not.toContain(true);
		expect(lit(undefined).up.every((up) => up === 0)).toBe(true);
	});

	it('a year lights its four, the interest all of them, and "so far" those that are in', () => {
		expect(lights('year:1')).toEqual([4, 5, 6, 7]);
		expect(lights('interest')).toHaveLength(12);
		expect(lights('sofar')).toEqual([0, 1]);
		expect(lights('step:2', 4)).toEqual([2]);
	});

	it('a thin step pressed opens, and those above it make room', () => {
		const { step, up } = lit('step:5');
		expect(step).toBe(5);
		expect(up.slice(0, 6).every((n) => n === 0)).toBe(true);
		expect(up[6]).toBeGreaterThan(8);
		expect(up[11]).toBe(up[6]);
	});

	it('a tall step lifts itself, and those above it move clear', () => {
		expect(lit('step:1', 4).up).toEqual([0, 4, 8, 8]);
		expect(lit('year:0').up[4]).toBe(8);
	});
});

describe('MA-489 1a: labels that never print over one another', () => {
	it('keeps the first and the last day, and those between with room', () => {
		expect(ticksOf([0, 23, 46, 69, 92], 18)).toEqual([0, 1, 2, 3, 4]);
		expect(ticksOf([0, 23, 46, 69, 92], 28)).toEqual([0, 2, 4]);
		expect(ticksOf([0, 80, 92], 28)).toEqual([0, 2]);
		expect(ticksOf([], 28)).toEqual([]);
	});

	it('moves a label up only as far as the one under it asks', () => {
		expect(spread([10, 14, 60], 18)).toEqual([10, 28, 60]);
	});
});
