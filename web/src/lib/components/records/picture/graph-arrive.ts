/** A drawing arrives once, when it is first seen (MA-489): its parts wait at their first frame until then, and the mark
 * goes when they have landed, so nothing plays again when a part is drawn afresh. The stylesheet plays it, and only where
 * motion is wanted. */
const LANDED_MS = 1500;

export function arrive(node: HTMLElement): (() => void) | undefined {
	if (typeof IntersectionObserver === 'undefined') return undefined;
	let timer: ReturnType<typeof setTimeout> | undefined;
	node.dataset.arrive = 'wait';
	const seen = new IntersectionObserver(
		(entries) => {
			if (!entries.some((e) => e.isIntersecting)) return;
			seen.disconnect();
			node.dataset.arrive = 'go';
			timer = setTimeout(() => {
				delete node.dataset.arrive;
			}, LANDED_MS);
		},
		{ threshold: 0.2 }
	);
	seen.observe(node);
	return () => {
		seen.disconnect();
		clearTimeout(timer);
	};
}
