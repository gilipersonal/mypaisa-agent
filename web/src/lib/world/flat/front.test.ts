import { describe, expect, it } from 'vitest';
import { frontOf, measured } from './front.ts';
import { matrixOf, moved, ringsOf } from './outline.ts';
import type { Shape } from './pen.ts';

const shape = (tag: Shape['tag'], at: Shape['at'], kids: Shape[] = []): Shape => ({
	tag,
	at: { fill: '#111111', ...at },
	kids
});
const path = (d: string, more: Shape['at'] = {}): Shape => shape('path', { d, ...more });
/** Counting in squares is right to within a part of the edge. */
const near = (is: number, want: number, off = 0.03): void => {
	expect(Math.abs(is - want) / want).toBeLessThan(off);
};

describe('what a flat picture covers', () => {
	it('MA-503: a box, an oval and a path are counted for what they are', () => {
		const box = measured([shape('rect', { x: -40, y: -50, width: 60, height: 50 })]);
		near(box.area, 3000);
		near(box.w, 60);
		near(box.h, 50);
		near(box.x1 - 0, 20, 0.05);
		near(measured([shape('ellipse', { cx: 0, cy: -40, rx: 30, ry: 20 })]).area, Math.PI * 600);
		near(measured([path('M-40 0H20V-50H-40Z')]).area, 3000);
		near(measured([path('m-40 0h60v-50h-60z')]).area, 3000);
	});

	it('MA-503: two that overlap count once, a hole drawn the other way is a hole, and what is not filled is not there', () => {
		const box = path('M-40 0H20V-50H-40Z');
		near(measured([box, box]).area, 3000);
		near(measured([path('M-40 0H20V-50H-40ZM-20 -10V-30H0V-10Z')]).area, 2600);
		expect(measured([path('M-40 0H20V-50H-40Z', { fill: 'none' })])).toMatchObject({ w: 1, h: 1, area: 1 });
		expect(measured([])).toMatchObject({ w: 1, area: 1, peak: 0 });
	});

	it('MA-503: a line is as wide as its stroke, round at its ends, closed where its path is', () => {
		const line = { fill: 'none', stroke: '#111111', 'stroke-width': 10 };
		near(measured([path('M-30 -20H30', line)]).area, 600 + Math.PI * 25, 0.08);
		const shut = measured([path('M-30 -60H30V-10H-30Z', line)]).area;
		expect(shut).toBeGreaterThan(measured([path('M-30 -60H30V-10H-30', line)]).area + 300);
	});

	it('MA-503: a group moves, turns and scales what it holds, its lines too', () => {
		const box = shape('rect', { x: 0, y: -10, width: 20, height: 10 });
		const turned = measured([shape('g', { transform: 'translate(10 -30) scale(2) rotate(90)' }, [box])]);
		near(turned.area, 800, 0.05);
		near(turned.h, 30, 0.05);
		near(turned.w, 20, 0.06);
		const thin = path('M0 -10H20', { fill: 'none', stroke: '#111111', 'stroke-width': 3 });
		near(measured([shape('g', { transform: 'scale(2)' }, [thin])]).area, 240 + Math.PI * 9, 0.06);
		near(measured([shape('g', {}, [box])]).area, 200, 0.06);
		const [x, y] = moved(matrixOf('matrix(1 -0.5 0 1 4 6)'), [10, 0]);
		expect([x, y]).toEqual([14, 1]);
		expect(matrixOf('translate() scale() matrix()')).toEqual([1, 0, 0, 1, 0, 0]);
		expect(matrixOf('translate(5)')).toEqual([1, 0, 0, 1, 5, 0]);
		expect(() => matrixOf('skewX(20)')).toThrow('skewX');
	});

	it('MA-503: its highest point is where its top is, not its middle', () => {
		const tower = [path('M-40 0H40V-20H-40Z'), path('M25 0H35V-90H25Z')];
		const { peak, h } = measured(tower);
		near(peak, 30, 0.05);
		near(h, 90);
	});

	it('MA-503: each picture is counted once, in its own country and form', () => {
		const [uk, india] = [frontOf('house', { country: 'UK' }), frontOf('house', { country: 'IN' })];
		expect(frontOf('house', { country: 'UK' })).toBe(uk);
		expect(uk.area).not.toBe(india.area);
		for (const { w, h, area, x0, x1, peak } of [uk, india, frontOf('commodity', { form: 'silver' })]) {
			expect(area).toBeGreaterThan(1000);
			expect(area).toBeLessThan(w * h);
			expect(peak).toBeGreaterThan(x0);
			expect(peak).toBeLessThan(x1);
		}
	});
});

describe('a path as points', () => {
	const end = (d: string): number[] =>
		(ringsOf(path(d)).at(-1)?.points.at(-1) ?? []).map((v) => Math.round(v * 100) / 100);

	it('MA-503: every letter goes where it says, from where the one before it left off', () => {
		expect(end('M1 2L3 4')).toEqual([3, 4]);
		expect(end('M1 2l3 4 1 1')).toEqual([5, 7]);
		expect(end('M1 2H9V-3')).toEqual([9, -3]);
		expect(end('M1 2h9v-3')).toEqual([10, -1]);
		expect(end('M0 0Q5 5 10 0q5-5 10 0')).toEqual([20, 0]);
		expect(end('M0 0C0 5 10 5 10 0S20-5 20 0')).toEqual([20, 0]);
		expect(end('M0 0S5 5 10 0')).toEqual([10, 0]);
		expect(end('M5 5h10zl1 1')).toEqual([6, 6]);
		expect(end('M5 5h10zM1e1 2.5m1 1')).toEqual([11, 3.5]);
		expect(end('M1 1 3 3')).toEqual([3, 3]);
		expect(ringsOf(path('Z'))).toEqual([]);
		expect(() => ringsOf(path('M0 0T5 5'))).toThrow('T');
	});

	it('MA-503: an arc goes the way round it is told, and one too small for its ends is made to reach', () => {
		const high = (d: string): number => Math.min(...(ringsOf(path(d))[0]?.points ?? []).map((p) => p[1]));
		expect(high('M-10 0A10 10 0 0 1 10 0')).toBeCloseTo(-10, 6);
		expect(high('M-10 0A10 10 0 0 0 10 0')).toBeCloseTo(0, 6);
		expect(high('M-6 0A10 10 0 1 1 6 0')).toBeCloseTo(-18, 0);
		expect(high('M-6 0A10 10 0 0 1 6 0')).toBeCloseTo(-2, 1);
		expect(high('M-10 0a1 1 0 0 1 20 0')).toBeCloseTo(-10, 6);
		expect(end('M1 1A5 5 30 0 1 1 1')).toEqual([1, 1]);
		expect(end('M1 1A0 5 0 0 1 9 9')).toEqual([9, 9]);
		expect(ringsOf(shape('g', {}))).toEqual([]);
	});
});
