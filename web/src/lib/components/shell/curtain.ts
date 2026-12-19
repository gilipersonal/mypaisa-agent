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
 *
 * MA-435 (the owner's picks of 17 Dec 2026: 2a, board Web v5 · Splash in motion 2a; 1c, board Web v5 · Signing in with
 * Google 1c):
 * - The hard refresh (2a): app.html draws the mark itself while the ring fills (CSS, before any script). A fast load is
 *   held until the drawing is done, played 1.4 times faster; the ring closes in 240 ms; then the navy gathers into the
 *   page's navy hero card (a clip-path) while the mark flies to the sidebar's mark (or, with no sidebar, settles away),
 *   and the cards cascade in around them. A page with no navy hero lifts as before. The 4 s cap counts from the first
 *   paint, and at the cap the curtain lifts without closing the ring. A sign-in's lift (a3) gathers the same way.
 * - Google's sign-in (1c, `google`): at the press the curtain comes over at once, the mark travels into its ring with
 *   Google's G beside it, and the mark's coral dot runs a quarter round the ring and along a dotted line to the G
 *   (`away`); the browser leaves for Google without waiting for it. Back from Google, app.html paints the same picture
 *   (static/curtain.js marks /auth/google), the dot coming most of the way home while MyPaisa checks; past 4 s it
 *   breathes once every 2.4 s and the words say so once. The answer brings it home, the G steps away, the mark slides to
 *   the middle and a3 carries on (`arrive`). A refusal, a cancel at Google, a nonce that fails and the Back button stop
 *   the hand-off and fade the curtain onto the page under it (`release`).
 * - Nothing holds the hand-off for ever (MA-435's security read, F2, F3): back from Google it is released 35 s after the
 *   first paint whatever the page has heard, onto the page as it then stands; at the press it is released, with the page
 *   put back as it was, when the browser did not leave (shown again after it was hidden, or still shown 15 s after it was
 *   sent, with no `pagehide`), or 35 s after the press. The painted words say only that MyPaisa is checking Google's
 *   answer; "Google has said yes" waits for the page to take a token whose `state` was this tab's (`accepted`). While
 *   the hand-off covers it, the page under the curtain is inert, so neither a screen reader nor the keyboard reaches it.
 * - A put-back (a nonce that fails, the stay watch, the Back button, the cap) brings the sign-in box back as the curtain
 *   fades, never after it (R1-f2). The curtain, a live region, is never itself busy: `aria-busy` goes on the page under
 *   it, so its words are read as they change (R1-f5). While it is down the browser's bar takes its navy (R1-f6).
 * Nothing loops past the wait it marks.
 *
 * The element is `app.html`'s; this module only moves it, so a test passes its own element and clock. */

export type Step = 'shell' | 'session' | 'data';

/** How long the curtain waits for the first figures before it lifts anyway (t1, "4 s and What we owe still reading"),
 * counted from the first paint on a hard refresh (MA-435). */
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
/** When the rise covers the window, from its start: --mo-spring-soft first reaches 1 between its 45% (0.9966) and
 * 47.5% (1.0060) stops, at about 45.9% of FALL_MS, so 294 ms; the browser's bar turns navy then (R3-f2). The test reads
 * the token's stops from motion.css and holds this to them. */
export const COVERED_AT = 294;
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

// The hard refresh (MA-435 2a). Times are from the first paint, then from the lift.
/** The painted drawing ends at 1.02 s; a fast load plays what is left of it this much faster. */
export const DRAWN_MS = 1020;
export const FAST_RATE = 1.4;
/** Once the figures are in, the ring closes in 240 ms. */
export const RING_CLOSE_MS = 240;
/** A slow page: after the session the ring creeps from 60% towards 83% on one slow curve, the only thing moving. */
export const CREEP_AT = 300;
export const CREEP_MS = 3000;
export const CREEP_TO = 17;
/** The lift: the navy gathers into the hero card and the mark flies to the sidebar's mark, on --mo-travel. */
export const GATHER_MS = 620;
/** The name and the line go up and out, the ring fades, the orbit fades. */
export const WORDS_OUT_MS = 200;
export const RING_OUT_MS = 150;
export const ORBIT_OUT_MS = 260;
/** The mark lands on the sidebar's at 560 ms, which then fades in over 120 ms; with no sidebar it settles away. */
export const LANDED_AT = 560;
export const BRAND_IN_MS = 120;
export const SETTLE_MS = 260;
/** The navy, gathered, fades away from 600 ms in 160 ms; the cards' cascade is done by 955 ms (loading.css). */
export const GATHER_FADE_AT = 600;
export const GATHER_FADE_MS = 160;
export const GATHER_CASCADE_MS = 120 + 7 * 45 + 520;

// Google's sign-in (MA-435 1c). At the press, from the moment the curtain comes over; back, from the first paint.
/** The press is seen (the button's tap) before the curtain comes over. */
export const PRESS_AT = 60;
/** "Going to Google" and the name rise, the line under them, then Google's G and the dotted line come in. */
export const WORDS_AT = 300;
export const SUB_AT = 370;
export const PAIR_AT = 380;
export const PAIR_MS = 200;
/** The dot leaves: a quarter round its ring, then along the line to the G, 900 ms in all. */
export const GO_AT = 560;
export const GO_MS = 900;
/** Back from Google: "Checking with MyPaisa" from 0.7 s; past 4 s the wait is slow and says so once. */
export const BACK_WORDS_AT = 700;
export const SLOW_AT = 4000;
/** The answer: the dot runs home (420 ms), the G and the line step away (200 ms), the mark slides to the middle
 * (420 ms), and a3's ring starts filling 120 ms after the dot is home. */
export const HOME_MS = 420;
export const PAIR_OUT_MS = 200;
export const CENTER_MS = 420;
export const HAND_RING_AT = 120;
/** A refusal or a cancel: the hand-off stops in 150 ms, then the curtain fades (FADE_MS) from 240 ms. */
export const STOP_MS = 150;
export const RELEASE_AT = 240;
/** The hand-off is never left over a page (F2): back from Google it is released this long after the first paint, past
 * the api's own limit (API Gateway answers within 29 s); at the press, this long after it. */
export const HAND_CAP_MS = 35_000;
/** At the press: the browser is still on the page this long after it was sent to Google, with no `pagehide`, so the
 * navigation was stopped; the page is put back as it was and the curtain released (F2).
 *
 * The trade-off (R1-f3): the old document stays shown until Google's first bytes arrive, so a slow mobile connection
 * looks the same as a stopped navigation. 5 s put the page back under a member whose Google page was still on its way,
 * and Google's page then replaced it. 15 s covers a slow connection's first response; a member who pressed Stop (or Esc)
 * waits up to 15 s on the curtain instead, still well inside the 35 s cap. Shown again after being hidden still puts the
 * page back at once. */
export const STAYED_MS = 15_000;

/** While the curtain is down the page's reveal waits: `.mp-reveal` holds its cascade until this class goes. */
export const CURTAINED = 'mp-curtained';
/** While the curtain lifts after a sign-in, the page's cascade plays at a3's pace (loading.css). */
export const ARRIVING = 'mp-arriving';
/** While the navy gathers into the hero, the cards cascade from 120 ms and the hero fades in under it (loading.css). */
export const GATHERING = 'mp-gather';
/** While the curtain hands the member to Google and back, app.html draws the hand-off (static/curtain.js sets it). */
export const HANDING = 'mp-g';
/** Google's way back: the page app.html paints the hand-off on. */
export const GOOGLE_RETURN_PATH = '/auth/google';

/** The words of the steps after a sign-in (a3); the page's own reading line comes from the layout. */
export const OPENING = 'Opening MyPaisa';
/** The hand-off's words (1c). */
export const GOING = 'Going to Google';
export const GOING_SUB = 'Google asks for your password on its own page. MyPaisa never sees it.';
export const BACK = 'Back from Google';
/** The line app.html paints on the way back, before anything is checked: true of a cancel and a forged return too (F3). */
export const BACK_SUB = 'MyPaisa is checking Google’s answer.';
export const CHECKING = 'Checking with MyPaisa';
/** Said from 0.7 s only once the page has taken a token whose `state` was this tab's (`accepted`). */
export const CHECKING_SUB = 'Google has said yes. MyPaisa is checking its answer.';
export const STILL_CHECKING = 'Still checking with MyPaisa';
export const SLOW_SUB = 'Taking longer than usual. Google has said yes; MyPaisa carries on by itself.';
/** The slow line where no token has been taken yet. */
export const SLOW_UNSURE_SUB = 'Taking longer than usual. MyPaisa carries on by itself.';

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
	| 'doorBox' // the sign-in box on the door
	| 'ring' // the ring, its track and fill together
	| 'orbit' // the mark's orbit
	| 'row' // the mark with the hand-off beside it (1c)
	| 'pair' // the dotted line and Google's G (1c)
	| 'handDot' // the coral dot that travels to Google and back (1c)
	| 'logoDot' // the mark's own coral dot
	| 'brand' // the sidebar's mark and name, where the mark lands (2a)
	| 'navy'; // the curtain's navy, its own layer, which gathers into the hero (2a)

/** Where the lift gathers to (2a): the navy's clip-path onto the page's hero card, and how the mark travels to the
 * sidebar's mark (none where there is no sidebar). */
export interface Gather {
	clip: string;
	to: { x: number; y: number; scale: number } | null;
}

export interface CurtainEnv {
	el(): HTMLElement | null;
	line(): HTMLElement | null;
	part(name: Part): Element | null;
	/** The page under the curtain (app.html's element after it), made inert while the hand-off covers it. */
	page(): Element | null;
	/** The element that has the keyboard's focus (`document.activeElement`): the button pressed, at the press (MA-436). */
	focused(): Element | null;
	root(): HTMLElement;
	reduced(): boolean;
	/** The value of a motion token (`mo-spring-soft`), or a plain easing where the browser has none or cannot run it. */
	ease(token: string): string;
	/** Where the door's mark sits, from the middle of the curtain's ring, and its size against the curtain's mark. */
	origin(): { x: number; y: number; scale: number } | null;
	/** Whether app.html painted the hand-off: Google's way back (1c). */
	handing(): boolean;
	/** When the curtain was first painted, on `now()`'s clock (static/curtain.js marks it). */
	paintedAt(): number;
	/** The painted drawing played `rate` times faster; resolves when it is done (2a, a fast load). */
	drawn(rate: number): Promise<void>;
	/** The page's navy hero card and the sidebar's mark, measured now; null where the page has no hero in view. */
	gather(): Gather | null;
	/** A part's transform as it stands now, mid-animation included. */
	transformOf(name: Part): string | null;
	now(): number;
	wait(ms: number): Promise<void>;
	/** Runs `fn` after `ms` unless what it returns is called first. */
	later(fn: () => void, ms: number): () => void;
	/** Calls `back` if the browser, sent to Google's page, did not leave (`watchStay`); returns what stops watching. */
	stayed(back: () => void, ms: number): () => void;
	/** The browser's bar (`theme-color`): the curtain's navy while it is down, the page's own once it lifts (R1-f6). */
	theme(down: boolean): void;
}

/** `el` when it can take the focus back (MA-436), else undefined: the body and a missing element cannot. */
function focusable(el: Element | null): HTMLElement | undefined {
	if (!el || el === el.ownerDocument.body) return undefined;
	return typeof (el as HTMLElement).focus === 'function' ? (el as HTMLElement) : undefined;
}

/** A timer that can be stopped. */
export function timer(fn: () => void, ms: number): () => void {
	const t = setTimeout(fn, ms);
	return () => {
		clearTimeout(t);
	};
}

/** What `watchStay` needs of the window and the document. */
type Events = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;

/** The browser was sent to Google's page (F2): calls `back` once if it did not leave, that is, if the page is shown again
 * after it was hidden (Google's page opened elsewhere, a standalone app's sheet, and was closed), or is still shown `ms`
 * on with no `pagehide` (the navigation was stopped: Stop, Esc). A `pagehide` means the browser left: nothing more is
 * watched, and a page restored by the Back button is the page's own (`pageshow`). Returns what stops watching. */
export function watchStay(
	win: Events,
	doc: Events & { readonly visibilityState: DocumentVisibilityState },
	later: (fn: () => void, ms: number) => () => void,
	back: () => void,
	ms: number
): () => void {
	let hidden = doc.visibilityState === 'hidden';
	let cancel = hidden ? () => undefined : later(fire, ms);
	function stop(): void {
		cancel();
		win.removeEventListener('pagehide', stop);
		doc.removeEventListener('visibilitychange', seen);
	}
	function fire(): void {
		stop();
		back();
	}
	function seen(): void {
		if (doc.visibilityState === 'hidden') {
			hidden = true;
			cancel();
			cancel = () => undefined;
		} else if (hidden) fire();
	}
	win.addEventListener('pagehide', stop);
	doc.addEventListener('visibilitychange', seen);
	return stop;
}

/** The browser's bar (R1-f6): each of app.html's theme-color tags, light and dark, carries both of its values; it takes
 * `data-curtain` while the curtain is down and `data-page` once it lifts. A tag with no such value is left as it is. */
export function swapTheme(metas: Iterable<Pick<HTMLMetaElement, 'dataset' | 'content'>>, down: boolean): void {
	for (const meta of metas) {
		const value = down ? meta.dataset.curtain : meta.dataset.page;
		if (value) meta.content = value;
	}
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
		doorBox: '.door-box',
		ring: '.mpc-ring',
		orbit: '.mpc-orb',
		row: '.mpc-ho',
		pair: '.mpc-pair',
		handDot: '.mpc-gd',
		logoDot: '.mpc-dot',
		brand: '.mp-shell-side .brand',
		navy: '.mpc-bg'
	};
	const outside: readonly Part[] = ['doorBox', 'brand'];
	const part = (name: Part): Element | null =>
		outside.includes(name) ? document.querySelector(parts[name]) : (curtainEl()?.querySelector(parts[name]) ?? null);
	return {
		el: curtainEl,
		line: () => document.getElementById('mp-curtain-line'),
		part,
		page: () => curtainEl()?.nextElementSibling ?? null,
		focused: () => document.activeElement,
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
		handing: () =>
			document.documentElement.classList.contains(HANDING) || window.location.pathname === GOOGLE_RETURN_PATH,
		paintedAt: () => {
			try {
				return performance.getEntriesByName('mp-paint')[0]?.startTime ?? 0;
			} catch {
				return 0;
			}
		},
		drawn: async (rate) => {
			const el = curtainEl();
			if (typeof el?.getAnimations !== 'function') return;
			const runs = el
				.getAnimations({ subtree: true })
				.filter((run) => 'animationName' in run && run.playState !== 'finished');
			for (const run of runs) run.updatePlaybackRate(rate);
			await Promise.all(runs.map((run) => run.finished.catch(() => undefined)));
		},
		gather: () => measureGather(curtainEl(), document, window.innerHeight),
		transformOf: (name) => {
			const p = part(name);
			return p ? getComputedStyle(p).transform : null;
		},
		now: () => performance.now(),
		wait: (ms) =>
			new Promise((done) => {
				setTimeout(done, ms);
			}),
		later: timer,
		stayed: (back, ms) => watchStay(window, document, timer, back, ms),
		theme: (down) => {
			swapTheme(document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'), down);
		}
	};
}

const px = (n: number) => `${String(Math.round(n))}px`;

/** Where the navy gathers to and the mark flies to (2a), as the board measures them: the clip-path that leaves the
 * curtain's own box only over the page's first navy hero card in view, with its corner; and from the middle of the
 * curtain's ring to the sidebar coin's own centre, scaled coin to coin (the curtain's coin has r 14.6 of 48, the
 * sidebar's compact coin r 19.5). */
export function measureGather(
	cur: Element | null,
	doc: Pick<Document, 'querySelectorAll' | 'querySelector'>,
	height: number,
	corner: (hero: Element) => string = (hero) => getComputedStyle(hero).borderTopLeftRadius
): Gather | null {
	if (!cur) return null;
	const hero = [...doc.querySelectorAll('#main .mp-hero')].find((h) => {
		const r = h.getBoundingClientRect();
		return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < height;
	});
	if (!hero) return null;
	const box = cur.getBoundingClientRect();
	const r = hero.getBoundingClientRect();
	const round = corner(hero) || '0px';
	const clip = `inset(${px(r.top - box.top)} ${px(box.right - r.right)} ${px(box.bottom - r.bottom)} ${px(r.left - box.left)} round ${round})`;
	const mark = cur.querySelector('.mpc-mark')?.getBoundingClientRect();
	const logo = cur.querySelector('.mpc-logo')?.getBoundingClientRect();
	const side = doc.querySelector('.mp-shell-side .brand .mpm')?.getBoundingClientRect();
	const to =
		mark?.width && logo?.width && side?.width
			? {
					x: side.left + (side.width * 23) / 48 - (mark.left + mark.width / 2),
					y: side.top + (side.height * 25) / 48 - (mark.top + mark.height / 2),
					scale: (side.width * 19.5) / (logo.width * 14.6)
				}
			: null;
	return { clip, to };
}

/** What brought the curtain down: the painted launch, a sign-out (a2), a sign-in (a3) or Google's hand-off (1c). */
type Mode = 'launch' | 'out' | 'in' | 'google';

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
	/** When the current move started: the rise at sign-out, the answer at sign-in, the first paint back from Google. */
	#t0 = 0;
	/** Sign-in: the ring's steps, paced; the last step shown (-1, empty); the welcome kept for the close. */
	#ring: Promise<void> = Promise.resolve();
	#shown = -1;
	#welcome = '';
	/** Sign-out: when "Signed out safely" was shown. */
	#doneAt: number | undefined;
	/** Animations held at their end until the curtain is hidden (the content gone ahead of the lift). */
	#held: Animation[] = [];
	/** A slow hard refresh: the ring's creep towards 83% (2a). */
	#creep: Animation | undefined;
	/** Which cover a timer belongs to: a timer of an earlier cover does nothing. */
	#run = 0;
	/** The hand-off's watches (F2): its cap, and at the press whether the browser left; each stops on a release. */
	#watches: (() => void)[] = [];
	/** At the press, what puts the page back as it was if the browser does not leave. */
	#restore: (() => void) | undefined;
	/** At the press, the sign-in box held faded under the curtain; a release brings it back as the curtain fades. */
	#boxHold: Animation | undefined;
	/** The button pressed for Google (MA-436): `inert` blurs it, so a put-back gives it the focus back once the fade ends. */
	#pressed: HTMLElement | undefined;
	/** Back from Google: whether the page has taken a token whose `state` was this tab's (F3). */
	#returning = false;
	#accepted = false;

	constructor(env: CurtainEnv) {
		this.#env = env;
		this.#since = env.now();
		const el = env.el();
		// app.html paints it down; the page under it holds its reveal until it lifts.
		if (el && !el.hidden) {
			env.root().classList.add(CURTAINED);
			this.#since = env.paintedAt();
			if (env.handing()) this.#back(el);
		} else this.#down = false;
	}

	/** Whether the curtain covers the page. */
	get down(): boolean {
		return this.#down;
	}

	/** Whether the curtain came down for a sign-in, and keeps its welcome for when the ring closes. */
	get arriving(): boolean {
		return this.#down && this.#mode === 'in';
	}

	/** Whether the curtain is handing the member to Google or back (1c): the sign-in and claim pages move it, not the
	 * layout. */
	get handing(): boolean {
		return this.#down && this.#mode === 'google';
	}

	/** How long the layout waits for the first figures: on a hard refresh, what is left of the 4 s since the first
	 * paint; else 4 s. */
	capLeft(): number {
		if (this.#mode !== 'launch') return CAP_MS;
		return Math.max(0, CAP_MS - (this.#env.now() - this.#env.paintedAt()));
	}

	/** The ring's step and, if given, its status line (a 150 ms cross-fade: a change of state, not movement). After a
	 * sign-in the steps are paced, so the ring is seen to fill. On a hard refresh a page slow to read creeps the ring on
	 * after the session; the figures close it. */
	step(step: Step, line?: string): void {
		const el = this.#env.el();
		if (!el) return;
		if (this.#mode === 'in') {
			void this.#pace(step, line);
			return;
		}
		el.dataset.step = step;
		if (line !== undefined) this.say(line);
		if (this.#mode !== 'launch' || !this.#down) return;
		if (step === 'session' && !this.#creep && !this.#env.reduced())
			this.#creep = this.#animate('fill', [{ strokeDashoffset: 40 }, { strokeDashoffset: CREEP_TO }], {
				duration: CREEP_MS,
				delay: CREEP_AT,
				easing: 'cubic-bezier(0.25, 0.6, 0.4, 1)',
				fill: 'forwards'
			});
		if (step === 'data' && this.#creep) {
			this.#creep.cancel();
			this.#creep = undefined;
		}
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

	/** Lifts the curtain, as what brought it down asks (a launch: the drawing finishes, the ring closes and the navy
	 * gathers into the page's hero; a sign-out: it holds on its words, then fades over the sign-in page; a sign-in: the
	 * ring closes, the mark bounces with the welcome, and the navy gathers into the hero), and the page's reveal plays.
	 * With no hero in view a launch lifts like a blind and a sign-in lifts away on the spring. `capped`: the figures did
	 * not come in by the cap, so a launch lifts without closing the ring. Held at least `MIN_MS` from when it came down.
	 * The hand-off (1c) is not lifted but released. */
	lift(capped = false): Promise<void> {
		if (this.handing) return this.release();
		this.#moving = this.#moving.then(async () => {
			const el = this.#env.el();
			if (!this.#down || !el) return;
			const reduced = this.#env.reduced();
			if (this.#mode === 'in') await this.#close(reduced);
			else if (this.#mode === 'launch' && !capped) {
				if (!reduced) await this.#env.drawn(FAST_RATE);
				this.step('data');
				if (!reduced) await this.#env.wait(RING_CLOSE_MS);
			}
			await this.#hold();
			if (!this.down) return;
			const root = this.#env.root();
			if (this.#mode === 'out') {
				root.classList.remove(CURTAINED);
				if (!reduced)
					this.#animate('doorBox', UP, { duration: BOX_MS, easing: this.#env.ease('mo-smooth'), fill: 'backwards' });
				await this.#play(el, [{ opacity: 1 }, { opacity: 0 }], reduced ? STILL_MS : FADE_MS, 'linear');
			} else if (reduced) {
				root.classList.remove(CURTAINED);
				await this.#play(el, [{ opacity: 1 }, { opacity: 0 }], STILL_MS, 'linear');
			} else {
				// the hero is measured where the gather leaves it: risen in place, under the navy
				root.classList.add(GATHERING);
				const to = this.#env.gather();
				if (!to) root.classList.remove(GATHERING);
				root.classList.remove(CURTAINED);
				if (to) await this.#gather(el, to);
				else if (this.#mode === 'in') await this.#away(el);
				else
					await this.#play(
						el,
						[{ transform: 'none' }, { transform: 'translateY(calc(-100% - 48px))' }],
						LAUNCH_LIFT_MS,
						this.#env.ease('mo-sheet')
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
			// the rise from the foot of the window turns the browser's bar navy when it covers the window (COVERED_AT into
			// the rise, R3-f2), so the bar is never navy above a page still light (R2-f3) nor the page's colour above the
			// navy; the reduced fade turns it at once, as the other covers do
			this.#cover(el, reduced);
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
			const rise = this.#play(
				el,
				[{ transform: 'translateY(calc(100% + 8px))' }, { transform: 'none' }],
				FALL_MS,
				spring
			);
			// the bar turns once: at the cover (a timer beside the rise, not a wait before it) if this same sign-out is
			// still rising or down, else when the rise ends (a cancelled rise still turns it, as before)
			const run = this.#run;
			let barred = false;
			const bar = () => {
				if (barred) return;
				barred = true;
				this.#env.theme(true);
			};
			const stop = this.#env.later(() => {
				if (run === this.#run && this.#down && this.#mode === 'out') bar();
			}, COVERED_AT);
			await rise;
			stop();
			bar();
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
			if (text) text.textContent = line;
			this.#env.part('done')?.removeAttribute('hidden');
			this.#sub(sub);
			this.#doneAt = this.#env.now();
			if (reduced) return;
			const smooth = this.#env.ease('mo-smooth');
			this.#animate('done', UP, { duration: UP_MS, easing: smooth, fill: 'backwards' });
			this.#animate('sub', UP, { duration: UP_MS, delay: DONE_LINE_AT, easing: smooth, fill: 'backwards' });
		});
		return this.#moving;
	}

	/** Brings the curtain down for a sign-in (a3), keeping `welcome` ("Welcome back, Akash") for when the ring closes;
	 * resolves when the navy covers the door. The mark travels from the door's mark into the ring as the page loads.
	 * Back from Google (1c) the curtain is already down: the dot comes home, the G steps away, the mark slides to the
	 * middle, and a3 carries on from there. */
	arrive(welcome: string): Promise<void> {
		this.#moving = this.#moving.then(async () => {
			const el = this.#env.el();
			if (!el) return;
			this.#welcome = welcome;
			if (this.#down && this.#mode === 'google') {
				await this.#home(el);
				return;
			}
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
			this.#travel();
			this.#animate('track', [{ opacity: 0 }, { opacity: 1 }], {
				duration: STILL_MS,
				delay: TRACK_AT,
				easing: 'linear',
				fill: 'backwards'
			});
			this.#animate('name', UP, { duration: UP_MS, delay: TRACK_AT, easing: smooth, fill: 'backwards' });
			this.#lineUp(TRACK_AT);
			await this.#play(el, [{ opacity: 0 }, { opacity: 1 }], ARRIVE_MS, 'linear');
		});
		return this.#moving;
	}

	/** Google's button is pressed (1c, the press): the curtain comes over at once, the door's mark travels into its ring
	 * with Google's G beside it, and the mark's coral dot runs a quarter round the ring and along the line to the G, with
	 * "Going to Google" and the password line. Resolves when the navy covers the door; Google's page cuts it short. Under
	 * Reduce Motion it cross-fades in with the dot already at Google. `restore` puts the page back as it was, should the
	 * browser not leave (`gone`) or nothing happen for 35 s (F2). */
	away(restore?: () => void): Promise<void> {
		this.#moving = this.#moving.then(async () => {
			const el = this.#env.el();
			if (!el || this.#down) return;
			const reduced = this.#env.reduced();
			this.#mode = 'google';
			el.dataset.mode = 'google';
			el.dataset.phase = 'away';
			el.dataset.ring = 'empty';
			this.#env.root().classList.add(HANDING);
			this.#restore = restore;
			this.#pressed = focusable(this.#env.focused());
			if (!reduced) await this.#env.wait(PRESS_AT);
			this.#cover(el);
			this.#inert(true);
			this.#arm(HAND_CAP_MS);
			this.say(GOING);
			this.#sub(GOING_SUB);
			if (reduced) {
				await this.#play(el, [{ opacity: 0 }, { opacity: 1 }], STILL_MS, 'linear');
				return;
			}
			const smooth = this.#env.ease('mo-smooth');
			this.#boxHold = this.#animate(
				'doorBox',
				[
					{ opacity: 1, transform: 'none' },
					{ opacity: 0, transform: 'translateY(8px)' }
				],
				{ duration: BOX_DOWN_MS, easing: smooth, fill: 'forwards' },
				true
			);
			this.#travel();
			this.#animate('track', [{ opacity: 0 }, { opacity: 1 }], {
				duration: STILL_MS,
				delay: TRACK_AT,
				easing: 'linear',
				fill: 'backwards'
			});
			this.#animate('pair', [{ opacity: 0 }, { opacity: 1 }], {
				duration: PAIR_MS,
				delay: PAIR_AT,
				easing: 'linear',
				fill: 'backwards'
			});
			this.#animate('name', UP, { duration: UP_MS, delay: WORDS_AT, easing: smooth, fill: 'backwards' });
			this.#lineUp(WORDS_AT);
			this.#animate('sub', UP, { duration: UP_MS, delay: SUB_AT, easing: smooth, fill: 'backwards' });
			// the mark keeps its own dot until it leaves; then the travelling dot goes, from the same place
			this.#animate('logoDot', [{ opacity: 1 }, { opacity: 1 }], { duration: GO_AT });
			this.#animate('handDot', [{ opacity: 0 }, { opacity: 0 }], { duration: GO_AT });
			this.#animate(
				'handDot',
				[
					{ transform: 'translateX(0px) rotate(0deg)', easing: smooth },
					{ transform: 'translateX(0px) rotate(45deg)', offset: 0.35, easing: this.#env.ease('mo-travel') }
				],
				{ duration: GO_MS, delay: GO_AT, fill: 'backwards' }
			);
			await this.#play(el, [{ opacity: 0 }, { opacity: 1 }], ARRIVE_MS, 'linear');
		});
		return this.#moving;
	}

	/** The browser has been sent to Google's page (F2). Should it not leave (the navigation stopped, or Google's page
	 * opened elsewhere and closed), the page is put back as it was (`away`'s `restore`, as the Back button does) and the
	 * curtain released: when the page is shown again after it was hidden, or is still shown `STAYED_MS` on with no
	 * `pagehide`. */
	gone(): void {
		this.#moving = this.#moving.then(() => {
			if (!this.handing) return;
			const run = this.#run;
			this.#watches.push(
				this.#env.stayed(() => {
					this.#stuck(run);
				}, STAYED_MS)
			);
		});
	}

	/** Back from Google, the page has taken a token whose `state` was this tab's (#lib/auth/google.ts): only now does
	 * the curtain say that Google has said yes, from 0.7 s (F3). */
	accepted(): void {
		const el = this.#env.el();
		if (!el || !this.handing || !this.#returning || this.#accepted) return;
		this.#accepted = true;
		if (this.#env.now() - this.#t0 < BACK_WORDS_AT) return;
		this.#sub(el.dataset.phase === 'slow' ? SLOW_SUB : CHECKING_SUB);
	}

	/** The hand-off stops (1c): a refusal, a cancel at Google's page, a nonce that fails, or the page restored by the
	 * browser's Back button. The travelling dot fades and the mark's own dot fades back into its place, the G, the line
	 * and the words go (150 ms, nothing travels), then the curtain fades (320 ms) onto the page under it, which is
	 * already as it should be: at the press, the sign-in box rises back (380 ms, as a2's) as the fade starts, so the
	 * curtain never fades onto a door with no box (R1-f2). Does nothing unless the curtain is handing. */
	release(): Promise<void> {
		this.#moving = this.#moving.then(async () => {
			const el = this.#env.el();
			if (!el || !this.handing) return;
			this.#run += 1;
			const reduced = this.#env.reduced();
			if (!reduced) {
				const out = [{ opacity: 1 }, { opacity: 0 }];
				const stop = { duration: STOP_MS, easing: 'linear', fill: 'forwards' } as const;
				this.#animate('handDot', out, stop, true);
				this.#animate('logoDot', [{ opacity: 0 }, { opacity: 1 }], stop, true);
				this.#animate('pair', out, { ...stop, duration: PAIR_OUT_MS }, true);
				this.#animateEl(this.#env.line(), out, stop, true);
				this.#animate('sub', out, stop, true);
				await this.#env.wait(RELEASE_AT);
			}
			this.#env.root().classList.remove(CURTAINED);
			this.#inert(false);
			this.#boxBack(reduced);
			await this.#play(el, [{ opacity: 1 }, { opacity: 0 }], reduced ? STILL_MS : FADE_MS, 'linear');
			this.#reset(el);
			this.#refocus();
		});
		return this.#moving;
	}

	/** A put-back is over (MA-436): the button pressed for Google gets the focus back, unless it has left the page or the
	 * focus has already moved to something else on it (`inert` left it on the body). */
	#refocus(): void {
		const pressed = this.#pressed;
		this.#pressed = undefined;
		if (!pressed?.isConnected) return;
		const now = this.#env.focused();
		if (now && now !== pressed && this.#env.page()?.contains(now)) return;
		pressed.focus({ preventScroll: true });
	}

	/** Back from Google (1c): app.html painted the hand-off; the words follow it from the first paint ("Back from
	 * Google", "Checking with MyPaisa" from 0.7 s, and "Google has said yes" only once the page has taken its token), and
	 * past 4 s the wait is slow: the dot breathes and the words say so once. Released 35 s after the first paint whatever
	 * the page has heard, onto the page as it then stands (F2). */
	#back(el: HTMLElement): void {
		this.#mode = 'google';
		this.#returning = true;
		this.#env.root().classList.add(HANDING);
		el.dataset.mode = 'google';
		el.dataset.ring = 'empty';
		this.#env.page()?.setAttribute('aria-busy', 'true');
		this.#t0 = this.#since;
		// app.html already paints these words: they become the line's text with no cross-fade, so nothing blinks (R1-f4)
		this.#put(BACK);
		this.#sub(BACK_SUB);
		this.#inert(true);
		this.#arm(Math.max(0, this.#t0 + HAND_CAP_MS - this.#env.now()));
		const run = this.#run;
		const waiting = () => run === this.#run && this.handing && el.dataset.phase === undefined;
		void this.#at(BACK_WORDS_AT).then(() => {
			if (!waiting()) return;
			this.say(CHECKING);
			if (this.#accepted) this.#sub(CHECKING_SUB);
		});
		void this.#at(SLOW_AT).then(() => {
			if (!waiting()) return;
			el.dataset.phase = 'slow';
			this.say(STILL_CHECKING);
			this.#sub(this.#accepted ? SLOW_SUB : SLOW_UNSURE_SUB);
		});
	}

	/** At the press, the sign-in box was held faded: the hold goes and the box rises back as the curtain fades (a2's
	 * rise), or under Reduce Motion simply stands, so the curtain never fades onto a door with no box (R1-f2). */
	#boxBack(reduced: boolean): void {
		const hold = this.#boxHold;
		this.#boxHold = undefined;
		if (!hold) return;
		hold.cancel();
		this.#held = this.#held.filter((run) => run !== hold);
		if (!reduced)
			this.#animate('doorBox', UP, { duration: BOX_MS, easing: this.#env.ease('mo-smooth'), fill: 'backwards' });
	}

	/** The hand-off's cap (F2): `ms` from now, it is released, the page put back first at the press. */
	#arm(ms: number): void {
		const run = this.#run;
		this.#watches.push(
			this.#env.later(() => {
				this.#stuck(run);
			}, ms)
		);
	}

	/** A watch fired: if the same hand-off still covers the page, the page is put back (at the press) and it is released. */
	#stuck(run: number): void {
		if (run !== this.#run || !this.handing) return;
		const restore = this.#restore;
		this.#restore = undefined;
		restore?.();
		void this.release();
	}

	#disarm(): void {
		for (const stop of this.#watches.splice(0)) stop();
		this.#restore = undefined;
	}

	/** While the hand-off covers it, the page under the curtain is inert: neither a screen reader nor the keyboard reaches
	 * the sign-in page under "Going to Google". */
	#inert(on: boolean): void {
		const page = this.#env.page();
		if (on) page?.setAttribute('inert', '');
		else page?.removeAttribute('inert');
	}

	/** The answer is in, back from Google (1c): the dot runs home along the line and round into its place (420 ms), the
	 * G and the line step away (200 ms), the mark slides to the middle (420 ms), and a3's ring fills from 120 ms after the
	 * dot is home. Under Reduce Motion the G and the line cross-fade away and a4 carries on. */
	async #home(el: HTMLElement): Promise<void> {
		this.#run += 1;
		this.#pressed = undefined;
		this.#disarm();
		this.#returning = false;
		this.#inert(false);
		const reduced = this.#env.reduced();
		const smooth = this.#env.ease('mo-smooth');
		if (!reduced) {
			const from = this.#env.transformOf('handDot');
			el.dataset.phase = 'home';
			const start: Keyframe[] = from && from !== 'none' ? [{ transform: from, easing: smooth }] : [];
			this.#animate(
				'handDot',
				[
					...start,
					{ transform: 'translateX(0px) rotate(45deg)', offset: 0.55, easing: smooth },
					{ transform: 'translateX(0px) rotate(0deg)' }
				],
				{ duration: HOME_MS, fill: 'forwards' },
				true
			);
			await this.#env.wait(HOME_MS);
		}
		const shift = reduced ? null : this.#env.transformOf('row');
		el.dataset.phase = 'seat';
		this.#animate(
			'pair',
			[{ opacity: 1 }, { opacity: 0 }],
			{
				duration: reduced ? STILL_MS : PAIR_OUT_MS,
				easing: 'linear',
				fill: 'forwards'
			},
			true
		);
		this.#animate(
			'sub',
			[{ opacity: 1 }, { opacity: 0 }],
			{
				duration: reduced ? STILL_MS : PAIR_OUT_MS,
				easing: 'linear',
				fill: 'forwards'
			},
			true
		);
		if (shift && shift !== 'none')
			this.#animate('row', [{ transform: shift }, { transform: 'none' }], { duration: CENTER_MS, easing: smooth });
		this.say(OPENING);
		this.#mode = 'in';
		el.dataset.mode = 'in';
		this.#shown = -1;
		this.#ring = Promise.resolve();
		this.#t0 = this.#env.now() - (reduced ? 0 : RING_AT.shell - HAND_RING_AT);
		if (reduced) delete el.dataset.ring;
		void this.#pace('shell');
	}

	/** The curtain comes down: shown, the page under it busy (never the curtain: a busy live region may hold back what
	 * it says, R1-f5), the browser's bar navy (unless `bar` is false: the sign-out's rise turns it once it covers the
	 * page, R2-f3), and the page's reveal held. */
	#cover(el: HTMLElement, bar = true): void {
		el.hidden = false;
		this.#env.page()?.setAttribute('aria-busy', 'true');
		if (bar) this.#env.theme(true);
		this.#env.root().classList.add(CURTAINED);
		this.#down = true;
		this.#since = this.#env.now();
		this.#t0 = this.#since;
		this.#doneAt = undefined;
	}

	/** The door's mark travels into the ring on --mo-travel, or, with no door mark to leave from, lands in it. */
	#travel(): void {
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
				{ duration: LAND_MS, easing: this.#env.ease('mo-spring-soft'), fill: 'backwards' }
			);
	}

	#lineUp(delay: number): void {
		this.#animateEl(this.#env.line(), UP, {
			duration: UP_MS,
			delay,
			easing: this.#env.ease('mo-smooth'),
			fill: 'backwards'
		});
	}

	/** The status line's words, set with no cross-fade: where the curtain already paints them. */
	#put(line: string): void {
		const out = this.#env.line();
		if (out) out.textContent = line;
	}

	/** The line under the status: its words, shown. */
	#sub(text: string): void {
		const under = this.#env.part('sub');
		if (!under) return;
		under.textContent = text;
		under.removeAttribute('hidden');
	}

	/** Resolves `at` ms after the current move started. */
	#at(at: number): Promise<void> {
		const left = this.#t0 + at - this.#env.now();
		return left > 0 ? this.#env.wait(left) : Promise.resolve();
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

	/** The lift that becomes the page (2a): the navy gathers into the hero card in 620 ms on --mo-travel while the
	 * mark flies to the sidebar's mark (or settles away) and the words, the ring and the orbit go; at 600 ms the gathered
	 * navy fades in 160 ms over the hero, which has faded in under it, and the cards cascade in around them. */
	async #gather(el: HTMLElement, to: Gather): Promise<void> {
		const root = this.#env.root();
		const travel = this.#env.ease('mo-travel');
		const smooth = this.#env.ease('mo-smooth');
		const out = [
			{ opacity: 1, transform: 'none' },
			{ opacity: 0, transform: 'translateY(-8px)' }
		];
		const fade = [{ opacity: 1 }, { opacity: 0 }];
		this.#animate('name', out, { duration: WORDS_OUT_MS, easing: smooth, fill: 'forwards' }, true);
		this.#animateEl(this.#env.line(), out, { duration: WORDS_OUT_MS, easing: smooth, fill: 'forwards' }, true);
		this.#animate('ring', fade, { duration: RING_OUT_MS, easing: 'linear', fill: 'forwards' }, true);
		this.#animate('orbit', fade, { duration: ORBIT_OUT_MS, easing: 'linear', fill: 'forwards' }, true);
		if (to.to) {
			const { x, y, scale } = to.to;
			this.#animate(
				'logo',
				[{ transform: 'none' }, { transform: `translate(${String(x)}px, ${String(y)}px) scale(${String(scale)})` }],
				{ duration: GATHER_MS, easing: travel, fill: 'forwards' },
				true
			);
			this.#animate('logo', fade, { duration: 1, delay: LANDED_AT, fill: 'forwards' }, true);
			this.#animate(
				'brand',
				[{ opacity: 0 }, { opacity: 0, offset: LANDED_AT / (LANDED_AT + BRAND_IN_MS) }, { opacity: 1 }],
				{
					duration: LANDED_AT + BRAND_IN_MS,
					easing: 'linear'
				}
			);
		} else {
			this.#animate(
				'logo',
				[
					{ opacity: 1, transform: 'none' },
					{ opacity: 0, transform: 'scale(0.72)' }
				],
				{ duration: SETTLE_MS, easing: smooth, fill: 'forwards' },
				true
			);
		}
		this.#animate(
			'navy',
			[{ clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: to.clip }],
			{
				duration: GATHER_MS,
				easing: travel,
				fill: 'forwards'
			},
			true
		);
		await this.#env.wait(GATHER_FADE_AT);
		await this.#play(el, [{ opacity: 1 }, { opacity: 0 }], GATHER_FADE_MS, 'linear');
		void this.#env.wait(GATHER_CASCADE_MS - GATHER_FADE_AT - GATHER_FADE_MS).then(() => {
			root.classList.remove(GATHERING);
		});
	}

	/** A sign-in's lift (a3) where the page has no navy hero: the content rises 56 px ahead and the curtain lifts away on
	 * the spring, while the page's cards cascade in at a3's pace. */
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

	/** Hidden again, as app.html would leave it after a launch: no mode, the welcome, the hand-off and "Signed out safely"
	 * gone. */
	#reset(el: HTMLElement): void {
		el.hidden = true;
		this.#env.page()?.removeAttribute('aria-busy');
		this.#env.theme(false);
		delete el.dataset.mode;
		delete el.dataset.ring;
		delete el.dataset.phase;
		this.#env.root().classList.remove(HANDING);
		this.#env.part('done')?.setAttribute('hidden', '');
		this.#env.part('sub')?.setAttribute('hidden', '');
		for (const run of this.#held.splice(0)) run.cancel();
		this.#boxHold = undefined;
		this.#creep?.cancel();
		this.#creep = undefined;
		this.#disarm();
		this.#inert(false);
		this.#returning = false;
		this.#accepted = false;
		this.#run += 1;
		this.#mode = 'launch';
		this.#welcome = '';
		this.#doneAt = undefined;
		this.#down = false;
	}

	#animate(name: Part, frames: Keyframe[], options: KeyframeAnimationOptions, hold = false): Animation | undefined {
		return this.#animateEl(this.#env.part(name), frames, options, hold);
	}

	#animateEl(
		part: Element | null,
		frames: Keyframe[],
		options: KeyframeAnimationOptions,
		hold = false
	): Animation | undefined {
		if (typeof part?.animate !== 'function') return undefined;
		try {
			const run = part.animate(frames, options);
			if (hold) this.#held.push(run);
			return run;
		} catch {
			// an easing the browser cannot run: the part rests where its styles put it
			return undefined;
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

/** Waits until no query is fetching (the page's first figures are in), or `cap` ms, whichever is first: true when the
 * figures came in, false at the cap. Starts after a frame, so the page's queries have been created; a query that is
 * already settled resolves at once. */
export function settled(
	cache: { isFetching(): number; getQueryCache(): { subscribe(fn: () => void): () => void } },
	cap: number,
	frame: () => Promise<void> = () =>
		new Promise((done) => {
			requestAnimationFrame(() => {
				done();
			});
		})
): Promise<boolean> {
	return frame().then(
		() =>
			new Promise<boolean>((done) => {
				let stop = (): void => undefined;
				const timer = setTimeout(() => {
					finish(false);
				}, cap);
				function finish(inTime: boolean): void {
					clearTimeout(timer);
					stop();
					done(inTime);
				}
				const check = (): void => {
					if (cache.isFetching() === 0) finish(true);
				};
				stop = cache.getQueryCache().subscribe(() => {
					queueMicrotask(check);
				});
				check();
			})
	);
}
