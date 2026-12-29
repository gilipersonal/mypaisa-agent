/** The hand along the paper (MA-496, 1d): one finger, one to one, settling on a month. It takes only what is the ridge's,
 * the ground's or the walker's own: the sky over them is the islands' (`sky/`), and up and down is always the page's. Under
 * 8 px it is a press. It listens on the picture's own box, before anything in it hears, because the islands' layer lies
 * over the paper; what it does not take goes on to them untouched. It knows nothing of months: it is told where a point
 * belongs, and says where the finger is. */
import { SLOP } from '#lib/world/hand.ts';

export interface Point {
	x: number;
	y: number;
}

/** What it needs of the box. */
export type WalkHost = Pick<HTMLElement, 'addEventListener' | 'removeEventListener' | 'setPointerCapture'>;

export interface WalkOptions {
	/** A place in the window, in px of the picture. */
	spot: (e: { clientX: number; clientY: number }) => Point;
	/** Whether a finger that comes down there has the paper, not the sky. */
	ours: (p: Point) => boolean;
	/** It has gone sideways: the walker is held, and follows. */
	hold: (p: Point) => void;
	move: (p: Point) => void;
	/** Let go, or taken by the page's own scroll. */
	drop: () => void;
	press: (p: Point) => void;
	now?: () => number;
}

/** Buttons and fields that lie over the picture keep their own presses; a mark of the range is ours. */
const THEIRS = 'button,a,input,select,textarea,label,[data-keep]';
const MARK = '[data-ridge-mark]';

function at(target: EventTarget | null, selector: string): boolean {
	const node = target as Partial<Element> | null;
	return typeof node?.closest === 'function' && node.closest(selector) !== null;
}

export function takeWalk(host: WalkHost, o: WalkOptions): { readonly holds: boolean; free: () => void } {
	const clock = o.now ?? ((): number => performance.now());
	let held: { id: number; from: Point; on: boolean; mark: boolean } | null = null;
	let loosed = -Infinity;

	function down(e: PointerEvent): void {
		if (held || (e.pointerType === 'mouse' && e.button !== 0)) return;
		const mark = at(e.target, MARK);
		if (!mark && at(e.target, THEIRS)) return;
		const from = o.spot(e);
		if (!mark && !o.ours(from)) return;
		held = { id: e.pointerId, from, on: false, mark };
		e.stopPropagation();
	}

	function move(e: PointerEvent): void {
		if (held?.id !== e.pointerId) return;
		e.stopPropagation();
		const p = o.spot(e);
		if (!held.on) {
			const dx = Math.abs(p.x - held.from.x);
			const dy = Math.abs(p.y - held.from.y);
			if (dy > SLOP && dy > dx) {
				// it set off up or down: it is the page's, whatever it does next
				held = null;
				return;
			}
			if (dx < SLOP) return;
			held.on = true;
			try {
				host.setPointerCapture(e.pointerId);
			} catch {
				// the pointer has gone already: the next event says so
			}
			o.hold(p);
		}
		o.move(p);
	}

	function up(e: PointerEvent): void {
		if (held?.id !== e.pointerId) return;
		const { on, mark } = held;
		held = null;
		e.stopPropagation();
		if (on) {
			loosed = clock();
			o.drop();
		} else if (e.type === 'pointerup' && !mark) o.press(o.spot(e));
	}

	/** The end of a drag that began on a flag is not a press of the flag. */
	function click(e: Event): void {
		if (clock() - loosed > 300) return;
		loosed = -Infinity;
		e.preventDefault();
		e.stopPropagation();
	}

	host.addEventListener('pointerdown', down, true);
	host.addEventListener('pointermove', move, true);
	host.addEventListener('pointerup', up, true);
	host.addEventListener('pointercancel', up, true);
	host.addEventListener('click', click, true);
	return {
		get holds() {
			return held?.on ?? false;
		},
		free() {
			held = null;
			host.removeEventListener('pointerdown', down, true);
			host.removeEventListener('pointermove', move, true);
			host.removeEventListener('pointerup', up, true);
			host.removeEventListener('pointercancel', up, true);
			host.removeEventListener('click', click, true);
		}
	};
}
