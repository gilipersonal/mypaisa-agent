/** The curtain (MA-390, 1c, board Web v5 · Splash and loading 1c): the navy cover `app.html` paints before any script,
 * so a hard refresh, a sign-in and a sign-out never show a blank or half-drawn page. Its ring fills in three steps (the
 * shell, the session, the page's first figures), then it lifts and the page reveals in one cascade. It never waits
 * longer than `CAP_MS`: past that it lifts and the rest load in place, in their cards' shapes.
 *
 * MA-432 (option A, board Web v5 · Sign out and the curtain A, the owner's pick "A, as drawn", 17 Dec 2026): the mark leads
 * the curtain at sign-out and sign-in; the hard refresh keeps 1c's lift.
 * - Signing out (a2, `fall`): 200 ms after Sign out the navy rises from the foot of the window on --mo-spring-soft, with
 *   40 px of navy below it so the spring's overshoot never shows a gap; the mark lands in its ring, the ring drains once
 *   while the session ends, then (`done`) "Signed out safely" and its line come up. On the sign-in page it holds at
 *   least a second on those words, then fades, and the sign-in box rises.
 * - Signing in (a3, `arrive`): the navy fades over the door, the door's mark travels into the ring, the ring fills 35%,
 *   60% and full no faster than the board paces it, the mark bounces once with the welcome, and the curtain lifts away
 *   on the same spring, its content rising ahead, while the page's cards cascade in.
 * - Under Reduce Motion (a4) nothing travels, bounces or springs: the curtain cross-fades in and out in 150 ms, the ring
 *   jumps from step to step and every line cross-fades. The same holds apply, so the words can be read.
 * Nothing loops: every animation runs once.
 *
 * The element is `app.html`'s; this module only moves it, so a test passes its own element and clock. */

export type Step = 'shell' | 'session' | 'data';

/** How long the curtain waits for the first figures before it lifts anyway (t1, "4 s and What we owe still reading"). */
export const CAP_MS = 4000;
/** The least a launch is held, so the ring is seen to fill rather than flash (t0, "held at least 700 ms"). */
export const MIN_MS = 700;
/** A change of state under Reduce Motion, and every change of the status line: a 150 ms linear cross-fade. */
export const STILL_MS = 150;
/** The hard refresh's lift (1c, t0; MA-432 left it as it was): 560 ms on --mo-sheet. */
export const LAUNCH_LIFT_MS = 560;

// Signing out (a2). Times are from the press of Sign out, then from the start of the curtain's rise.
/** Sign out is pressed (260 ms) and the sheet starts to leave before the curtain rises. */
export const BEAT_MS = 200;
/** The curtain rises from the foot of the window, on --mo-spring-soft. */
export const FALL_MS = 640;
/** The mark lands in its ring (from 72% and 36 px low), from this long into the rise. */
export const LAND_AT = 320;
export const LAND_MS = 520;
/** "MyPaisa" comes up under it. */
export const NAME_AT = 440;
export const UP_MS = 340;
/** The ring drains once, on --mo-smooth, while the session ends and the figures are cleared. */
export const DRAIN_AT = 660;
export const DRAIN_MS = 720;
/** "Signed out safely" and its line rise 8 px and fade in (the line 70 ms after). */
export const DONE_LINE_AT = 70;
/** The least the curtain holds on "Signed out safely". */
export const DONE_HOLD_MS = 1000;
/** On the sign-in page the curtain fades, and the sign-in box rises. */
export const FADE_MS = 320;
export const BOX_MS = 380;

// Signing in (a3). Times are from the moment the sign-in has been answered.
/** The navy fades over the door while its box steps down 8 px. */
export const ARRIVE_MS = 260;
export const BOX_DOWN_MS = 200;
/** The door's mark travels into the ring, on --mo-travel. */
export const TRAVEL_MS = 620;
/** The ring's track and the words come in as the mark arrives. */
export const TRACK_AT = 480;
/** The ring fills 35%, 60%, full: each step no sooner than this, and a full ring takes RING_FULL_MS to close. */
export const RING_AT = { shell: 600, session: 1050, data: 1500 } as const;
export const RING_FULL_MS = 500;
/** When the ring closes the mark bounces once, to 110%, and the welcome is said. */
export const BOUNCE_MS = 460;
/** The welcome is read for this long before the curtain lifts (the bounce at 2.4 s, the lift at 3.0 s). */
export const WELCOME_HOLD_MS = 600;
/** The curtain lifts away on --mo-spring-soft, its content 56 px ahead of it. */
export const LIFT_MS = 640;
export const AHEAD_MS = 380;
/** The page's cards cascade from 100 ms into the lift, 45 ms apart, eight at most, 520 ms each (loading.css). */
export const CASCADE_MS = 100 + 7 * 45 + 520;

