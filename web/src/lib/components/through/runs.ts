/** The ways the dial gets from one place to another (MA-501): a spring for a step, which takes up the speed a finger left it
 * with, and a glide with an end for a long way. Each says where it is after so many ms. Pure. */
import { mix } from './sums.ts';

export interface Run {
	to: number;
	/** The place, its speed in places a second, and whether it is there. */
	at: (ms: number) => { x: number; v: number; done: boolean };
}

/** Just under the edge of swinging: it goes past by less than a hundredth, which reads as weight. */
const DAMP = 0.9;

export function springRun(o: { from: number; to: number; v: number; ms: number; step: number }): Run {
	const pace = (Math.PI * 2) / (o.ms / 1000);
	const wave = pace * Math.sqrt(1 - DAMP * DAMP);
	const a = o.from - o.to;
	const b = (o.v + DAMP * pace * a) / wave;
	// near enough that nobody sees it put in place: a few thousandths of a radian
	const [close, slow] = [0.003 / Math.max(0.05, o.step), 0.05 / Math.max(0.05, o.step)];
	return {
		to: o.to,
		at(ms) {
			const t = ms / 1000;
			const fade = Math.exp(-DAMP * pace * t);
			const [cos, sin] = [Math.cos(wave * t), Math.sin(wave * t)];
			const x = o.to + fade * (a * cos + b * sin);
			const v = fade * ((b * wave - DAMP * pace * a) * cos - (a * wave + DAMP * pace * b) * sin);
			const done = Math.abs(x - o.to) < close && Math.abs(v) < slow;
			return done ? { x: o.to, v: 0, done } : { x, v, done };
		}
	};
}

/** Gets going over its first part, then slows all the way; its speed never jumps. */
const SET_OFF = 0.18;
const REST = 1 / ((1 - SET_OFF) ** 2 * (1 + SET_OFF / 2));
const START = (3 * REST * (1 - SET_OFF) ** 2) / (2 * SET_OFF);
export const longWay = (t: number): number => (t < SET_OFF ? START * t * t : 1 - REST * (1 - t) ** 3);

export function glideRun(o: { from: number; to: number; ms: number; ease: (t: number) => number }): Run {
	const place = (ms: number): number => mix(o.from, o.to, o.ease(Math.min(1, ms / o.ms)));
	return {
		to: o.to,
		at: (ms) =>
			ms >= o.ms ? { x: o.to, v: 0, done: true } : { x: place(ms), v: (place(ms + 1) - place(ms)) * 1000, done: false }
	};
}
