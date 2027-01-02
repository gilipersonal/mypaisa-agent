/** Measures a page that is laid out by what is measured (MA-501): at once, and again in the frame after any of its boxes has
 * changed size. Never while the browser is telling of it: what is laid out then changes the same boxes, the browser cannot
 * tell of that in the same frame, and Safari reports it as an error. Nor is the effect that calls this run again for what
 * was read here, which would watch every box anew. Gives what ends it. */
import { untrack } from 'svelte';

export function measured(boxes: readonly (Element | null | undefined)[], measure: () => void): () => void {
	let frame = 0;
	const seen = new ResizeObserver(() => {
		if (frame !== 0) return;
		frame = requestAnimationFrame(() => {
			frame = 0;
			measure();
		});
	});
	for (const box of boxes) if (box) seen.observe(box);
	untrack(measure);
	return () => {
		cancelAnimationFrame(frame);
		seen.disconnect();
	};
}
