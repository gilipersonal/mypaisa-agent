/** The flat debts are the solid ones' own corners (MA-503), looked at from where an island shows its best side, each face
 * one flat colour. A place is built in as in 3D: `sub` is a place inside it. What is seen is kept first and laid after,
 * when its size is known, so that every picture fills its box and stands on its foot. */
import { TAU } from '#lib/world/shapes.ts';
import type { Vec3 } from '#lib/world/types.ts';
import { arc } from '../bench.ts';
import type { Corner2 } from '../bench.ts';
import { nibOf } from '../debts-shapes.ts';
import type { Line } from '../debts-shapes.ts';
import type { Colour, PicPen } from '../pen.ts';

/** How many of the pen's units one of the solids' is, before the whole is made to fill its box. */
const UNIT = 23;
/** How much of the box a picture fills, from side to side or from foot to top. */
const FULL = 97;

/** What an outline is cut from: how deep it goes back, and what its edges are painted with, those on top apart. */
export interface Depth {
	deep: number;
	side: Colour;
	top?: Colour;
}

/** Where a corner is in the whole; `way` turns a direction, which has no place. */
interface Map3 {
	at: (corner: Vec3) => Vec3;
	way: (corner: Vec3) => Vec3;
}
function inside(map: Map3, at: Vec3, [tx, ty, tz]: Vec3, scale: number): Map3 {
	const [cx, cy, cz] = [Math.cos(tx), Math.cos(ty), Math.cos(tz)];
	const [sx, sy, sz] = [Math.sin(tx), Math.sin(ty), Math.sin(tz)];
	const turned = (corner: Vec3): Vec3 => {
		const [x, y, z] = [corner[0] * scale, corner[1] * scale, corner[2] * scale];
		const [x1, y1] = [x * cz - y * sz, x * sz + y * cz];
		const [x2, z2] = [x1 * cy + z * sy, z * cy - x1 * sy];
		return [x2, y1 * cx - z2 * sx, y1 * sx + z2 * cx];
	};
	return {
		at: (corner) => {
			const [x, y, z] = turned(corner);
			return map.at([x + at[0], y + at[1], z + at[2]]);
		},
		way: (corner) => map.way(turned(corner))
	};
}

/** Where the eye is, and what it has seen so far. */
class Sight {
	readonly pen: PicPen;
	private readonly round: Corner2;
	private readonly above: Corner2;
	private readonly marks: (() => void)[] = [];
	private low: Corner2 = [Infinity, Infinity];
	private high: Corner2 = [-Infinity, -Infinity];

	constructor(pen: PicPen, yaw: number, pitch: number) {
		this.pen = pen;
		this.round = [Math.cos(yaw), Math.sin(yaw)];
		this.above = [Math.cos(pitch), Math.sin(pitch)];
	}
	on([x, y, z]: Vec3): Corner2 {
		const [[cy, sy], [cp, sp]] = [this.round, this.above];
		return [(x * cy - z * sy) * UNIT, -(y * cp - (x * sy + z * cy) * sp) * UNIT];
	}
	/** How much a face that looks this way looks at us; under 0 it is turned away. */
	towards([x, y, z]: Vec3): number {
		const [[cy, sy], [cp, sp]] = [this.round, this.above];
		return (x * sy + z * cy) * cp + y * sp;
	}
	private path(corners: readonly Corner2[], wide = 0): string {
		for (const [x, y] of corners) {
			this.low = [Math.min(this.low[0], x - wide / 2), Math.min(this.low[1], y - wide / 2)];
			this.high = [Math.max(this.high[0], x + wide / 2), Math.max(this.high[1], y + wide / 2)];
		}
		return `M${corners.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`;
	}
	face(fill: Colour, corners: readonly Corner2[]): void {
		const d = `${this.path(corners)}Z`;
		this.marks.push(() => {
			this.pen.path(fill, d);
		});
	}
	line(colour: Colour, corners: readonly Corner2[], wide: number): void {
		const d = this.path(corners, wide);
		this.marks.push(() => {
			this.pen.line(colour, d, wide);
		});
	}
	/** Lays all that was seen in the pen's box, on its foot. */
	layOn(): void {
		const [[left, top], [right, foot]] = [this.low, this.high];
		const k = Math.min(FULL / (right - left), FULL / (foot - top));
		const matrix = [k, 0, 0, k, (-(left + right) / 2) * k, -foot * k].map((n) => n.toFixed(4));
		this.pen.group(`matrix(${matrix.join(' ')})`, () => {
			for (const mark of this.marks) mark();
		});
	}
}

const EVERYWHERE: Map3 = { at: (corner) => corner, way: (corner) => corner };

/** A place to draw in, as `Bench` is one to build in. */
export class Spot {
	private readonly sight: Sight;
	private readonly map: Map3;
	private readonly warp: (corner: Vec3) => Vec3;

