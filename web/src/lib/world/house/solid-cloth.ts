/** What is owed on the 3D house (MA-504): a corner of it in poles and cloth, as wide on the side as on the front, each
 * loan's cloth its own shade, one on the other, and the cloth that comes down when a loan has ended. */
import type * as THREE from 'three';
import { clamp, mix, soft } from '../ring.ts';
import { blend } from '../sky.ts';
import type { Builder } from '../types.ts';
import type { Moment } from './keeper.ts';
import { CLOTH, crumple, DEEP, SIDE, type Plan } from './plan.ts';
import { unshaded, type SolidPen } from './solid-pen.ts';

/** How far apart the scaffolding's lifts are, and how many there can be. */
const LIFT = 0.95;
const LIFTS = 18;
/** How far out of the cloth the poles stand. */
const OUT = 0.1;

export interface Hung {
	node: THREE.Group;
	draw: (now: Moment) => void;
}

/* ---------- the cloth itself ---------- */

/** One sheet, 1 high, from the wall round the corner and back along the side: its folds are true ones. */
function sheet({ T }: SolidPen, { xs, x1 }: Plan, deep: number): THREE.BufferGeometry {
	const edge = x1 + SIDE;
	const way: readonly (readonly [x: number, z: number])[] = [
		[xs, 0.04],
		[xs, CLOTH - 0.06],
		[xs + 0.06, CLOTH],
		[x1, CLOTH],
		[edge, CLOTH - SIDE],
		[edge, -deep]
	];
	const points: { x: number; z: number; fold: number }[] = [];
	let run = 0;
	way.slice(1).forEach(([bx, bz], leg) => {
		const [ax, az] = way[leg] ?? [bx, bz];
		const long = Math.hypot(bx - ax, bz - az);
		const steps = Math.max(1, Math.round(long / 0.062));
		const last = leg === way.length - 2 ? 1 : 0;
		for (let i = 0; i < steps + last; i++) {
			const t = i / steps;
			const u = run + long * t;
			const fold = Math.sin(u * 23) * 0.5 + Math.sin(u * 9.1 + 1) * 0.32;
			const off = 0.034 * fold;
			points.push({ x: mix(ax, bx, t) - ((bz - az) / long) * off, z: mix(az, bz, t) + ((bx - ax) / long) * off, fold });
		}
		run += long;
	});
	const [corners, normals, colours, faces]: [number[], number[], number[], number[]] = [[], [], [], []];
	points.forEach((point, i) => {
		const [before, after] = [points[i - 1] ?? point, points[i + 1] ?? point];
		const [dx, dz] = [after.x - before.x, after.z - before.z];
		const long = Math.hypot(dx, dz) || 1;
		const shade = Math.min(1, 0.93 + 0.1 * point.fold);
		for (const y of [0, 1]) {
			corners.push(point.x, y, point.z);
			normals.push(-dz / long, 0, dx / long);
			colours.push(shade, shade, shade);
		}
		const at = i * 2;
		if (i) faces.push(at - 2, at, at - 1, at, at + 1, at - 1);
	});
	const cloth = new T.BufferGeometry();
	for (const [name, values] of [
		['position', corners],
		['normal', normals],
		['color', colours]
	] as const)
		// prettier-ignore
		cloth.setAttribute(name, new T.BufferAttribute(new Float32Array(values), 3));
	cloth.setIndex(faces);
	return cloth;
}

/* ---------- the scaffolding ---------- */

/** One turn round the corner, `r` thick and `off` out of the cloth: a pipe at a lift, or a board at a seam. */
function turn({ T, s }: SolidPen, { xs, x1 }: Plan, deep: number, r: number, col: THREE.Color, off: number): Builder {
	const edge = x1 + SIDE + off;
	const b = s.build();
	b.box(x1 - xs + 0.12, r, r, { at: [(xs + x1) / 2 - 0.06, 0, CLOTH + off], col });
	const corner = new T.BoxGeometry((SIDE + off) * Math.SQRT2 + r * 0.6, r, r).translate(0, r / 2, 0);
	b.add(corner, { at: [(x1 + edge) / 2, 0, CLOTH + off - (SIDE + off) / 2], turn: [0, Math.PI / 4, 0], col });
	b.box(r, r, CLOTH - SIDE + deep + 0.14, { at: [edge, 0, (CLOTH - SIDE - deep - 0.1) / 2], col });
	return b.box(r, r, CLOTH + 0.1, { at: [xs - off * 0.6, 0, CLOTH / 2], col });
}

