/** What makes each storey of the 3D house its own kind (MA-504): a home's shutters, curtains, flowers and cat, a loggia's
 * balcony with what stands on it, a vault's doors, and the very pictures the cards show standing in the windows. */
import type * as THREE from 'three';
import { heapsOf, pour, pouredOut, sizeOf } from '#lib/pictures/solid/things.ts';
import type { AssetWhat } from '#lib/wealth/what.ts';
import { blend } from '../sky.ts';
import type { Builder } from '../types.ts';
import { DEEP, type Hole, type Plan, type Sash, type Storey, type Style } from './plan.ts';
import type { SolidPen } from './solid-pen.ts';

/** How far behind the wall its panes are, which is how deep its openings are. */
export const RECESS: Record<Style, number> = {
	home: 0.34,
	loggia: 0.62,
	arch: 0.34,
	vault: 0.34,
	bank: 0.34,
	frieze: 0.16
};

/** A storey being built: what throws a shadow, and what is too small to. */
export interface Front {
	plan: Plan;
	storey: Storey;
	b: Builder;
	fine: Builder;
}

/* ---------- a home ---------- */

function homeWindow({ c, col, tile }: SolidPen, { storey, b, fine }: Front, sash: Sash, flowers: boolean): void {
	const { x, y, w, h } = sash;
	const back = -RECESS.home + 0.05;
	for (const way of [-1, 1]) {
		const at = x + way * (w / 2 + 0.2);
		if (w < 0.9 && !sash.arch) {
			b.box(0.2, h, 0.05, {
				at: [at, y, 0.035],
				col: col(blend(c.trim, c.c3, 0.5)),
				top: col(blend(c.trim, c.c3, 0.38))
			});
			for (let i = 1; i < 6; i++)
				tile(fine, 0.15, 0.025, [at, y + (h * i) / 6 - 0.0125, 0.066], col(blend(c.trim, c.c3, 0.72)));
		}
		tile(fine, w * 0.24, h * 0.94, [x + way * w * 0.37, y + h * 0.03, back], col(blend(c.trim, c[storey.tone], 0.2)));
	}
	if (!flowers) return;
	b.box(w + 0.1, 0.13, 0.2, { at: [x, y, 0.13], col: col(blend(c.c4, c.ink, 0.2)) });
	for (let i = 0; i < 5; i++) {
		const petal = col(i % 2 ? c.coral : blend(c.leaf, c.gold, 0.12));
		fine.ball(0.085, { at: [x + (i - 2) * w * 0.23, y + 0.18 + 0.03 * (i % 2), 0.15], col: petal, fine: 0 });
	}
}

/** An iron balcony along the first floor, as far as the lenders' stretch. */
function balcony({ c, col, plant }: SolidPen, { plan, b, fine }: Front, y: number): void {
	const [from, to] = [plan.x0 + 0.34, (plan.w ? plan.xs : plan.x1) - 0.22];
	const [w, middle] = [to - from, (from + to) / 2];
	const [trim, iron] = [col(c.trim), col(c.slate)];
	if (w < 0.6) return;
	b.box(w, 0.09, 0.46, { at: [middle, y + 0.05, 0.22], col: trim });
	b.box(w, 0.045, 0.045, { at: [middle, y + 0.5, 0.42], col: iron });
	const bars = Math.round(w / 0.17);
	for (let i = 0; i <= bars; i++)
		fine.box(0.028, 0.38, 0.028, { at: [from + (w * i) / bars, y + 0.13, 0.42], col: iron });
	for (const x of [from, to]) b.box(0.045, 0.045, 0.42, { at: [x, y + 0.5, 0.21], col: iron });
	const brackets = Math.max(2, Math.round(w / 1.3));
	for (let i = 0; i <= brackets; i++)
		b.box(0.1, 0.24, 0.3, { at: [from + 0.14 + ((w - 0.28) * i) / brackets, y - 0.18, 0.13], col: trim });
	plant(b, [from + 0.3, y + 0.13, 0.22], 0.5, c.gold);
	plant(b, [to - 0.3, y + 0.13, 0.22], 0.42, c.coral);
}

