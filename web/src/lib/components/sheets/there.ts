/** Whether the sheet that stands is there, and when its size is taken (MA-501). A page kept behind a record's own is hidden
 * (MA-473) and its sheet with it, though that stands in the shell and not in the page. It is out of sight at once, as the
 * browser tells of the page, for the record's own sheet has its place in the same frame; and it keeps its box, for a box
 * that changes while the browser is telling of it is what Safari reports as an error. Its size is taken a frame later. */
import { measured } from '#lib/components/through/sizes.ts';

interface Stood {
	/** Where the page has it, and the layer it stands in, in the shell. */
	root: HTMLElement;
	layer: HTMLElement;
	main: HTMLElement | null;
	/** What its heights are worked out from. */
	parts: readonly (HTMLElement | null)[];
}

/** `size` takes its size: it has none to take while `layer.hidden`. Gives what ends it. */
export function there({ root, layer, main, parts }: Stood, size: () => void): () => void {
	/** Under the chat's sheet it is out of reach, as the page is. */
	const reach = () => {
		layer.inert = Boolean(layer.hidden) || (main?.inert ?? false);
	};
	const look = () => {
		layer.hidden = root.getClientRects().length === 0 || root.offsetWidth === 0;
		layer.style.visibility = layer.hidden ? 'hidden' : '';
		reach();
	};
	// hidden, it would lose its box by the app's own rule, which is an important one
	layer.style.setProperty('display', 'block', 'important');
	look();
	const page = new ResizeObserver(look);
	page.observe(root);
	const shut = new MutationObserver(reach);
	if (main) shut.observe(main, { attributeFilter: ['inert'] });
	const unmeasured = measured([root, ...parts], size);
	return () => {
		page.disconnect();
		shut.disconnect();
		unmeasured();
		layer.hidden = layer.inert = false;
		layer.style.display = layer.style.visibility = '';
	};
}
