import { describe, expect, it } from 'vitest';
import { meets, place, scaleWord, yearsOf, type Named } from './labels.ts';

const ROOM = { width: 400, height: 300 };
const one = (more: Partial<Named> = {}): Named => ({
	id: 'a',
	x: 200,
	y: 150,
	reach: 20,
	w: 100,
	h: 30,
	sides: ['up', 'right', 'left', 'down'],
	...more
});

describe('MA-496: the words over the picture', () => {
	it('MA-496: a plate stands on the first side that is clear', () => {
		expect(place([one()], ROOM, []).get('a')).toMatchObject({ side: 'up', x: 150, y: 91 });
		const above = { l: 0, t: 60, r: 400, b: 125 };
		expect(place([one()], ROOM, [above]).get('a')?.side).toBe('right');
	});

	it('MA-496: none lies on another, on what is taken, or on what it names', () => {
		const many = Array.from({ length: 9 }, (_, i) => one({ id: String(i), x: 30 + i * 42, y: 120 + (i % 3) * 30 }));
		const taken = [{ l: 0, t: 0, r: 160, b: 60 }];
		const out = place(many, ROOM, taken);
		const boxes = [...out.values()].map((p) => ({ l: p.x, t: p.y, r: p.x + 100, b: p.y + 30 }));
		expect(boxes.length).toBeGreaterThan(1);
		for (const [i, a] of boxes.entries()) {
			for (const b of [...boxes.slice(i + 1), ...taken]) expect(meets(a, b)).toBe(false);
			expect(a.l).toBeGreaterThanOrEqual(8);
			expect(a.r).toBeLessThanOrEqual(392);
		}
	});

	it('MA-496: one with no room, no size or no place is left out for now', () => {
		expect(place([one()], ROOM, [{ l: 0, t: 0, r: 400, b: 300 }]).size).toBe(0);
		expect(place([one({ w: 0 }), one({ id: 'b', x: NaN })], ROOM, []).size).toBe(0);
	});

	it('MA-496: at the picture’s edge it is moved in, and its tip still points', () => {
		const at = place([one({ x: 12 })], ROOM, []).get('a');
		expect(at).toMatchObject({ x: 8, tip: 16 });
	});

	it('MA-496: two years give the walk its scale, the fold’s and a round one after it', () => {
		const year = (y: number) => y * 12;
		expect(yearsOf(year(2026) + 10, year(2045) + 9, year(2030) + 7)).toEqual([2030, 2040]);
		expect(yearsOf(year(2026) + 10, year(2036), undefined)).toEqual([2030, 2035]);
		expect(yearsOf(year(2026) + 10, year(2026) + 11, undefined)).toBeUndefined();
	});

	it('MA-496: a mountain on its own says how much larger it is drawn', () => {
		expect(scaleWord(8.04, false)).toBe('Drawn 8 times larger than in the range');
		expect(scaleWord(1.36, true)).toBe('Drawn 1.4 times larger');
		expect(scaleWord(23.4, true)).toBe('Drawn 23 times larger');
		expect(scaleWord(1.1, false)).toBe('Drawn as large as in the range');
	});
});
