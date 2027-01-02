/** The hand on the picture (MA-497): a sideways drag turns what is in front one to one, a throw carries it on by its
 * speed and it settles with one soft spring; two fingers or a wheel sideways do the same; the arrow keys go one on,
 * Esc goes back; and a press that went nowhere is a press, said on the click. Up and down is always the page's: the
 * picture's `touch-action` leaves it to the browser, which takes the finger away the moment it scrolls, and a mouse or
 * pen that sets off up or down is let go here. It knows nothing of what is drawn: it is told what turns, how many
 * there are, and how many px a step is. */
import { clamp } from './ring.ts';
import type { Turn } from './moves.ts';

/** Less than this, in px, is a press. */
export const SLOP = 8;
const LAND_MS = 640;

export interface Turned {
	turn: Turn;
	many: number;
	/** How far the thing in front travels for one step, in px. */
	step: () => number;
}

export interface HandOptions {
	/** What a swipe turns at this level. */
	what: () => Turned;
	/** False while there is nothing to turn. */
	awake: () => boolean;
	/** Send it there with a spring, from wherever it is and however fast it goes. */
	spring: (turn: Turn, to: number, ms: number) => void;
	/** It has been moved: draw it. */
	moved: () => void;
	/** A press, in the window's px. */
	press: (x: number, y: number) => void;
	go: (by: 1 | -1) => void;
	/** One level out; false when it is as far out as it goes. */
	back: () => boolean;
	now?: () => number;
}

export interface Hand {
	/** A finger holds it and has moved it: it is not at rest however still it is. */
	readonly holds: boolean;
	/** A wheel is turning it. */
	readonly rolls: boolean;
	/** A drag that has stopped under the finger has no speed left to throw. */
	rest: (now: number) => void;
	free: () => void;
}

/** What the hand needs of the picture's element. */
export type HandHost = Pick<
	HTMLElement,
	'addEventListener' | 'removeEventListener' | 'classList' | 'setPointerCapture'
>;

/* ---------- the maths ---------- */

/** Three or more go round; one or two have ends. */
const round = (many: number): boolean => many > 2;

/** Past the last of one or two it gives a little, less and less, and comes back when it is let go. */
export function rubber(x: number, many: number): number {
	if (round(many)) return x;
	const last = Math.max(0, many - 1);
	if (x < 0) return -0.22 * (1 - Math.exp(x * 1.4));
	if (x > last) return last + 0.22 * (1 - Math.exp((last - x) * 1.4));
	return x;
}

/** The step a throw lands on. A flick goes on to the next even when it was short, a hard one to the third at most, so
 * that nothing flies past unseen. `from` is the step it was taken from, `v` in steps a second. */
export function landing(o: { x: number; v: number; from: number; many: number }): number {
	const { x, v, many } = o;
	const from = Math.round(o.from);
	let to = Math.round(x + v * 0.09);
	if (Math.abs(v) > 0.55 && to === Math.round(x)) {
		const on = v > 0 ? x - to : to - x;
		if (on > (Math.abs(v) > 2.5 ? 0 : 0.1)) to += Math.sign(v);
	}
	to = clamp(to, from - 3, from + 3);
	return round(many) ? to : clamp(to, 0, Math.max(0, many - 1));
}

/* ---------- the events ---------- */

/** What keeps its own drags and keys: a slider, a field, or whatever wears `data-still`. */
const STILL = '[data-still],[role=slider],input,select,textarea';
const PRESSED = 'button,a,summary,label';

function within(target: EventTarget | null, selector: string, host: unknown): boolean {
	const node = target as Partial<Element> | null;
	return node !== host && typeof node?.closest === 'function' && node.closest(selector) !== null;
}

interface Held {
	id: number;
	x: number;
	y: number;
	target: EventTarget | null;
	/** It has gone sideways: it turns. */
	on: boolean;
	/** The step it was taken from, and where the finger has it, before the ends give. */
	from: number;
	raw: number;
	/** How far the finger had gone at the last move. */
	last: number;
	/** It was caught while it turned, so letting go is not a press. */
	caught: boolean;
	/** The last 90 ms of where it was, for its speed. */
	trail: [t: number, x: number][];
	at: number;
}

