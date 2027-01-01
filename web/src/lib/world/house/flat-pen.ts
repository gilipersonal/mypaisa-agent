/** The pen of the flat picture of the home being paid for (MA-504). Lengths are the plan's units, up is more, and a solid
 * goes away to its right: `OX` along and `OY` up for the whole depth of the house. */
import { svg } from '../flat/pen.ts';
import { blend, css, type Rgb } from '../sky.ts';
import { paintOf, type HousePaint } from './hues.ts';
import type { Hole } from './plan.ts';

export const OX = 1.12;
export const OY = 0.44;

export type Attributes = Record<string, string | number>;
export type Dot = readonly [x: number, y: number];

/** Three decimals, in units: finer than a pixel at any size. */
export const f3 = (x: number): string => String(Math.round(x * 1000) / 1000);
const written = (at: Attributes): Attributes =>
	Object.fromEntries(Object.entries(at).map(([name, v]) => [name, typeof v === 'number' ? f3(v) : v]));

/** A line through points of the plan. */
export const through = (dots: readonly Dot[]): string => `M${dots.map(([x, y]) => `${f3(x)} ${f3(-y)}`).join('L')}`;
/** Sets what has changed on a node already there. */
export function set(node: Element, at: Attributes): void {
	for (const [name, value] of Object.entries(written(at))) node.setAttribute(name, String(value));
}

/** The outline of an opening, `grow` larger all round, with its arch. */
export function holePath({ x, y, w, h, arch }: Hole, grow = 0): string {
	const [x0, x1] = [x - w / 2 - grow, x + w / 2 + grow];
	const [y0, y1] = [y - grow * 0.4, y + h + grow];
	const r = (x1 - x0) / 2;
	if (!arch) return `${through([[x0, y0], [x0, y1], [x1, y1], [x1, y0]])}Z`; // prettier-ignore
	const spring = f3(-(y1 - r));
	return `M${f3(x0)} ${f3(-y0)}V${spring}A${f3(r)} ${f3(r)} 0 0 1 ${f3(x1)} ${spring}V${f3(-y0)}Z`;
}

export interface FlatPen {
	night: boolean;
	c: HousePaint;
	/** Any shape, as it is written. */
	put: (into: Element, tag: string, at?: Attributes) => SVGElement;
	rect: (into: Element, x: number, y: number, w: number, h: number, colour: Rgb, at?: Attributes) => SVGElement;
	poly: (into: Element, dots: readonly Dot[], colour: Rgb, at?: Attributes) => SVGElement;
	path: (into: Element, d: string, colour: Rgb, at?: Attributes) => SVGElement;
	line: (into: Element, d: string, colour: Rgb, wide: number) => SVGElement;
	disc: (into: Element, x: number, y: number, r: number, colour: Rgb) => SVGElement;
	/** Its front, its right side and its top, going back `deep` of the whole. */
	block: (into: Element, x: number, y: number, w: number, h: number, colour: Rgb, deep?: number) => void;
}

export function flatPen(night: boolean): FlatPen {
	const c = paintOf(night);
	const pen: FlatPen = {
		night,
		c,
		put(into, tag, at = {}) {
			const node = svg(tag, written(at));
			into.appendChild(node);
			return node;
		},
		rect: (into, x, y, w, h, colour, at) => {
			const [width, height] = [Math.max(0, w), Math.max(0, h)];
			return pen.put(into, 'rect', { x, y: -y - h, width, height, fill: css(colour), ...at });
		},
		poly: (into, dots, colour, at) => pen.path(into, `${through(dots)}Z`, colour, at),
		path: (into, d, colour, at) => pen.put(into, 'path', { d, fill: css(colour), ...at }),
		line: (into, d, colour, wide) =>
			pen.put(into, 'path', { d, stroke: css(colour), 'stroke-width': wide, fill: 'none' }),
		disc: (into, x, y, r, colour) => pen.put(into, 'circle', { cx: x, cy: -y, r, fill: css(colour) }),
		block(into, x, y, w, h, colour, deep = 1) {
			const [dx, dy] = [OX * deep, OY * deep];
			const [r, t] = [x + w, y + h];
			pen.poly(into, [[r, y], [r + dx, y + dy], [r + dx, t + dy], [r, t]], blend(colour, c.ink, 0.3)); // prettier-ignore
			pen.poly(into, [[x, t], [r, t], [r + dx, t + dy], [x + dx, t + dy]], blend(colour, c.white, night ? 0.06 : 0.3)); // prettier-ignore
			pen.rect(into, x, y, w, h, colour);
		}
	};
	return pen;
}
