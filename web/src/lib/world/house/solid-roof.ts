/** What is on top of the 3D house (MA-504): the cornice, and the terrace with a garden room, a chimney, washing on a line
 * and the flag's pole. None of it is measured. And the plot, where nothing is owned yet. */
import type * as THREE from 'three';
import { clamp, mix } from '../ring.ts';
import { blend, type Rgb } from '../sky.ts';
import type { Builder } from '../types.ts';
import { litAt } from './hours.ts';
import type { Moment } from './keeper.ts';
import { DEEP, type Plan } from './plan.ts';
import { unshaded, type SolidPen } from './solid-pen.ts';

/** How far back the garden room, its pole and the flag stand. */
const BACK = -1.9;

export interface Roof {
	node: THREE.Group;
	/** `y` is how high the storeys under it stand now. */
	draw: (now: Moment, y: number) => void;
}

/** Nothing owned yet: the footings, pegs and a line, and the first bricks. */
export function solidPlot({ T, s, c, col }: SolidPen, { W, x0 }: Plan): Roof {
	const b = s.build();
	const concrete = col(blend(c.stone, c.white, 0.5));
	const footings = [
		[0, -0.15, W, 0.3],
		[0, -DEEP + 0.15, W, 0.3],
		[-W / 2 + 0.15, -DEEP / 2, 0.3, DEEP],
		[W / 2 - 0.15, -DEEP / 2, 0.3, DEEP],
		[x0 + W * 0.6, -DEEP / 2, 0.3, DEEP]
	] as const;
	for (const [x, z, w, d] of footings) b.box(w, 0.3, d, { at: [x, 0, z], col: concrete });
	b.box(W - 0.3, 0.06, DEEP - 0.3, { at: [0, 0, -DEEP / 2], col: col(c.sand) });
	const line = { col: col(c.coral) };
	const out = W / 2 + 0.3;
	for (const way of [-1, 1]) {
		for (const z of [0.3, -DEEP - 0.3]) b.box(0.08, 0.8, 0.08, { at: [way * out, 0, z], col: col(c.plank) });
		b.box(0.03, 0.03, DEEP + 0.6, { at: [way * out, 0.62, -DEEP / 2], ...line });
	}
	b.box(W + 0.6, 0.03, 0.03, { at: [0, 0.62, 0.3], ...line });
	for (let i = 0; i < 12; i++) {
		const at = [W * 0.28 + (i % 4) * 0.38, 0.3 + Math.floor(i / 4) * 0.125, -0.5] as const;
		b.box(0.36, 0.12, 0.2, { at, col: col(blend(c.c1, c.trim, i % 2 ? 0.26 : 0.1)) });
	}
	const node = new T.Group();
	node.add(b.done('plot'));
	return { node, draw: upWith(node) };
}
/** It stands on the storeys, and comes with them. */
function upWith(node: THREE.Group): Roof['draw'] {
	return ({ arrival }, y) => {
		node.position.y = y;
		node.scale.y = arrival.roof;
		node.visible = arrival.roof > 0.01;
	};
}

/* ---------- the terrace ---------- */

interface Terrace {
	plan: Plan;
	b: Builder;
	fine: Builder;
}

function cornice({ s, c, col, fine }: SolidPen, { W }: Plan): THREE.Group[] {
	const [b, small] = [s.build(), fine()];
	const trim = col(c.trim);
	b.box(W + 0.3, 0.1, DEEP + 0.3, { at: [0, 0, -DEEP / 2], col: trim });
	b.box(W + 0.5, 0.1, DEEP + 0.5, { at: [0, 0.1, -DEEP / 2], col: trim });
	const teeth = Math.round(W / 0.36);
	for (let i = 0; i <= teeth; i++) small.box(0.1, 0.1, 0.1, { at: [-W / 2 + (i * W) / teeth, 0, 0.2], col: trim });
	return [b.done('cornice'), unshaded(small.done('teeth'))];
}

function parapet({ c, col }: SolidPen, { plan: { W, x0 }, b, fine }: Terrace): void {
	const trim = col(c.trim);
	const front = Math.round(W / 0.34);
	const side = Math.round(DEEP / 0.4);
	for (let i = 0; i <= front; i++)
		fine.box(0.075, 0.34, 0.075, { at: [x0 + 0.05 + ((W - 0.1) * i) / front, 0, -0.06], col: trim });
	for (let i = 1; i <= side; i++)
		fine.box(0.075, 0.34, 0.075, { at: [W / 2 - 0.05, 0, (-DEEP * i) / side], col: trim });
	b.box(W + 0.1, 0.07, 0.16, { at: [0, 0.34, -0.06], col: trim });
	for (const way of [-1, 1]) {
		const x = way * (W / 2 - 0.05);
		b.box(0.16, 0.07, DEEP, { at: [x, 0.34, -DEEP / 2], col: trim });
		b.ball(0.13, { at: [x, 0.5, -0.06], col: col(c.gold), fine: 1 });
	}
}