	constructor(sight: Sight, map = EVERYWHERE, warp: (corner: Vec3) => Vec3 = (corner) => corner) {
		this.sight = sight;
		this.map = map;
		this.warp = warp;
	}
	sub(at: Vec3, turn: Vec3 = [0, 0, 0], scale = 1): Spot {
		return new Spot(this.sight, inside(this.map, at, turn, scale));
	}
	/** The same place, where every corner is bent before it is laid. */
	bend(warp: (corner: Vec3) => Vec3): Spot {
		return new Spot(this.sight, this.map, warp);
	}
	private on(corner: Vec3): Corner2 {
		return this.sight.on(this.map.at(this.warp(corner)));
	}

	face(fill: Colour, corners: readonly Vec3[]): this {
		this.sight.face(
			fill,
			corners.map((corner) => this.on(corner))
		);
		return this;
	}
	line(colour: Colour, corners: readonly Vec3[], wide: number): this {
		this.sight.line(
			colour,
			corners.map((corner) => this.on(corner)),
			wide
		);
		return this;
	}
	/** An outline standing at `z`: those of its edges that can be seen, then its front. */
	cut(fill: Colour, outline: Line, z: number, depth?: Depth): this {
		const next = (i: number): Corner2 => outline[(i + 1) % outline.length] ?? [0, 0];
		const around = outline.reduce((sum, [x, y], i) => sum + x * next(i)[1] - next(i)[0] * y, 0);
		if (depth) {
			const { deep, side, top = side } = depth;
			outline.forEach(([x, y], i) => {
				const [nx, ny] = next(i);
				const out = Math.sign(around) / (Math.hypot(nx - x, ny - y) || 1);
				const up = (x - nx) * out;
				if (this.sight.towards(this.map.way([(ny - y) * out, up, 0])) <= 0.02) return;
				this.face(up > 0.55 ? top : side, [
					[x, y, z],
					[nx, ny, z],
					[nx, ny, z - deep],
					[x, y, z - deep]
				]);
			});
		}
		return this.face(
			fill,
			outline.map(([x, y]): Vec3 => [x, y, z])
		);
	}
	/** A box `w` wide about `x`, its foot at `y`. */
	box(fill: Colour, [x, y]: Corner2, [w, h]: Corner2, z: number, depth?: Depth): this {
		const [left, right] = [x - w / 2, x + w / 2];
		const corners: Corner2[] = [
			[left, y],
			[right, y],
			[right, y + h],
			[left, y + h]
		];
		return this.cut(fill, corners, z, depth);
	}
	disc(fill: Colour, [x, y]: Corner2, r: number, z: number, sides = 20): this {
		return this.cut(fill, arc(x, y, r, 0, TAU, sides), z);
	}
	/** A sign `h` high, its foot at [x, y] and its line `nib` of that thick. */
	sign(colour: Colour, sign: readonly Line[], [x, y]: Corner2, h: number, z: number, nib: number): this {
		for (const line of sign)
			this.line(
				colour,
				line.map(([sx, sy]): Vec3 => [x + sx * h, y + sy * h, z]),
				nibOf(sign, nib) * h * UNIT
			);
		return this;
	}
	/** A round bar standing up from `y0` to `y1`, `r0` and `r1` thick, with a lit side where it has one. */
	rod(fill: Colour, [y0, y1]: Corner2, [r0, r1]: Corner2, lit?: Colour): this {
		const [ax, ay] = this.on([0, y0, 0]);
		const [bx, by] = this.on([0, y1, 0]);
		const k = UNIT / Math.hypot(bx - ax, by - ay);
		const [nx, ny] = [-(by - ay) * k, (bx - ax) * k];
		/* A strip of it, from one part of the way across to another: -1 is its left edge, 1 its right. */
		const strip = (from: number, to: number): Corner2[] => [
			[ax - nx * r0 * from, ay - ny * r0 * from],
			[ax - nx * r0 * to, ay - ny * r0 * to],
			[bx - nx * r1 * to, by - ny * r1 * to],
			[bx - nx * r1 * from, by - ny * r1 * from]
		];
		this.sight.face(fill, strip(-1, 1));
		if (lit) this.sight.face(lit, strip(-1, -0.3));
		return this;
	}
}

/** Draws what an eye sees that stands `yaw` round and `pitch` above. */
export function look(f: PicPen, yaw: number, pitch: number, draw: (place: Spot) => void): void {
	const sight = new Sight(f, yaw, pitch);
	draw(new Spot(sight));
	sight.layOn();
}

/** The 3D ones' other shades, as the pen mixes them. */
export function huesOf(f: PicPen) {
	const { night } = f;
	/** Amber paint is brighter than the amber a figure is written in. */
	const paint = f.tone === 'c4' ? f.mix('tone', 'gold', night ? 0.8 : 0.62) : f.c('tone');
	return {
		deep: f.mix('tone', 'tone-dark', 0.45),
		shade: f.mix('cream', 'tone-lit', 0.4),
		paint,
		roof: f.mix(paint, 'white', 0.2),
		nose: f.mix(paint, 'tone-dark', 0.3),
		tyre: f.mix('ink', 'glass', night ? 0 : 0.4)
	};
}
export type Hues = ReturnType<typeof huesOf>;
