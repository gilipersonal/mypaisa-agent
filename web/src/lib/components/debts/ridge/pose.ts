/** How the sheets of the range stand (MA-496, 1d): folded flat, rising like a page of a pop-up book, or one of them lifted
 * out as its own mountain. All of it is worked out as one `matrix()` a sheet, so nothing is drawn again while it moves, and
 * each sheet is laid down along the straight lines that run closest to its own foot and to what is under it, so that
 * nothing ever parts from what it lies on. No clock and no page in here: the component says how far each move has come. */
import { clamp, mix } from '#lib/world/ring.ts';
import type { MonthNo, RidgeMark } from '../parts.ts';
import { indexOf, lengthAt, ownOf, pick, type Laid, type Lay, type Own } from './lay.ts';

/** How much lower the rest stand while one is lifted. */
export const BACK = 0.16;

/** A sheet's stance. `a` is how tall it stands, 1 being true to the figures; `lift` how far it has come out of the range;
 * `swell` the little it grows over its size on the way. */
export interface Stance {
	a: number;
	lift: number;
	swell: number;
}

/** The one that is coming out of the range, or is out. */
interface Lifting {
	s: Laid;
	q: Stance;
	own: Own;
}

/** A straight line: `slope * x + at`. */
type Line = readonly [slope: number, at: number];

/* ---------- how a sheet of paper moves, 0 to 1 ---------- */

export const inOut = (p: number): number => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
/** Down: it lifts a little, falls, and settles once. */
export function fall(p: number): number {
	if (p < 0.2) return -0.1 * Math.sin((p / 0.2) * (Math.PI / 2));
	if (p < 0.62) return -0.1 + 1.1 * Math.pow((p - 0.2) / 0.42, 2);
	return 1 - 0.06 * Math.sin(((p - 0.62) / 0.38) * Math.PI);
}
/** Up: a page of a pop-up book, over by a little, then still. */
export function rise(p: number): number {
	const q = clamp(p, 0, 1);
	return q < 0.62 ? 1.06 * (1 - Math.pow(1 - q / 0.62, 2.6)) : 1 + 0.03 * (1 + Math.cos(((q - 0.62) / 0.38) * Math.PI));
}
/** Out of the range: it leaves gently and is there a little before its time. */
export function glideOut(p: number): number {
	const q = p * p * (3 - 2 * p);
	return 1 - Math.pow(1 - q, 1.7);
}
/** What it grows over its own size as it comes forward, and gives back. */
export const swellOf = (p: number): number => 1 + 0.05 * Math.sin(clamp((p - 0.5) / 0.5, 0, 1) * Math.PI);

/** The straight line that runs closest to a sheet's edge, over the months it is there. */
function closest(xs: readonly number[], ys: readonly number[]): Line {
	const n = xs.length;
	let x = 0;
	let y = 0;
	let xy = 0;
	let xx = 0;
	xs.forEach((q, i) => {
		const v = pick(ys, i);
		x += q;
		y += v;
		xy += q * v;
		xx += q * q;
	});
	const d = n * xx - x * x;
	const slope = Math.abs(d) > 1e-9 ? (n * xy - x * y) / d : 0;
	return [slope, (y - slope * x) / (n || 1)];
}

const matrix = (...z: [number, number, number, number, number, number]): string =>
	`matrix(${z.map((q) => q.toFixed(5)).join(',')})`;

/** The range as it stands at this moment, for whoever draws it and for whoever stands something on it. */
export class Pose {
	readonly lay: Lay;
	readonly stances: Stance[];
	readonly #foot: Line[];
	readonly #on: Line[][];
	readonly #owns = new Map<string, Own>();

	constructor(lay: Lay) {
		this.lay = lay;
		this.stances = lay.sheets.map(() => ({ a: 1, lift: 0, swell: 1 }));
		const xs = lay.t.map((m) => lay.x(m));
		const fits = lay.sheets.map((s, j) => {
			const upTo = Math.max(2, s.last);
			const over = xs.slice(0, upTo);
			return {
				foot: closest(
					over,
					s.under.slice(0, upTo).map((u) => lay.y(u))
				),
				on: lay.sheets.slice(0, j).map((q) =>
					closest(
						over,
						q.v.slice(0, upTo).map((v) => v * lay.k)
					)
				)
			};
		});
		this.#foot = fits.map((f) => f.foot);
		this.#on = fits.map((f) => f.on);
	}

	own(s: Laid): Own {
		const had = this.#owns.get(s.id);
		if (had) return had;
		const own = ownOf(this.lay, s);
		this.#owns.set(s.id, own);
		return own;
	}