/** `x` is its middle and `w` its width. */
function gardenRoom({ T, c, col, night }: SolidPen, { plan, b }: Terrace, x: number, w: number): void {
	const [trim, slate, lit] = [col(c.trim), col(c.slate), col(litAt(night, 0.6))];
	b.box(w, 0.95, 1.5, { at: [x, 0, BACK], col: trim });
	for (const k of [-1, 0, 1])
		b.box(w * 0.22, 0.52, 0.03, { at: [x + k * w * 0.29, 0.26, -1.14], col: lit, glow: true });
	for (const z of [-1.6, -2.2]) b.box(0.03, 0.5, 0.34, { at: [x + w / 2, 0.26, z], col: lit, glow: true });
	const hip = new T.CylinderGeometry(0.34, 1, 0.66, 4, 1).rotateY(Math.PI / 4).translate(0, 0.33, 0);
	const wide = [(w + 0.34) / Math.SQRT2, 1, 1.84 / Math.SQRT2] as const;
	b.add(hip, { at: [x, 0.95, BACK], scale: wide, col: slate, top: col(blend(c.slate, c.white, 0.14)) });
	b.box(w + 0.3, 0.06, 1.8, { at: [x, 0.92, BACK], col: trim });
	b.drum(0.035, 0.028, 1.75, { at: [plan.pole, 1.5, BACK], col: trim, sides: 6 });
	b.ball(0.075, { at: [plan.pole, 3.28, BACK], col: col(c.gold) });
}

function chimney({ c, col }: SolidPen, { plan, b }: Terrace): void {
	const brick = col(blend(c.c1, c.trim, 0.1));
	const x = plan.x0 + 0.55;
	b.box(0.5, 1.15, 0.5, { at: [x, 0, -2.4], col: brick });
	b.box(0.62, 0.1, 0.62, { at: [x, 1.12, -2.4], col: col(c.trim) });
	for (const pot of [-0.11, 0.12]) b.drum(0.08, 0.065, 0.26, { at: [x + pot, 1.22, -2.4], col: brick, sides: 8 });
}

/** A money box on the parapet, where there is cash. */
function moneyBox({ T, c, col }: SolidPen, { plan, b }: Terrace): void {
	const x = mix(plan.x0, plan.xs, 0.86);
	const [own, pale] = [col(c.c3), col(blend(c.c3, c.white, 0.16))];
	b.add(new T.SphereGeometry(0.3, 9, 6), { at: [x, 0.74, -0.16], scale: [1.25, 1, 0.95], col: own, top: pale });
	b.add(new T.CylinderGeometry(0.09, 0.1, 0.1, 8), {
		at: [x - 0.38, 0.72, -0.1],
		turn: [0, 0, Math.PI / 2],
		col: pale
	});
	for (const dx of [-0.18, 0.18])
		for (const dz of [0.08, -0.12]) b.drum(0.06, 0.07, 0.16, { at: [x + dx, 0.4, -0.16 + dz], col: own, sides: 6 });
	for (const way of [-1, 1])
		b.add(new T.ConeGeometry(0.07, 0.13, 4), {
			at: [x - 0.2, 1.04, -0.16 + way * 0.14],
			turn: [way * 0.3, 0, 0.2],
			col: own
		});
	b.box(0.2, 0.03, 0.05, { at: [x + 0.04, 1.02, -0.16], col: col(c.ink) });
}

const HUNG = [0.52, 0.36, 0.46, 0.3, 0.5] as const;
function washing({ s, c, col }: SolidPen, from: number, to: number): THREE.Group {
	const b = s.build();
	const slate = col(c.slate);
	const dyes = [c.white, c.coral, c.water, c.gold, c.trim];
	const count = Math.max(3, Math.round((to - from) / 0.42));
	for (const x of [from, to]) b.drum(0.03, 0.025, 1.28, { at: [x, 0, -0.9], col: slate, sides: 5 });
	b.box(to - from, 0.018, 0.018, { at: [(from + to) / 2, 1.2, -0.9], col: slate });
	for (let i = 0; i < count; i++) {
		const long = HUNG[i % HUNG.length] ?? HUNG[0];
		const at = [from + ((to - from) * (i + 0.5)) / count, 1.2 - long, -0.9 + 0.01 * (i % 2)] as const;
		b.box(((to - from) / count) * 0.72, long, 0.02, { at, col: col(dyes[i % dyes.length] ?? c.white) });
	}
	return b.done('washing');
}

/* ---------- what goes up when nothing is owed ---------- */

