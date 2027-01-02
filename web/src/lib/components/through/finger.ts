/** The finger on the turning island (MA-501): more sideways than down takes hold of it, and the page keeps every other
 * way; two fingers or a wheel sideways do the same; what went nowhere is a press, said on the click. It hands the dial
 * px and asks nothing of what is drawn. What lies over the picture is in the same box, so a finger that starts on a
 * plate still turns it. */
import type { Dial } from './dial.ts';
import type { Point } from './painter.ts';

/** Less than this, in px, is a press. */
export const SLOP = 8;
/** A wheel that has said nothing for so long, in ms, has been let go. */
const ROLLED_MS = 90;
/** The end of a drag that began on a plate is not a press of it. */
const CLICK_MS = 300;

/** What keeps its own drags: a slider, a field, or whatever wears `data-still`. */
const STILL = '[data-still],[role=slider],input,select,textarea';
const PRESSED = 'button,a,summary,label';

export type FingerHost = Pick<
	HTMLElement,
	| 'addEventListener'
	| 'removeEventListener'
	| 'classList'
	| 'setPointerCapture'
	| 'getBoundingClientRect'
	| 'clientWidth'
>;
export interface FingerOptions {
	dial: Pick<Dial, 'grab' | 'pull' | 'drop'>;
	press: (at: Point) => void;
	now: () => number;
}

interface Down {
	id: number;
	x: number;
	y: number;
	target: EventTarget | null;
	/** It has gone sideways: it turns. */
	on: boolean;
}

function within(target: EventTarget | null, what: string, host: unknown): boolean {
	const node = target as Partial<Element> | null;
	return node !== host && typeof node?.closest === 'function' && node.closest(what) !== null;
}

/** Answers how to take it away again. */
export function takeFinger(host: FingerHost, o: FingerOptions): () => void {
	const { dial } = o;
	let held: Down | null = null;
	let rolled: { px: number; timer: ReturnType<typeof setTimeout> } | null = null;
	let dropped = -Infinity;
	/** Where a press was let go. The click says it, the last thing a tap sends: said as the finger lifts, what comes up
	 * under it would get that click as well. */
	let pressed: Point | null = null;

	function down(e: PointerEvent): void {
		pressed = null;
		if (held || (e.pointerType === 'mouse' && e.button !== 0) || within(e.target, STILL, host)) return;
		held = { id: e.pointerId, x: e.clientX, y: e.clientY, target: e.target, on: false };
	}
	function move(e: PointerEvent): void {
		const h = held;
		if (h?.id !== e.pointerId) return;
		if (e.pointerType === 'mouse' && e.buttons === 0) {
			// it was let go outside the box, which says nothing here until the pointer is its own
			held = null;
			host.classList.remove('is-held');
			if (h.on) dial.drop(o.now(), true);
			return;
		}
		if (!h.on) {
			const [dx, dy] = [e.clientX - h.x, Math.abs(e.clientY - h.y)];
			if (dy > SLOP && dy > Math.abs(dx)) {
				// the page's, whatever it does next
				held = null;
				return;
			}
			if (Math.abs(dx) < SLOP) return;
			h.on = true;
			// it starts from here, not with a jump over the slop
			h.x += Math.sign(dx) * SLOP;
			stop();
			dial.grab();
			host.classList.add('is-held');
			try {
				host.setPointerCapture(e.pointerId);
			} catch {
				// the pointer has gone already: the next event says so
			}
		}
		dial.pull(e.clientX - h.x, o.now());
	}
	function up(e: PointerEvent): void {
		const h = held;
		if (h?.id !== e.pointerId) return;
		held = null;
		host.classList.remove('is-held');
		const taken = e.type === 'pointercancel';
		if (h.on) {
			dropped = o.now();
			dial.drop(o.now(), taken);
			return;
		}
		if (taken || within(h.target, PRESSED, host)) return;
		if (Math.hypot(e.clientX - h.x, e.clientY - h.y) < SLOP) pressed = pointOf(e);
	}
	/** A page that is being scaled is pressed in its own px. */
	function pointOf({ clientX, clientY }: PointerEvent): Point {
		const box = host.getBoundingClientRect();
		const scale = box.width / host.clientWidth || 1;
		return { x: (clientX - box.left) / scale, y: (clientY - box.top) / scale, clientX, clientY };
	}
	/** Safari gives a tap just beside a button to the button: that is not a press of the picture too. */
	function click(e: Event): void {
		const at = pressed;
		pressed = null;
		if (o.now() - dropped <= CLICK_MS) {
			dropped = -Infinity;
			e.preventDefault();
			e.stopPropagation();
		} else if (at && !within(e.target, `${PRESSED},${STILL}`, host)) o.press(at);
	}

	/** Two fingers sideways on a trackpad: they push what a finger would pull. */
	function wheel(e: WheelEvent): void {
		if (held?.on || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || within(e.target, STILL, host)) return;
		e.preventDefault();
		if (rolled) clearTimeout(rolled.timer);
		else dial.grab();
		const px = (rolled?.px ?? 0) - e.deltaX * (e.deltaMode ? 16 : 1);
		rolled = { px, timer: setTimeout(stop, ROLLED_MS) };
		dial.pull(px, o.now());
	}
	function stop(): void {
		if (!rolled) return;
		clearTimeout(rolled.timer);
		rolled = null;
		// a trackpad's own glide has carried it already
		dial.drop(o.now(), true);
	}

	const nothing = (e: Event): void => {
		e.preventDefault();
	};
	host.addEventListener('pointerdown', down);
	host.addEventListener('pointermove', move);
	host.addEventListener('pointerup', up);
	host.addEventListener('pointercancel', up);
	host.addEventListener('click', click, true);
	host.addEventListener('wheel', wheel, { passive: false });
	// a picture or a link under the finger is not to be carried off
	host.addEventListener('dragstart', nothing);
	return () => {
		if (rolled) clearTimeout(rolled.timer);
		held = rolled = pressed = null;
		host.classList.remove('is-held');
		host.removeEventListener('pointerdown', down);
		host.removeEventListener('pointermove', move);
		host.removeEventListener('pointerup', up);
		host.removeEventListener('pointercancel', up);
		host.removeEventListener('click', click, true);
		host.removeEventListener('wheel', wheel);
		host.removeEventListener('dragstart', nothing);
	};
}
