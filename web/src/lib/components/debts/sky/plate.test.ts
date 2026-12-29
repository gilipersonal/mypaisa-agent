// MA-496: the words under the front island never lie on its chain, on the next island or on the walker while there is
// another side to stand on.
import { describe, expect, it } from 'vitest';
import { plateAt, type PlateRoom } from './plate.ts';
import { HOOK, type Pose } from './row.ts';

const pose = (x: number, y: number, square: number, more: Partial<Pose> = {}): Pose => ({
	d: 0,
	a: 0,
	x,
	y,
	rest: y,
	square,
	half: square * 0.43,
	seen: 1,
	lift: 0,
	...more
});
const room = (more: Partial<PlateRoom> = {}): PlateRoom => ({
	w: 1116,
	h: 632,
	pad: { top: 100, right: 350, bottom: 280, left: 20 },
	size: { w: 150, h: 54 },
	own: pose(340, 160, 140),
	foot: null,
	free: 0,
	others: [],
	walker: null,
	flags: [],
	...more
});

describe('MA-496: where the front one’s words stand', () => {
	it('MA-496: under its rock, on the side its chain does not lean to', () => {
		const right = plateAt(room({ foot: { x: 200, y: 330 } }), 'right');
		expect(right.side).toBe('right');
		expect(right.right.x).toBeGreaterThan(340);
		expect(right.right.y).toBeGreaterThan(160);
		expect(plateAt(room({ foot: { x: 480, y: 330 } }), 'right').side).toBe('left');
	});

	it('MA-496: once its chain has gone, off the next island that still hangs lower beside it', () => {
		const next = [pose(460, 215, 70, { a: 1 })];
		expect(plateAt(room({ others: next, foot: { x: 300, y: 330 }, free: 1 }), 'right').side).toBe('left');
		// a phone's next one is small, and would be hidden altogether
		const small = [pose(440, 240, 40, { a: 1, seen: 0.7 })];
		expect(plateAt(room({ others: small, free: 1 }), 'right').side).toBe('left');
		// one that is not there covers nothing
		expect(plateAt(room({ others: [pose(460, 215, 70, { seen: 0 })], free: 1 }), 'right').side).toBe('right');
	});

	it('MA-496: never on the walker while the other side is clear', () => {
		expect(plateAt(room({ walker: { x: 420, y: 300 } }), 'right').side).toBe('left');
		expect(plateAt(room({ walker: { x: 240, y: 300 } }), 'left').side).toBe('right');
	});

	it('MA-496: with the walker on one side and its chain on the other, it stands past the chain', () => {
		// a long chain to a month well to the right, and the walker just to the left of the rock
		const foot = { x: 480, y: 400 };
		const { side, right } = plateAt(room({ foot, walker: { x: 255, y: 285 } }), 'left');
		expect(side).toBe('right');
		const hook = 160 + HOOK * 140;
		const chain = (y: number): number => 340 + ((480 - 340) * (y - hook)) / (400 - hook);
		expect(right.x).toBeGreaterThan(chain(right.y + 54));
		// as the chain lets go it comes back under its rock, without a jump
		const at = (free: number): number => plateAt(room({ foot, free }), 'right').right.x;
		expect(at(1)).toBe(plateAt(room(), 'right').right.x);
		expect(at(0.5)).toBeGreaterThan(at(1));
		expect(at(0.5)).toBeLessThan(at(0));
		// one that leans far out along the ground is not followed all the way
		expect(plateAt(room({ foot: { x: 740, y: 330 } }), 'left').side).toBe('left');
	});

	it('MA-496: with the walker right under the rock, a phone’s words go down onto the paper, under their feet', () => {
		const phone = {
			w: 390,
			h: 437,
			pad: { top: 8, right: 0, bottom: 180, left: 0 },
			size: { w: 118, h: 48 },
			own: pose(282, 110, 130),
			foot: { x: 283, y: 358 }
		};
		for (const x of [262, 275, 282, 290]) {
			const { left, right, side } = plateAt(room({ ...phone, walker: { x, y: 230 } }), 'right');
			const it = side === 'left' ? left : right;
			const y = it.down ? it.low : it.y;
			const beside = it.x > x + 22 || it.x + 118 < x - 22;
			expect(beside || y >= 230).toBe(true);
			expect(y + 48).toBeLessThanOrEqual(437);
		}
		// away from there they are where they always were
		const free = plateAt(room({ ...phone, walker: { x: 120, y: 230 } }), 'right');
		expect([free.left.down, free.right.down]).toEqual([false, false]);
		// no room under them: then they stay up
		expect(plateAt(room({ ...phone, h: 260, walker: { x: 282, y: 230 } }), 'right').right.down).toBe(false);
	});

	it('MA-496: another loan’s flag stays in sight: the plate goes a little higher, or to the other side', () => {
		const low = plateAt(room(), 'right').right;
		const flag = { x: low.x + 40, y: low.y + 54 + 32 };
		const { right, side } = plateAt(room({ flags: [flag] }), 'right');
		expect(side).toBe('right');
		expect(right.y + 54).toBeLessThanOrEqual(flag.y - 40);
		// one that stands right behind it cannot be cleared
		const behind = { x: low.x + 40, y: low.y + 50 };
		expect(plateAt(room({ flags: [behind] }), 'right').side).toBe('left');
		// one beside it, or higher than it, is in nobody's way
		expect(
			plateAt(
				room({
					flags: [
						{ x: 60, y: 300 },
						{ x: low.x + 40, y: 90 }
					]
				}),
				'right'
			).right
		).toEqual(low);
	});

	it('MA-496: it stays where it is when there is little in it', () => {
		expect(plateAt(room(), 'left').side).toBe('left');
		expect(plateAt(room(), 'right').side).toBe('right');
	});

	it('MA-496: inside the picture, clear of the page’s card, however narrow it is', () => {
		const far = plateAt(room({ own: pose(740, 160, 140) }), 'right');
		expect(far.right.x + 150).toBeLessThanOrEqual(1116 - 350);
		const slim = plateAt(room({ w: 320, h: 230, pad: { top: 50, right: 0, bottom: 150, left: 0 } }), 'right');
		expect(slim.right.x + 150).toBeLessThanOrEqual(320);
		expect(slim.left.x).toBeGreaterThanOrEqual(8);
		expect(slim.right.y + 54).toBeLessThanOrEqual(230);
		expect(plateAt(room({ w: 100, pad: { top: 0, right: 0, bottom: 0, left: 0 } }), 'right').left.x).toBe(8);
	});
});
