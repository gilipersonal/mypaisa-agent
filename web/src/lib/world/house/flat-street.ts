/** What is round the flat picture's house (MA-504): the sky with its sun and its far roofs, the lawn and the road, the
 * trees, the crane and the street. Nothing here is measured. */
import { clamp, mix } from '../ring.ts';
import { blend, css } from '../sky.ts';
import { f3, set, type FlatPen } from './flat-pen.ts';
import type { HouseHour } from './hours.ts';
import { quietIn, sunAt, TALL, type Glass, type Plan } from './plan.ts';

/* ---------- the land and the sky, in px ---------- */

/** Where the house stands in the picture: px to a unit, and the middle of its foot. */
export interface View {
	k: number;
	x: number;
	y: number;
}
export interface FlatLand {
	fit: (glass: Glass, view: View) => void;
	draw: (hour: HouseHour, along: number) => void;
}

/** The same scatter each time: 0 to 1 for a number. */
const loose = (i: number, by: number, off = 0): number => Math.abs(Math.sin(i * by + off) * 4375.8) % 1;
/** The far rows of roofs: how high they stand, in units, and which houses. */
const ROWS = [
	{ high: 1.5, over: 0.4, from: 7 },
	{ high: 1, over: 0.15, from: 3 }
] as const;

function roofs(row: (typeof ROWS)[number], w: number, k: number, horizon: number): string {
	let d = `M0 ${f3(horizon + 2)}`;
	let x = -0.4 * k;
	for (let i: number = row.from; x < w + k; i++) {
		const wide = (0.7 + 1.1 * loose(i, 91.3)) * k;
		const top = horizon - (row.high * (0.55 + loose(i, 47.1, 2)) + row.over) * k;
		const ridge = i % 3 ? wide * 0.25 : 0;
		d += `L${f3(x)} ${f3(top)}L${f3(x + wide / 2)} ${f3(top - ridge)}L${f3(x + wide)} ${f3(top)}`;
		x += wide;
	}
	return `${d}L${f3(w)} ${f3(horizon + 2)}Z`;
}

export function flatLand({ c, night, put }: FlatPen, root: Element, defs: Element, id: string): FlatLand {
	const fade = put(defs, 'linearGradient', { id: `${id}-sky`, x1: 0, y1: 0, x2: 0, y2: 1 });
	const stops = [0, 0.42, 0.78, 1].map((offset) => put(fade, 'stop', { offset }));
	const halo = put(defs, 'radialGradient', { id: `${id}-glow` });
	const rings = [[0, 0.95], [0.3, 0.5], [1, 0]].map(([offset = 0, much = 0]) => put(halo, 'stop', { offset, 'stop-opacity': much })); // prettier-ignore
	const sky = put(root, 'rect', { fill: `url(#${id}-sky)` });
	const glow = put(root, 'circle', { fill: `url(#${id}-glow)` });
	const sun = put(root, 'path');
	const stars = put(root, 'g', { fill: css(c.white) });
	const rows = [put(root, 'path', { opacity: 0.55 }), put(root, 'path')];
	const lawn = put(root, 'rect');
	const road = put(root, 'rect');
	const dashes = put(root, 'path', { stroke: css(c.trim), fill: 'none', opacity: 0.6 });
	let glass: Glass = { w: 0, h: 0, pad: { top: 0, right: 0, bottom: 0, left: 0 } };
	let k = 1;
	let horizon = 0;

	function scatterStars(): void {
		stars.replaceChildren();
		if (!night) return;
		const quiet = quietIn(glass);
		for (let i = 0; i < 34; i++) {
			const [x, y] = [loose(i, 12.9) * glass.w, loose(i, 78.2, 1) * horizon * 0.62];
			if (x >= quiet.x && y <= quiet.y) continue;
			put(stars, 'circle', { cx: x, cy: y, r: 0.7 + (i % 3) * 0.35, opacity: 0.35 + (i % 4) * 0.15 });
		}
	}

	return {
		fit(to, view) {
			glass = to;
			({ k } = view);
			const { w, h } = glass;
			horizon = view.y - 1.15 * k;
			const kerb = view.y + 0.62 * k;
			set(sky, { width: w, height: Math.max(1, horizon + 2) });
			set(lawn, { y: horizon, width: w, height: Math.max(1, h - horizon) });
			set(road, { y: kerb, width: w, height: Math.max(0, h - kerb) });
			set(dashes, {
				d: `M0 ${f3(kerb + 0.75 * k)}H${f3(w)}`,
				'stroke-width': 0.07 * k,
				'stroke-dasharray': `${f3(0.7 * k)} ${f3(0.5 * k)}`
			});
			ROWS.forEach((row, i) => {
				const node = rows[i];
				if (node) set(node, { d: roofs(row, w, k, horizon) });
			});
			scatterStars();
		},
		draw(hour, along) {
			stops.forEach((stop, i) => {
				set(stop, { 'stop-color': css(hour.sky[i] ?? hour.sky[3]) });
			});
			for (const ring of rings) set(ring, { 'stop-color': css(hour.glow) });
			for (const row of rows) set(row, { fill: css(hour.town) });
			set(lawn, { fill: css(hour.lawn[0]) });
			set(road, { fill: css(hour.road) });
			const r = clamp(glass.w * 0.045, 16, 34);
			const [x, y] = [sunAt(glass, r, along), horizon - mix(night ? 7.7 : 6.9, 1.9, along) * k];
			/* By night the moon is a crescent that fills as the loans end. */
			const full = night ? mix(-0.55, 1, along) : 1;
			const back = `A${f3(Math.abs(full) * r)} ${f3(r)} 0 0 ${full > 0 ? '1' : '0'} 0 ${f3(-r)}Z`;
			set(sun, {
				d: `M0 ${f3(-r)}A${f3(r)} ${f3(r)} 0 0 1 0 ${f3(r)}${back}`,
				transform: `translate(${f3(x)} ${f3(y)}) rotate(${night ? '24' : '0'})`,
				fill: css(hour.sun)
			});
			set(glow, { cx: x, cy: y, r: r * 5, opacity: night ? 0.3 : 0.7 });
			set(stars, { opacity: 1 - 0.8 * along });
		}
	};
}

