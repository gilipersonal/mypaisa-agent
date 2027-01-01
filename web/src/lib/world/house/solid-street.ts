/** What stands round the 3D house (MA-504): the crane behind it, the street lamp, hedges, a pillar box, a bench and trees.
 * Nothing here is measured. */
import type * as THREE from 'three';
import { mix } from '../ring.ts';
import { blend } from '../sky.ts';
import type { Builder } from '../types.ts';
import type { Moment } from './keeper.ts';
import { DEEP, type Plan } from './plan.ts';
import { unshaded, type SolidPen } from './solid-pen.ts';

/* ---------- the crane ---------- */

const MAST = 13.1;
const SECTIONS = 15;
/** How long its arm is, and what is behind the mast. */
const ARM = 5.6;
const TAIL = 1.9;

function mast({ T, s, c, col }: SolidPen): THREE.Group {
	const b = s.build();
	const [gold, dull] = [col(c.gold), col(blend(c.gold, c.c4, 0.34))];
	const [r, high] = [0.19, MAST / SECTIONS];
	for (const x of [-r, r]) for (const z of [-r, r]) b.box(0.07, MAST, 0.07, { at: [x, 0, z], col: gold });
	const long = Math.hypot(2 * r, high);
	for (let i = 0; i < SECTIONS; i++) {
		const lean = Math.atan2(high, 2 * r) * (i % 2 ? 1 : -1);
		const y = high * (i + 0.5);
		for (const z of [r, -r])
			b.add(new T.BoxGeometry(long, 0.045, 0.04), { at: [0, y, z], turn: [0, 0, lean], col: dull });
		b.add(new T.BoxGeometry(0.04, 0.045, long), { at: [r, y, 0], turn: [-lean, 0, 0], col: dull });
		b.box(2 * r, 0.04, 0.04, { at: [0, high * (i + 1), r], col: dull });
	}
	b.box(1.1, 0.24, 1.1, { col: col(blend(c.stone, c.white, 0.4)) });
	return unshaded(b.done('mast'));
}

function jib({ T, s, c, col }: SolidPen): THREE.Group {
	const b = s.build();
	const [gold, dull, slate] = [col(c.gold), col(blend(c.gold, c.c4, 0.34)), col(c.slate)];
	/** A bar in the arm's own plane. */
	const bar = (
		long: number,
		thick: number,
		x: number,
		y: number,
		z: number,
		lean: number,
		colour: THREE.Color
	): void => {
		b.add(new T.BoxGeometry(long, thick, thick), { at: [x, y, z], turn: [0, 0, lean], col: colour });
	};
	for (const z of [0.16, -0.16]) b.box(ARM + TAIL, 0.06, 0.06, { at: [(TAIL - ARM) / 2, 0, z], col: gold });
	bar(ARM, 0.055, -ARM / 2, 0.31, 0, Math.atan2(0.294, ARM), gold);
	for (let i = 0; i < 12; i++) {
		const way = i % 2 ? 1 : -1;
		const t = (i + 0.5) / 12;
		const high = mix(0.52, 0.1, t);
		bar(
			Math.hypot(ARM / 12, high),
			0.035,
			-ARM * t,
			high / 2 + 0.03,
			0.08 * way,
			Math.atan2(high, ARM / 12) * way,
			dull
		);
	}
	b.drum(0.17, 0.05, 1.15, { col: gold, sides: 4 });
	for (const [x, y] of [
		[-ARM * 0.62, 0.22],
		[TAIL * 0.9, 0.1]
	] as const)
		// prettier-ignore
		bar(Math.hypot(x, 1.12 - y), 0.025, x / 2, (1.12 + y) / 2, 0, -Math.atan2(1.12 - y, x), slate);
	b.box(0.62, 0.5, 0.46, { at: [TAIL - 0.3, -0.5, 0], col: slate });
	b.box(0.42, 0.46, 0.4, { at: [-0.34, -0.48, 0.2], col: gold });
	b.box(0.3, 0.24, 0.02, { at: [-0.34, -0.3, 0.41], col: col(c.glass) });
	b.ball(0.07, { at: [-ARM, 0.12, 0], col: col(c.coral), glow: true, fine: 0 });
	load(b, bar);
	const node = unshaded(b.done('jib'));
	node.position.y = MAST;
	return node;

	/** Two boards on a hook. */
	function load(into: Builder, wire: typeof bar): void {
		const x = -ARM * 0.44;
		into.box(0.26, 0.1, 0.34, { at: [x, -0.08, 0], col: slate });
		for (const off of [-0.06, 0.06]) into.box(0.018, 0.5, 0.018, { at: [x + off, -0.58, 0], col: slate });
		into.box(0.16, 0.14, 0.12, { at: [x, -0.7, 0], col: col(c.coral) });
		for (const way of [-1, 1]) wire(0.5, 0.016, x + way * 0.17, -0.86, 0, -0.78 * way, slate);
		into.box(0.9, 0.07, 0.34, { at: [x, -1.12, 0], col: col(c.plank) });
		into.box(0.9, 0.07, 0.34, { at: [x, -1.2, 0], col: col(blend(c.plank, c.ink, 0.16)) });
	}
}

