/** Where everything of a small, still range stands (MA-496, 1d), and how it is cut: the same paper as the large one. */
import type { SmallRidgeProps } from '../parts.ts';
import { clamp } from '#lib/world/ring.ts';
import { along, even, pick } from './lay.ts';
import { edgeOver, mountain, outline, pt, seedOf, type FoldPaths, type Outline } from './paper.ts';

interface SmallSheet {
	id: string;
	tone: SmallRidgeProps['sheets'][number]['tone'];
	nth: number;
	edge: Outline;
	/** The folded paper in the lowest one, where it is high enough to hold any. */
	folds: FoldPaths[] | null;
}
export interface SmallRange {
	sun: { x: number; r: number } | null;
	/** The line of the water, from where the last one ends. */
	shore: string;
	sheets: SmallSheet[];
}

/** Hidden, all of them together fill this much of the height, whatever `most` says. */
const EVEN = 0.7;
/** The least a sheet can be seen by, in px. */
const LEAST = 3;

export function smallOf(o: SmallRidgeProps): SmallRange {
	const { t, width, height } = o;
	const some = o.sheets.filter((s) => s.v.some((q) => q > 0));
	const sheets = o.hidden ? even(some) : some;
	const most = o.hidden ? 1 / EVEN : o.most || 1;
	const r = o.sun === false ? 0 : Math.min(height * 0.24, 20);
	const right = Math.max(1, width - (r ? r * 1.9 + 4 : 2));
	const x = along(pick(t, 0), pick(t, t.length - 1), undefined, 0, right);
	const y = (length: number): number =>
		height - Math.max(length > 0 ? LEAST : 0, clamp(length / most, 0, 1) * (height - 4));
	const lastOf = (v: readonly number[]): number =>
		Math.min(t.length - 1, v.reduce((a, q, i) => (q > 0 ? i : a), 0) + 1);
	const ends = Math.max(0, ...sheets.map((s) => lastOf(s.v)));
	const shoreX = x(pick(t, ends));

	let under: readonly number[] = t.map(() => 0);
	const cut = sheets.map((s, j): SmallSheet => {
		const lies = under;
		const last = lastOf(s.v);
		const edge = outline({
			v: s.v,
			t,
			x,
			y: (length, i) => y(pick(lies, i) + length),
			foot: (i) => y(pick(lies, i)),
			last,
			from: 0
		});
		under = lies.map((u, i) => u + pick(s.v, i));
		const first = pick(s.v, 0);
		const tall = height - y(first);
		const months = t.slice(0, last + 1);
		const folds =
			j || tall <= 10
				? null
				: mountain({
						cut: height < 64 || tall < 40 ? 'foot' : 'small',
						seed: seedOf(s.id),
						x0: 0,
						x1: x(pick(t, last)),
						ground: height,
						top: edgeOver(
							months.map((m) => x(m)),
							months.map((_, i) => y(pick(s.v, i)))
						),
						cliff: pick(s.v, last - 1) > first * 0.3,
						snow: tall > 60 ? height - tall * 0.6 : 0,
						pines: tall > 60 ? 8 : 0
					});
		return { id: s.id, tone: s.tone, nth: s.nth, edge, folds };
	});
	return {
		sun: r ? { x: shoreX + r * 0.5, r } : null,
		shore: `M${pt(shoreX, height - 0.8)}H${String(width)}`,
		sheets: cut
	};
}
