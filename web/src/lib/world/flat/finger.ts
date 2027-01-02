/** The hand on the drawn world (MA-497): a sideways drag turns it one to one and throws it with its speed; under 8 px
 * of travel it is a press, said on the click; a wheel turned sideways and the arrow keys go one on; Escape goes back
 * out. The page still scrolls up and down. What a drag or a press means is the world's to say. */

export interface Grip {
	/** The host's own width in px, which a page may have scaled. */
	wide(): number;
	/** A drag has begun. */
	grab(): void;
	/** It is this far from where it began, in px. */
	pull(dx: number): void;
	/** It was let go there, moving at `v` px a second. */
	drop(dx: number, v: number): void;
	press(x: number, y: number): void;
	/** A mouse passes over; true where a press would do something. */
	over(x: number, y: number): boolean;
	leave(): void;
	turn(by: 1 | -1): void;
	/** Escape: true when there was somewhere to go back from. */
	back(): boolean;
}

interface Held {
	id: number;
	x: number;
	y: number;
	far: number;
	on: boolean;
	/** It began on a button or a link: a press is that one's. */
	own: boolean;
	log: { t: number; x: number }[];
}

/** Travel that makes a press a drag. */
const SLOP = 8;
const STILL = 'input, select, textarea, [role=slider], [data-still]';
const OWN = 'button, a, summary, label';

const inside = (e: Event, what: string): boolean => e.target instanceof Element && e.target.closest(what) != null;

/** px a second over the last few moves; 0 once the finger has stopped before it lifts. */
export function speed(log: readonly { t: number; x: number }[], now: number): number {
	const first = log[0];
	const last = log[log.length - 1];
	if (!first || !last || last.t <= first.t || now - last.t >= 80) return 0;
	return ((last.x - first.x) / (last.t - first.t)) * 1000;
}

/** Listens to the host; what it gives back stops listening. */
export function hold(host: HTMLElement, grip: Grip): () => void {
	let held: Held | null = null;
	/** Where a press was let go. The click says it, the last thing a tap sends: said as the finger lifts, what comes up
	 * under it would get that click as well. */
	let pressed: { x: number; y: number } | null = null;
	const cursor = host.style.cursor;

	const place = (e: PointerEvent): { x: number; y: number; k: number } => {
		const box = host.getBoundingClientRect();
		const k = grip.wide() / (box.width || 1) || 1;
		return { x: (e.clientX - box.left) * k, y: (e.clientY - box.top) * k, k };
	};
	const down = (e: PointerEvent): void => {
		pressed = null;
		if (e.button || held || inside(e, STILL)) return;
		const log = [{ t: performance.now(), x: e.clientX }];
		held = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, on: false, own: inside(e, OWN), log };
	};
	const move = (e: PointerEvent): void => {
		if (held?.id === e.pointerId && e.pointerType === 'mouse' && e.buttons === 0) {
			// it was let go outside the box, which says nothing here until the pointer is its own: it is put down where it was
			const { on, x, log } = held;
			held = null;
			if (on) grip.drop(((log.at(-1)?.x ?? x) - x) * place(e).k, 0);
		}
		if (held?.id !== e.pointerId) {
			if (held || e.pointerType !== 'mouse') return;
			const at = place(e);
			host.style.cursor = !inside(e, OWN) && grip.over(at.x, at.y) ? 'pointer' : 'grab';
			return;
		}
		const dx = e.clientX - held.x;
		const dy = e.clientY - held.y;
		held.far = Math.max(held.far, Math.abs(dx), Math.abs(dy));
		if (!held.on) {
			if (Math.abs(dx) < SLOP || Math.abs(dx) < Math.abs(dy)) return;
			held.on = true;
			// from here on every px of the finger is a px of what is in front
			held.x = e.clientX;
			host.style.cursor = 'grabbing';
			try {
				host.setPointerCapture(e.pointerId);
			} catch {
				// the finger has gone already
			}
			grip.grab();
		}
		held.log.push({ t: performance.now(), x: e.clientX });
		if (held.log.length > 8) held.log.shift();
		grip.pull((e.clientX - held.x) * place(e).k);
	};
	/** The click a drag ends with is not a press of the button it began on. */
	const swallow = (e: Event): void => {
		e.stopPropagation();
		e.preventDefault();
	};
	let calling = 0;
	const lift = (e: PointerEvent): void => {
		if (held?.id !== e.pointerId) return;
		const was = held;
		held = null;
		host.style.cursor = cursor;
		const at = place(e);
		if (was.on) {
			host.addEventListener('click', swallow, true);
			calling = window.setTimeout(() => {
				host.removeEventListener('click', swallow, true);
			}, 40);
			grip.drop((e.clientX - was.x) * at.k, speed(was.log, performance.now()) * at.k);
		} else if (e.type === 'pointerup' && was.far < SLOP && !was.own) pressed = { x: at.x, y: at.y };
	};
	/** Safari gives a tap just beside a button to the button: that is not a press of the picture too. */
	const click = (e: Event): void => {
		const at = pressed;
		pressed = null;
		if (at && !inside(e, `${OWN}, ${STILL}`)) grip.press(at.x, at.y);
	};
	const leave = (): void => {
		if (!held) grip.leave();
	};

	let rolled = 0;
	let rest = 0;
	const wheel = (e: WheelEvent): void => {
		if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || inside(e, STILL)) return;
		e.preventDefault();
		// one push of a trackpad goes one on, however long it runs out
		const now = performance.now();
		if (now < rest) return;
		if (now > rest + 400 && Math.abs(rolled) > 200) rolled = 0;
		rolled += e.deltaX;
		if (Math.abs(rolled) <= 46) return;
		grip.turn(rolled > 0 ? 1 : -1);
		rolled = 0;
		rest = now + 480;
	};
	const key = (e: KeyboardEvent): void => {
		if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || inside(e, STILL)) return;
		if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
			e.preventDefault();
			grip.turn(e.key === 'ArrowRight' ? 1 : -1);
		} else if (e.key === 'Escape' && grip.back()) {
			e.preventDefault();
			e.stopPropagation();
		}
	};

	host.addEventListener('pointerdown', down);
	host.addEventListener('pointermove', move);
	host.addEventListener('pointerup', lift);
	host.addEventListener('pointercancel', lift);
	host.addEventListener('pointerleave', leave);
	host.addEventListener('click', click);
	host.addEventListener('wheel', wheel, { passive: false });
	host.addEventListener('keydown', key);
	return () => {
		window.clearTimeout(calling);
		host.removeEventListener('click', swallow, true);
		host.removeEventListener('pointerdown', down);
		host.removeEventListener('pointermove', move);
		host.removeEventListener('pointerup', lift);
		host.removeEventListener('pointercancel', lift);
		host.removeEventListener('pointerleave', leave);
		host.removeEventListener('click', click);
		host.removeEventListener('wheel', wheel);
		host.removeEventListener('keydown', key);
		host.style.cursor = cursor;
	};
}