function flagOn({ T, c, col }: SolidPen, x: number): THREE.Mesh {
	const cloth = new T.PlaneGeometry(2.1, 1.12, 14, 3).translate(1.05, 0, 0);
	const corners = cloth.getAttribute('position');
	for (let i = 0; i < corners.count; i++) {
		const along = corners.getX(i);
		const wave = Math.sin(along * 3.3);
		corners.setZ(i, 0.16 * wave * Math.min(1, along * 1.4));
		corners.setY(i, corners.getY(i) - 0.05 * along + 0.05 * wave);
	}
	cloth.computeVertexNormals();
	const gold = { color: col(c.gold), side: T.DoubleSide, emissive: col(c.gold), emissiveIntensity: 0.22 };
	const flag = new T.Mesh(cloth, new T.MeshLambertMaterial(gold));
	flag.castShadow = true;
	flag.name = 'flag';
	flag.position.set(x, 2.68, BACK);
	return flag;
}

/** Two lines of pennants, from the head of the pole to the front corners. */
function pennants({ T, s, c, col }: SolidPen, { x0, x1, pole }: Plan): THREE.Group {
	const b = s.build();
	const slate = col(c.slate);
	const dyes: readonly Rgb[] = [c.c1, c.gold, c.c2, c.white, c.c3, c.coral, c.c5];
	for (const end of [x0 + 0.06, x1 - 0.06]) {
		const on = (t: number): THREE.Vector3 =>
			new T.Vector3(mix(pole, end, t), mix(3.14, 0.56, t) - 0.34 * Math.sin(Math.PI * t), mix(BACK, -0.04, t));
		const count = Math.max(6, Math.round(Math.hypot(end - pole, 3.2) / 0.42));
		for (let i = 0; i < count; i++) {
			// always from left to right, or a pennant would show its back
			const ends = [on(i / count), on((i + 1) / count)].sort((a, z) => a.x - z.x);
			const [left = on(0), right = on(1)] = ends;
			const run = right.clone().sub(left);
			const flat = Math.hypot(run.x, run.z);
			const middle = left.clone().add(right).multiplyScalar(0.5);
			const long = run.length();
			const place = {
				at: [middle.x, middle.y, middle.z],
				turn: [0, -Math.atan2(run.z, run.x), Math.atan2(run.y, flat)]
			} as const;
			b.add(new T.BoxGeometry(long * 1.04, 0.024, 0.024), { ...place, col: slate });
			const tip = new T.Shape([new T.Vector2(-long * 0.44, 0), new T.Vector2(0, -0.44), new T.Vector2(long * 0.44, 0)]);
			b.add(new T.ShapeGeometry(tip), { ...place, col: col(dyes[i % dyes.length] ?? c.gold), glow: true });
		}
	}
	return unshaded(b.done('pennants'));
}

export function solidRoof(pen: SolidPen, plan: Plan): Roof {
	const { T, s, c, plant } = pen;
	const node = new T.Group();
	const up = new T.Group();
	up.position.y = 0.2;
	node.add(...cornice(pen, plan), up);
	const terrace: Terrace = { plan, b: s.build(), fine: pen.fine() };
	const { b, fine } = terrace;
	const wide = Math.min(1.9, plan.W * 0.34);
	const room = plan.pole - 0.1;
	parapet(pen, terrace);
	gardenRoom(pen, terrace, room, wide);
	chimney(pen, terrace);
	plant(b, [plan.x0 + 0.42, 0, -0.5], 0.86, c.c1);
	plant(b, [plan.x0 + 0.95, 0, -0.42], 0.62, c.gold);
	const [from, to] = [room + wide / 2 + 0.5, plan.x1 - 0.36];
	const line = to - from > 1 ? washing(pen, from, to) : null;
	if (!line) plant(b, [plan.x1 - 0.5, 0, -0.6], 0.8, c.c1);
	if (plan.storeys.some(({ tone }) => tone === 'c3')) moneyBox(pen, terrace);
	const flag = flagOn(pen, plan.pole + 0.03);
	const bunting = pennants(pen, plan);
	up.add(b.done('terrace'), unshaded(fine.done('balusters')), flag, bunting);
	if (line) up.add(line);

	const stand = upWith(node);
	return {
		node,
		draw(now, y) {
			stand(now, y);
			const flies = now.flag > 0.01;
			flag.visible = bunting.visible = flies;
			if (line) line.visible = !flies;
			flag.position.y = mix(1.5, 2.68, clamp(now.flag, 0, 1));
			flag.scale.set(clamp(now.flag * 1.15, 0.01, 1.06), clamp(0.3 + now.flag * 0.7, 0.3, 1.04), 1);
			bunting.scale.y = clamp(now.flag, 0.01, 1.04);
		}
	};
}
