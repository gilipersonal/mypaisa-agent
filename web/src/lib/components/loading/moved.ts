/** A figure a refetch changed (MA-390 1c, t3: "a refetch rolls only what moved"): `use:moved={figure}` puts the coral
 * wash of `.mp-moved` (loading.css) on the element for 1.8 s whenever its figure changes after it was first shown. The
 * first value never washes, so a page's reveal is never a wash; under Reduce Motion the wash shows still, then goes. */

export const WASH_MS = 1800;

export function moved(node: HTMLElement, value: unknown): { update(next: unknown): void; destroy(): void } {
	let last = value;
	let timer: ReturnType<typeof setTimeout> | undefined;
	return {
		update(next: unknown) {
			if (Object.is(next, last)) return;
			last = next;
			node.classList.remove('mp-moved');
			// read layout so the class going back on restarts the wash
			node.getBoundingClientRect();
			node.classList.add('mp-moved');
			clearTimeout(timer);
			timer = setTimeout(() => {
				node.classList.remove('mp-moved');
			}, WASH_MS);
		},
		destroy() {
			clearTimeout(timer);
		}
	};
}
