import { describe, expect, it } from 'vitest';
import type { PensionWhat } from '#lib/wealth/what.ts';
import type { Shape } from '#lib/world/flat/pen.ts';
import type { Gated } from '../pension-shapes.ts';
import { PENSIONS } from './pensions.ts';
import { flatOf } from './pictures.ts';
import type { FlatLook } from './pictures.ts';

const WHATS = Object.keys(PENSIONS) as PensionWhat[];
function draw(what: PensionWhat, look: Partial<FlatLook> & Gated = {}): Shape[] {
	const all = { night: false, small: false, ...look };
	return flatOf(what, all);
}
/** Every corner of the shapes drawn with straight lines. */
const cornersOf = (shapes: readonly Shape[]): [number, number][] =>
	shapes.flatMap(({ at }) =>
		[...String(at.d ?? '').matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]): [number, number] => [
			Number(x),
			Number(y)
		])
	);

describe.each(WHATS)('MA-503: a %s drawn flat', (what) => {
	it('fills its box and stands on its foot', () => {
		const corners = cornersOf(draw(what, { age: 57 }));
		const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
		expect(Math.min(...xs)).toBeGreaterThanOrEqual(-50);
		expect(Math.max(...xs)).toBeLessThanOrEqual(50);
		expect(Math.min(...ys)).toBeGreaterThanOrEqual(-100);
		expect(Math.max(...ys)).toBeCloseTo(-0.5, 1);
		expect(Math.max(Math.max(...xs) - Math.min(...xs), -Math.min(...ys))).toBeGreaterThan(95);
	});
	it('says the age its gate opens, a line for each figure', () => {
		const bare = draw(what).length;
		expect(draw(what, { age: 57 })).toHaveLength(bare + 2);
		expect(draw(what, { age: 5 })).toHaveLength(bare + 1);
		expect(draw(what, { age: 120 })).toHaveLength(bare);
	});
	it('opens its gate once it can be reached', () => {
		expect(draw(what, { lock: true })).toEqual(draw(what));
		expect(draw(what, { lock: false })).not.toEqual(draw(what));
	});
	it('is another picture small, of few and bold shapes and with no gate', () => {
		const small = draw(what, { small: true });
		expect(small.length).toBeLessThan(20);
		expect(draw(what, { small: true, lock: false, age: 57 })).toEqual(small);
		for (const { at } of small) expect(Number(at['stroke-width'] ?? 4)).toBeGreaterThanOrEqual(4);
	});
	it('has the colours of the night by night', () => {
		for (const small of [false, true]) {
			const [day, night] = [draw(what, { small }), draw(what, { small, night: true })];
			expect(night.map(({ tag }) => tag)).toEqual(day.map(({ tag }) => tag));
			expect(night.map(({ at }) => at.fill)).not.toEqual(day.map(({ at }) => at.fill));
		}
	});
});
