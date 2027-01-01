/** The flat pensions are the solid ones' own corners seen from one side (MA-503): an eye at the left and a little above
 * puts each face, rod and ball on paper, and shades a face by its slope. What is seen is kept first and laid after, when
 * its size is known, so that every picture fills its box and stands on its foot. */
import type { Corner } from '#lib/world/shapes.ts';
import { mixed } from '#lib/world/paint.ts';
import type { Vec3 } from '#lib/world/types.ts';
import type { Corner2 } from '../bench.ts';
import type { PicPen } from '../pen.ts';
import { steps } from '../pension-shapes.ts';

type Hex = `#${string}`;

/* ---------- the colours ---------- */

/** Lighter by `much`, and never grey: the paler steps of blue stay blue. */
function paler(hex: Hex, much: number): Hex {
	const of = (i: number): number => parseInt(hex.slice(i, i + 2), 16) / 255;
	const [r, g, b] = [of(1), of(3), of(5)];
	const [high, low] = [Math.max(r, g, b), Math.min(r, g, b)];
	const spread = high - low || 1e-6;
	const middle = (high + low) / 2;
	const strong = Math.max(0.7, spread / (1 - Math.abs(2 * middle - 1)));
	const light = middle + (1 - middle) * much;
	const wide = (1 - Math.abs(2 * light - 1)) * strong;
	/* Each of the three keeps its place between the lowest and the highest, which is its hue. */
	const back = (v: number): string =>
		Math.round(Math.max(0, Math.min(1, light + ((v - low) / spread - 0.5) * wide)) * 255)
			.toString(16)
			.padStart(2, '0');
	return `#${back(r)}${back(g)}${back(b)}`;
}

/** The solid ones' colours as paper has them: with no light on them, the creams of the night are toned down. */
export function dyesOf(f: PicPen) {
	const { night } = f;
	const tone = f.c('tone');
	const plain = f.mix('sand', 'gold', 0.34);
	const wood = night ? f.mix(plain, 'sand-lit', 0.25) : plain;
	const bark = f.mix('sand-deep', 'gold-deep', 0.45);
	return {
		tone,
		deep: f.c('tone-deep'),
		line: f.c('tone-dark'),
		lit: paler(tone, night ? 0.14 : 0.2),
		pale: paler(tone, night ? 0.34 : 0.5),
		wash: paler(tone, night ? 0.5 : 0.76),
		cream: night ? f.mix('cream', 'tone', 0.24) : f.c('cream'),
		white: night ? f.mix('white', 'tone', 0.16) : f.c('white'),
		gold: f.c('gold'),
		/** The sun on the gate, and a lantern: lit at night. */
		glow: f.c(night ? 'glass' : 'gold'),
		sand: night ? f.mix('sand', 'tone', 0.2) : f.c('sand-lit'),
		wood,
		bark,
		/** What the near side of a rocking chair stands on. */
		curve: f.mix(wood, bark, 0.4)
	};
}
export type Dyes = ReturnType<typeof dyesOf>;
/** A colour part of the way to the darkest. */
export const shaded = (dyes: Dyes, colour: Hex, much: number): Hex => mixed(colour, dyes.line, much) as Hex;

/* ---------- what is seen ---------- */

type Mark =
	| { is: 'face'; colour: Hex; at: Corner2[] }
	| { is: 'rod'; colour: Hex; at: Corner2[]; wide: number }
	| { is: 'ball'; colour: Hex; shade: Hex; at: Corner2; r: number };
interface Seen {
	marks: Mark[];
	left: number;
	right: number;
	low: number;
	high: number;
}

/** Where the eye is: round to the left, and a little above. */
const ROUND = { cos: Math.cos(-0.38), sin: Math.sin(-0.38) };
const ABOVE = { cos: Math.cos(0.2), sin: Math.sin(0.2) };
/** Where the light comes from. */
const SUN: Vec3 = [-0.52, 0.72, 0.46];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const EYE: Vec3 = [ROUND.sin * ABOVE.cos, ABOVE.sin, ROUND.cos * ABOVE.cos];

/** Each corner of an outline with the next, the last with the first. */
const around = <X>(line: readonly X[]): [X, X][] => steps([...line, ...line.slice(0, 1)]);
/** What an outline covers; below 0 when its corners go round with the clock. */
const spanOf = (line: readonly Corner2[]): number =>
	around(line).reduce((sum, [a, b]) => sum + a[0] * b[1] - b[0] * a[1], 0);

export class Eye {
	readonly dyes: Dyes;
	private readonly seen: Seen;
	private readonly placed: (corner: Vec3) => Corner;

	constructor(
		dyes: Dyes,
		seen: Seen = { marks: [], left: Infinity, right: -Infinity, low: Infinity, high: -Infinity },
		placed: (corner: Vec3) => Corner = ([x, y, z]) => [x, y, z]
	) {
		this.dyes = dyes;
		this.seen = seen;
		this.placed = placed;
	}

	/** A place inside this one, at, turned and scaled, as in 3D. */
	sub([ax, ay, az]: Vec3, [tx, ty, tz]: Vec3, scale = 1): Eye {
		const [cx, cy, cz] = [Math.cos(tx), Math.cos(ty), Math.cos(tz)];
		const [sx, sy, sz] = [Math.sin(tx), Math.sin(ty), Math.sin(tz)];
		return new Eye(this.dyes, this.seen, (corner) => {
			const [x, y, z] = [corner[0] * scale, corner[1] * scale, corner[2] * scale];
			const [x1, y1] = [x * cz - y * sz, x * sz + y * cz];
			const [x2, z2] = [x1 * cy + z * sy, z * cy - x1 * sy];
			return this.placed([x2 + ax, y1 * cx - z2 * sx + ay, y1 * sx + z2 * cx + az]);
		});
	}

