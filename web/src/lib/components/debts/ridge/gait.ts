/** How the walker walks (MA-496, 1d). A foot on the ground stays where it is while the body goes over it; the other swings
 * past, bends at the knee and comes down on the slope. All of it goes by the distance covered, never by a clock, so they
 * stop when the walker does. Lengths are the figure's own: it is some 70 tall, with its feet at 0, 0. */
import { clamp, mix } from '#lib/world/ring.ts';
import { pt } from './paper.ts';

const STRIDE = 9.5;
const HIP = { x: 0.2, y: -25 };
const THIGH = 11.4;
const SHIN = 10.6;
/** The slope a foot takes on, up a little and down a good deal. */
const lean = (slope: number): number => clamp(slope, -0.2, 0.62);
/** On a slope the steps are shorter and the knees bend, so that the lower foot reaches the ground without a leg stretching. */
const strideOn = (slope: number): number => STRIDE * (1 - 0.5 * Math.abs(lean(slope)));
const hipOn = (slope: number): number => HIP.y + 7 * Math.abs(lean(slope));
const degrees = (a: number): number => (a * 180) / Math.PI;

export interface Leg {
	/** Hip, knee and ankle, and how the boot is placed. */
	bones: string;
	boot: string;
}

/** A leg as two bones. `at` is where it is in one stride, 0 to 1; `live` how much of a full stride it takes. */
export function legAt(at: number, live: number, slope: number, way: 1 | -1): Leg {
	const ph = at - Math.floor(at);
	const stride = strideOn(slope);
	const hip = hipOn(slope);
	let x: number;
	let y = 0;
	let tip: number;
	if (ph < 0.6) {
		// on the ground: the heel comes down first, and leaves it first
		x = stride * (1 - ph / 0.3);
		tip = ph > 0.46 ? ((ph - 0.46) / 0.14) * 26 : ph < 0.08 ? -14 * (1 - ph / 0.08) : 0;
	} else {
		const q = (ph - 0.6) / 0.4;
		const z = q * q * (3 - 2 * q);
		x = stride * (2 * z - 1);
		y = -6.5 * Math.sin(q * Math.PI);
		tip = mix(26, -14, z);
	}
	x *= live;
	y = y * live + lean(slope) * x * way;
	const ax = x - 0.6;
	// up on the toe, the ankle is higher
	const ay = y - 3.4 - Math.max(0, tip / 26) * 2.4 * live;
	const dx = ax - HIP.x;
	const dy = ay - hip;
	const d = Math.min(THIGH + SHIN - 0.1, Math.hypot(dx, dy));
	const bend = clamp((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d), -1, 1);
	const turn = Math.atan2(dy, dx) - Math.acos(bend);
	return {
		bones: `M${pt(HIP.x, hip)} L${pt(HIP.x + THIGH * Math.cos(turn), hip + THIGH * Math.sin(turn))} L${pt(ax, ay)}`,
		boot: `translate(${pt(ax, ay)}) rotate(${(tip * live + degrees(Math.atan(lean(slope))) * way).toFixed(1)})`
	};
}

export interface Step {
	near: Leg;
	far: Leg;
	way: 1 | -1;
	/** How the body, the scarf's end and the lantern hang, as transforms; `none` at rest. */
	body: string;
	tail: string;
	lamp: string;
	/** The light on the ground lies along it, in degrees. */
	pool: number;
}

const turned = (degrees: number): string => `rotate(${degrees.toFixed(1)}deg)`;

/** The figure on its way. It is told where it stands and answers how it looks there. */
export class Gait {
	readonly #size: number;
	#x: number | null = null;
	#ph = 0.16;
	#live = 0;
	#way: 1 | -1 = 1;

	constructor(size: number) {
		this.#size = size;
	}

	/** Put down, feet a little apart, facing the way to go. */
	stand(slope = 0): Step {
		this.#live = 0;
		this.#ph = 0.16;
		this.#way = 1;
		return {
			near: legAt(0.09, 0.5, slope, 1),
			far: legAt(0.49, 0.5, slope, 1),
			way: 1,
			body: 'none',
			tail: 'none',
			lamp: 'none',
			pool: degrees(Math.atan(lean(slope)))
		};
	}

	/** On to `x`, in px. */
	walk(x: number, slope: number): Step {
		const d = this.#x === null ? 0 : x - this.#x;
		this.#x = x;
		if (Math.abs(d) > 0.3) this.#way = d < 0 ? -1 : 1;
		const way = this.#way;
		const far = Math.abs(d);
		this.#live = Math.min(1, this.#live + 0.2);
		// a throw across the whole range is a run, not a blur
		this.#ph += Math.min(0.13, (far / this.#size) * (0.3 / strideOn(slope)));
		const s = this.#ph * Math.PI * 2;
		return {
			near: legAt(this.#ph, this.#live, slope, way),
			far: legAt(this.#ph + 0.5, this.#live, slope, way),
			way,
			body: `translateY(${(-0.9 - 0.9 * Math.sin(s * 2)).toFixed(1)}px) ${turned(2 + Math.min(4, far * 0.25))}`,
			tail: turned(Math.sin(s) * 7 - 3 - Math.min(12, far * 0.8)),
			lamp: turned(Math.sin(s - 0.6) * 9 + Math.min(14, far * 0.7)),
			pool: degrees(Math.atan(lean(slope))) * way
		};
	}

	/** Moved without a step: carried, or there at once. */
	put(x: number): void {
		this.#x = x;
	}
}