/** The boards on top of the cloth, where the next loan's work is done. */
function deckOn({ s, c, col }: SolidPen, { xs, x1, w }: Plan, deep: number): THREE.Group {
	const b = s.build();
	const plank = col(c.plank);
	const middle = (xs + x1) / 2;
	b.box(w + 0.16, 0.07, CLOTH + 0.1, { at: [middle, 0, (CLOTH + 0.1) / 2], col: plank });
	const back = [x1 + (SIDE + 0.1) / 2, 0, (CLOTH - SIDE - deep) / 2] as const;
	b.box(SIDE + 0.1, 0.07, CLOTH - SIDE + deep + 0.1, { at: back, col: plank });
	for (let i = 0; i < 4; i++)
		b.box(w + 0.17, 0.02, 0.018, { at: [middle, 0.062, 0.12 + i * 0.13], col: col(blend(c.plank, c.ink, 0.3)) });
	return b.done('deck');
}

/** Bricks and cones at its foot, which go when it does. */
function siteAt({ s, c, col }: SolidPen, { xs, x1 }: Plan): THREE.Group {
	const b = s.build();
	const bricks = [col(blend(c.c1, c.ink, 0.12)), col(blend(c.c1, c.trim, 0.26))];
	for (let i = 0; i < 9; i++) {
		const row = Math.floor(i / 3);
		const at = [x1 + 0.72 + (i % 3) * 0.32, row * 0.105, 0.95 + (row % 2) * 0.03] as const;
		b.box(0.3, 0.1, 0.16, { at, col: bricks[i % 2] ?? col(c.c1) });
	}
	b.box(1.05, 0.05, 0.3, { at: [x1 + 1.04, -0.02, 0.95], col: col(c.plank) });
	for (const [x, z] of [
		[xs + 0.2, 1.15],
		[xs + 0.95, 1.25]
	] as const) {
		// prettier-ignore
		b.drum(0.12, 0.025, 0.36, { at: [x, 0.02, z], col: col(c.coral), sides: 8 });
		b.drum(0.083, 0.062, 0.08, { at: [x, 0.17, z], col: col(c.white), sides: 8 });
		b.box(0.28, 0.03, 0.28, { at: [x, 0, z], col: col(c.coral) });
	}
	return unshaded(b.done('site'));
}

/** Where the posts stand: along the front, along the side, and one at the wall. */
function postsOf({ xs, x1, w }: Plan, deep: number, bays: number): (readonly [x: number, z: number])[] {
	const along = Math.max(1, Math.round(deep / 0.9));
	return [
		...Array.from({ length: bays + 1 }, (_, i) => [xs + 0.02 + ((w - 0.04) * i) / bays, CLOTH + OUT] as const),
		...Array.from(
			{ length: along + 1 },
			(_, i) => [x1 + SIDE + OUT, mix(CLOTH - SIDE - 0.02, -deep, i / along)] as const
		),
		[xs - 0.06, 0.1]
	];
}

/* ---------- hung ---------- */

