/** The change between light and dark (MA-390, 2a "The light spreads from your tap", board Web v5 · Theme change 2a):
 * the new theme grows as a circle from the point that was tapped (the menu row, the sheet row, the palette row, or for
 * the keyboard the focused control's centre) to the window's far corner, in 520 ms, as one View Transition, so the
 * sidebar, the header and the tab bar change with the page and nothing re-renders.
 *
 * A change the system makes has no tap, so it cross-fades in 200 ms; so does a browser with no View Transitions.
 * Under Reduce Motion it cross-fades in 150 ms. In a cross-fade the text colours turn over in its middle fifth, so text
 * is never grey on grey for long (the board's t4). */

export const CIRCLE_MS = 520;
export const FADE_MS = 200;
export const STILL_MS = 150;
/** A tap counts as the cause of a change made this soon after it (the menu closes, then the choice is applied). */
export const TAP_FRESH_MS = 1500;
export const FADING = 'theme-fading';
/** On the root while the circle grows, so only the theme's View Transition loses the browser's own cross-fade. */
export const CIRCLE = 'theme-circle';

const SHEET = 'cubic-bezier(0.32, 0.72, 0, 1)';

export interface Point {
	x: number;
	y: number;
}

export interface ThemeEnv {
	root(): HTMLElement;
	reduced(): boolean;
	/** The browser's View Transition, if it has one. */
	transition: ((update: () => void) => { ready: Promise<void> }) | undefined;
	size(): { w: number; h: number };
	later(fn: () => void, ms: number): void;
}

/** The radius that reaches the window's farthest corner from `at`. */
export function reach(at: Point, size: { w: number; h: number }): number {
	return Math.hypot(Math.max(at.x, size.w - at.x), Math.max(at.y, size.h - at.y));
}

/** Changes the theme: `commit` makes the change (the classes on the root, the setting); this decides how it is seen. */
export function changeTheme(env: ThemeEnv, commit: () => void, at?: Point): void {
	const still = env.reduced();
	if (!at || still || !env.transition) {
		fade(env, commit, still ? STILL_MS : FADE_MS);
		return;
	}
	const root = env.root();
	const r = reach(at, env.size());
	root.classList.add(CIRCLE);
	env.later(() => {
		root.classList.remove(CIRCLE);
	}, CIRCLE_MS + 100);
	const vt = env.transition(commit);
	void vt.ready
		.then(() => {
			root.animate(
				{ clipPath: [circle(0, at), circle(r, at)] },
				{ duration: CIRCLE_MS, easing: SHEET, pseudoElement: '::view-transition-new(root)' }
			);
		})
		.catch(() => {
			// skipped (the tab was hidden, or another transition began): the change is made either way
		});
}

/** A clip-path circle of radius `r` at `at`, in px. */
export function circle(r: number, at: Point): string {
	return `circle(${String(r)}px at ${String(at.x)}px ${String(at.y)}px)`;
}

function fade(env: ThemeEnv, commit: () => void, ms: number): void {
	const root = env.root();
	root.style.setProperty('--tc-d', `${String(ms)}ms`);
	root.classList.add(FADING);
	commit();
	env.later(() => {
		root.classList.remove(FADING);
	}, ms + 50);
}

export function browserThemeEnv(): ThemeEnv {
	// not every browser has View Transitions, whatever the DOM types say
	const has = 'startViewTransition' in document && typeof document.startViewTransition === 'function';
	return {
		root: () => document.documentElement,
		reduced: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
		transition: has ? (u) => document.startViewTransition(u) : undefined,
		size: () => ({ w: window.innerWidth, h: window.innerHeight }),
		later: (fn, ms) => {
			setTimeout(fn, ms);
		}
	};
}

/** Where the last tap was, so a change made from a menu grows from the row that was chosen. A key press makes the
 * focused control's centre the point instead. */
export class Taps {
	#last: (Point & { t: number }) | undefined;
	#now: () => number;

	constructor(now: () => number = () => performance.now()) {
		this.#now = now;
	}

	tap(x: number, y: number): void {
		this.#last = { x, y, t: this.#now() };
	}

	key(): void {
		this.#last = undefined;
	}

	/** The point a change just made should grow from: the tap, while it is fresh, else the focused control's centre. */
	point(
		focused?: { getBoundingClientRect(): { left: number; top: number; width: number; height: number } } | null
	): Point | undefined {
		if (this.#last && this.#now() - this.#last.t <= TAP_FRESH_MS) return { x: this.#last.x, y: this.#last.y };
		if (!focused) return undefined;
		const r = focused.getBoundingClientRect();
		if (r.width === 0 && r.height === 0) return undefined;
		return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
	}

	/** Listens on the window for taps and keys; returns the stop. */
	watch(win: Pick<Window, 'addEventListener' | 'removeEventListener'>): () => void {
		const down = (e: PointerEvent) => {
			this.tap(e.clientX, e.clientY);
		};
		const key = () => {
			this.key();
		};
		win.addEventListener('pointerdown', down, true);
		win.addEventListener('keydown', key, true);
		return () => {
			win.removeEventListener('pointerdown', down, true);
			win.removeEventListener('keydown', key, true);
		};
	}
}
