/** The pen the flat pictures are drawn with (MA-503), for a phone with no 3D, for data saver, and small: pickers, rows and
 * cards. It puts down the same list of shapes as the drawn world's (`world/flat/pen.ts`), each with its own colour worked
 * out the way the 3D ones are, so the two never part. */
import type { Shape, Tag } from '#lib/world/flat/pen.ts';
import { DAY, mixed, NAVY, NIGHT, stepped, WHITE } from '#lib/world/paint.ts';
import type { PaintStep } from '#lib/world/types.ts';
import type { PicTone } from './types.ts';

type Named = PicTone | 'tone' | 'white';
/** 'tone', 'tone-deep', 'gold', 'cream', 'c2-pale', or a colour from `mix`. */
export type Colour = Named | `${Named}-${PaintStep}` | `#${string}`;

const made = new Map<string, string>();

function colourOf(tone: PicTone, night: boolean, asked: Colour): string {
	if (asked.startsWith('#')) return asked;
	const key = `${tone} ${night ? 'n' : 'd'} ${asked}`;
	const there = made.get(key);
	if (there) return there;
	const [word, step] = asked.split('-') as [Named, PaintStep | undefined];
	const name = word === 'tone' ? tone : word;
	const lit = night ? 'night' : 'day';
	const hex = name === 'navy' ? NAVY[lit] : name === 'white' ? WHITE[lit] : (night ? NIGHT : DAY)[name].hex;
	const colour = stepped(hex, step);
	made.set(key, colour);
	return colour;
}

const held = (x: number): number => Math.max(0, x);

export class PicPen {
	shapes: Shape[] = [];
	readonly tone: PicTone;
	readonly night: boolean;
	/** Under 64 px: fewer, bolder shapes, no line thinner than 4. */
	readonly small: boolean;

	constructor(o: { tone: PicTone; night: boolean; small: boolean }) {
		this.tone = o.tone;
		this.night = o.night;
		this.small = o.small;
	}

	/** A colour by its name, as #rrggbb. */
	c(colour: Colour): `#${string}` {
		return colourOf(this.tone, this.night, colour) as `#${string}`;
	}
	mix(from: Colour, to: Colour, much: number): `#${string}` {
		return mixed(this.c(from), this.c(to), much) as `#${string}`;
	}

	private put(tag: Tag, at: Shape['at'], fill: Colour | null, line?: Colour | null, wide = 2): void {
		const edge = line
			? { stroke: this.c(line), 'stroke-width': wide, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }
			: {};
		this.shapes.push({ tag, at: { ...at, fill: fill ? this.c(fill) : 'none', ...edge }, kids: [] });
	}
	path(fill: Colour | null, d: string, line?: Colour | null, wide?: number): void {
		this.put('path', { d }, fill, line, wide);
	}
	line(line: Colour, d: string, wide = 2): void {
		this.put('path', { d }, null, line, wide);
	}
	rect(
		fill: Colour | null,
		x: number,
		y: number,
		w: number,
		h: number,
		r = 0,
		line?: Colour | null,
		wide?: number
	): void {
		this.put('rect', { x, y, width: held(w), height: held(h), ...(r ? { rx: r } : {}) }, fill, line, wide);
	}
	oval(fill: Colour | null, x: number, y: number, rx: number, ry = rx, line?: Colour | null, wide?: number): void {
		this.put('ellipse', { cx: x, cy: y, rx: held(rx), ry: held(ry) }, fill, line, wide);
	}
	/** What `draw` puts down, held together and moved as one. */
	group(transform: string, draw: () => void): void {
		const before = this.shapes;
		this.shapes = [];
		draw();
		const kids = this.shapes;
		this.shapes = before;
		this.shapes.push({ tag: 'g', at: { transform }, kids });
	}
}
