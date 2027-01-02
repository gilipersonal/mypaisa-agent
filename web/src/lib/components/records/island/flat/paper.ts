/** What the drawn island is cut from (MA-501): flat faces in the 3D one's colours, each shaded by the way it looks, laid
 * from the back to the front through the engine's own camera, so that a height is as true here as in 3D. */
import { PicPen } from '#lib/pictures/pen.ts';
import type { Shape } from '#lib/world/flat/pen.ts';
import { mixed } from '#lib/world/paint.ts';
import { TAU } from '#lib/world/shapes.ts';
import { clamp, mix } from '../../../through/sums.ts';
import type { Put, Vec3 } from '../../../through/types.ts';
import type { Lamps, Role } from '../keys.ts';
import type { Tale } from '../tale.ts';

export type Hex = `#${string}`;
type Seen = ReturnType<Put>;

export function inksOf(tone: Tale['tone'], night: boolean) {
	const p = new PicPen({ tone, night, small: false });
	// the green's own pale steps are grey on paper: it goes paler through the leaf's
	const green = tone === 'c3';
	const lit = green ? p.mix('tone', 'leaf-wash', 0.5) : p.c('tone-lit');
	const pale = green ? p.mix('tone', 'leaf-wash', 0.7) : p.c('tone-pale');
	const wash = green ? p.mix('tone', 'leaf-wash', 0.88) : p.c('tone-wash');
	return {
		tone: p.c('tone'),
		roof: p.mix('tone', 'tone-dark', 0.3),
		line: p.c('tone-dark'),
		lit,
		pale,
		wash,
		ground: p.mix(pale, lit, 0.16),
		wall: p.c('cream'),
		gold: p.c('gold'),
		ink: p.c('ink'),
		sand: p.c('sand'),
		stone: p.c('stone-pale'),
		leaf: p.c('leaf'),
		red: p.c('c1'),
		redDeep: p.c('c1-deep'),
		grew: p.c('c3'),
		bronze: p.mix('gold', 'c4', night ? 0.3 : 0.42),
		shadow: p.c('ink'),
		/** What steps back goes into this. */
		far: night ? p.c('navy') : wash
	};
}
export type Inks = ReturnType<typeof inksOf>;

/** How much of each colour the night lets through, red, green and blue. */
const MOON: Vec3 = [0.5, 0.58, 0.98];
/** A colour with this much light on it: less of each of its three, as light takes them. */
function under(col: Hex, light: Vec3): Hex {
	const one = (i: number): string => {
		const seen = parseInt(col.slice(1 + i * 2, 3 + i * 2), 16) * Math.pow(light[i] ?? 1, 1 / 2.2);
		return Math.round(Math.min(255, seen)).toString(16).padStart(2, '0');
	};
	return `#${one(0)}${one(1)}${one(2)}`;
}
export const blend = (from: Hex, to: Hex, much: number): Hex => mixed(from, to, much) as Hex;

interface Say {
	role?: Role | 'rest';
	/** The id of the stop a coin came with. */
	own?: string;
	alpha?: number;
	/** Lit by itself. */
	glow?: boolean;
}
export interface FaceSay extends Say {
	/** It is seen from behind too. */
	both?: boolean;
}

const near = (n: number): string => String(Math.round(n * 10) / 10);
const wayOf = (points: readonly Seen[]): string =>
	points.map(({ x, y }, i) => `${i ? 'L' : 'M'}${near(x)} ${near(y)}`).join('');

/** A point at an angle, 0 the front and a quarter turn the right. */
export const on = (angle: number, r: number, y = 0): Vec3 => [Math.sin(angle) * r, y, Math.cos(angle) * r];
export const round = (r: number, y: number, n: number, turn = 0, [x, z]: readonly [number, number] = [0, 0]): Vec3[] =>
	Array.from({ length: n }, (_, i) => {
		const a = turn + (i / n) * TAU;
		return [x + Math.sin(a) * r, y, z + Math.cos(a) * r];
	});

/** The way a face looks: round all its corners, for an edge may go in and out. */
function facing(points: readonly Vec3[]): Vec3 {
	const n = points.reduce<Vec3>(
		([x, y, z], [ax, ay, az], i) => {
			const [bx, by, bz] = points[(i + 1) % points.length] ?? [ax, ay, az];
			return [x + (ay - by) * (az + bz), y + (az - bz) * (ax + bx), z + (ax - bx) * (ay + by)];
		},
		[0, 0, 0]
	);
	const long = Math.hypot(...n) || 1;
	return [n[0] / long, n[1] / long, n[2] / long];
}
/** More than 0 where the corners go round the way a clock does not. */
const turned = (q: readonly Seen[]): number =>
	q.reduce((sum, one, i) => {
		const next = q[(i + 1) % q.length] ?? one;
		return sum + next.x * one.y - one.x * next.y;
	}, 0);

