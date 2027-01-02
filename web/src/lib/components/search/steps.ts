/** The arrows on the wall (MA-502): to what is nearest that way, by where things are. Pure: places come in, a place goes
 * out. */

export interface Place {
	key: string;
	l: number;
	t: number;
	r: number;
	b: number;
}
export type Arrow = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';
export const isArrow = (key: string): key is Arrow =>
	key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight';

const mid = (a: number, b: number): number => (a + b) / 2;

/** How far a place is that way; none where it is not that way at all. Up and down, one that lies over or under is nearer
 * than one further along. */
function far(a: Place, b: Place, way: Arrow): number | undefined {
	const on = way === 'ArrowLeft' || way === 'ArrowUp' ? -1 : 1;
	const across = mid(b.l, b.r) - mid(a.l, a.r);
	const down = mid(b.t, b.b) - mid(a.t, a.b);
	const beside = b.t < a.b - 4 && b.b > a.t + 4;
	if (way === 'ArrowLeft' || way === 'ArrowRight') return beside && across * on > 0 ? Math.abs(across) : undefined;
	if (beside || down * on <= 0) return undefined;
	return Math.abs(down) * 3 + Math.max(0, b.l - a.r, a.l - b.r) * 2 + Math.abs(b.l - a.l) * 0.2;
}

/** Where an arrow goes from `from`. At the end of a line it goes on to the next; over the first line it leaves the wall. */
export function stepTo(places: readonly Place[], from: string | null, way: Arrow): string | null {
	const at = places.findIndex((p) => p.key === from);
	const here = places[at];
	if (!here) return (way === 'ArrowUp' ? places.at(-1) : places[0])?.key ?? null;
	let best: { key: string; far: number } | undefined;
	for (const to of places) {
		const d = far(here, to, way);
		if (d !== undefined && (!best || d < best.far)) best = { key: to.key, far: d };
	}
	if (best) return best.key;
	if (way === 'ArrowUp') return null;
	if (way === 'ArrowDown') return here.key;
	return places[at + (way === 'ArrowLeft' ? -1 : 1)]?.key ?? here.key;
}
