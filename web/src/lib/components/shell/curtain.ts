/** The curtain (MA-390, 1c, board Web v5 · Splash and loading 1c): the navy cover `app.html` paints before any script,
 * so a hard refresh, a sign-in and a sign-out never show a blank or half-drawn page. Its ring fills in three steps (the
 * shell, the session, the page's first figures), then it lifts in 560 ms and the page reveals in one cascade. It never
 * waits longer than `CAP_MS`: past that it lifts and the rest load in place, in their cards' shapes.
 *
 * Under Reduce Motion nothing travels: the ring jumps from step to step and the curtain cross-fades in and out in
 * 150 ms. The element is `app.html`'s; this module only moves it, so a test passes its own element and clock. */

export type Step = 'shell' | 'session' | 'data';

/** How long the curtain waits for the first figures before it lifts anyway (t1, "4 s and What we owe still reading"). */
export const CAP_MS = 4000;
/** The least a launch is held, so the ring is seen to fill rather than flash (t0, "held at least 700 ms"). */
export const MIN_MS = 700;
export const LIFT_MS = 560;
export const FALL_MS = 440;
export const STILL_MS = 150;

/** While the curtain is down the page's reveal waits: `.mp-reveal` holds its cascade until this class goes. */
export const CURTAINED = 'mp-curtained';

const SHEET = 'cubic-bezier(0.32, 0.72, 0, 1)';

export interface CurtainEnv {
	el(): HTMLElement | null;
	line(): HTMLElement | null;
	root(): HTMLElement;
	reduced(): boolean;
	now(): number;
	wait(ms: number): Promise<void>;
}

export function browserCurtainEnv(): CurtainEnv {
	return {
		el: () => document.getElementById('mp-curtain'),
		line: () => document.getElementById('mp-curtain-line'),
		root: () => document.documentElement,
		reduced: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
		now: () => performance.now(),
		wait: (ms) =>
			new Promise((done) => {
				setTimeout(done, ms);
			})
	};
}

export class Curtain {
	#env: CurtainEnv;
	#since: number;
	#down = true;
	#moving: Promise<void> = Promise.resolve();

	constructor(env: CurtainEnv) {
		this.#env = env;
		this.#since = env.now();
		// app.html paints it down; the page under it holds its reveal until it lifts.
		if (env.el() && !env.el()?.hidden) env.root().classList.add(CURTAINED);
		else this.#down = false;
	}

	/** Whether the curtain covers the page. */
	get down(): boolean {
		return this.#down;
	}

	/** The ring's step and, if given, its status line (a 150 ms cross-fade: a change of state, not movement). */
	step(step: Step, line?: string): void {
		const el = this.#env.el();
		if (!el) return;
		el.dataset.step = step;
		if (line !== undefined) this.say(line);
	}

	say(line: string): void {
		const out = this.#env.line();
		if (!out || out.textContent === line) return;
		out.textContent = line;
		try {
			out.animate([{ opacity: 0 }, { opacity: 1 }], { duration: STILL_MS, easing: 'linear' });
		} catch {
			// no Web Animations (a test's document): the words change at once
		}
	}

	/** Lifts the curtain: the ring is full, then it rises away (or cross-fades under Reduce Motion), and the page's
	 * reveal plays. A launch is held at least `MIN_MS` from when the curtain came down. */
	lift(): Promise<void> {
		this.#moving = this.#moving.then(async () => {
			const el = this.#env.el();
			if (!this.#down || !el) return;
			this.step('data');
			const held = this.#env.now() - this.#since;
			if (held < MIN_MS) await this.#env.wait(MIN_MS - held);
			if (!this.down) return;
			const reduced = this.#env.reduced();
			const ms = reduced ? STILL_MS : LIFT_MS;
			const frames = reduced
				? [{ opacity: 1 }, { opacity: 0 }]
				: [{ transform: 'none' }, { transform: 'translateY(calc(-100% - 48px))' }];
			this.#env.root().classList.remove(CURTAINED);
			await this.#play(el, frames, ms);
			el.hidden = true;
			el.removeAttribute('aria-busy');
			this.#down = false;
		});
		return this.#moving;
	}

	/** Brings the curtain down over the page with a line ("Welcome back, Akash", "Signed out safely"); resolves when
	 * it covers the window, so what changes under it is never seen. `step` sets where the ring starts. */
	fall(line: string, step: Step = 'shell'): Promise<void> {
		this.#moving = this.#moving.then(async () => {
			const el = this.#env.el();
			if (!el) return;
			this.say(line);
			el.dataset.step = step;
			if (this.#down) return;
			el.hidden = false;
			el.setAttribute('aria-busy', 'true');
			this.#env.root().classList.add(CURTAINED);
			this.#down = true;
			this.#since = this.#env.now();
			const reduced = this.#env.reduced();
			await this.#play(
				el,
				reduced
					? [{ opacity: 0 }, { opacity: 1 }]
					: [{ transform: 'translateY(calc(-100% - 48px))' }, { transform: 'none' }],
				reduced ? STILL_MS : FALL_MS
			);
		});
		return this.#moving;
	}

	async #play(el: HTMLElement, frames: Keyframe[], ms: number): Promise<void> {
		if (typeof el.animate !== 'function') return;
		const run = el.animate(frames, { duration: ms, easing: SHEET, fill: 'none' });
		try {
			await run.finished;
		} catch {
			// cancelled: the end state is set by the caller either way
		}
	}
}

let shared: Curtain | undefined;

/** The page's one curtain, made the first time it is asked for. */
export function curtain(): Curtain {
	shared ??= new Curtain(browserCurtainEnv());
	return shared;
}

/** Waits until no query is fetching (the page's first figures are in), or `cap` ms, whichever is first. Starts after a
 * frame, so the page's queries have been created; a query that is already settled resolves at once. */
export function settled(
	cache: { isFetching(): number; getQueryCache(): { subscribe(fn: () => void): () => void } },
	cap: number,
	frame: () => Promise<void> = () =>
		new Promise((done) => {
			requestAnimationFrame(() => {
				done();
			});
		})
): Promise<void> {
	return frame().then(
		() =>
			new Promise<void>((done) => {
				let stop = (): void => undefined;
				const timer = setTimeout(finish, cap);
				function finish(): void {
					clearTimeout(timer);
					stop();
					done();
				}
				const check = (): void => {
					if (cache.isFetching() === 0) finish();
				};
				stop = cache.getQueryCache().subscribe(() => {
					queueMicrotask(check);
				});
				check();
			})
	);
}
