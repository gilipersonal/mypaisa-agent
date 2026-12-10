/** The count-up (MA-390 1c, t9: "the hero's figure, once"): a page's one headline figure counts from nothing to its
 * value over about 750 ms the first time the page shows it, and never again. It lands at once under Reduce Motion and
 * never runs while amounts are hidden. The landed figure is always the decimal string the api sent; only the frames in
 * between are worked out as numbers, and they are shown aria-hidden over the real figure. While the curtain is down the
 * count waits at its start, so it plays as the page reveals. */
import type { Decimal } from '#lib/formatting/money.ts';

export const COUNT_MS = 750;

/** Fast, then settling: the same feel as DS v1's settle curve. */
export function easeOut(t: number): number {
	const k = Math.min(Math.max(t, 0), 1);
	return 1 - (1 - k) ** 3;
}

/** The figure part-way through its count, in whole units: `t` runs from 0 to 1, and at 1 the figure is the amount
 * itself, untouched. */
export function between(amount: Decimal, t: number): Decimal {
	if (t >= 1) return amount;
	const whole = Math.trunc(Number(amount) * easeOut(t));
	return Object.is(whole, -0) ? '0' : String(whole);
}

export interface CountEnv {
	now(): number;
	frame(fn: () => void): number;
	cancel(id: number): void;
	/** The curtain is down: the count holds at its start until it lifts. */
	held(): boolean;
}

export function browserCountEnv(): CountEnv {
	return {
		now: () => performance.now(),
		frame: (fn) => requestAnimationFrame(fn),
		cancel: (id) => {
			cancelAnimationFrame(id);
		},
		held: () => document.documentElement.classList.contains('mp-curtained')
	};
}

/** Runs one count: `show` gets each frame's figure, then `done` once it has landed. Returns a stop for a figure that
 * goes before its count ends. */
export function runCount(
	amount: Decimal,
	show: (frame: Decimal) => void,
	done: () => void,
	env: CountEnv,
	ms = COUNT_MS
): () => void {
	let start: number | undefined;
	let id = 0;
	let stopped = false;
	const tick = () => {
		if (stopped) return;
		if (env.held()) {
			start = undefined;
			show(between(amount, 0));
			id = env.frame(tick);
			return;
		}
		start ??= env.now();
		const t = (env.now() - start) / ms;
		if (t >= 1) {
			done();
			return;
		}
		show(between(amount, t));
		id = env.frame(tick);
	};
	show(between(amount, 0));
	id = env.frame(tick);
	return () => {
		stopped = true;
		env.cancel(id);
	};
}

/** Whether a figure counts when it is first shown: never under Reduce Motion or while amounts are hidden. */
export function counts(wanted: boolean, hidden: boolean, reduced: boolean): boolean {
	return wanted && !hidden && !reduced;
}
