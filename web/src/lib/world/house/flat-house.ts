/** The flat picture's house (MA-504): each storey with its windows and what stands in them, the door, the roof with its
 * flag, and the plot where nothing is owned yet. */
import { flatOf, VIEW } from '#lib/pictures/flat/pictures.ts';
import type { AssetWhat } from '#lib/wealth/what.ts';
import { onto } from '../flat/pen.ts';
import { mix } from '../ring.ts';
import { blend, type Rgb } from '../sky.ts';
import { f3, holePath, OX, OY, through, type Dot, type FlatPen } from './flat-pen.ts';
import type { Hole, Pane, Plan, Sash, Storey, Style } from './plan.ts';

/** What stands in the windows of a storey: a small picture of what it is made of (MA-503). */
const INSIDE: Record<Exclude<Style, 'frieze'>, AssetWhat> = {
	home: 'house',
	loggia: 'workplace_pension',
	arch: 'mutual_fund',
	vault: 'fixed_deposit',
	bank: 'savings_account'
};
/** Where along the far side its windows are. */
const FAR = [0.17, 0.5, 0.82] as const;

export interface FlatPane {
	node: SVGElement;
	pane: Pane;
}
export interface FlatStorey {
	node: SVGElement;
	panes: FlatPane[];
	/** What goes pale when it is not theirs: on the front, and on the side. */
	veil: SVGElement;
	side: SVGElement;
}

/** A small thing in a window, its foot at y: `high` is its height. */
function inside(pen: FlatPen, into: Element, style: Exclude<Style, 'frieze'>, sash: Sash, high: number): void {
	const [x, y] = [sash.x, sash.y + 0.01];
	if (style === 'loggia' && sash.bay % 3) {
		const pot = pen.put(into, 'g', { transform: `translate(${f3(x)} ${f3(-y)}) scale(${f3(high)})` });
		pen.rect(pot, -0.1, 0, 0.2, 0.2, pen.c.c1);
		pen.path(pot, 'M0 -.2 Q-.34 -.5 -.2 -.66 Q-.02 -.5 0 -.2 Q.02 -.6 .22 -.74 Q.34 -.46 0 -.2Z', pen.c.leaf);
		return;
	}
	const box = pen.put(into, 'svg', { x: x - high / 2, y: -y - high * 0.98, width: high, height: high, viewBox: VIEW });
	onto(box, flatOf(INSIDE[style], { night: pen.night, small: true, country: 'UK' }));
}

/** The windows of the side that goes away; those next to the cloth light with it. */
function farSide(pen: FlatPen, into: Element, plan: Plan, storey: Storey): FlatPane[] {
	const { c, poly } = pen;
	return storey.floors.flatMap((floor) =>
		FAR.map((u): FlatPane => {
			const x = plan.x1 + OX * u;
			const [foot, head] = [floor.y + floor.h * 0.26, floor.y + floor.h * 0.76];
			const hole = (half: number, y0: number, y1: number): Dot[] => [
				[x - half * OX, y0 + (u - half) * OY],
				[x + half * OX, y0 + (u + half) * OY],
				[x + half * OX, y1 + (u + half) * OY],
				[x - half * OX, y1 + (u - half) * OY]
			];
			poly(into, hole(0.135, foot - 0.05, head + 0.05), blend(c.trim, c.ink, 0.26));
			poly(into, hole(0.1, foot, head), c.glass);
			const pane = {
				side: plan.w > 0 && u - 0.1 < plan.w / plan.W,
				up: storey.y + foot + u * OY,
				h: head - foot,
				x: plan.x1
			};
			return { node: poly(into, hole(0.1, foot, head), c.gold), pane };
		})
	);
}