export function solidCloth(pen: SolidPen, plan: Plan): Hung {
	const { T, s, c, col, dye, night } = pen;
	const { xs, w, W, cloths } = plan;
	const node = new T.Group();
	const deep = (w / W) * DEEP;
	const scaffold = new T.Group();
	const place = new T.Object3D();
	const pipes = new T.MeshLambertMaterial({ vertexColors: true });
	/** The same solid many times, each put in its place as the cloth goes down. */
	const many = (b: Builder, count: number, shade = false): THREE.InstancedMesh => {
		const [first] = b.done().children;
		const solid = first instanceof T.Mesh ? (first as THREE.Mesh).geometry : new T.BufferGeometry();
		const all = new T.InstancedMesh(solid, pipes, count);
		all.castShadow = shade;
		all.receiveShadow = true;
		all.frustumCulled = false;
		scaffold.add(all);
		return all;
	};
	/** A `high` of 0 is not there. */
	const put = (
		all: THREE.InstancedMesh,
		i: number,
		[x, y, z]: readonly [number, number, number],
		high: number
	): void => {
		const there = high > 0 ? 1 : 1e-4;
		place.position.set(x, y, z);
		place.scale.set(there, Math.max(1e-5, high), 1);
		place.updateMatrix();
		all.setMatrixAt(i, place.matrix);
		all.instanceMatrix.needsUpdate = true;
	};

	const cut = sheet(pen, plan, deep);
	const weave = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: col(c.trim), emissiveIntensity: night ? 0.15 : 0.16 }); // prettier-ignore
	const bands = new T.InstancedMesh(cut, weave, cloths.length);
	bands.name = 'cloth';
	cloths.forEach(({ tint }, i) => {
		bands.setColorAt(i, dye(tint));
	});
	bands.castShadow = bands.receiveShadow = true;
	bands.frustumCulled = false;
	const fall = new T.Mesh(
		cut,
		new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true })
	);
	fall.castShadow = true;
	fall.name = 'fall';

	const [pole, plank] = [col(c.pole), col(c.plank)];
	const bays = Math.max(1, Math.round(w / 0.85));
	const bay = w / bays;
	const posts = postsOf(plan, deep, bays);
	const lifts = many(turn(pen, plan, deep, 0.042, pole, OUT), LIFTS, true);
	const seams = many(turn(pen, plan, deep, 0.085, plank, 0.07), cloths.length);
	const rails = many(turn(pen, plan, deep, 0.042, pole, OUT), 2);
	const poles = many(s.build().drum(0.027, 0.027, 1, { col: pole, sides: 6 }), posts.length, true);
	const feet = many(s.build().box(0.2, 0.05, 0.2, { col: plank }), posts.length);
	const strut = new T.BoxGeometry(Math.hypot(bay, LIFT), 0.03, 0.025);
	const braces = many(
		s.build().add(strut, { turn: [0, 0, Math.atan2(LIFT, bay)], at: [0, LIFT / 2, 0], col: pole }),
		LIFTS
	);
	posts.forEach(([x, z], i) => {
		put(feet, i, [x, 0, z], 1);
	});
	const deck = deckOn(pen, plan, deep);
	const site = siteAt(pen, plan);
	scaffold.add(bands, deck);
	node.add(scaffold, site, fall);

	function raise(top: number): void {
		const over = 0.62 * clamp(top / 0.6, 0, 1);
		for (let i = 0; i < LIFTS; i++) {
			const above = top - (i + 1) * LIFT;
			put(lifts, i, [0, (i + 1) * LIFT, 0], clamp((above + 0.1) / 0.16, 0, 1));
			put(braces, i, [xs + bay * (0.5 + (i % bays)), i * LIFT, CLOTH + 0.13], clamp(above / 0.2, 0, 1));
		}
		lifts.count = braces.count = clamp(Math.ceil(top / LIFT), 1, LIFTS);
		posts.forEach(([x, z], i) => {
			put(poles, i, [x, 0, z], top + over);
		});
		deck.position.y = top - 0.03;
		[0.52, 0.94].forEach((at, i) => {
			put(rails, i, [0, top + over * at - 0.05, 0], 1);
		});
		site.scale.y = clamp(top / 0.5, 0.001, 1);
	}
	function drop({ fall: falling }: Moment): void {
		fall.visible = falling !== null;
		if (!falling) return;
		const { t, y, h, tint } = falling;
		fall.material.color.copy(dye(tint));
		fall.material.opacity = t < 0.8 ? 1 : (1 - t) * 5;
		fall.position.set(0.3 * t, y * (1 - t * t), 0.55 * soft(t * 1.3));
		fall.scale.y = h * crumple(t, 0.55, 0.16);
	}

	return {
		node,
		draw(now) {
			const { top, fade } = now;
			const hangs = top > 0.001;
			site.visible = hangs;
			scaffold.visible = hangs && fade < 0.98;
			scaffold.position.set(0.14 * now.lean, 0, 0.14 * now.lean);
			now.stack.forEach(({ y0, y1 }, i) => {
				const [foot, high] = [y0 * now.arrival.cloth, (y1 - y0) * now.arrival.cloth];
				put(bands, i, [0, foot, 0], high);
				put(seams, i, [0, foot - 0.04, 0], i && high > 0.2 ? 1 : 0);
			});
			raise(top);
			/* One person's part, or one country's: the cloth is lifted off, so that the front can be read. */
			weave.transparent = fade > 0;
			weave.opacity = 1 - 0.94 * fade;
			bands.castShadow = weave.opacity > 0.5;
			drop(now);
		}
	};
}