// Reduce Motion (a4): the ring jumps a step every STILL_STEP_MS, and the welcome is held STILL_HOLD_MS.
export const STILL_STEP_MS = 500;
export const STILL_HOLD_MS = 800;

/** While the curtain is down the page's reveal waits: `.mp-reveal` holds its cascade until this class goes. */
export const CURTAINED = 'mp-curtained';
/** While the curtain lifts after a sign-in, the page's cascade plays at a3's pace (loading.css). */
export const ARRIVING = 'mp-arriving';

/** The words of the steps after a sign-in (a3); the page's own reading line comes from the layout. */
export const OPENING = 'Opening MyPaisa';

/** The parts of the curtain (and of the door under it) that move on their own. */
export type Part =
	| 'in' // the curtain's content: the mark, the name, the words
	| 'mark' // the ring and the mark together
	| 'logo' // the mark alone, inside its ring
	| 'track' // the ring's track
	| 'fill' // the ring's fill
	| 'name' // "MyPaisa"
	| 'done' // "Signed out safely", with its tick
	| 'doneText' // its words
	| 'sub' // the line under it
	| 'doorBox'; // the sign-in box on the door

export interface CurtainEnv {
	el(): HTMLElement | null;
	line(): HTMLElement | null;
	part(name: Part): Element | null;
	root(): HTMLElement;
	reduced(): boolean;
	/** The value of a motion token (`mo-spring-soft`), or a plain easing where the browser has none or cannot run it. */
	ease(token: string): string;
	/** Where the door's mark sits, from the middle of the curtain's ring, and its size against the curtain's mark. */
	origin(): { x: number; y: number; scale: number } | null;
	now(): number;
	wait(ms: number): Promise<void>;
}

/** A motion token's value from the page's styles, when the browser can run it; else the next token, else a plain
 * curve. Web Animations take no `var()`, so the curtain reads the token by name. */
export function tokenEase(read: (name: string) => string, supports: (value: string) => boolean, token: string): string {
	for (const name of [token, 'mo-smooth']) {
		const value = read(`--${name}`).trim();
		if (value && supports(value)) return value;
	}
	return 'ease-out';
}

export function browserCurtainEnv(): CurtainEnv {
	const curtainEl = () => document.getElementById('mp-curtain');
	const parts: Record<Part, string> = {
		in: '.mpc-in',
		mark: '.mpc-mark',
		logo: '.mpc-logo',
		track: '.mpc-t',
		fill: '.mpc-f',
		name: '.mpc-name',
		done: '.mpc-ok',
		doneText: '#mp-curtain-done',
		sub: '#mp-curtain-sub',
		doorBox: '.door-box'
	};
	return {
		el: curtainEl,
		line: () => document.getElementById('mp-curtain-line'),
		part: (name) =>
			name === 'doorBox' ? document.querySelector(parts[name]) : (curtainEl()?.querySelector(parts[name]) ?? null),
		root: () => document.documentElement,
		reduced: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
		ease: (token) => {
			const style = getComputedStyle(document.documentElement);
			return tokenEase(
				(name) => style.getPropertyValue(name),
				(value) => CSS.supports('animation-timing-function', value),
				token
			);
		},
		origin: () => {
			const from = document.querySelector('.door-mark')?.getBoundingClientRect();
			const ring = curtainEl()?.querySelector('.mpc-mark')?.getBoundingClientRect();
			const logo = curtainEl()?.querySelector('.mpc-logo')?.getBoundingClientRect();
			if (!from?.width || !ring?.width || !logo?.width) return null;
			return {
				x: from.left + from.width / 2 - (ring.left + ring.width / 2),
				y: from.top + from.height / 2 - (ring.top + ring.height / 2),
				scale: from.width / logo.width
			};
		},
		now: () => performance.now(),
		wait: (ms) =>
			new Promise((done) => {
				setTimeout(done, ms);
			})
	};
}

/** What brought the curtain down: the painted launch, a sign-out (a2) or a sign-in (a3). */
type Mode = 'launch' | 'out' | 'in';

const RANK: Record<Step, number> = { shell: 0, session: 1, data: 2 };
const UP: Keyframe[] = [
	{ opacity: 0, transform: 'translateY(8px)' },
	{ opacity: 1, transform: 'none' }
];