function window(pen: FlatPen, into: Element, storey: Storey, sash: Sash): FlatPane {
	const { c, rect, path } = pen;
	const { style } = storey;
	const { x, y, w, h, side, floor, bay } = sash;
	path(into, holePath(sash, style === 'frieze' ? 0.02 : 0.075), c.trim);
	path(into, holePath(sash), c.glass);
	const pane = { node: path(into, holePath(sash), c.gold), pane: sash };
	if (style === 'frieze') return pane;
	if (!side && (style !== 'home' || (floor === 0 && bay === 0)))
		inside(pen, into, style, sash, Math.min(w * 0.9, h * 0.72));
	else {
		rect(into, x - 0.02, y, 0.04, h, c.trim);
		rect(into, x - w / 2, y + h * 0.52, w, 0.04, c.trim);
		if (!side && (bay + floor) % 2) curtain(pen, into, sash, c[storey.tone]);
	}
	if (style === 'loggia')
		for (let n = 0; n <= 6; n++) rect(into, x - w / 2 + (w * n) / 6 - 0.016, y, 0.032, 0.34, c.trim);
	rect(into, x - w / 2 - 0.13, y - 0.09 + (style === 'loggia' ? 0.4 : 0), w + 0.26, 0.08, c.trim);
	return pane;
}
function curtain({ c, poly }: FlatPen, into: Element, { x, y, w, h }: Sash, colour: Rgb): void {
	const [left, wide] = [x - w / 2, w * 0.24];
	poly(into, [[left, y + h * 0.72], [left + wide, y + h * 0.72], [left + wide * 0.4, y], [left, y]], blend(colour, c.white, 0.5)); // prettier-ignore
}

function balcony({ c, rect }: FlatPen, into: Element, plan: Plan, y: number): void {
	const [x, w] = [plan.x0 + 0.1, plan.xs - plan.x0 - 0.25];
	const posts = Math.max(1, Math.round(w / 0.2));
	rect(into, x, y + 0.06, w, 0.1, c.trim);
	rect(into, x, y + 0.44, w, 0.05, c.trim);
	for (let n = 0; n <= posts; n++) rect(into, x + (n * (w - 0.03)) / posts, y + 0.14, 0.03, 0.32, c.trim);
}

function door({ c, path, rect, disc }: FlatPen, into: Element, hole: Hole): void {
	const { x, w, h } = hole;
	const r = w / 2;
	path(into, holePath(hole, 0.11), c.trim);
	path(into, holePath(hole), c.gold);
	rect(into, x - r, 0, w, h - r, blend(c.ink, c.c2, 0.25));
	rect(into, x - 0.015, 0, 0.03, h - r, c.ink);
	disc(into, x + 0.08, (h - r) * 0.48, 0.04, c.gold);
	for (const way of [-1, 1]) rect(into, x + way * (r + 0.24) - 0.06, h * 0.62, 0.12, 0.2, c.gold);
}

/** One storey, its foot at 0: it is moved and grown as a whole. */
export function flatStorey(pen: FlatPen, into: Element, plan: Plan, storey: Storey): FlatStorey {
	const { c, block, poly, rect } = pen;
	const { h, style, tone } = storey;
	const { W, x0, x1, xs } = plan;
	const node = pen.put(into, 'g');
	block(node, x0, 0, W, h, c[tone]);
	const low = h < 0.4;
	const panes = [
		...(style === 'frieze' ? [] : farSide(pen, node, plan, storey)),
		...storey.sashes.map((sash) => window(pen, node, storey, sash))
	];
	const first = storey.floors[1];
	if (style === 'home' && storey.floors.length > 2 && first) balcony(pen, node, plan, first.y);
	if (storey.door) door(pen, node, storey.door);
	const veil = rect(node, 0, 0, W, h, c.pale, { opacity: 0 });
	const side = poly(node, [[x1, 0], [x1 + OX, OY], [x1 + OX, h + OY], [x1, h]], blend(c.pale, c.ink, 0.12), { opacity: 0 }); // prettier-ignore
	const ledge = storey.i === plan.storeys.length - 1 ? 0.24 : low ? 0.05 : 0.1;
	block(node, x0 - 0.1, h - (low ? 0.02 : 0.07), W + 0.2, ledge, c.trim, 1.02);
	for (const x of [x0, ...(plan.w ? [xs - 0.11] : []), x1 - 0.22])
		rect(node, x, 0, 0.22, h - 0.06, c.trim, { opacity: 0.92 });
	return { node, panes, veil, side };
}

/* ---------- the top of it ---------- */

export interface FlatRoof {
	node: SVGElement;
	pole: SVGElement | null;
	flag: SVGElement | null;
	/** What goes up with the flag, and what is brought in then. */
	pennants: SVGElement | null;
	washing: SVGElement | null;
}

