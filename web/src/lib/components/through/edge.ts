/** The edge of the small world under the island (MA-501): the near ground's own top, which the ruler of dates and the share
 * bar lie along. Both measure it from the same width, so a mark on the ruler stands on the grass. Pure. */

/** Half of the ground's ellipse, as a part of the page's width: wider than the page, so that it only bends. */
const HALF = 0.9;
const INWARD = 1 - Math.sqrt(1 - (0.5 / HALF) ** 2);

export interface Edge {
	/** How far it has fallen at the page's two sides, in px. */
	sag: number;
	/** How far under its own top it is at `x`. */
	at: (x: number) => number;
	/** The ellipse it is part of. */
	half: number;
	tall: number;
}

export function edgeOf(width: number): Edge {
	const sag = Math.min(26, 8 + width * 0.017);
	const [half, tall] = [Math.max(1, width * HALF), sag / INWARD];
	return {
		sag,
		half,
		tall,
		at: (x) => tall * (1 - Math.sqrt(Math.max(0, 1 - ((x - width / 2) / half) ** 2)))
	};
}

/** A line along it from `from` to `to`, `top` px down where it is highest. */
export function along(edge: Edge, top: number, from: number, to: number): string {
	const parts = 24;
	return Array.from({ length: parts + 1 }, (_, i) => {
		const x = from + ((to - from) * i) / parts;
		return `${i ? 'L' : 'M'}${x.toFixed(1)} ${(top + edge.at(x)).toFixed(1)}`;
	}).join('');
}
