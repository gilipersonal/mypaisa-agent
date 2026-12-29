/** What moves a sheet (MA-497, 3a): held, it follows the finger one to one; let go, it goes on with the finger's own speed
 * and settles; at its fullest its content scrolls, and a pull down from the content's top is the sheet's again. It is
 * given numbers and gives numbers back, so it is tested without a page: `hands.ts` listens to the page for it. */
import { marked, pullOf, rubber, speedOf, spring, sweptTo, type Mark, type Pull } from './drag.ts';

/** The box its content scrolls in. */
export interface Scroller {
	scrollTop: number;
	readonly scrollHeight: number;
	readonly clientHeight: number;
}

export interface Clock {
	frame(f: (t: number) => void): number;
	stop(id: number): void;
}

export interface MoverOptions {
	scroller: Scroller;
	clock: Clock;
	/** The furthest down it may stand. */
	floor(): number;
	/** Every move is there at once: Reduce Motion, or a page out of sight. */
	calm(): boolean;
	/** Drawn at `y`: after every move of a finger and every frame of a spring. */
	put(y: number): void;
	/** Let go with this speed, in px a ms: it is told where to settle. */
	letGo(speed: number): void;
	/** A finger holds it, or no longer does. */
	held(on: boolean): void;
	/** A push of the wheel or the trackpad: 1 a height up, -1 a height down. */
	step(by: 1 | -1): void;
	/** It may be pulled away past its floor: the sheet over the page. */
	loose?: boolean;
	/** Its head may be swept sideways: how far it is, and where it goes when it is let go. */
	sweep?: { move(dx: number): void; done(by: 1 | -1 | 0): void } | undefined;
}

/** Where a finger came down, or a wheel turned. */
export interface On {
	head: boolean;
	body: boolean;
}

interface Hold extends On {
	from: Mark;
	/** Where the sheet stood when it was taken. */
	y: number;
	pull: Pull | null;
	marks: Mark[];
	/** Where the content stood when it was taken. */
	top: number;
	/** The browser scrolls the content under a finger; for a mouse, or a touch it was refused, it is moved here. */
	native: boolean;
	/** It has gone further than a press does. */
	far: boolean;
	shown: boolean;
}

/** A pause this long and the next turn of the wheel is a new push. */
const PUSH_GAP_MS = 170;
/** How far a push goes before it is one height. */
const PUSH = 26;