/** The cat, on the sill of a window of its own. */
function cat({ T, c, col }: SolidPen, { b }: Front, sill: Sash): void {
	const [x, y, z] = [sill.x + sill.w * 0.12, sill.y, 0.05];
	const fur = col(blend(c.ink, c.c4, 0.2));
	b.add(new T.SphereGeometry(0.1, 7, 6), { at: [x, y + 0.1, z], scale: [0.95, 1.15, 0.85], col: fur });
	b.ball(0.072, { at: [x - 0.03, y + 0.255, z + 0.02], col: fur });
	for (const way of [-1, 1])
		b.add(new T.ConeGeometry(0.03, 0.06, 4), { at: [x - 0.03 + way * 0.04, y + 0.325, z + 0.02], col: fur });
	const tail = new T.TorusGeometry(0.11, 0.022, 5, 8, Math.PI * 1.1);
	b.add(tail, { at: [x + 0.1, y - 0.02, z + 0.05], turn: [0, 0.2, -Math.PI * 0.62], col: fur });
}

/* ---------- a loggia, a vault ---------- */

function loggia({ c, col, plant }: SolidPen, { fine, b }: Front, { x, y, w, side, bay }: Sash): void {
	const trim = col(c.trim);
	const bars = Math.round(w / 0.15);
	for (let i = 0; i <= bars; i++)
		fine.box(0.035, 0.34, 0.035, { at: [x - w / 2 + (w * i) / bars, y, -0.07], col: trim });
	b.box(w, 0.05, 0.09, { at: [x, y + 0.34, -0.07], col: trim });
	// every third one has the picture of a pension, which `stocked` puts there
	if (side || bay % 3 === 0) return;
	const z = -RECESS.loggia + 0.2;
	if (bay % 3 === 2) {
		plant(fine, [x - 0.05, y, z], 0.86, c.gold);
		return;
	}
	plant(fine, [x + 0.24, y, z], 0.74, c.c1);
	b.drum(0.16, 0.16, 0.03, { at: [x - 0.18, y + 0.34, z], col: trim, sides: 10 });
	fine.box(0.04, 0.34, 0.04, { at: [x - 0.18, y, z], col: trim });
	fine.drum(0.045, 0.05, 0.09, { at: [x - 0.2, y + 0.37, z], col: col(c.gold), sides: 8 });
}

function vault({ T, c, col }: SolidPen, { storey, b, fine }: Front, { x, y, w, h, side }: Sash): void {
	if (side) return;
	const own = c[storey.tone];
	const s = Math.min(w, h) * 0.9;
	const middle = y + s * 0.47;
	const gold = col(c.gold);
	b.box(s, s * 0.94, 0.2, { at: [x, y, -0.19], col: col(blend(own, c.ink, 0.3)), top: col(blend(own, c.ink, 0.1)) });
	const plate = (r: number, deep: number, z: number, colour: THREE.Color, sides = 14): void => {
		fine.add(new T.CylinderGeometry(s * r, s * r, deep, sides), {
			at: [x, middle, z],
			turn: [Math.PI / 2, 0, 0],
			col: colour
		});
	};
	plate(0.37, 0.06, -0.07, col(blend(c.trim, own, 0.18)));
	plate(0.27, 0.04, -0.03, col(blend(own, c.white, 0.24)));
	for (const quarter of [0, 1])
		fine.add(new T.BoxGeometry(s * 0.46, 0.035, 0.03), {
			at: [x, middle, 0.01],
			turn: [0, 0, (quarter * Math.PI) / 2 + 0.5],
			col: gold
		});
	plate(0.09, 0.05, 0.02, gold, 8);
}

/* ---------- the door ---------- */