/* ---------- what stands there, in units ---------- */

const CROWN: readonly (readonly [x: number, y: number, r: number, shade: number])[] = [
	[0, 2.7, 1.15, 0],
	[-0.7, 2.1, 0.78, 0.12],
	[0.72, 2.2, 0.8, 0.1],
	[-0.25, 3.2, 0.72, -0.16],
	[0.3, 2.95, 0.6, -0.26]
];
export function flatTree({ c, put, rect, disc }: FlatPen, into: Element, x: number, y: number, h: number): void {
	const tree = put(into, 'g', { transform: `translate(${f3(x)} ${f3(-y)}) scale(${f3(h / 4)})` });
	rect(tree, -0.1, 0, 0.2, 1.7, blend(c.c4, c.ink, 0.35));
	for (const [cx, cy, r, shade] of CROWN)
		disc(tree, cx, cy, r, shade > 0 ? blend(c.leaf, c.ink, shade) : blend(c.leaf, c.gold, -shade));
}

export interface FlatCrane {
	node: SVGElement;
	/** What turns, round `x`. */
	jib: SVGElement;
	x: number;
}
/** It stands behind the house, and sinks behind the lawn when it goes. */
export function flatCrane({ c, put, line, rect }: FlatPen, into: Element, plan: Plan): FlatCrane {
	const node = put(into, 'g');
	const x = plan.w ? plan.xs + plan.w * 0.5 + 0.5 : 0;
	const y = TALL + 2.05;
	let mast = `M${f3(x - 0.15)} 0V${f3(-y)}M${f3(x + 0.15)} 0V${f3(-y)}`;
	for (let i = 0; i < 24; i++) {
		const way = i % 2 ? 1 : -1;
		mast += `M${f3(x - 0.14 * way)} ${f3((-i * y) / 24)}L${f3(x + 0.14 * way)} ${f3((-(i + 1) * y) / 24)}`;
	}
	line(node, mast, c.gold, 0.06);
	const jib = put(node, 'g');
	const long = -Math.min(4.2, plan.W * 0.66);
	let arm = `M1.5 ${f3(-y)}H${f3(long)}L0 ${f3(-y - 0.34)}M0 ${f3(-y)}V${f3(-y - 1)}L${f3(long * 0.7)} ${f3(-y - 0.1)}M0 ${f3(-y - 1)}L1.4 ${f3(-y)}`;
	for (let i = 0; i < 9; i++)
		arm += `M${f3((long * i) / 9)} ${f3(-y)}L${f3((long * (i + 0.5)) / 9)} ${f3(-y - 0.3 * (1 - i / 9))}`;
	line(jib, arm, c.gold, 0.055);
	rect(jib, 1, y - 0.42, 0.5, 0.42, c.slate);
	line(jib, `M${f3(long * 0.62)} ${f3(-y)}v.7`, c.slate, 0.03);
	rect(jib, long * 0.62 - 0.45, y - 0.82, 0.9, 0.12, c.plank);
	return { node, jib, x };
}

/** The steps and tubs at the door, and the street lamp. */
export function flatStreet({ c, rect, poly, disc }: FlatPen, into: Element, plan: Plan): void {
	const { door } = plan;
	if (door) {
		for (let i = 0; i < 3; i++)
			rect(
				into,
				door.x - 0.62 + i * 0.1,
				-0.32 + i * 0.1,
				1.24 - i * 0.2,
				0.11,
				blend(c.trim, c.stone, 0.22 - i * 0.08)
			);
		for (const way of [-0.82, 0.82]) {
			rect(into, door.x + way - 0.13, -0.2, 0.26, 0.26, blend(c.c1, c.ink, 0.2));
			disc(into, door.x + way, 0.24, 0.24, c.leaf);
		}
	}
	const x = plan.x0 - 0.6;
	rect(into, x - 0.04, -0.45, 0.08, 2.5, c.slate);
	rect(into, x - 0.17, 2.05, 0.34, 0.42, c.gold);
	poly(into, [[x - 0.24, 2.45], [x + 0.24, 2.45], [x, 2.7]], c.slate); // prettier-ignore
}

/** Bricks by the scaffolding, which go when it does. */
export function flatBricks({ c, put, rect }: FlatPen, parent: Element, plan: Plan): SVGElement {
	const into = put(parent, 'g');
	for (let i = 0; i < (plan.w ? 3 : 0); i++) {
		const odd = i % 2;
		rect(
			into,
			plan.x1 + 0.5 + odd * 0.16,
			-0.32 + i * 0.13,
			0.5 - odd * 0.1,
			0.12,
			blend(c.c1, c.trim, 0.24 + i * 0.08)
		);
	}
	return into;
}
