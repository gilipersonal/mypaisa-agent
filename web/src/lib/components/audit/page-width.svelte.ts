/** The page's own width (the shell's `page` container, `#main`), which decides whether a list and its detail stand side
 * by side: from the window's width at once, then measured once the page is drawn, so nothing jumps on the first frame. */
import { SPLIT_FROM, pageWidthOf } from './view.ts';

export class PageWidth {
	width = $state(0);

	constructor(windowWidth: number) {
		this.width = pageWidthOf(windowWidth);
	}

	/** The list and the chosen row's story side by side. */
	get split(): boolean {
		return this.width >= SPLIT_FROM;
	}

	/** Follows the page's width as the window or the sidebar changes it; returns the way to stop. */
	follow(main: HTMLElement | null): () => void {
		if (!main) return () => undefined;
		this.width = main.clientWidth;
		if (typeof ResizeObserver === 'undefined') return () => undefined;
		const seen = new ResizeObserver(([entry]) => {
			if (entry) this.width = entry.contentRect.width;
		});
		seen.observe(main);
		return () => {
			seen.disconnect();
		};
	}
}