export class Curtain {
	#env: CurtainEnv;
	#since: number;
	#down = true;
	#moving: Promise<void> = Promise.resolve();
	#mode: Mode = 'launch';
	/** When the current move started: the rise at sign-out, the answer at sign-in. */
	#t0 = 0;
	/** Sign-in: the ring's steps, paced; the last step shown (-1, empty); the welcome kept for the close. */
	#ring: Promise<void> = Promise.resolve();
	#shown = -1;
	#welcome = '';
	/** Sign-out: when "Signed out safely" was shown. */
	#doneAt: number | undefined;
	/** Animations held at their end until the curtain is hidden (the content gone ahead of the lift). */
	#held: Animation[] = [];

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

	/** Whether the curtain came down for a sign-in, and keeps its welcome for when the ring closes. */
	get arriving(): boolean {
		return this.#down && this.#mode === 'in';
	}

	/** The ring's step and, if given, its status line (a 150 ms cross-fade: a change of state, not movement). After a
	 * sign-in the steps are paced, so the ring is seen to fill. */
	step(step: Step, line?: string): void {
		const el = this.#env.el();
		if (!el) return;
		if (this.#mode === 'in') {
			void this.#pace(step, line);
			return;
		}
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

	/** Lifts the curtain, as what brought it down asks (a launch: the ring fills and the curtain rises away; a sign-out:
	 * it holds on its words, then fades over the sign-in page; a sign-in: the ring closes, the mark bounces with the
	 * welcome, and the curtain lifts away), and the page's reveal plays. Held at least `MIN_MS` from when it came down. */
	lift(): Promise<void> {
		this.#moving = this.#moving.then(async () => {
			const el = this.#env.el();
			if (!this.#down || !el) return;
			const reduced = this.#env.reduced();
			if (this.#mode === 'in') await this.#close(reduced);
			else if (this.#mode === 'launch') this.step('data');
			await this.#hold();
			if (!this.down) return;
			this.#env.root().classList.remove(CURTAINED);
			if (this.#mode === 'out') {
				if (!reduced)
					this.#animate('doorBox', UP, { duration: BOX_MS, easing: this.#env.ease('mo-smooth'), fill: 'backwards' });
				await this.#play(el, [{ opacity: 1 }, { opacity: 0 }], reduced ? STILL_MS : FADE_MS, 'linear');
			} else if (this.#mode === 'in') {
				if (reduced) await this.#play(el, [{ opacity: 1 }, { opacity: 0 }], STILL_MS, 'linear');
				else await this.#away(el);
			} else {
				await this.#play(
					el,
					reduced
						? [{ opacity: 1 }, { opacity: 0 }]
						: [{ transform: 'none' }, { transform: 'translateY(calc(-100% - 48px))' }],
					reduced ? STILL_MS : LAUNCH_LIFT_MS,
					reduced ? 'linear' : this.#env.ease('mo-sheet')
				);
			}
			this.#reset(el);
		});
		return this.#moving;
	}

	/** Brings the curtain down for a sign-out (a2) with its line ("Signing out…", read aloud; the curtain itself shows
	 * the mark, then "Signed out safely" from `done`); resolves when it covers the window, so what changes under it is
	 * never seen. The mark's landing and the ring's drain play on while the session ends. `step` is the ring's step once
	 * the curtain lifts by other means. */
	fall(line: string, step: Step = 'shell'): Promise<void> {
		this.#moving = this.#moving.then(async () => {
			const el = this.#env.el();
			if (!el) return;
			this.say(line);
			el.dataset.step = step;
			if (this.#down) return;
			const reduced = this.#env.reduced();
			this.#mode = 'out';
			el.dataset.mode = 'out';
			if (!reduced) await this.#env.wait(BEAT_MS);
			this.#cover(el);
			if (reduced) {
				await this.#play(el, [{ opacity: 0 }, { opacity: 1 }], STILL_MS, 'linear');
				return;
			}
			const smooth = this.#env.ease('mo-smooth');
			const spring = this.#env.ease('mo-spring-soft');
			this.#animate(
				'mark',
				[
					{ opacity: 0, transform: 'translateY(36px) scale(0.72)' },
					{ opacity: 1, transform: 'none' }
				],
				{
					duration: LAND_MS,
					delay: LAND_AT,
					easing: spring,
					fill: 'backwards'
				}
			);
			this.#animate('name', UP, { duration: UP_MS, delay: NAME_AT, easing: smooth, fill: 'backwards' });
			this.#animate('fill', [{ strokeDashoffset: 0 }, { strokeDashoffset: 100 }], {
				duration: DRAIN_MS,
				delay: DRAIN_AT,
				easing: smooth,
				fill: 'backwards'
			});
			await this.#play(el, [{ transform: 'translateY(calc(100% + 8px))' }, { transform: 'none' }], FALL_MS, spring);
		});
		return this.#moving;
	}

	/** The end of a sign-out that reached the api (a2): once the ring has drained, `line` ("Signed out safely") with its
	 * tick, and `sub` under it, rise and fade in. Never called when the api could not be reached (signout.ts). */
	done(line: string, sub: string): Promise<void> {
		this.#moving = this.#moving.then(async () => {
			const el = this.#env.el();
			if (!el || !this.#down) return;
			const reduced = this.#env.reduced();
			if (!reduced && this.#mode === 'out') {
				const left = this.#t0 + DRAIN_AT + DRAIN_MS - this.#env.now();
				if (left > 0) await this.#env.wait(left);
			}
			const text = this.#env.part('doneText');
			const under = this.#env.part('sub');
			if (text) text.textContent = line;
			if (under) under.textContent = sub;
			this.#env.part('done')?.removeAttribute('hidden');
			under?.removeAttribute('hidden');
			this.#doneAt = this.#env.now();
			if (reduced) return;
			const smooth = this.#env.ease('mo-smooth');
			this.#animate('done', UP, { duration: UP_MS, easing: smooth, fill: 'backwards' });
			this.#animate('sub', UP, { duration: UP_MS, delay: DONE_LINE_AT, easing: smooth, fill: 'backwards' });
		});
		return this.#moving;
	}

	/** Brings the curtain down for a sign-in (a3), keeping `welcome` ("Welcome back, Akash") for when the ring closes;
	 * resolves when the navy covers the door. The mark travels from the door's mark into the ring as the page loads. */
	arrive(welcome: string): Promise<void> {
		this.#moving = this.#moving.then(async () => {
			const el = this.#env.el();
			if (!el) return;
			this.#welcome = welcome;
			if (this.#down) {
				this.#mode = 'in';
				return;
			}
			const reduced = this.#env.reduced();
			this.#mode = 'in';
			el.dataset.mode = 'in';
			el.dataset.step = 'shell';
			this.#shown = -1;
			if (!reduced) el.dataset.ring = 'empty';
			this.#cover(el);
			this.#ring = Promise.resolve();
			this.say(OPENING);
			void this.#pace('shell');
			if (reduced) {
				await this.#play(el, [{ opacity: 0 }, { opacity: 1 }], STILL_MS, 'linear');
				return;
			}
			const smooth = this.#env.ease('mo-smooth');
			this.#animate(
				'doorBox',
				[
					{ opacity: 1, transform: 'none' },
					{ opacity: 0, transform: 'translateY(8px)' }
				],
				{ duration: BOX_DOWN_MS, easing: smooth, fill: 'forwards' }
			);
			const from = this.#env.origin();
			if (from)
				this.#animate(
					'mark',
					[
						{ transform: `translate(${String(from.x)}px, ${String(from.y)}px) scale(${String(from.scale)})` },
						{ transform: 'none' }
					],
					{ duration: TRAVEL_MS, easing: this.#env.ease('mo-travel'), fill: 'backwards' }
				);
			else
				this.#animate(
					'mark',
					[
						{ opacity: 0, transform: 'translateY(36px) scale(0.72)' },
						{ opacity: 1, transform: 'none' }
					],
					{
						duration: LAND_MS,
						easing: this.#env.ease('mo-spring-soft'),
						fill: 'backwards'
					}
				);
			this.#animate('track', [{ opacity: 0 }, { opacity: 1 }], {
				duration: STILL_MS,
				delay: TRACK_AT,
				easing: 'linear',
				fill: 'backwards'
			});
			this.#animate('name', UP, { duration: UP_MS, delay: TRACK_AT, easing: smooth, fill: 'backwards' });
			const out = this.#env.line();
			if (typeof out?.animate === 'function')
				out.animate(UP, { duration: UP_MS, delay: TRACK_AT, easing: smooth, fill: 'backwards' });
			await this.#play(el, [{ opacity: 0 }, { opacity: 1 }], ARRIVE_MS, 'linear');
		});
		return this.#moving;
	}

	/** The curtain comes down: shown, busy, and the page's reveal held. */
	#cover(el: HTMLElement): void {
		el.hidden = false;
		el.setAttribute('aria-busy', 'true');
		this.#env.root().classList.add(CURTAINED);
		this.#down = true;
		this.#since = this.#env.now();
		this.#t0 = this.#since;
		this.#doneAt = undefined;
	}

	/** A sign-in's ring takes its next step no sooner than the board paces it (a3; a4 under Reduce Motion), and never
	 * steps back. The line changes with the step. */
	#pace(step: Step, line?: string): Promise<void> {
		this.#ring = this.#ring.then(async () => {
			const el = this.#env.el();
			if (!el || RANK[step] <= this.#shown) {
				if (line !== undefined && el) this.say(line);
				return;
			}
			const reduced = this.#env.reduced();
			const due = this.#t0 + (reduced ? RANK[step] * STILL_STEP_MS : RING_AT[step]);
			const left = due - this.#env.now();
			if (left > 0) await this.#env.wait(left);
			delete el.dataset.ring;
			el.dataset.step = step;
			this.#shown = RANK[step];
			if (line !== undefined) this.say(line);
		});
		return this.#ring;
	}

	/** A sign-in's close: the ring fills, then the mark bounces once with the welcome, held long enough to read. */
	async #close(reduced: boolean): Promise<void> {
		await this.#pace('data');
		if (!reduced) await this.#env.wait(RING_FULL_MS);
		this.say(this.#welcome);
		if (!reduced) {
			this.#animate(
				'logo',
				[
					{ transform: 'none', easing: this.#env.ease('mo-snappy') },
					{ transform: 'scale(1.1)', offset: 0.35, easing: this.#env.ease('mo-bouncy') },
					{ transform: 'none' }
				],
				{ duration: BOUNCE_MS }
			);
		}
		await this.#env.wait(reduced ? STILL_HOLD_MS : WELCOME_HOLD_MS);
	}

	/** Holds the curtain until its words have been read: `DONE_HOLD_MS` on "Signed out safely", else `MIN_MS`. */
	async #hold(): Promise<void> {
		const [from, least] = this.#doneAt === undefined ? [this.#since, MIN_MS] : [this.#doneAt, DONE_HOLD_MS];
		const held = this.#env.now() - from;
		if (held < least) await this.#env.wait(least - held);
	}

	/** A sign-in's lift (a3): the content rises 56 px ahead and the curtain lifts away on the spring, while the page's
	 * cards cascade in at a3's pace. */
	async #away(el: HTMLElement): Promise<void> {
		const root = this.#env.root();
		root.classList.add(ARRIVING);
		this.#animate(
			'in',
			[
				{ opacity: 1, transform: 'none' },
				{ opacity: 0, transform: 'translateY(-56px)' }
			],
			{ duration: AHEAD_MS, easing: this.#env.ease('mo-smooth'), fill: 'forwards' },
			true
		);
		await this.#play(
			el,
			[{ transform: 'none' }, { transform: 'translateY(calc(-100% - 48px))' }],
			LIFT_MS,
			this.#env.ease('mo-spring-soft')
		);
		void this.#env.wait(CASCADE_MS - LIFT_MS).then(() => {
			root.classList.remove(ARRIVING);
		});
	}

	/** Hidden again, as app.html would leave it after a launch: no mode, the welcome and "Signed out safely" gone. */
	#reset(el: HTMLElement): void {
		el.hidden = true;
		el.removeAttribute('aria-busy');
		delete el.dataset.mode;
		delete el.dataset.ring;
		this.#env.part('done')?.setAttribute('hidden', '');
		this.#env.part('sub')?.setAttribute('hidden', '');
		for (const run of this.#held.splice(0)) run.cancel();
		this.#mode = 'launch';
		this.#welcome = '';
		this.#doneAt = undefined;
		this.#down = false;
	}

	#animate(name: Part, frames: Keyframe[], options: KeyframeAnimationOptions, hold = false): void {
		const part = this.#env.part(name);
		if (typeof part?.animate !== 'function') return;
		try {
			const run = part.animate(frames, options);
			if (hold) this.#held.push(run);
		} catch {
			// an easing the browser cannot run: the part rests where its styles put it
		}
	}

	async #play(el: HTMLElement, frames: Keyframe[], ms: number, easing: string): Promise<void> {
		if (typeof el.animate !== 'function') return;
		let run: Animation;
		try {
			run = el.animate(frames, { duration: ms, easing, fill: 'none' });
		} catch {
			return;
		}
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
