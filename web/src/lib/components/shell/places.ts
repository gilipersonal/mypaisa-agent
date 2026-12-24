/** Where each page was left (MA-473): the page scrolls inside the shell's `#main`, which the router never moves, so a
 * page opens at its top and a list gone back to opens where it was left. A plain class, tested without a page. */

export type Address = Pick<URL, 'pathname' | 'search'>;

/** What an address shows, for its place on the screen: its page, and the run, change or file chosen on it. A filter, a
 * file opened over the page or a kind's list opened over it (`/assets/kind/<kind>`) is the same screen. */
export function screenOf(at: Address): string {
	const page = at.pathname.replace(/\/kind\/[^/]+$/, '');
	const query = new URLSearchParams(at.search);
	const chosen = ['run', 'row', 'file'].flatMap((k) => {
		const v = query.get(k);
		return v ? [`${k}=${v}`] : [];
	});
	return chosen.length > 0 ? `${page}?${chosen.join('&')}` : page;
}

/** The part of the app a screen is in: "assets", "audit", or "" for Home. */
const partOf = (screen: string) => screen.split(/[/?]/)[1] ?? '';

/** Where a screen was left: how far down, and what opened the next one, to put the focus back on. */
export interface Place<T> {
	top: number;
	opener?: T | undefined;
}

export class Places<T = unknown> {
	/** The screens from the first to the one shown. */
	#trail: string[] = [];
	readonly #left = new Map<string, Place<T>>();

	/** The screen is about to change: keeps where it was left. */
	leave(from: Address, place: Place<T>): void {
		this.#left.set(screenOf(from), place);
	}

	/** Where the screen arrived at opens: where it was left when it is gone back to, by the browser's Back or Forward or by
	 * a page's own way back; its top when it is new; undefined when the screen did not change, so nothing moves. */
	arrive(from: Address | undefined, to: Address, popped: boolean): Place<T> | undefined {
		const now = screenOf(to);
		const was = from ? screenOf(from) : undefined;
		if (was === now) return undefined;
		if (this.#trail.length === 0 && was !== undefined) this.#trail.push(was);
		const wayBack = this.#trail.at(-2) === now && was !== undefined && partOf(was) === partOf(now);
		if (!popped && !wayBack) {
			this.#trail.push(now);
			return { top: 0 };
		}
		const at = this.#trail.lastIndexOf(now);
		if (at >= 0) this.#trail.length = at + 1;
		else this.#trail.push(now);
		return this.#left.get(now) ?? { top: 0 };
	}
}
