/** Where everything of a small, still range stands (MA-496, 1d), and how it is cut: the same paper as the large one. */
import type { SmallRidgeProps } from '../parts.ts';
import { clamp } from '#lib/world/ring.ts';
import { faceIn, landOf } from './cut.ts';
import { along, even, pick, pileOf } from './lay.ts';
import { outline, pt, type FoldPaths, type Outline } from './paper.ts';

interface SmallSheet {
	id: string;
	tone: SmallRidgeProps['sheets'][number]['tone'];
	nth: number;
	edge: Outline;
	/** The folded paper in one that is high enough to hold any. */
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
/** Its land is cut this much finer than the large range's. */
const FINE = 0.62;

export function smallOf(o: SmallRidgeProps): SmallRange {
	const { t, width, height } = o;
	const some = o.sheets.filter((s) => s.v.some((q) => q > 0));
	const most = o.hidden ? 1 / EVEN : o.most || 1;
	const r = o.sun === false ? 0 : Math.min(height * 0.24, 20);
	const right = Math.max(1, width - (r ? r * 1.9 + 4 : 2));
	const x = along(pick(t, 0), pick(t, t.length - 1), undefined, 0, right);
	const y = (length: number): number =>
		height - Math.max(length > 0 ? LEAST : 0, clamp(length / most, 0, 1) * (height - 4));
	const sheets = pileOf(o.hidden ? even(some) : some, t);
	const shoreX = x(pick(t, Math.max(0, ...sheets.map((s) => s.last))));
	return {
		sun: r ? { x: shoreX + r * 0.5, r } : null,
		shore: `M${pt(shoreX, height - 0.8)}H${String(width)}`,
		sheets: sheets.map((s, j): SmallSheet => {
			const top = (i: number): number => y(pick(s.over, i));
			const foot = (i: number): number => y(pick(s.under, i));
			const face = faceIn({ sheets, t, x, y }, j);
			return {
				id: s.id,
				tone: s.tone,
				nth: s.nth,
				edge: outline({ t, x, top, foot, last: s.last, face, from: 0 }),
				folds: landOf({ s, t, x, top, foot, face, big: false, x0: 0, fine: FINE })?.folds ?? null
			};
		})
	};
}
