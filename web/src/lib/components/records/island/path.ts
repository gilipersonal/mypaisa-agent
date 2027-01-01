/** The path of a record's dates (MA-501): paved up to today and pegs after it, nothing before its first day or after its
 * last. Where payments are on record each is a stone from its own day to the next one's, and money out is a dark gap.
 * Both the 3D island and the drawn one lay it from here. Pure. */
import { dice } from '#lib/world/stuff.ts';
import { RING } from '../../through/size.ts';
import { mix } from '../../through/sums.ts';
import type { Tale } from './tale.ts';

export const PATH: readonly [number, number] = [3.94, 4.46];

/** One stone, between two places of the dial. */
export interface Slab {
	from: number;
	to: number;
	across: readonly [number, number];
	/** A pale stone with this `much` of a colour in it, the gap a payment out leaves, or a peg. */
	col: 'stone' | 'sand' | 'out' | 'peg';
	much: number;
	high: number;
}

/** The room between two stones, in radians, and how long a stone is, in the world's units. */
const GAP = 0.006;
const LONG = 0.42;

function payments(tale: Tale): Slab[] {
	const gap = GAP / tale.step;
	const middle = mix(...PATH, 0.58);
	return tale.flows.flatMap(({ from, to, out }, i) =>
		(
			[
				[PATH[0], middle - 0.008],
				[middle + 0.008, PATH[1]]
			] as const
		).map((across, row): Slab => ({
			from: from + gap,
			to: Math.max(from + gap * 4, to - gap),
			across,
			col: out ? 'out' : i % 2 ? 'sand' : 'stone',
			much: 0.3 + row * 0.12,
			high: out ? 0.02 : 0.064
		}))
	);
}
function stones(tale: Tale, each: number): Slab[] {
	const die = dice('path');
	const gap = GAP / tale.step;
	const middle = mix(...PATH, 0.62);
	return Array.from({ length: tale.now * each * 2 }, (_, i): Slab => {
		const row = i % 2;
		// the outer row lies half a stone further on
		const from = ((i - row) / 2 + row * 0.5) / each;
		return {
			from: from + gap,
			to: Math.min(tale.now + 0.5 / each, from + 1 / each) - gap,
			across: row ? [middle + 0.015, PATH[1]] : [PATH[0], middle - 0.015],
			col: die() < 0.3 ? 'sand' : 'stone',
			much: 0.2 + die() * 0.35,
			high: 0.055 + die() * 0.012
		};
	});
}

export function pavingOf(tale: Tale): Slab[] {
	if (tale.last === 0) return [];
	const each = Math.max(2, Math.round((tale.step * RING) / LONG));
	const half = 0.012 / tale.step;
	const pegs = Array.from({ length: (tale.last - tale.now) * each }, (_, i) => i)
		.filter((i) => i % each > 0)
		.map((i): Slab => {
			const at = tale.now + i / each;
			return { from: at - half, to: at + half, across: [4.1, 4.3], col: 'peg', much: 0, high: 0.04 };
		});
	return [...(tale.flows.length ? payments(tale) : stones(tale, each)), ...pegs];
}