export function takeHand(host: HandHost, o: HandOptions): Hand {
	const clock = o.now ?? ((): number => performance.now());
	let held: Held | null = null;
	let rolled: { raw: number; from: number; peak: number } | null = null;
	let timer: ReturnType<typeof setTimeout> | undefined;
	/** When it was last let go: a wheel's own glide after that asks for nothing more. */
	let quiet = -Infinity;
	let dragged = false;
	/** Where a press was let go. The click says it, the last thing a tap sends: said as the finger lifts, what comes up
	 * under it would get that click as well. */
	let pressed: { x: number; y: number } | null = null;

	const settle = ({ turn, many }: Turned, to: number, ms: number): void => {
		o.spring(turn, round(many) ? Math.round(to) : clamp(Math.round(to), 0, Math.max(0, many - 1)), ms);
	};

	function down(e: PointerEvent): void {
		dragged = false;
		pressed = null;
		if (held || !o.awake() || (e.pointerType === 'mouse' && e.button !== 0) || within(e.target, STILL, host)) return;
		const { turn } = o.what();
		const caught = turn.moving && Math.abs(turn.v) > 0.25;
		held = {
			id: e.pointerId,
			x: e.clientX,
			y: e.clientY,
			target: e.target,
			on: false,
			from: turn.to,
			raw: turn.x,
			last: 0,
			caught,
			trail: [],
			at: clock()
		};
		if (caught) {
			turn.hold();
			turn.v = 0;
			turn.to = turn.x;
		}
	}

	function drag(e: PointerEvent): void {
		if (held?.id !== e.pointerId) return;
		const h = held;
		if (e.pointerType === 'mouse' && e.buttons === 0) {
			// it was let go outside the box, which says nothing here until the pointer is its own
			if (h.on) putDown(h, 0);
			else letGo(h);
			return;
		}
		const { turn, many, step } = o.what();
		const now = clock();
		let dx = e.clientX - h.x;
		if (!h.on) {
			const dy = Math.abs(e.clientY - h.y);
			if (dy > SLOP && dy > Math.abs(dx)) {
				// the page's, whatever it does next
				letGo(h);
				return;
			}
			if (Math.abs(dx) < SLOP || many < 1) return;
			h.on = true;
			// it starts from here, not with a jump over the slop
			h.x += Math.sign(dx) * SLOP;
			dx = e.clientX - h.x;
			h.raw = turn.x;
			turn.hold();
			host.classList.add('is-held');
			try {
				host.setPointerCapture(e.pointerId);
			} catch {
				// the pointer has gone already: the next event says so
			}
		}
		/* One to one: a px of the finger is a px of what is in front. */
		h.raw -= (dx - h.last) / step();
		h.last = dx;
		const was = turn.x;
		turn.x = rubber(h.raw, many);
		h.trail.push([now, turn.x]);
		while (h.trail.length > 2 && now - (h.trail[0]?.[0] ?? now) > 90) h.trail.shift();
		const [t0, x0] = h.trail[0] ?? [now, was];
		turn.v = now > t0 ? (turn.x - x0) / Math.max(0.012, (now - t0) / 1000) : (turn.x - was) / 0.016;
		turn.to = turn.x;
		h.at = now;
		o.moved();
	}

	/** Lets go of what was caught, back to its step; answers whether it was. */
	function letGo(h: Held): boolean {
		held = null;
		if (!h.caught) return false;
		const what = o.what();
		settle(what, what.turn.x, 520);
		return true;
	}

	/** What was turned goes to the step it lands on, at the speed it is let go with. */
	function putDown(h: Held, v: number): void {
		const { turn, many } = o.what();
		turn.v = v;
		o.spring(turn, landing({ x: turn.x, v, from: h.from, many }), LAND_MS);
		held = null;
		host.classList.remove('is-held');
	}

	function up(e: PointerEvent): void {
		if (held?.id !== e.pointerId) return;
		const h = held;
		if (h.on) {
			// held still before it was let go: it is put down, not thrown
			putDown(h, clock() - h.at > 90 ? 0 : clamp(o.what().turn.v, -12, 12));
			dragged = true;
			quiet = clock();
			return;
		}
		if (letGo(h) || e.type === 'pointercancel' || within(h.target, PRESSED, host)) return;
		if (Math.hypot(e.clientX - h.x, e.clientY - h.y) < SLOP) pressed = { x: e.clientX, y: e.clientY };
	}

	/** The end of a drag that began on a plate is not a press of the plate; and a press on the picture is one only where the
	 * click is the picture's too, for Safari gives a tap just beside a button to the button. */
	function click(e: Event): void {
		const its = dragged && clock() - quiet < 300;
		const at = pressed;
		dragged = false;
		pressed = null;
		if (its) {
			e.preventDefault();
			e.stopPropagation();
		} else if (at && !within(e.target, `${PRESSED},${STILL}`, host)) o.press(at.x, at.y);
	}

	/** Two fingers sideways turn it as a finger would, one step at most, and it settles when they stop. */
	function wheel(e: WheelEvent): void {
		if (!o.awake() || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || within(e.target, STILL, host)) return;
		e.preventDefault();
		const { turn, many, step } = o.what();
		const now = clock();
		const by = e.deltaX * (e.deltaMode ? 16 : 1);
		if (!rolled) {
			if (Math.abs(e.deltaX) < 3 || now - quiet < 420) {
				quiet = Math.max(quiet, now - 300);
				return;
			}
			rolled = { raw: turn.x, from: turn.to, peak: 0 };
		}
		rolled.peak = Math.max(rolled.peak, Math.abs(by));
		turn.hold();
		const was = turn.x;
		rolled.raw = clamp(rolled.raw + by / step(), rolled.from - 1.2, rolled.from + 1.2);
		turn.x = rubber(rolled.raw, many);
		turn.v = clamp((turn.x - was) / 0.016, -5, 5);
		turn.to = turn.x;
		o.moved();
		clearTimeout(timer);
		const gone = Math.abs(turn.x - rolled.from);
		// a trackpad's own glide dies away: once it is well past its best, it has been let go
		if ((Math.abs(by) < rolled.peak * 0.3 && gone > 0.25) || gone >= 1.1) stop();
		else timer = setTimeout(stop, 90);
	}

	function stop(): void {
		if (!rolled) return;
		const what = o.what();
		const from = Math.round(rolled.from);
		rolled = null;
		quiet = clock();
		what.turn.v = clamp(what.turn.v, -3, 3);
		settle(what, from + Math.round(clamp((what.turn.x - from) * 1.7, -1, 1)), LAND_MS);
	}

	function key(e: KeyboardEvent): void {
		if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !o.awake() || within(e.target, STILL, host)) return;
		if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
			e.preventDefault();
			o.go(e.key === 'ArrowRight' ? 1 : -1);
		} else if (e.key === 'Escape' && o.back()) {
			e.preventDefault();
			e.stopPropagation();
		}
	}

	const nothing = (e: Event): void => {
		e.preventDefault();
	};

	host.addEventListener('pointerdown', down);
	host.addEventListener('pointermove', drag);
	host.addEventListener('pointerup', up);
	host.addEventListener('pointercancel', up);
	host.addEventListener('click', click, true);
	host.addEventListener('wheel', wheel, { passive: false });
	host.addEventListener('keydown', key);
	// a picture or a link under the finger is not to be carried off
	host.addEventListener('dragstart', nothing);

	return {
		get holds() {
			return held?.on ?? false;
		},
		get rolls() {
			return rolled !== null;
		},
		rest(now) {
			if (held?.on && now - held.at > 60) o.what().turn.v *= 0.8;
		},
		free() {
			clearTimeout(timer);
			held = null;
			rolled = null;
			host.classList.remove('is-held');
			host.removeEventListener('pointerdown', down);
			host.removeEventListener('pointermove', drag);
			host.removeEventListener('pointerup', up);
			host.removeEventListener('pointercancel', up);
			host.removeEventListener('click', click, true);
			host.removeEventListener('wheel', wheel);
			host.removeEventListener('keydown', key);
			host.removeEventListener('dragstart', nothing);
		}
	};
}
