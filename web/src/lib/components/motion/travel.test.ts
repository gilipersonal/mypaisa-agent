/** MA-484 AC1: a piece is seen to come from elsewhere and rests where it belongs, and one with no place is left alone. */
import { describe, expect, it } from 'vitest';
import type { Player } from '#lib/components/home/month/leaves-motion.ts';
import { comeFrom, goTo, lift, sliceOf, slideFrom, waitOf, type Place } from './travel.ts';

type Move = Parameters<Player['move']>;
function played() {
	const moves: Move[] = [];
	return { moves, player: { move: (...all: Move) => void moves.push(all) } as unknown as Player };
}
const at = (left: number, top: number, width: number, height: number): Place => ({ left, top, width, height });
/** An element that stands at each of `places` in turn, the last of them for good. */
const standing = (...places: Place[]): HTMLElement =>
	({ getBoundingClientRect: () => (places.length > 1 ? places.shift() : places[0]) }) as unknown as HTMLElement;

describe('MA-484 AC1: the one gesture', () => {
	it('comes from where it was, lifted first, and rests where it stands', () => {
		const { moves, player } = played();
		comeFrom(player, standing(at(20, 300, 50, 4)), at(120, 100, 100, 8), { delay: 30 });
		const [[, frames, ms, options]] = moves as [Move];
		expect(frames.map((f) => f.transform)).toEqual([
			'translate(100px, -200px) scale(2, 2)',
			'translate(100px, -207px) scale(2, 2)',
			'none'
		]);
		expect([ms, options?.delay]).toEqual([560, 30]);
	});

	it('goes back to a place and holds there until the player stops', () => {
		const { moves, player } = played();
		goTo(player, standing(at(20, 300, 50, 4)), at(120, 100, 100, 8));
		const [[, frames, , options]] = moves as [Move];
		expect(frames.at(-1)?.transform).toBe('translate(100px, -200px) scale(2, 2)');
		expect(options?.fill).toBe('both');
	});

	it('moves nothing that is not drawn, or that has nowhere to come from', () => {
		const { moves, player } = played();
		comeFrom(player, undefined, at(0, 0, 10, 10));
		comeFrom(player, standing(at(0, 0, 0, 4)), at(0, 0, 10, 10));
		goTo(player, standing(at(0, 0, 10, 4)), at(0, 0, 0, 0));
		expect(moves).toEqual([]);
	});

	it('a slice of a bar is where the piece stood in it, never thinner than a line', () => {
		expect(sliceOf(at(100, 50, 200, 8), 0.25, 0.5)).toEqual(at(150, 50, 100, 8));
		expect(sliceOf(at(100, 50, 200, 8), 0.999, 0.0001).width).toBe(1);
	});

	it('waits a little longer for each piece, and no longer than for the ninth', () => {
		expect([0, 1, 8, 40].map((i) => waitOf(i))).toEqual([0, 30, 240, 240]);
	});

	it('lifts out of the bar and lets back down', () => {
		const { moves, player } = played();
		const node = standing(at(0, 0, 10, 10));
		lift(player, node, true);
		lift(player, node, false);
		expect(moves.map(([, frames]) => frames.map((f) => f.transform))).toEqual([
			['none', 'translateY(-9px)'],
			['translateY(-9px)', 'none']
		]);
	});

	it('slides what stands below from where it stood, and leaves what did not move', () => {
		const { moves, player } = played();
		const below = standing(at(0, 100, 300, 40), at(0, 220, 300, 40));
		const still = standing(at(0, 10, 300, 40), at(0, 10, 300, 40));
		const gone = standing(at(0, 60, 300, 40), at(0, 0, 0, 0));
		slideFrom(player, [below, still, gone])();
		expect(moves.map(([node, frames]) => [node === below, frames[0]?.transform])).toEqual([
			[true, 'translateY(-120px)']
		]);
	});
});
