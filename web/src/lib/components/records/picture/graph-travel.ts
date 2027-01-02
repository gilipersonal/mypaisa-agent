/** A column that changes goes from where it stood to where it stands (MA-489), by a transform alone; not while a finger or
 * an arrow moves along the graph, when it follows at once, and not under Reduce Motion. */
export interface Stands {
	/** Parts of the plot, from its foot. */
	from: number;
	to: number;
	still: boolean;
}

const MS = 360;
const SMOOTH = 'cubic-bezier(0.22, 1, 0.36, 1)';

export function travel(node: HTMLElement, at: Stands): { update(next: Stands): void } {
	let was = at;
	return {
		update(next: Stands) {
			const [a, b] = [was, next];
			was = next;
			if (next.still || (a.from === b.from && a.to === b.to)) return;
			if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
			const tall = node.parentElement?.clientHeight ?? 0;
			const size = b.to - b.from;
			if (tall === 0 || size <= 0) return;
			const down = ((b.to - a.to) * tall).toFixed(1);
			node.animate(
				[{ transform: `translateY(${down}px) scaleY(${((a.to - a.from) / size).toFixed(4)})` }, { transform: 'none' }],
				{ duration: MS, easing: SMOOTH }
			);
		}
	};
}