export class Mover {
	/** How far below its fullest it stands. */
	y = 0;
	readonly #o: MoverOptions;
	#hold: Hold | null = null;
	#spring = 0;
	#glide = 0;
	#moving = false;
	#wheel: { t: number; sum: number; kind: 'none' | 'side' | 'scroll' | 'step' | 'done' } = {
		t: -1e9,
		sum: 0,
		kind: 'none'
	};

	constructor(o: MoverOptions) {
		this.#o = o;
	}

	get holding(): boolean {
		return this.#hold?.shown === true;
	}

	/** It is at its fullest: from here its content scrolls. */
	get full(): boolean {
		return this.y < 0.6;
	}

	put(y: number): void {
		this.y = y;
		this.#o.put(y);
	}

	/** Stops where it is; says whether it was moving. */
	halt(): boolean {
		const was = this.#moving;
		this.#o.clock.stop(this.#spring);
		this.#o.clock.stop(this.#glide);
		this.#moving = false;
		return was;
	}

	/** Settles at `to`, starting at `speed`. */
	settle(to: number, speed = 0): void {
		this.halt();
		if (this.#o.calm()) {
			this.put(to);
			return;
		}
		const at = spring(this.y, to, speed);
		let began = 0;
		this.#moving = true;
		const step = (t: number) => {
			// the first frame already moves, so a throw never waits
			began ||= t - 8;
			const now = at(t - began);
			this.#moving = !now.done;
			this.put(now.y);
			if (!now.done) this.#spring = this.#o.clock.frame(step);
		};
		this.#spring = this.#o.clock.frame(step);
	}

	#scrolls(): boolean {
		const { scrollHeight, clientHeight } = this.#o.scroller;
		return scrollHeight > clientHeight + 1;
	}

	/** The content goes on by itself after a drag of the mouse, as the system does after a finger's. */
	#coast(speed: number): void {
		if (this.#o.calm()) return;
		let last = 0;
		let v = speed;
		const step = (t: number) => {
			if (last) {
				const ms = Math.min(34, t - last);
				this.#o.scroller.scrollTop += v * ms;
				v *= Math.pow(0.9978, ms);
			}
			last = t;
			if (Math.abs(v) > 0.02 && this.#o.scroller.scrollTop > 0) this.#glide = this.#o.clock.frame(step);
		};
		this.#glide = this.#o.clock.frame(step);
	}

	/** A finger, or the mouse, comes down. */
	down(at: Mark, on: On, touch: boolean): void {
		if (this.#hold) return;
		// taken while it was moving: it is held at once
		const pull = this.halt() ? 'move' : null;
		const top = this.#o.scroller.scrollTop;
		this.#hold = { ...on, from: at, y: this.y, pull, marks: [at], top, native: touch, far: false, shown: false };
	}

	/** It moves; true when the move is the sheet's, so the browser must not scroll with it. */
	move(at: Mark): boolean {
		const h = this.#hold;
		if (!h) return false;
		const before = h.marks.at(-1) ?? at;
		h.marks = marked(h.marks, at);
		if (!h.pull) {
			const dx = at.x - h.from.x;
			const dy = at.y - h.from.y;
			const scrolls = h.body && this.full && this.#scrolls();
			const top = this.#o.scroller.scrollTop <= 0;
			h.pull = pullOf(dx, dy, { sweeps: h.head && !!this.#o.sweep, scrolls, top });
			if (!h.pull) {
				// Too short to tell. On iOS a first move that is let through is a scroll for good, so one that looks like the
				// sheet's is kept; if it turns out to be the content's, the content is moved here.
				const ours = scrolls && top && dy > 0 && dy > Math.abs(dx);
				if (ours) h.native = false;
				return ours;
			}
			// from here, so that nothing jumps by what it took to tell
			h.from = at;
			h.y = this.y;
		}
		const dx = at.x - h.from.x;
		const dy = at.y - h.from.y;
		h.far ||= Math.abs(dx) + Math.abs(dy) > 3 || h.pull !== 'move';
		if (h.pull === 'none') return false;
		if (h.pull === 'scroll') {
			if (!h.native) this.#o.scroller.scrollTop = h.top - dy;
			if (this.#o.scroller.scrollTop > 0 || at.y <= before.y) return !h.native;
			// the content is at its top and the finger still comes down: the sheet takes it from here
			h.pull = 'move';
			h.from = at;
			h.y = this.y;
		}
		if (!h.shown) {
			h.shown = true;
			this.#o.held(true);
		}
		if (h.pull === 'side') this.#o.sweep?.move(dx);
		else this.#drag(h, h.y + at.y - h.from.y);
		return true;
	}

	/** The sheet goes with the finger; past an end it gives like rubber, and past its fullest its content goes on. */
	#drag(h: Hold, to: number): void {
		const floor = this.#o.floor();
		if (to < 0) {
			if (h.body && this.#scrolls()) {
				this.#o.scroller.scrollTop = -to;
				this.put(0);
			} else this.put(-rubber(-to, 220));
			return;
		}
		if (h.body && this.y <= 0 && this.#o.scroller.scrollTop > 0) this.#o.scroller.scrollTop = 0;
		this.put(to > floor && !this.#o.loose ? floor + rubber(to - floor, 260) : to);
	}

	/** The finger leaves, or is taken away (`lost`); true when it was a drag, so the click that follows is not a press. */
	up(t: number, lost = false): boolean {
		const h = this.#hold;
		if (!h) return false;
		this.#hold = null;
		const speed = lost ? 0 : speedOf(h.marks, 'y', t);
		if (h.shown) this.#o.held(false);
		if (h.pull === 'side') {
			const dx = (h.marks.at(-1)?.x ?? h.from.x) - h.from.x;
			this.#o.sweep?.done(lost ? 0 : sweptTo(dx, speedOf(h.marks, 'x', t)));
		} else if (h.pull === 'scroll') {
			if (!h.native) this.#coast(-speed);
		} else if (h.pull === 'move') {
			if (h.body && this.y <= 0 && this.#o.scroller.scrollTop > 0) {
				this.put(0);
				this.#coast(-speed);
			} else this.#o.letGo(speed);
		}
		return h.far;
	}

	/** The wheel, or two fingers on a trackpad: each push is one height, and once it is full the content's own scroll.
	 * True when the page must not scroll with it. */
	wheel(t: number, dx: number, dy: number, on: On): boolean {
		const w = this.#wheel;
		if (t - w.t > PUSH_GAP_MS) {
			w.sum = 0;
			if (Math.abs(dx) > Math.abs(dy) * 1.2) w.kind = on.head && this.#o.sweep ? 'side' : 'none';
			else {
				const more = dy > 0 || this.#o.scroller.scrollTop > 0;
				w.kind = this.full && this.#scrolls() && on.body && more ? 'scroll' : 'step';
			}
		}
		w.t = t;
		if (w.kind === 'none' || w.kind === 'scroll') return false;
		if (w.kind === 'done') return true;
		w.sum += w.kind === 'side' ? dx : dy;
		if (Math.abs(w.sum) < PUSH) return true;
		const by = w.sum > 0 ? 1 : -1;
		if (w.kind === 'side') this.#o.sweep?.done(by);
		else this.#o.step(by);
		w.kind = 'done';
		return true;
	}
}
