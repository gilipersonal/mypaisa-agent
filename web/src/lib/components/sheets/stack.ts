/** Which sheets are out (MA-497): the one that stands, at most one over it, and never a third. A second one over the page
 * takes the first one's place at once and gives the focus back to what opened the first; while one is over it, the sheet
 * that stands steps back a little. */

/** A sheet over the page. */
export interface Up {
	/** Its box, to tell whether what opened the next one was inside it. */
	node: Pick<Element, 'contains'>;
	/** What opened it. */
	opener: HTMLElement | null;
	/** Another takes its place: it goes at once, and does not take the focus with it. */
	yield(): void;
}

export class Stack {
	#up: Up | undefined;
	readonly #standing = new Set<(back: number) => void>();

	/** A sheet comes over the page; true when it took another's place, so it does not rise again. */
	rise(up: Up): boolean {
		const was = this.#up;
		this.#up = up;
		if (!was || was === up) return false;
		if (was.node.contains(up.opener)) up.opener = was.opener;
		was.yield();
		return true;
	}

	/** It has gone. The standing sheet comes forward, unless another is in its place. */
	fall(up: Up): void {
		if (this.#up !== up) return;
		this.#up = undefined;
		this.back(up, 0);
	}

	/** How far over the page it is, 0 to 1. One that yielded has no say. */
	back(up: Up, by: number): void {
		if (this.#up && this.#up !== up) return;
		for (const settle of this.#standing) settle(by);
	}

	/** The sheet that stands is told how far to step back; returns the way to stop. */
	stand(settle: (back: number) => void): () => void {
		this.#standing.add(settle);
		return () => {
			this.#standing.delete(settle);
		};
	}
}

/** The one the app's sheets share. */
export const sheets = new Stack();
