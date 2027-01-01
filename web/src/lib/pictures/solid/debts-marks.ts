/** A sign cut out of a block and stood on a debt's picture (MA-503): what it is worth, or what it costs. */
import type { Bench, BenchOptions, Corner2 } from '../bench.ts';
import { nibOf } from '../debts-shapes.ts';
import type { Line } from '../debts-shapes.ts';

/** A line of corners made `wide`; one that comes back to its start is a ring. */
function band(line: Line, wide: number): Corner2[] {
	const [first, last] = [line[0], line.at(-1)];
	const shut = first && last && Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.001;
	const edge = (side: 1 | -1): Corner2[] =>
		line.map(([x, y], i): Corner2 => {
			const [ax, ay] = line[i || !shut ? i - 1 : line.length - 2] ?? [x, y];
			const [bx, by] = line[i < line.length - 1 || !shut ? i + 1 : 1] ?? [x, y];
			const out = (side * wide) / 2 / Math.hypot(bx - ax, by - ay);
			return [x - (by - ay) * out, y + (bx - ax) * out];
		});
	return [...edge(1), ...edge(-1).reverse()];
}

export type Mark = BenchOptions & {
	h: number;
	/** How thick it stands out. */
	deep: number;
	/** How thick its line is, against its height. */
	nib: number;
};
/** A sign `h` high, standing at its foot. */
export function mark(p: Bench, sign: readonly Line[], { h, deep, nib, ...o }: Mark): void {
	for (const line of sign)
		p.cut(
			band(
				line.map(([x, y]): Corner2 => [x * h, y * h]),
				nibOf(sign, nib) * h
			),
			deep,
			o
		);
}
