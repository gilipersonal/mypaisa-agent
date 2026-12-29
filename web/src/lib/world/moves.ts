/** How things move in the world (MA-497): numbers that glide to where they are told, and the one soft spring that whatever
 * is turned by hand settles on. The time is always passed in, so nothing here has a clock and a test can step through. */
import { clamp, mix, TAU } from './ring.ts';

export type Ease = (t: number) => number;

/** Leaves gently and lands gently, a little sooner than halfway: how the camera travels. */
export const glide: Ease = (t) => (t < 0.42 ? 0.42 * Math.pow(t / 0.42, 2.4) : 1 - 0.58 * Math.pow((1 - t) / 0.58, 3));
export const out: Ease = (t) => 1 - Math.pow(1 - t, 3);
export const fall: Ease = (t) => t * t;
export const even: Ease = (t) => t;

interface Move {
	/** Left out until it starts, when it waits: it goes from wherever the number is then. */
	from: number | undefined;
	to: number;
	starts: number;
	ms: number;
	ease: Ease;
	done?: (() => void) | undefined;
}

/** Named numbers, each still or on its way. */
export class Dials {
	readonly #at = new Map<string, number>();
	readonly #moves = new Map<string, Move>();

	constructor(start: Readonly<Record<string, number>> = {}) {
		for (const [name, value] of Object.entries(start)) this.#at.set(name, value);
	}

	get(name: string): number {
		return this.#at.get(name) ?? 0;
	}

	/** Where it will be once it has stopped. */
	goal(name: string): number {
		return this.#moves.get(name)?.to ?? this.get(name);
	}

	/** At once, ending any move it was on. */
	set(name: string, value: number): void {
		this.#moves.delete(name);
		this.#at.set(name, value);
	}

	/** Answers whether there is anything to do: a number already there, and not on its way elsewhere, stays. */
	move(
		name: string,
		to: number,
		how: { now: number; ms: number; ease?: Ease; wait?: number; done?: () => void }
	): boolean {
		if (how.ms <= 0) {
			this.set(name, to);
			how.done?.();
			return true;
		}
		if (this.get(name) === to && !this.#moves.has(name)) {
			how.done?.();
			return false;
		}
		this.#moves.set(name, {
			from: how.wait ? undefined : this.get(name),
			to,
			starts: how.now + (how.wait ?? 0),
			ms: how.ms,
			ease: how.ease ?? out,
			done: how.done
		});
		return true;
	}

	/** On to `now`. `changed` when any number moved, `live` while any has further to go. */
	tick(now: number): { live: boolean; changed: boolean } {
		let live = false;
		let changed = false;
		const ended: (() => void)[] = [];
		for (const [name, m] of this.#moves) {
			if (now < m.starts) {
				live = true;
				continue;
			}
			m.from ??= this.get(name);
			const t = clamp((now - m.starts) / m.ms, 0, 1);
			this.#at.set(name, t >= 1 ? m.to : mix(m.from, m.to, m.ease(t)));
			changed = true;
			if (t < 1) live = true;
			else {
				this.#moves.delete(name);
				if (m.done) ended.push(m.done);
			}
		}
		// after the loop: what follows a move may start another
		for (const f of ended) f();
		return { live: live || this.#moves.size > 0, changed };
	}
}

/** Something that is turned: the ring of islands, or the things of one island. `x` is where it is, in steps; `to` where
 * it is going, or was last. */
export class Turn {
	x = 0;
	/** Steps a second. */
	v = 0;
	to = 0;
	#spring: { since: number; w: number; a: number; b: number } | null = null;

	/** Just under critical: it passes its place once, by a hair, and comes to rest. */
	static readonly DAMP = 0.8;

	get moving(): boolean {
		return this.#spring !== null;
	}

	/** Which whole step it shows, or is about to. */
	get goal(): number {
		return this.#spring ? this.to : this.x;
	}

	put(to: number): void {
		this.x = this.to = to;
		this.v = 0;
		this.#spring = null;
	}

	/** Taken hold of: it stays where it is, wherever it was going. */
	hold(): void {
		this.#spring = null;
	}

	/** Off to `to`, from wherever it is and however fast it goes. */
	spring(to: number, ms: number, now: number): void {
		if (ms <= 0) {
			this.put(to);
			return;
		}
		const z = Turn.DAMP;
		const w = TAU / (clamp(ms, 200, 2000) / 1000);
		const a = this.x - to;
		this.to = to;
		this.#spring = { since: now, w, a, b: (this.v + z * w * a) / (w * Math.sqrt(1 - z * z)) };
	}

	/** On to `now`; true while it has further to go. */
	tick(now: number): boolean {
		const c = this.#spring;
		if (!c) return false;
		const z = Turn.DAMP;
		const t = (now - c.since) / 1000;
		const fade = Math.exp(-z * c.w * t);
		const wd = c.w * Math.sqrt(1 - z * z);
		const cos = Math.cos(wd * t);
		const sin = Math.sin(wd * t);
		const off = fade * (c.a * cos + c.b * sin);
		this.v = fade * ((c.b * wd - z * c.w * c.a) * cos - (c.a * wd + z * c.w * c.b) * sin);
		this.x = this.to + off;
		if (t > 0.25 && Math.abs(off) < 0.0009 && Math.abs(this.v) < 0.012) {
			this.put(this.to);
			return false;
		}
		return true;
	}
}

/** What hangs from the ring lags behind when it turns, and comes to rest once. */
export class Swing {
	q = 0;
	#v = 0;
	#was = 0;

	still(): void {
		this.q = this.#v = 0;
	}

	/** `v` is how fast the ring turns now. True while it swings. */
	tick(v: number, dt: number): boolean {
		if (dt <= 0) return this.q !== 0;
		const push = clamp((v - this.#was) / dt, -60, 60);
		this.#was = v;
		// small steps, or a slow frame would make it swing wider instead of less
		const steps = Math.ceil(dt / 0.008);
		const h = dt / steps;
		for (let i = 0; i < steps; i++) {
			this.#v += (-52 * this.q - 7.4 * this.#v + push * 0.16) * h;
			this.q = clamp(this.q + this.#v * h, -0.5, 0.5);
		}
		if (Math.abs(this.q) > 0.0012 || Math.abs(this.#v) > 0.01) return true;
		this.still();
		return false;
	}
}