export class Paper {
	readonly c: Inks;
	readonly night: boolean;
	#put: Put = () => ({ x: 0, y: 0, k: 1, d: 0 });
	#lamps: Lamps | null = null;
	#sun: Vec3 = [0, 1, 0];
	#sway = 0;
	#things: { z: number; shapes: Shape[] }[] = [];
	/** What is being laid now. */
	#now: Shape[] = [];
	readonly #shades = new Map<string, string>();
	readonly #stamps = new Map<string, Shape[]>();

	constructor(tone: Tale['tone'], night: boolean) {
		this.night = night;
		this.c = inksOf(tone, night);
	}
	/** One frame: what `draw` lays, from the back to the front. */
	frame(o: { put: Put; lamps: Lamps; sway: number; hour: number }, draw: () => void): Shape[] {
		const [side, up] = [-0.75 + o.hour * 1.35, 0.95 - Math.abs(o.hour) * 0.35];
		this.#sun = [Math.sin(side) * Math.cos(up), Math.sin(up), Math.cos(side) * Math.cos(up)];
		this.#put = o.put;
		this.#lamps = o.lamps;
		this.#sway = o.sway;
		this.#things = [];
		draw();
		return this.#things.sort((a, b) => a.z - b.z).flatMap(({ shapes }) => shapes);
	}
	see(v: Vec3): Seen {
		return this.#put(v);
	}
	/** What stands still leans against the turn. */
	still([x, y, z]: Vec3): Vec3 {
		const [sin, cos] = [Math.sin(this.#sway), Math.cos(this.#sway)];
		return [x * cos + z * sin, y, z * cos - x * sin];
	}
	dim({ role = 'rest', own }: Say): number {
		return this.#lamps?.dim(role, own) ?? 0;
	}
	/** Faces keep the order they are laid in; things go from the furthest to the nearest. */
	thing(z: number, draw: () => void, at?: Shape['at']): void {
		const [was, own] = [this.#now, [] as Shape[]];
		this.#now = own;
		draw();
		this.#now = was;
		this.#things.push({ z, shapes: at ? [{ tag: 'g', at, kids: own }] : own });
	}
	lay(...shapes: Shape[]): void {
		this.#now.push(...shapes);
	}
	/** A colour in its light, as far back as its part has stepped. */
	shade(col: Hex, say: Say, normal?: Vec3): string {
		const [sx, sy, sz] = this.#sun;
		const sun = normal ? Math.max(0, normal[0] * sx + normal[1] * sy + normal[2] * sz) : 0.74;
		const light = Math.round((0.66 + 0.46 * sun) * 40) / 40;
		const dim = Math.round(this.dim(say) * 20) / 20;
		const key = `${col} ${String(light)} ${String(dim)} ${String(say.glow)}`;
		const there = this.#shades.get(key);
		if (there) return there;
		const moon: Vec3 = this.night ? MOON : [1, 1, 1];
		const seen = say.glow ? col : under(col, [moon[0] * light, moon[1] * light, moon[2] * light]);
		const made = dim ? blend(seen, this.c.far, 0.55 * dim) : seen;
		this.#shades.set(key, made);
		return made;
	}
	#said({ role = 'rest', own, alpha = 1 }: Say): Shape['at'] {
		const part = own ?? (role === 'rest' ? undefined : role);
		return { ...(alpha === 1 ? {} : { opacity: alpha }), ...(part === undefined ? {} : { 'data-part': part }) };
	}
	/** Its corners go round the way a clock does not, seen from outside. One that looks away is not laid. */
	face(points: readonly Vec3[], col: Hex, say: FaceSay = {}): void {
		const q = points.map((v) => this.see(v));
		const way = turned(q);
		if (!say.both && way <= 0) return;
		const fill = this.shade(col, say, facing(points));
		// a hair of its own colour closes the seam between two faces
		const hair = say.alpha === undefined ? { stroke: fill, 'stroke-width': 0.7, 'stroke-linejoin': 'round' } : {};
		this.#now.push({ tag: 'path', at: { d: `${wayOf(q)}Z`, fill, ...hair, ...this.#said(say) }, kids: [] });
	}
	/** Several lines of one thickness, given in the world's units. */
	lines(list: readonly (readonly Vec3[])[], col: Hex, wide: number, say: Say & { shut?: boolean } = {}): void {
		const seen = list.map((line) => line.map((v) => this.see(v)));
		const k = seen[0]?.[0]?.k ?? 1;
		const at = {
			d: seen.map((q) => wayOf(q) + (say.shut ? 'Z' : '')).join(''),
			fill: 'none',
			stroke: this.shade(col, say),
			'stroke-width': Math.round(Math.max(0.5, wide * k) * 10) / 10,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round'
		};
		this.#now.push({ tag: 'path', at: { ...at, ...this.#said(say) }, kids: [] });
	}
	/** Its sides, and its top where that has a colour. */
	drum(
		o: { r: number; from: number; to: number; sides: number; at?: readonly [number, number]; col: Hex; top?: Hex },
		say: Say = {}
	): void {
		const [low, high] = [round(o.r, o.from, o.sides, 0, o.at), round(o.r, o.to, o.sides, 0, o.at)];
		low.forEach((a, i) => {
			const j = (i + 1) % o.sides;
			const [b, c, d] = [low[j], high[j], high[i]];
			if (b && c && d) this.face([a, b, c, d], o.col, say);
		});
		if (o.top) this.face(high, o.top, say);
	}
	/** On the ground, away from the sun. */
	shadow([x, y, z]: Vec3, r: number, long: number): void {
		const [sx, , sz] = this.#sun;
		const q = round(r, y, 16, 0, [x - sx * long, z - sz * long]).map((v) => this.see(v));
		const at = { d: `${wayOf(q)}Z`, fill: this.c.shadow, opacity: this.night ? 0.3 : 0.15 };
		this.#now.push({ tag: 'path', at, kids: [] });
	}
	/** What is small or round is a cut-out that always turns its face to us, in units of its own: x to the right, y up from
	 * its foot. Its shapes are made once for each light and then only moved. */
	stamp(
		name: string,
		at: Vec3,
		size: number,
		make: (cut: Cut) => Shape[],
		say: Say & { wide?: number; tall?: number } = {}
	): void {
		const key = `${name} ${String(Math.round(this.dim(say) * 20))}`;
		let kids = this.#stamps.get(key);
		if (!kids) {
			kids = make(cutOf((col, glow) => this.shade(col, { ...say, glow })));
			this.#stamps.set(key, kids);
		}
		const { x, y, k } = this.see(at);
		const [across, up] = [k * size * (say.wide ?? 1), k * size * (say.tall ?? 1)];
		const transform = `translate(${near(x)} ${near(y)}) scale(${across.toFixed(3)} ${up.toFixed(3)})`;
		this.#now.push({ tag: 'g', at: { transform, ...this.#said(say) }, kids });
	}
}

type Spot = readonly [x: number, y: number];
export interface Cut {
	poly: (col: Hex, points: readonly Spot[]) => Shape;
	box: (col: Hex, x: number, y: number, w: number, h: number) => Shape;
	dot: (col: Hex, x: number, y: number, r: number) => Shape;
	/** The same, lit by itself. */
	glow: Pick<Cut, 'poly' | 'box' | 'dot'>;
}
/** Finer than the eye: a unit is some tens of px. */
const fine = (n: number): number => Math.round(n * 1e3) / 1e3;
function cutOf(shade: (col: Hex, glow: boolean) => string): Cut {
	const made = (glow: boolean): Cut['glow'] => {
		const poly: Cut['poly'] = (col, points) => {
			const d = `${points.map(([x, y], i) => `${i ? 'L' : 'M'}${String(fine(x))} ${String(fine(-y))}`).join('')}Z`;
			return { tag: 'path', at: { d, fill: shade(col, glow) }, kids: [] };
		};
		return {
			poly,
			box: (col, x, y, w, h) =>
				poly(col, [
					[x, y],
					[x + w, y],
					[x + w, y + h],
					[x, y + h]
				]),
			// the pen writes two decimals, and a unit here is some tens of px: a round is a path, written finer
			dot: (col, x, y, r) => {
				const [left, across] = [String(fine(x - r)), String(fine(2 * r))];
				const arc = `a${String(fine(r))} ${String(fine(r))} 0 1 0`;
				const d = `M${left} ${String(fine(-y))}${arc} ${across} 0${arc} -${across} 0Z`;
				return { tag: 'path', at: { d, fill: shade(col, glow) }, kids: [] };
			}
		};
	};
	return { ...made(false), glow: made(true) };
}
export const hang = (from: Vec3, to: Vec3, top: number, sag: number): Vec3[] =>
	Array.from({ length: 7 }, (_, i) => {
		const t = clamp(i / 6, 0, 1);
		return [mix(from[0], to[0], t), from[1] + top - Math.sin(t * Math.PI) * sag, mix(from[2], to[2], t)];
	});