/** Nothing owned yet: the footings, four pegs and a line. */
export function flatPlot({ c, block, rect, put }: FlatPen, into: Element, { x0, W }: Plan): FlatRoof {
	const node = put(into, 'g');
	block(node, x0, 0, W, 0.3, blend(c.stone, c.white, 0.5));
	for (const u of [0.06, 0.94]) rect(node, x0 + W * u, 0.3, 0.1, 0.7, c.plank);
	rect(node, x0 + W * 0.06, 0.84, W * 0.88, 0.04, c.coral);
	return { node, pole: null, flag: null, pennants: null, washing: null };
}

/** The terrace: a garden room, a chimney, washing on a line and the flag's pole. None of it is measured. */
export function flatRoof(pen: FlatPen, into: Element, plan: Plan): FlatRoof {
	const { c, block, rect, poly, path, put } = pen;
	const { W, x0, pole: at } = plan;
	const node = put(into, 'g');
	const cx = at - 0.1;
	const posts = Math.round(W / 0.34);
	block(node, x0, 0, W, 0.1, c.trim, 0.98);
	rect(node, x0, 0.42, W, 0.08, c.trim);
	for (let n = 0; n <= posts; n++) rect(node, x0 + (n * (W - 0.07)) / posts, 0.1, 0.07, 0.34, c.trim);

	block(node, cx - 0.72, 0.16, 1.44, 0.84, c.trim, 0.55);
	poly(node, [[cx - 0.9, 0.98], [cx + 0.9, 0.98], [cx + 0.34, 1.56], [cx - 0.16, 1.56]], c.slate); // prettier-ignore
	poly(node, [[cx + 0.9, 0.98], [cx + 1.44, 1.2], [cx + 0.34, 1.56]], blend(c.slate, c.ink, 0.35)); // prettier-ignore
	for (const x of [cx - 0.42, cx + 0.1]) rect(node, x, 0.36, 0.34, 0.42, c.gold);

	const stack = x0 + 0.5;
	rect(node, stack - 0.2, 0.1, 0.4, 0.95, blend(c.c1, c.ink, 0.1));
	rect(node, stack - 0.26, 1.05, 0.52, 0.1, c.trim);
	for (const x of [stack - 0.15, stack + 0.04]) rect(node, x, 1.15, 0.12, 0.2, blend(c.c1, c.ink, 0.25));

	const washing = put(node, 'g');
	hangWashing(pen, washing, cx + 1.3, plan.x1 - 0.35);
	const pole = rect(node, at - 0.03, 1.5, 0.05, 1.5, c.trim);
	const flag = path(node, 'M0 0Q.35 -.14 .6 0T1.15 -.04V.62Q.9 .76 .6 .62T0 .64Z', c.gold);
	return { node, pole, flag, washing, pennants: pennants(pen, node, plan) };
}
function hangWashing({ c, rect, line }: FlatPen, into: Element, from: number, to: number): void {
	if (to - from <= 1.2) return;
	for (const x of [from, to]) rect(into, x - 0.025, 0.1, 0.05, 1.12, c.slate);
	line(into, `M${f3(from)} -1.18Q${f3((from + to) / 2)} -1 ${f3(to)} -1.18`, c.slate, 0.03);
	[c.white, c.coral, c.water, c.gold].forEach((cloth, i) => {
		rect(into, from + 0.14 + (i * (to - from - 0.2)) / 4, 0.62, 0.26, 0.46, cloth);
	});
}
function pennants({ c, put, poly, line }: FlatPen, into: Element, { x0, x1, pole }: Plan): SVGElement {
	const node = put(into, 'g', { opacity: 0 });
	const dyes = [c.c1, c.gold, c.c2, c.white, c.c3, c.coral, c.c5];
	for (const end of [x0 + 0.05, x1 - 0.05]) {
		const many = Math.max(6, Math.round(Math.hypot(end - pole, 2.5) / 0.44));
		const at = (t: number): Dot => [mix(pole, end, t), mix(2.9, 0.5, t) - 0.3 * Math.sin(Math.PI * t)];
		for (let i = 0; i < many; i++) {
			const [a, b] = [at((i + 0.08) / many), at((i + 0.92) / many)];
			const lean = (a[1] - b[1]) * (end < pole ? 0.35 : -0.35);
			poly(node, [a, b, [(a[0] + b[0]) / 2 + lean, (a[1] + b[1]) / 2 - 0.42]], dyes[i % dyes.length] ?? c.gold);
		}
		line(node, through(Array.from({ length: many + 1 }, (_, i) => at(i / many))), c.slate, 0.035);
	}
	return node;
}
