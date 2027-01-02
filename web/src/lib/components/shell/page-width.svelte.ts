/** The page's own width (the shell's `page` container, `#main`), which decides whether a detail page has two sides
 * (MA-473, 1a): from the window's width at once, then measured once the page is drawn, so nothing jumps on the first
 * frame. */

/** A detail page has two sides from 900 px of page: what it did at the left, what it is at the right. Under it its parts
 * follow each other in one column. */
export const TWO_SIDES_FROM = 900;
/** The sidebar's width, from a window of 1024 px; the page is the window less it. */
export const SIDEBAR = 248;
export const SIDEBAR_FROM = 1024;

/** The page's width before it can be measured: the window, less the sidebar from 1024 px. */
export function pageWidthOf(windowWidth: number): number {
	return windowWidth >= SIDEBAR_FROM ? windowWidth - SIDEBAR : windowWidth;
}

export class PageWidth {
	width = $state(0);

	constructor(windowWidth: number = typeof window === 'undefined' ? 0 : window.innerWidth) {
		this.width = pageWidthOf(windowWidth);
	}

	/** The page has room for a detail's two sides. */
	get wide(): boolean {
		return this.width >= TWO_SIDES_FROM;
	}

	/** Follows the page's width as the window or the sidebar changes it; returns the way to stop. A change is taken up in
	 * the next frame (MA-501): another width is another page, whose parts watch `#main` anew, and to begin that while the
	 * browser is telling of `#main` is what Safari reports as an error. */
	follow(main: HTMLElement | null): () => void {
		if (!main) return () => undefined;
		this.width = main.clientWidth;
		if (typeof ResizeObserver === 'undefined') return () => undefined;
		let frame = 0;
		const seen = new ResizeObserver(([entry]) => {
			if (!entry) return;
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(() => {
				this.width = entry.contentRect.width;
			});
		});
		seen.observe(main);
		return () => {
			cancelAnimationFrame(frame);
			seen.disconnect();
		};
	}
}