/** It is there while there is something to build. It comes up out of the ground behind the house, and goes back. */
export function solidCrane(pen: SolidPen, plan: Plan): { node: THREE.Group; draw: (now: Moment) => void } {
	const node = new pen.T.Group();
	node.name = 'crane';
	if (!plan.w && !plan.empty) return { node, draw: () => undefined };
	const arm = jib(pen);
	node.add(mast(pen), arm);
	node.position.set(plan.x1 - 0.5, 0, -DEEP - 1.3);
	node.rotation.y = 0.2;
	return {
		node,
		draw({ arrival, away, crane }) {
			const gone = plan.empty ? 0 : away;
			node.visible = gone < 0.999 && arrival.roof > 0.01;
			node.position.y = -16 * arrival.sunk - 18 * gone;
			arm.rotation.y = 0.16 + arrival.crane + crane * Math.PI * 2;
		}
	};
}

/* ---------- the street ---------- */

/** How far before the front the street lamp stands, and where along it. */
export const POST_Z = 2.3;
export const postOf = ({ x0 }: Plan): number => x0 - 1.25;
/** The hedge at the end of the garden. */
const END = -6.2;

const CROWN: readonly (readonly [x: number, y: number, z: number, r: number])[] = [
	[0, 2.55, 0, 1.05],
	[-0.66, 2.1, 0.2, 0.72],
	[0.66, 2.2, -0.15, 0.76],
	[0.1, 2.05, 0.6, 0.68],
	[-0.2, 3.25, -0.1, 0.72],
	[0.36, 2.95, 0.3, 0.62]
];
interface Tree {
	x: number;
	z: number;
	high: number;
	/** What its leaves are scattered by, how golden they are, and how many heads it has. */
	word: string;
	warm: number;
	heads?: number;
}
function tree({ s, c, col }: SolidPen, b: Builder, { x, z, high, word, warm, heads = CROWN.length }: Tree): void {
	const die = s.dice(word);
	const leaf = blend(c.leaf, c.gold, warm);
	const k = high / 4;
	b.drum(0.13 * k, 0.08 * k, 1.9 * k, { at: [x, 0, z], col: col(blend(c.c4, c.ink, 0.4)), sides: 6 });
	for (const [dx, y, dz, r] of CROWN.slice(0, heads))
		b.ball(r * k * (0.94 + 0.14 * die()), {
			at: [x + dx * k, y * k, z + dz * k],
			turn: [die() * 3, die() * 3, 0],
			col: col(blend(leaf, c.ink, 0.2)),
			top: col(blend(leaf, c.gold, 0.2)),
			rough: 0.05
		});
}

interface Street {
	plan: Plan;
	/** Near, which throws shadows, and far. */
	b: Builder;
	far: Builder;
	hedge: { col: THREE.Color; top: THREE.Color };
}

function lampPost({ c, col }: SolidPen, { plan, b }: Street): void {
	const x = postOf(plan);
	const slate = col(c.slate);
	b.drum(0.16, 0.1, 0.34, { at: [x, 0, POST_Z], col: slate, sides: 8 });
	b.drum(0.055, 0.04, 2.7, { at: [x, 0.3, POST_Z], col: slate, sides: 6 });
	b.box(0.46, 0.045, 0.045, { at: [x, 2.7, POST_Z], col: slate });
	b.drum(0.1, 0.17, 0.4, { at: [x, 3, POST_Z], col: col(blend(c.gold, c.white, 0.3)), glow: true, sides: 6 });
	b.drum(0.24, 0.04, 0.2, { at: [x, 3.4, POST_Z], col: slate, sides: 6 });
	b.ball(0.05, { at: [x, 3.63, POST_Z], col: col(c.gold), fine: 0 });
}

/** Hedges either side of the path and tubs at the door; where there is no door, one hedge all along. */
function garden({ c, col }: SolidPen, { plan, b, far, hedge }: Street): void {
	const { door } = plan;
	const [from, to] = [plan.x0 - 0.5, plan.w ? plan.xs - 0.25 : plan.x1 + 0.3];
	const rows = door ? [[from, door.x - 0.9] as const, [door.x + 0.9, to] as const] : [[from, to] as const];
	for (const [left, right] of plan.empty ? [] : rows) {
		const w = right - left;
		if (w < 0.3) continue;
		b.box(w, 0.42, 0.36, { at: [(left + right) / 2, 0, 1.05], ...hedge });
		const heads = Math.round(w / 0.3);
		for (let i = 0; i < heads; i++) {
			const x = left + 0.15 + (i * (w - 0.3)) / Math.max(1, heads - 1);
			far.ball(0.21, { at: [x, 0.42, 1.05], ...hedge, fine: 0, rough: 0.06 });
		}
	}
	if (!door) return;
	for (const way of [-1, 1]) {
		const x = door.x + way * 0.78;
		b.drum(0.17, 0.21, 0.3, { at: [x, 0, 0.5], col: col(blend(c.c2, c.ink, 0.1)), sides: 8 });
		b.drum(0.03, 0.03, 0.34, { at: [x, 0.28, 0.5], col: col(blend(c.c4, c.ink, 0.3)), sides: 5 });
		b.ball(0.25, { at: [x, 0.74, 0.5], ...hedge, rough: 0.05 });
	}
}