function door({ T, c, col, frame }: SolidPen, { b }: Front, hole: Hole): void {
	const { x, w, h } = hole;
	const r = w / 2;
	const tall = h - r;
	const [wood, panel, slate, gold] = [
		col(blend(c.ink, c.c2, 0.34)),
		col(blend(c.ink, c.c2, 0.52)),
		col(c.slate),
		col(c.gold)
	];
	b.add(frame(hole, 0.13, 0.16, -0.04), { col: col(c.trim) });
	b.box(w, tall, 0.08, { at: [x, 0, -0.2], col: wood });
	b.add(new T.CircleGeometry(r, 12, 0, Math.PI), { at: [x, tall, -0.18], col: gold, glow: true });
	b.ball(0.045, { at: [x + 0.07, tall * 0.5, -0.12], col: gold, fine: 0 });
	for (const way of [-1, 1]) {
		for (const y of [0.1, tall * 0.55])
			b.box(r * 0.66, tall * 0.34, 0.03, { at: [x + way * r * 0.47, y, -0.15], col: panel });
		const lamp = x + way * (r + 0.27);
		b.box(0.05, 0.05, 0.16, { at: [lamp, h * 0.9, 0.08], col: slate });
		b.drum(0.06, 0.085, 0.19, { at: [lamp, h * 0.66, 0.16], col: gold, glow: true, sides: 6 });
		b.drum(0.11, 0.02, 0.09, { at: [lamp, h * 0.66 + 0.19, 0.16], col: slate, sides: 6 });
	}
	for (let i = 0; i < 3; i++) {
		const step = {
			at: [x, i * 0.05 - 0.02, 0.31 - i * 0.09],
			col: col(blend(c.trim, c.stone, 0.2 - i * 0.07))
		} as const;
		b.box(w + 0.95 - i * 0.24, 0.05, 0.62 - i * 0.18, step);
	}
}

export function dress(pen: SolidPen, front: Front): void {
	const { storey } = front;
	const { style, sashes, floors } = storey;
	const first = floors.length > 2 ? floors[1] : undefined;
	const sill = sashes.filter(({ side, floor }) => !side && floor === (first ? 2 : 0)).at(-1);
	sashes.forEach((sash, nth) => {
		if (style === 'home') homeWindow(pen, front, sash, sash !== sill && !sash.side && (nth + sash.floor) % 3 === 0);
		else if (style === 'loggia') loggia(pen, front, sash);
		else if (style === 'vault') vault(pen, front, sash);
	});
	if (storey.door) door(pen, front, storey.door);
	if (style !== 'home') return;
	if (first) balcony(pen, front, first.y);
	if (sill) cat(pen, front, sill);
}

/* ---------- the cards' own pictures, in the windows ---------- */

const KEPT: Partial<Record<Style, { what: AssetWhat; high: number }>> = {
	loggia: { what: 'workplace_pension', high: 0.8 },
	arch: { what: 'mutual_fund', high: 0.84 }
};
/** Made shallow enough to stand behind the wall, and painted with the storey, so that they go pale with it. */
export function stocked({ T, s }: SolidPen, { id, style, sashes }: Storey, paint: THREE.Material): THREE.Group | null {
	const kept = KEPT[style];
	const windows = sashes.filter(({ side, bay }) => !side && (style !== 'loggia' || bay % 3 === 0));
	if (!kept || !windows.length) return null;
	const look = { low: true, country: 'UK', id } as const;
	const size = sizeOf(s, kept.what, look);
	const heaps = heapsOf(s);
	let most = 0;
	for (const { x, y, w, h } of windows) {
		const scale = Math.min((w * 0.9) / size.w, (h * kept.high) / size.h);
		most = Math.max(most, scale);
		pour(s, heaps, kept.what, look, {
			at: [x - ((size.x0 + size.x1) / 2) * scale, y + 0.01 - size.y0 * scale, 0],
			scale
		});
	}
	const node = pouredOut(s, heaps, `${id}-things`);
	const flat = Math.min(1, (RECESS[style] - 0.1) / ((size.z1 - size.z0) * most));
	node.scale.z = flat;
	node.position.z = -0.04 - size.z1 * most * flat;
	node.traverse((one) => {
		if (!(one instanceof T.Mesh)) return;
		one.castShadow = false;
		if (one.material === s.skins[0]) one.material = paint;
	});
	return node;
}

/* ---------- the side that is seen ---------- */

/** How far back its windows are. Those next to the cloth are in the lenders' corner, and light with it. */
export function depthsOf({ w, W }: Plan): number[] {
	const deep = (w / W) * DEEP;
	const to = (t: number): number => deep + (DEEP - deep) * t;
	const all = deep > 0.8 ? [deep / 2, to(0.32), to(0.74)] : [to(0.2), to(0.52), to(0.83)];
	const [a = 0, b = 0, c = 0] = all;
	return b - a < 0.95 ? [a, c] : all;
}
