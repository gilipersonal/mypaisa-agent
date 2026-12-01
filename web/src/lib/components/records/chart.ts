/** The record sheets' line charts as SVG paths (MA-217, MA-214): points of 0 to 1 across and up, drawn on a box of
 * 100 by 100 that the chart stretches to its width, so the stroke stays even (non-scaling) at every width. */
type Point = readonly [number, number];

const xy = ([x, y]: Point) => `${(x * 100).toFixed(2)} ${((1 - y) * 100).toFixed(2)}`;

/** The line through the points; as steps, each value holds until the next one. */
export function linePath(points: readonly Point[], steps = false): string {
	if (points.length === 0) return '';
	const [first, ...rest] = points;
	if (!first) return '';
	let d = `M${xy(first)}`;
	let prev = first;
	for (const p of rest) {
		if (steps) d += ` L${xy([p[0], prev[1]])}`;
		d += ` L${xy(p)}`;
		prev = p;
	}
	return d;
}

/** The area under the line, down to the axis. */
export function areaPath(points: readonly Point[], steps = false): string {
	const first = points[0];
	const last = points.at(-1);
	if (!first || !last) return '';
	return `${linePath(points, steps)} L${xy([last[0], 0])} L${xy([first[0], 0])} Z`;
}

/** Where a dot's label sits: left of a dot near the right edge, right of one near the left, else centred. */
export function labelSide(x: number): 'al' | 'ar' | '' {
	if (x > 0.85) return 'al';
	if (x < 0.15) return 'ar';
	return '';
}