	private see(corner: Vec3): Corner2 {
		const [x, y, z] = this.placed(corner);
		const at: Corner2 = [x * ROUND.cos - z * ROUND.sin, y * ABOVE.cos - (x * ROUND.sin + z * ROUND.cos) * ABOVE.sin];
		const { seen } = this;
		seen.left = Math.min(seen.left, at[0]);
		seen.right = Math.max(seen.right, at[0]);
		seen.low = Math.min(seen.low, at[1]);
		seen.high = Math.max(seen.high, at[1]);
		return at;
	}
	/** How much a face is turned to the light. */
	private lightOn(corners: readonly Vec3[]): number {
		const normal: Corner = [0, 0, 0];
		for (const [a, b] of around(corners.map(this.placed))) {
			normal[0] += (a[1] - b[1]) * (a[2] + b[2]);
			normal[1] += (a[2] - b[2]) * (a[0] + b[0]);
			normal[2] += (a[0] - b[0]) * (a[1] + b[1]);
		}
		const light = dot(normal, SUN) / (Math.hypot(...normal) || 1);
		return dot(normal, EYE) < 0 ? -light : light;
	}
	private lit(colour: Hex, corners: readonly Vec3[]): Hex {
		const { tone, deep, lit, white } = this.dyes;
		const over = this.lightOn(corners) - 0.62;
		if (over <= 0) return shaded(this.dyes, colour, Math.min(0.34, -over * 0.36));
		if (colour === tone || colour === deep || colour === lit) return paler(colour, Math.min(0.12, over * 0.36));
		return mixed(colour, white, Math.min(0.12, over * 0.34)) as Hex;
	}

	/** A face in its own colour, whichever way it looks. */
	flat(colour: Hex, corners: readonly Vec3[]): this {
		this.seen.marks.push({ is: 'face', colour, at: corners.map((corner) => this.see(corner)) });
		return this;
	}
	/** A face in the light, whichever way it looks. */
	face(colour: Hex, corners: readonly Vec3[]): this {
		return this.flat(this.lit(colour, corners), corners);
	}
	/** A face of something solid: drawn only when it looks at us. */
	side(colour: Hex, corners: readonly Vec3[]): this {
		const at = corners.map((corner) => this.see(corner));
		if (spanOf(at) > 0) this.seen.marks.push({ is: 'face', colour: this.lit(colour, corners), at });
		return this;
	}
	rod(colour: Hex, corners: readonly Vec3[], wide: number): this {
		this.seen.marks.push({ is: 'rod', colour, at: corners.map((corner) => this.see(corner)), wide });
		return this;
	}
	ball(colour: Hex, [x, y, z]: Vec3, r: number): this {
		this.see([x, y + r, z]);
		this.seen.marks.push({ is: 'ball', colour, shade: shaded(this.dyes, colour, 0.14), at: this.see([x, y, z]), r });
		return this;
	}
	/** An outline of [x, y] corners between two depths; its front may have a colour of its own. */
	slab(outline: readonly Corner2[], back: number, near: number, colour: Hex, front = colour): this {
		const line = spanOf(outline) < 0 ? [...outline].reverse() : outline;
		for (const [[x0, y0], [x1, y1]] of around(line))
			this.side(colour, [
				[x0, y0, near],
				[x0, y0, back],
				[x1, y1, back],
				[x1, y1, near]
			]);
		return this.side(
			front,
			line.map(([x, y]): Corner => [x, y, near])
		);
	}
	box([x0, x1]: Corner2, [y0, y1]: Corner2, [z0, z1]: Corner2, colour: Hex): this {
		const outline: Corner2[] = [
			[x0, y0],
			[x1, y0],
			[x1, y1],
			[x0, y1]
		];
		return this.slab(outline, z0, z1, colour);
	}
	/** Something turned, by its [radius, height] line: its outline, the side away from the sun in shade. */
	turned(colour: Hex, line: readonly Corner2[], x = 0, z = 0): this {
		const edge = (part: number): Corner[] =>
			line.map(([r, y]): Corner => [x + ROUND.cos * r * part, y, z - ROUND.sin * r * part]);
		const between = (from: number, to: number): Corner[] => [...edge(to), ...edge(from).reverse()];
		return this.flat(colour, between(-1, 1)).flat(shaded(this.dyes, colour, 0.24), between(0.25, 1));
	}

	/** Lays all that was seen on paper, as large as the box takes. */
	layOn(f: PicPen): void {
		const { marks, left, right, low, high } = this.seen;
		const k = Math.min(99 / (right - left), 98 / (high - low));
		const paper = ([x, y]: Corner2): Corner2 => [(x - (left + right) / 2) * k, (low - y) * k - 0.5];
		const line = (at: readonly Corner2[]): string =>
			`M${at
				.map(paper)
				.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`)
				.join('L')}`;
		for (const mark of marks) {
			if (mark.is === 'face') f.path(mark.colour, `${line(mark.at)}Z`, mark.colour, 0.5);
			else if (mark.is === 'rod') f.line(mark.colour, line(mark.at), mark.wide * k);
			else {
				const [x, y] = paper(mark.at);
				const r = mark.r * k;
				f.oval(mark.shade, x, y, r);
				f.oval(mark.colour, x - r * 0.18, y - r * 0.18, r * 0.74);
			}
		}
	}
}
