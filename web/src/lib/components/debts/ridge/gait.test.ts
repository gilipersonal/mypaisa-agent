// MA-496: the walker walks by the distance covered, and what is handed over again is not another range.
import { describe, expect, it } from 'vitest';
import { alike } from './alike.ts';
import { Gait, legAt } from './gait.ts';

const ankle = (bones: string): [number, number] => {
	const [x = 0, y = 0] = (bones.split('L').at(-1) ?? '').split(' ').map(Number);
	return [x, y];
};

describe('MA-496: the walk', () => {
	it('MA-496: the leg reaches the ground on any slope, without stretching to do it', () => {
		for (const way of [1, -1] as const)
			for (const slope of [-3, 0, 0.4, 9])
				for (let at = 0; at < 2; at += 0.05) {
					const leg = legAt(at, 1, slope, way);
					expect(leg.bones + leg.boot).not.toMatch(/NaN|Infinity/);
					const [hip, knee, foot] = leg.bones
						.slice(1)
						.split(' L')
						.map((q) => q.split(' ').map(Number));
					const long = (a: number[] = [], b: number[] = []): number =>
						Math.hypot((a[0] ?? 0) - (b[0] ?? 0), (a[1] ?? 0) - (b[1] ?? 0));
					expect(long(hip, knee)).toBeCloseTo(11.4, 0);
					// it is 10.6 long; a full step may take it 1.6 further, a pixel as drawn
					expect(long(knee, foot)).toBeLessThan(12.2);
				}
	});

	it('MA-496: a foot on the ground goes back as the body goes on, and the other swings past it', () => {
		expect(ankle(legAt(0.1, 1, 0, 1).bones)[0]).toBeGreaterThan(ankle(legAt(0.4, 1, 0, 1).bones)[0]);
		expect(ankle(legAt(0.7, 1, 0, 1).bones)[0]).toBeLessThan(ankle(legAt(0.95, 1, 0, 1).bones)[0]);
	});

	it('MA-496: it stands still, faces the way it goes, and turns round for the way back', () => {
		const gait = new Gait(0.86);
		expect(gait.stand().body).toBe('none');
		expect(gait.walk(100, 0).way).toBe(1);
		expect(gait.walk(104, 0.2).way).toBe(1);
		expect(gait.walk(98, 0.2).way).toBe(-1);
		for (let i = 0; i < 8; i++) gait.walk(98, 0.2);
		const still = gait.walk(98, 0.2);
		expect(gait.walk(98, 0.2).near).toEqual(still.near);
		gait.put(300);
		expect(gait.walk(302, 0).way).toBe(1);
		expect(gait.stand(0.3).pool).toBeGreaterThan(10);
	});
});

describe('MA-496: the same figures again', () => {
	it('MA-496: a new array with the same in it is alike; one other month or loan is not', () => {
		const o = { t: [1, 2], near: undefined, sheets: [{ id: 'a', v: [1, 0.5] }] };
		expect(alike(o, structuredClone(o))).toBe(true);
		expect(alike(o, { ...o, t: [1, 3] })).toBe(false);
		expect(alike(o, { ...o, t: [1] })).toBe(false);
		expect(alike(o, { ...o, sheets: [{ id: 'b', v: [1, 0.5] }] })).toBe(false);
		expect(alike(o, { t: o.t, sheets: o.sheets })).toBe(false);
		expect(alike([1], { 0: 1 })).toBe(false);
		expect(alike(null, {})).toBe(false);
		expect(alike(NaN, NaN)).toBe(true);
	});
});