function pillarBox({ c, col }: SolidPen, { plan, b }: Street): void {
	const [x, z] = [plan.x1 + 1.5, 2.1];
	const own = { col: col(c.c1), sides: 12 };
	b.drum(0.19, 0.19, 0.12, { at: [x, 0, z], ...own, col: col(c.ink) });
	b.drum(0.17, 0.17, 0.86, { at: [x, 0.1, z], ...own });
	b.drum(0.21, 0.19, 0.07, { at: [x, 0.95, z], ...own });
	b.drum(0.19, 0.06, 0.08, { at: [x, 1.02, z], ...own });
	b.box(0.2, 0.035, 0.03, { at: [x, 0.78, z + 0.16], col: col(c.ink) });
}

function bench({ c, col }: SolidPen, { plan, far }: Street): void {
	const x = plan.x0 - 2.5;
	const [plank, slate] = [col(c.plank), col(c.slate)];
	for (let i = 0; i < 3; i++) far.box(1.2, 0.035, 0.09, { at: [x, 0.38, 1.75 + i * 0.12], col: plank });
	for (const y of [0.55, 0.71]) far.box(1.2, 0.09, 0.035, { at: [x, y, 1.66], col: plank });
	for (const end of [-0.45, 0.45]) {
		far.box(0.05, 0.8, 0.05, { at: [x + end, 0, 1.66], col: slate });
		far.box(0.05, 0.38, 0.05, { at: [x + end, 0, 2], col: slate });
	}
}

/** The end of the garden: a hedge with two gates, and bushes before it. */
function gardenEnd({ c, col }: SolidPen, { plan: { x0, x1 }, far, hedge }: Street): void {
	const trim = col(c.trim);
	const gates = [[x0 - 3.1, x0 - 1.7], [x1 + 1.1, x1 + 2.5]] as const; // prettier-ignore
	for (const [from, to] of [
		[x0 - 13, x0 - 3.1],
		[x0 - 1.7, x1 + 1.1],
		[x1 + 2.5, x1 + 40]
	] as const)
		// prettier-ignore
		far.box(to - from, 0.62, 0.5, { at: [(from + to) / 2, 0, END], ...hedge });
	for (const [from, to] of gates) {
		for (const x of [from, to]) far.box(0.12, 0.86, 0.12, { at: [x, 0, END], col: trim });
		for (let i = 1; i < 6; i++) far.box(0.07, 0.56, 0.04, { at: [mix(from, to, i / 6), 0.08, END], col: trim });
		far.box(to - from, 0.06, 0.05, { at: [(from + to) / 2, 0.46, END], col: trim });
	}
	for (let i = 0; i < 7; i++) {
		const x = i < 4 ? x0 - 1.6 - i * 1.5 : x1 + 1.2 + (i - 4) * 1.9;
		const at = [x, 0.3, -3.4 - (i % 3) * 1.1] as const;
		far.ball(0.46 + 0.12 * (i % 3), { at, scale: [1.3, 0.9, 1], ...hedge, rough: 0.06 });
	}
}

export function solidStreet(pen: SolidPen, plan: Plan): THREE.Group {
	const { T, s, c, col } = pen;
	const hedge = { col: col(blend(c.leaf, c.ink, 0.18)), top: col(blend(c.leaf, c.gold, 0.16)) };
	const street: Street = { plan, b: s.build(), far: s.build(), hedge };
	lampPost(pen, street);
	garden(pen, street);
	pillarBox(pen, street);
	bench(pen, street);
	gardenEnd(pen, street);
	const { x0, x1 } = plan;
	tree(pen, street.b, { x: x0 - 2.1, z: -1.2, high: 5.4, word: 'a', warm: 0.08 });
	tree(pen, street.b, { x: x1 + 3.4, z: -2.4, high: 4.4, word: 'b', warm: 0.3, heads: 5 });
	tree(pen, street.far, { x: x0 - 5.2, z: -7, high: 5.2, word: 'c', warm: 0.16, heads: 5 });
	tree(pen, street.far, { x: x1 + 6.8, z: -8, high: 5.6, word: 'd', warm: 0.02, heads: 5 });
	tree(pen, street.far, { x: x0 - 9.5, z: -15, high: 6.4, word: 'e', warm: 0.3, heads: 5 });
	const node = new T.Group();
	node.add(street.b.done('street'), unshaded(street.far.done('far')));
	return node;
}