	/** How tall it stands in the range: nothing of it is left there once it is lifted out. */
	#stands(j: number): number {
		const q = this.stances[j];
		return q ? q.a * (1 - q.lift) + q.lift * 0.001 : 1;
	}

	/** `[b, a, c]` of `matrix(1, b, 0, a, 0, c)`. */
	#lean(j: number, stands: (j: number) => number): [number, number, number] {
		const own = stands(j);
		const [slope, at] = this.#foot[j] ?? [0, 0];
		let b = (1 - own) * slope;
		let c = (1 - own) * at;
		this.#on[j]?.forEach(([s, y], i) => {
			const gone = 1 - stands(i);
			b += gone * s;
			c += gone * y;
		});
		return [b, own, c];
	}

	/** A sheet in the range. */
	inRange(j: number): string {
		const [b, a, c] = this.#lean(j, (i) => this.#stands(i));
		return matrix(1, b, 0, a, 0, c);
	}

	/** A sheet on its way out of the range: from exactly where it lies there to its own mountain. */
	asOwn(j: number): string {
		const { lay } = this;
		const s = lay.sheets[j];
		const q = this.stances[j];
		if (!s || !q) return 'none';
		const { times, px, qx } = this.own(s);
		const [b, a, c] = this.#lean(j, (i) => this.stances[i]?.a ?? 1);
		const [slope, at] = this.#foot[j] ?? [0, 0];
		const e = q.lift;
		const down = b * qx + a * (slope * qx + at - lay.ground / times) + c;
		return matrix(
			mix(px, 1, e),
			q.swell * mix(px * (b + a * slope), 0, e),
			0,
			q.swell * mix(a / times, q.a, e),
			mix(qx, 0, e),
			lay.ground + q.swell * (mix(down, lay.ground * (1 - q.a), e) - lay.ground)
		);
	}

	/** The one that has come furthest out, if any has. */
	get lifting(): Lifting | null {
		let best: { s: Laid; q: Stance } | null = null;
		this.lay.sheets.forEach((s, j) => {
			const q = this.stances[j];
			if (q && q.lift > 0 && (!best || q.lift > best.q.lift)) best = { s, q };
		});
		const found = best as { s: Laid; q: Stance } | null;
		return found && { ...found, own: this.own(found.s) };
	}

	/** The top of the range there, without the one that is lifted out. */
	#top(month: MonthNo): number {
		const { lay } = this;
		const i = indexOf(lay.t, month);
		const a = Math.floor(i);
		let h = 0;
		lay.sheets.forEach((s, j) => {
			const here = pick(s.v, a);
			h += (here + (pick(s.v, a + 1, here) - here) * (i - a)) * this.#stands(j);
		});
		return lay.ground - h * lay.k;
	}

	x(month: MonthNo, up = this.lifting): number {
		const x = this.lay.x(month);
		return up ? mix(x, up.own.x(month), up.q.lift) : x;
	}

	y(month: MonthNo): number {
		const up = this.lifting;
		return up ? mix(this.#top(month), this.#ownTop(up, month), up.q.lift) : this.#top(month);
	}

	#ownTop({ s, q, own }: Lifting, month: MonthNo): number {
		return this.lay.ground - lengthAt(this.lay.t, s.v, month) * own.k * q.a * q.swell;
	}

	/** Where a mark stands: on the mountain that is lifted if it is that loan's, else on the range, near or standing back. */
	foot(m: Pick<RidgeMark, 'id' | 't'>): { x: number; y: number } {
		const { ground } = this.lay;
		const up = this.lifting;
		const y = this.#top(m.t);
		if (!up) return { x: this.lay.x(m.t), y };
		const e = up.q.lift;
		const mine = m.id === up.s.id || !this.lay.sheets.some((s) => s.id === m.id);
		return mine
			? { x: mix(this.lay.x(m.t), up.own.x(m.t), e), y: mix(y, this.#ownTop(up, m.t), e) }
			: { x: this.lay.x(m.t), y: ground - (ground - y) * (1 - BACK * e) };
	}

	/** The last month there is to walk to. */
	limit(lifted: string | null): MonthNo {
		const s = lifted === null ? undefined : this.lay.sheets.find((q) => q.id === lifted);
		return s ? this.own(s).end : this.lay.final;
	}

	/** The month under an x: the way back of `x`, whatever is lifted and however far. */
	month(x: number, limit: MonthNo = this.lay.final): number {
		const up = this.lifting;
		let a = this.lay.first;
		let b = limit;
		if (x <= this.x(a, up)) return a;
		if (x >= this.x(b, up)) return b;
		for (let i = 0; i < 24; i++) {
			const c = (a + b) / 2;
			if (this.x(c, up) < x) a = c;
			else b = c;
		}
		return (a + b) / 2;
	}

	/** Which sheet is under a finger. A thick one is its own size; a thin one is never less than 24 px to a finger, as far
	 * as its neighbours leave it. */
	hit(x: number, y: number, lifted: string | null): string | null {
		if (lifted !== null) return y <= this.lay.ground + 6 ? lifted : null;
		const { lay } = this;
		const m = this.month(x);
		let h = 0;
		let best: string | null = null;
		let near = Infinity;
		lay.sheets.forEach((s, j) => {
			const a = lengthAt(lay.t, s.v, m) * lay.k * (this.stances[j]?.a ?? 1);
			if (a <= 0) return;
			const far = Math.abs(y - (lay.ground - h - a / 2)) / Math.max(12, a / 2);
			h += a;
			if (far <= near) {
				near = far;
				best = s.id;
			}
		});
		return y > lay.ground + 6 || y < lay.ground - h - 24 ? null : best;
	}
}
