/** How a home is seen flat (MA-503): from a little to its left and a little above, the way the camera sees the 3D one. Its
 * corners are the home's own [x, y, z] in storeys; what is drawn is the pen's box. */
import type { Vec3 } from '#lib/world/types.ts';
import { way } from '#lib/world/flat/pen.ts';
import type { Colour, PicPen } from '../pen.ts';

/** Where a home stands in its box: how many units a storey is, and where its middle is. */
export interface Sit {
	k: number;
	x: number;
	y: number;
}
export type Line = readonly Vec3[];

/** The turn to the left as cosine and sine, and how much of its depth shows from above. */
const [COS, SIN, UP] = [0.913, 0.408, 0.2];

interface PaneLook {
	cols?: number;
	bar?: number;
	sill?: boolean;
	frame?: Colour;
	glass?: Colour;
	bars?: Colour;
}

/** A home's colours. Moonlight is blue: what is cream or brick by day takes some of it. */
function coloursOf(f: PicPen) {
	const { night } = f;
	const moon = (from: Colour, to: Colour, much: number, blue = 0.34): Colour => {
		const colour = f.mix(from, to, much);
		return night ? f.mix(colour, 'c2', blue) : colour;
	};
	const brick = f.mix('tone-lit', 'tone', 0.25);
	return {
		wall: moon('cream', 'tone-pale', 0.06),
		/** The side in shade. */
		side: moon('cream', 'tone-lit', 0.3, 0.42),
		roof: night ? f.mix('tone', 'ink', 0.22) : 'tone',
		roofSide: f.mix('tone', 'tone-dark', night ? 0.55 : 0.34),
		line: 'tone-dark',
		brick: night ? f.mix(brick, 'ink', 0.3) : brick,
		brickSide: f.mix(f.mix('tone-lit', 'tone', 0.4), 'ink', night ? 0.5 : 0.18),
		lit: night ? f.mix('tone-lit', 'ink', 0.25) : 'tone-lit',
		pale: moon('tone-pale', 'cream', 0.1),
		wash: moon('tone-wash', 'cream', 0.2),
		glass: 'glass',
		/** Somebody else's window. */
		dim: night ? f.mix('ink', 'c2', 0.3) : f.mix('tone-pale', 'tone-lit', 0.35),
		/** The family's own. */
		warm: night ? 'glass' : f.mix('gold', 'white', 0.3),
		slate: night ? f.mix(f.mix('tone-lit', 'ink', 0.34), 'c2', 0.2) : f.mix('tone-pale', 'tone-lit', 0.55),
		slateSide: night ? f.mix(f.mix('tone-lit', 'ink', 0.5), 'c2', 0.15) : f.mix('tone-pale', 'tone', 0.45),
		turf: night ? f.mix(f.mix('tone-pale', 'ink', 0.3), 'c2', 0.25) : f.mix('tone-pale', 'tone-lit', 0.4),
		dark: night ? f.mix('ink', 'c2', 0.3) : 'glass'
	} satisfies Record<string, Colour>;
}

/* ---------- faces, as corners ---------- */

/** A face to the front at the depth `z`; [x, y] is the middle of its foot. */
export const front = (x: number, y: number, z: number, w: number, h: number): Line => [
	[x - w / 2, y, z],
	[x + w / 2, y, z],
	[x + w / 2, y + h, z],
	[x - w / 2, y + h, z]
];
/** A face to the left at `x`, `d` deep about `z`. */
export const left = (x: number, y: number, z: number, d: number, h: number): Line => [
	[x, y, z - d / 2],
	[x, y, z + d / 2],
	[x, y + h, z + d / 2],
	[x, y + h, z - d / 2]
];
/** A face that looks up. */
export const top = (x: number, y: number, z: number, w: number, d: number): Line => [
	[x - w / 2, y, z + d / 2],
	[x + w / 2, y, z + d / 2],
	[x + w / 2, y, z - d / 2],
	[x - w / 2, y, z - d / 2]
];

