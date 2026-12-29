/** Listens to the page for a sheet's Mover (MA-497): fingers, the mouse, and the wheel. Touch events rather than pointer
 * events for a finger, because only they may take a scroll back from the browser once it has begun. */
import type { Mark } from './drag.ts';
import type { Mover, On } from './mover.ts';

/** What has a drag of its own: a slider, or anything that says so. */
const OWN = '[data-hold],[role="slider"],input[type="range"]';
/** Where the mouse selects words, a drag is not the sheet's. */
const WORDS = 'input,textarea,select,[contenteditable="true"]';

/** Only what is read here of an element, so a test can stand in for one. */
export interface Part {
	contains(other: Node | null): boolean;
}

export function listen(box: HTMLElement, parts: { head: readonly Part[]; body: Part }, mover: Mover): () => void {
	const stop = new AbortController();
	const { signal } = stop;
	const passive = { passive: true, signal };
	const active = { passive: false, signal };
	/** A drag that ends on a button is not a press of it. */
	let dragged = false;

	const on = (target: Element): On => ({
		head: parts.head.some((p) => p.contains(target)),
		body: parts.body.contains(target)
	});
	const down = (at: Mark, target: EventTarget | null, touch: boolean): boolean => {
		const el = target as Element | null;
		if (!el || typeof el.closest !== 'function' || el.closest(OWN) || (!touch && el.closest(WORDS))) return false;
		dragged = false;
		mover.down(at, on(el), touch);
		return true;
	};
	const up = (t: number, lost: boolean) => {
		dragged = mover.up(t, lost);
	};

	const mark = (e: Event, p: { clientX: number; clientY: number }): Mark => ({
		t: e.timeStamp,
		x: p.clientX,
		y: p.clientY
	});
	box.addEventListener(
		'touchstart',
		(e) => {
			const finger = e.touches[0];
			if (finger && e.touches.length === 1) down(mark(e, finger), e.target, true);
		},
		passive
	);
	box.addEventListener(
		'touchmove',
		(e) => {
			const finger = e.touches[0];
			if (finger && mover.move(mark(e, finger)) && e.cancelable) e.preventDefault();
		},
		active
	);
	box.addEventListener(
		'touchend',
		(e) => {
			up(e.timeStamp, false);
		},
		passive
	);
	box.addEventListener(
		'touchcancel',
		(e) => {
			up(e.timeStamp, true);
		},
		passive
	);

	box.addEventListener(
		'pointerdown',
		(e) => {
			if (e.pointerType === 'touch' || e.button !== 0 || !down(mark(e, e), e.target, false)) return;
			// the mouse may leave the sheet while it holds it
			const held = new AbortController();
			const outside = { signal: AbortSignal.any([held.signal, signal]) };
			const end = (f: PointerEvent) => {
				held.abort();
				up(f.timeStamp, f.type === 'pointercancel');
			};
			addEventListener(
				'pointermove',
				(f) => {
					mover.move(mark(f, f));
				},
				outside
			);
			addEventListener('pointerup', end, outside);
			addEventListener('pointercancel', end, outside);
			// from the grabber or the first line it is a pull, never a selection of the words it passes over
			if (on(e.target as Element).head)
				addEventListener(
					'selectstart',
					(f) => {
						f.preventDefault();
					},
					outside
				);
		},
		{ signal }
	);
	box.addEventListener(
		'dragstart',
		(e) => {
			e.preventDefault();
		},
		{ signal }
	);
	box.addEventListener(
		'click',
		(e) => {
			// a click made by the keyboard has no count: it is always a press
			if (dragged && e.detail > 0) {
				e.preventDefault();
				e.stopPropagation();
			}
			dragged = false;
		},
		{ capture: true, signal }
	);
	box.addEventListener(
		'wheel',
		(e) => {
			// with ctrl it is a pinch, the browser's own zoom
			if (!e.ctrlKey && mover.wheel(e.timeStamp, e.deltaX, e.deltaY, on(e.target as Element))) e.preventDefault();
		},
		active
	);
	return () => {
		stop.abort();
	};
}

/** The page's own frames, for a Mover. */
export const frames = {
	frame: (f: (t: number) => void) => requestAnimationFrame(f),
	stop: (id: number) => {
		cancelAnimationFrame(id);
	}
};

/** Every move is there at once: Reduce Motion, or nobody is looking. */
export function calm(): boolean {
	return document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches;
}
