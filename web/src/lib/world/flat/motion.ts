/** How things move in the drawn world (MA-497): numbers that go from one value to another in their time, and one spring for
 * the ring. No page and no clock of its own: whoever draws says how long has gone by. */

export type Ease = (t: number) => number;

export const clamp = (x: number, low: number, high: number): number => Math.max(low, Math.min(high, x));
export const between = (a: number, b: number, t: number): number => a + (b - a) * t;
/** From one size to another as the eye sees it: each moment larger by the same factor. */
export const sizes = (a: number, b: number, t: number): number =>
	Math.exp(between(Math.log(Math.max(1e-6, a)), Math.log(Math.max(1e-6, b)), t));
export const soft = (x: number): number => {
	const t = clamp(x, 0, 1);
	return t * t * (3 - 2 * t);
};

/** CSS's cubic-bezier. */
export function bezier(a: number, b: number, c: number, d: number): Ease {
	const at = (p: number, q: number, t: number): number => 3 * p * t * (1 - t) ** 2 + 3 * q * t * t * (1 - t) + t ** 3;
	return (x) => {
		if (x <= 0) return 0;
		if (x >= 1) return 1;
		let low = 0;
		let high = 1;
		for (let i = 0; i < 18; i++) {
			const mid = (low + high) / 2;
			if (at(a, c, mid) < x) low = mid;
			else high = mid;
		}
		return at(b, d, (low + high) / 2);
	};
}

export const FLY = bezier(0.45, 0.05, 0.12, 1);
export const OUT = bezier(0.22, 1, 0.36, 1);
export const DROP: Ease = (t) => t * t;

interface Move {
	from: number;
	to: number;
	gone: number;
	ms: number;
	ease: Ease;
}

/** Named numbers, each still or on its way. */
export class Dials {
	private now = new Map<string, number>();
	private moves = new Map<string, Move>();

	get(name: string, otherwise = 0): number {
		return this.now.get(name) ?? otherwise;
	}
	/** Where it will be when it has come to rest. */
	aim(name: string, otherwise = 0): number {
		return this.moves.get(name)?.to ?? this.get(name, otherwise);
	}
	set(name: string, to: number): void {
		this.moves.delete(name);
		this.now.set(name, to);
	}
	move(name: string, to: number, ms: number, ease: Ease = OUT): void {
		const from = this.now.get(name);
		if (ms <= 0 || from == null) this.set(name, to);
		else if (this.aim(name) !== to || from !== to) this.moves.set(name, { from, to, gone: 0, ms, ease });
	}
	/** Moves everything on by `ms`; true while something is still on its way. */
	step(ms: number): boolean {
		for (const [name, m] of this.moves) {
			m.gone += ms;
			if (m.gone >= m.ms) this.set(name, m.to);
			else this.now.set(name, m.from + (m.to - m.from) * m.ease(m.gone / m.ms));
		}
		return this.moves.size > 0;
	}
}

/** The ring's spring: soft, a little under critical, so it comes to rest with one breath. */
export class Spring {
	to: number;
	v: number;
	private w: number;

	constructor(to: number, v: number, ms: number) {
		this.to = to;
		this.v = v;
		this.w = 6200 / ms;
	}
	/** Where it is `ms` after being at `x`; exactly `to` once it is still. */
	step(x: number, ms: number): number {
		let at = x;
		for (let left = ms / 1000; left > 0; left -= 0.004) {
			const t = Math.min(left, 0.004);
			this.v += (-this.w * this.w * (at - this.to) - 2 * 0.84 * this.w * this.v) * t;
			at += this.v * t;
		}
		return Math.abs(at - this.to) < 0.0006 && Math.abs(this.v) < 0.01 ? this.to : at;
	}
}