/** A bush, and where the light falls on it. */
const LEAF = [
	[-1, 0.1],
	[-0.72, -0.62],
	[0, -0.92],
	[0.7, -0.66],
	[1, 0.05],
	[0.62, 0.72],
	[-0.6, 0.74]
] as const;
const SHINE = [
	[-0.72, -0.62],
	[0, -0.92],
	[0.7, -0.66],
	[0.2, -0.2]
] as const;

export class Sight {
	readonly f: PicPen;
	readonly k: number;
	readonly c: ReturnType<typeof coloursOf>;
	private readonly sit: Sit;

	constructor(f: PicPen, sit: Sit) {
		this.f = f;
		this.sit = sit;
		this.k = sit.k;
		this.c = coloursOf(f);
	}

	/** Where a corner is on the page, to a tenth. */
	at([x, y, z]: Vec3): readonly [number, number] {
		const { sit, k } = this;
		const tenth = (v: number): number => Number(v.toFixed(1));
		return [tenth(sit.x + (x * COS + z * SIN) * k), tenth(sit.y - (y * 0.98 - (z * COS - x * SIN) * UP) * k)];
	}
	private trace(line: Line): string {
		return 'M' + line.map((corner) => this.at(corner).join(' ')).join('L');
	}

	/** One face, with a line round it where one is given. */
	poly(fill: Colour, face: Line, line?: Colour, wide?: number): this {
		this.f.path(fill, `${this.trace(face)}Z`, line, wide);
		return this;
	}
	/** Many faces in one stroke. */
	many(fill: Colour, list: readonly Line[]): this {
		this.f.path(fill, list.map((face) => `${this.trace(face)}Z`).join(''));
		return this;
	}
	rod(line: Colour, along: Line, wide: number): this {
		return this.rods(line, [along], wide);
	}
	rods(line: Colour, list: readonly Line[], wide: number): this {
		this.f.line(line, list.map((along) => this.trace(along)).join(''), wide);
		return this;
	}
	/** A box of its middle foot, its sizes, and the colours of its front, its left side and its top. */
	block([x, y, z]: Vec3, [w, h, d]: Vec3, face: Colour, side: Colour, over?: Colour): this {
		if (over) this.poly(over, top(x, y + h, z, w, d));
		return this.poly(side, left(x - w / 2, y, z, d, h)).poly(face, front(x, y, z + d / 2, w, h));
	}
	/** A window on a front, with its frame, its bars and its sill. */
	pane([x, y, z]: Vec3, w: number, h: number, o: PaneLook = {}): this {
		const { c } = this;
		const { cols = 1, bar, sill = true, frame = c.line, glass = c.glass, bars = c.wall } = o;
		this.poly(frame, front(x, y - 0.06, z, w + 0.13, h + 0.12)).poly(glass, front(x, y, z, w, h));
		const across = (i: number): number => x - w / 2 + (w * i) / cols;
		const lines = Array.from({ length: cols - 1 }, (_, i): Line => [
			[across(i + 1), y, z],
			[across(i + 1), y + h, z]
		]);
		if (bar)
			lines.push([
				[x - w / 2, y + h * bar, z],
				[x + w / 2, y + h * bar, z]
			]);
		if (lines.length) this.rods(bars, lines, 0.7);
		return sill ? this.poly(c.wash, front(x, y - 0.14, z, w + 0.26, 0.09)) : this;
	}
	/** A window on the left side, `d` wide. */
	paneLeft([x, y, z]: Vec3, d: number, h: number, o: PaneLook = {}): this {
		const { frame = this.c.line, glass = this.c.glass, bars = this.c.side } = o;
		return this.poly(frame, left(x, y - 0.06, z, d + 0.13, h + 0.12))
			.poly(glass, left(x, y, z, d, h))
			.rod(
				bars,
				[
					[x, y, z],
					[x, y + h, z]
				],
				0.6
			);
	}
	bush(at: Vec3, r: number): this {
		const [x, y] = this.at(at);
		const outline = (corners: readonly (readonly [number, number])[]): string =>
			`M${corners.map(([a, b]) => way`${x + a * r * this.k * 1.1} ${y + b * r * this.k * 0.86}`).join('L')}Z`;
		this.f.path(this.c.roofSide, outline(LEAF));
		this.f.path(this.c.lit, outline(SHINE));
		return this;
	}
}
