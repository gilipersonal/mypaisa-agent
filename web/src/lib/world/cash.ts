/** Cash (MA-503): a small high street in green. An avenue runs up from the square to the largest account's own branch; the
 * others stand along it, terrace behind terrace, each on its pavement and a little smaller the nearer they are, so that
 * none of the large is ever hidden. Money held as cash stands among them as a wallet. What a front covers is true to its
 * amount. It is laid out on ten units across its half (`FIELD`) and scaled to the island. three.js comes in through
 * `Stuff`. */
import type * as THREE from 'three';
import { benchOf, type Bench } from '#lib/pictures/bench.ts';
import { paintsOf, type Paints } from '#lib/pictures/paints.ts';
import { fitOf, heapsOf, pour, pouredOut, sizeOf } from '#lib/pictures/solid/things.ts';
import type { Heaps, Size, ThingLook } from '#lib/pictures/solid/things.ts';
import { lookOf, whatOf } from '#lib/pictures/tone.ts';
import type { AssetWhat } from '#lib/wealth/what.ts';
import { isle as makeIsle } from './land.ts';
import { clamp, clearGround, FIELD, LEAST, lengthOf, mix, nth, reachOf, TAU, tint } from './things.ts';
import type { Pair } from './things.ts';
import type { Builder, IsleTone, KindMaker, Stuff, ThingModel, Vec3, WorldThing } from './types.ts';

const PI = Math.PI;
const SIDES = [-1, 1] as const;

/** What the largest front covers before the whole street is scaled. */
const FRONT = 4.1;
/** Past this many they are a crowd: the first of them keep a node of their own, the rest are poured into one bed. */
const CROWD = 40;
const OWN = 10;

/** How far the land goes at an angle that starts at the front and turns to the right. */
type Reach = (angle: number) => number;

/* ---------- what stands there ---------- */

interface Shop {
	thing: WorldThing;
	what: AssetWhat;
	look: ThingLook;
	made: Size;
	/** The scale at which its front is true to its amount. */
	scale: number;
}

const FRONTS = ['temple', 'wing', 'corner'] as const;

/** Largest first, or by id while amounts are hidden, so that no place says which is the largest. Of the three fronts a
 * branch can have, no two alike stand side by side. */
function shopsOf(s: Stuff, things: readonly WorldThing[], hidden: boolean): Shop[] {
	const sorted = [...things].sort((a, b) => (hidden ? (a.id < b.id ? -1 : 1) : lengthOf(b) - lengthOf(a)));
	let last = -1;
	return sorted.map((thing, i): Shop => {
		const what = whatOf('cash', thing);
		const look: ThingLook = lookOf(thing, hidden);
		if (what === 'savings_account') {
			const own = i ? Math.floor(s.dice(thing.id)() * FRONTS.length) : 0;
			last = own === last ? (own + 1) % FRONTS.length : own;
			look.form = nth(FRONTS, last);
		}
		const scale = fitOf(s, what, look, FRONT) * Math.max(LEAST, lengthOf(thing));
		return { thing, what, look, made: sizeOf(s, what, look), scale };
	});
}

/** How finely each is built: all of it for the first few, the few-cornered one in a crowd. */
function grain(i: number, count: number): { low: boolean; plain: boolean } {
	if (count > CROWD) return { low: true, plain: i >= OWN };
	const whole = count < 4 ? count : count < 8 ? 3 : count < 26 ? 1 : 0;
	return { low: !whole, plain: i >= whole };
}

/** Lights that need no mesh of their own: a lit window's colour, nearly doubled, in the one skin all of a thing shares. */
function leanHeaps(s: Stuff): Heaps {
	const heaps = heapsOf(s);
	if (!s.night) return heaps;
	const { poured } = heaps;
	const lean: Builder = {
		...poured,
		add(geometry, { glow, col = s.paint('glass'), ...look } = {}) {
			poured.add(geometry, { ...look, col: glow ? col.clone().multiplyScalar(1.9) : col });
			return lean;
		}
	};
	return { ...heaps, poured: lean };
}

/* ---------- a place for each ---------- */

/** How a street is laid for so many. */
interface Plan {
	/** The scale the largest is tried at first. */
	from: number;
	/** How far the back row keeps from the land's far edge. */
	pull: number;
	/** The terraces are arcs about a point before the square: how far forward that is. */
	centre: number;
	/** How near the front the last row may come. */
	last: number;
	/** What is left open for the avenue between the two sides of a row, and how wide the avenue is itself. */
	aisle: number;
	lane: number;
	/** How many stand in one row. */
	most: number;
	/** How much air is between two, and before a row against its depth. */
	air: number;
	walk: number;
}
const ALONE: Plan = { from: 3.5, pull: 2.2, centre: 7, last: 2.4, aisle: 0, lane: 2.2, most: 1, air: 1.7, walk: 0.55 };
const FEW: Plan = { from: 3, pull: 0.5, centre: 4.6, last: 3.4, aisle: 3.4, lane: 2, most: 3, air: 1.7, walk: 0.55 };
const SOME: Plan = { from: 2.3, pull: 0, centre: 6, last: 5.4, aisle: 1.9, lane: 1.6, most: 99, air: 1, walk: 0.42 };
const MANY: Plan = { ...SOME, centre: 8, last: 8, aisle: 1.3, lane: 0.95 };
const planFor = (count: number): Plan => (count < 2 ? ALONE : count < 8 ? FEW : count > CROWD ? MANY : SOME);

interface Sized {
	w: number;
	d: number;
	h: number;
	scale: number;
}
/** The middle of its foot, and how far it is turned. */
interface Stand extends Sized {
	x: number;
	z: number;
	turn: number;
}
interface Row {
	/** How far from the arcs' middle its fronts stand. */
	far: number;
	/** Its first, the largest of it, says how deep the row is. */
	first: Sized;
	stands: Stand[];
}

/** Stands a list along an arc, one to the right and one to the left in turn, away from the avenue; with no avenue the
 * first is in the middle. Null where one of them would leave the land. */
function along(
	list: readonly Sized[],
	far: number,
	gap: number,
	aisle: number,
	plan: Plan,
	edge: Reach
): Stand[] | null {
	let [right, left] = [aisle / 2, aisle / 2];
	const stands: Stand[] = [];
	for (const one of list) {
		const half = one.w / 2;
		let angle = 0;
		if (!aisle && !stands.length) right = left = half;
		else if (right <= left) {
			angle = (right + gap + half) / (far + 0.2);
			right += gap + one.w;
		} else {
			angle = -(left + gap + half) / (far + 0.2);
			left += gap + one.w;
		}
		/* Barely towards the square: a branch that is gone near to is seen from outside the ring, and has to show its front
		   there too. */
		const turn = -clamp(angle * 0.28, -0.26, 0.26);
		const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
		const [x, z] = [Math.sin(angle) * far, plan.centre - Math.cos(angle) * far];
		for (const across of [-half, half])
			for (const back of [0, -one.d]) {
				const [cx, cz] = [x + cos * across + sin * back, z - sin * across + cos * back];
				if (Math.hypot(cx, cz) + 0.45 > edge(Math.atan2(cx, cz))) return null;
			}
		stands.push({ ...one, x: x - (sin * one.d) / 2, z: z - (cos * one.d) / 2, turn });
	}
	return Math.max(right, left) < far * 1.45 ? stands : null;
}

/** As many of them as one row holds, before the row `behind` it; null where not even one does. `tight` is how much of the
 * usual air there is. */
function rowOf(rest: readonly Sized[], behind: Row | undefined, tight: number, plan: Plan, edge: Reach): Row | null {
	const first = nth(rest, 0);
	const gap = Math.max(0.16 * tight, 0.1 * first.w) * plan.air;
	const walk = Math.max(0.5 * tight, first.d * plan.walk);
	let far = (behind ? behind.far - walk : plan.centre + edge(PI) - 0.9 - plan.pull) - first.d;
	const lay = (count: number): Stand[] | null =>
		along(rest.slice(0, count), far, gap, behind ? plan.aisle : 0, plan, edge);
	/* The back row comes forward until the largest three stand side by side on it. */
	if (!behind) for (let i = 0; i < 14 && !lay(3); i++) far -= 0.3;
	if (plan.centre - far > plan.last) return null;
	let wide = 0;
	const fit = rest.findIndex((one) => (wide += one.w) > far * 2.9);
	for (let count = Math.min(fit < 0 ? rest.length : Math.max(1, fit), plan.most); count > 0; count--) {
		const stands = lay(count);
		if (stands) return { far, first, stands };
	}
	return null;
}

/** Places for all, largest first. The back terrace holds the largest, in its middle; every next one is nearer and lower
 * and holds the smaller. All shrink together, on one scale, until all fit; after many tries the air between them gives
 * way too, or a great crowd would never fit. */
function street(shops: readonly Shop[], plan: Plan, edge: Reach): Row[] {
	function rowsAt(by: number, tight: number): Row[] | null {
		const sized = shops.map(({ made, scale }): Sized => {
			const k = by * scale;
			return { w: made.w * k, d: made.d * k, h: made.h * k, scale: k };
		});
		const rows: Row[] = [];
		for (let done = 0; done < sized.length;) {
			const row = rowOf(sized.slice(done), rows.at(-1), tight, plan, edge);
			if (!row) return null;
			rows.push(row);
			done += row.stands.length;
		}
		return rows;
	}
	for (let [by, tight, tries] = [plan.from, 1, 0]; ; tries++) {
		const rows = rowsAt(by, tight);
		if (rows) return rows;
		by *= 0.96;
		if (tries > 60) tight *= 0.9;
	}
}

/* ---------- the ground ---------- */

interface Terrace extends Row {
	/** How high its pavement lies, and how far it comes before its fronts. */
	y: number;
	lip: number;
}
interface Town {
	s: Stuff;
	c: Paints;
	b: Builder;
	p: Bench;
	tone: IsleTone;
	die: () => number;
	edge: Reach;
	plan: Plan;
	crowd: boolean;
	terraces: readonly Terrace[];
	stands: readonly Stand[];
}

/** Each terrace lies a step over the one before it, the front one over the square. */
function terracesOf(rows: readonly Row[], crowd: boolean): Terrace[] {
	let y = 0;
	return [...rows]
		.reverse()
		.map((row): Terrace => {
			const { scale } = row.first;
			y += crowd ? 0.1 : clamp(scale * 0.2, 0.16, 0.4);
			return { ...row, y, lip: crowd ? 0.22 : clamp(scale * 0.28, 0.3, 0.7) };
		})
		.reverse();
}

const colours = ({ s, c, tone }: Town) => {
	const stone = s.paint('sand', 'pale');
	return {
		stone,
		kerb: s.paint('cream'),
		lawn: tint(s, tone, 'pale').lerp(tint(s, tone, 'wash'), 0.3),
		under: stone.clone().lerp(c.deep, 0.25)
	};
};

/** An arc of a terrace from left to right, as far as `part` of the land goes. */
function arcOn({ edge, plan, crowd }: Town, far: number, part: number): Pair[] {
	const step = crowd ? 0.15 : 0.1;
	const half = (side: 1 | -1): Pair[] => {
		const line: Pair[] = [];
		for (let a = side > 0 ? 0 : step; a < 1.5; a += step) {
			const [x, z] = [side * Math.sin(a) * far, plan.centre - Math.cos(a) * far];
			if (Math.hypot(x, z) > edge(Math.atan2(x, z)) * part) break;
			line.push([x, z]);
		}
		return line;
	};
	return [...half(-1).reverse(), ...half(1)];
}
/** All the land behind an arc: the arc, then round the back along the rim. */
function landBehind(town: Town, far: number, part: number): Pair[] {
	const arc = arcOn(town, far, part);
	const angleOf = ([x, z]: Pair): number => (Math.atan2(x, z) + TAU) % TAU;
	const [from, to] = [angleOf(nth(arc, arc.length - 1)), angleOf(nth(arc, 0))];
	const rim = Array.from({ length: 13 }, (_, i): Pair => {
		const angle = mix(from, to, (i + 1) / 14);
		const out = town.edge(angle) * part;
		return [Math.sin(angle) * out, Math.cos(angle) * out];
	});
	return [...arc, ...rim];
}

/** What only its top is ever seen of: no sides under it. */
function sheet({ s: { T }, b }: Town, outline: readonly Pair[], y: number, col: THREE.Color): void {
	const shape = new T.Shape(outline.map(([x, z]) => new T.Vector2(x, -z)));
	b.add(new T.ShapeGeometry(shape).rotateX(-PI / 2), { at: [0, y, 0], col });
}

/** The terraces, each a pavement with a kerb, a lawn behind it and one long step before it. */
function ground(town: Town): void {
	const { b, crowd, terraces } = town;
	const { stone, kerb, lawn, under } = colours(town);
	const slab = (far: number, foot: number, h: number): void => {
		b.slab(landBehind(town, far, 0.9), h, { at: [0, foot - 0.01, 0], col: under, top: kerb });
	};
	terraces.forEach(({ far, first, y, lip }, i) => {
		const foot = terraces[i + 1]?.y ?? 0;
		const front = far - lip;
		if (!crowd) slab(front - 0.34, foot, (y - foot) / 2);
		slab(front, foot, y - foot);
		sheet(town, landBehind(town, front + 0.16, 0.885), y, lawn);
		const back = arcOn(town, far + Math.min(0.5, first.d * 0.3), 0.885).reverse();
		sheet(town, [...arcOn(town, front + 0.16, 0.885), ...back], y + 0.015, stone);
	});
}

/** The open ground before the terraces: where it begins, its middle and half its width. */
interface Square {
	from: number;
	z: number;
	half: number;
}
function squareOf({ plan, edge, terraces }: Town): Square {
	const { far, lip } = nth(terraces, terraces.length - 1);
	const [from, to] = [plan.centre - far + lip + 0.3, edge(0) * 0.97];
	return { from, z: mix(from, to, 0.5), half: Math.min(2.9, (to - from) * 0.44) };
}

/** A square of less than this is only the avenue. */
const ROOM = 0.9;

/** The square's rings of setts, where there is room for them, and the avenue from the island's edge up to the largest. */
function avenue(town: Town, { from, z, half }: Square): void {
	const { p, edge, plan, terraces } = town;
	const { stone, kerb } = colours(town);
	const lane = plan.lane / 2;
	const way = (wide: number, part: number): Pair[] => [
		[-wide, from - 0.4],
		[wide, from - 0.4],
		[wide, edge(0.1) * part],
		[-wide, edge(-0.1) * part]
	];
	p.lay(way(lane + 0.14, 0.955), 0.05, { col: kerb });
	p.lay(way(lane, 0.95), 0.075, { col: stone });
	if (half > ROOM)
		for (const [part, h, col] of [
			[1, 0.06, kerb],
			[0.93, 0.09, stone],
			[0.62, 0.105, kerb],
			[0.55, 0.12, stone]
		] as const)
			p.drum(half * part, half * part, h, { at: [0, 0, z], scale: [1.18, 1, 0.92], sides: 24, col });
	/* A strip over each terrace, up to the mat of setts at the largest's door. */
	const setts = kerb.clone().lerp(stone, 0.35);
	terraces.slice(1).forEach(({ far, lip, y }, i) => {
		const behind = nth(terraces, i);
		const [near, end] = [plan.centre - far + lip, plan.centre - behind.far + behind.lip + 0.4];
		p.box(lane * 2, 0.012, near - end, { at: [0, y + 0.008, (near + end) / 2], col: setts });
	});
}

/* ---------- what grows and stands along it ---------- */

function roundTree({ s, c, p, tone, die }: Town, [x, y, z]: Vec3, h: number): void {
	const own = p.sub([x, y, z], die() * 6, h);
	own.drum(0.06, 0.04, 0.5, { col: c.line, sides: 5 });
	own.ball(0.33, {
		at: [0, 0.68, 0],
		scale: [1, 1.02, 1],
		turn: [die(), 0, die()],
		col: c.deep,
		top: tint(s, tone, 'lit'),
		rough: 0.05
	});
}
function hedge({ s, c, b, tone, die }: Town, [x, y, z]: Vec3, w: number): void {
	b.ball(w, {
		at: [x, y + w * 0.4, z],
		scale: [1.25, 0.8, 1],
		turn: [0, die() * 6, 0],
		col: c.deep,
		top: tint(s, tone, 'lit'),
		rough: 0.05
	});
}
function streetLamp({ s, c, p }: Town, x: number, z: number, h: number): void {
	const own = p.sub([x, 0.06, z], 0, h);
	own.drum(0.07, 0.05, 0.1, { col: c.line, sides: 6 });
	own.drum(0.026, 0.02, 0.86, { col: c.line, sides: 5 });
	own.box(0.34, 0.025, 0.025, { at: [0, 0.78, 0], col: c.line });
	for (const side of SIDES) {
		own.drum(0.035, 0.06, 0.1, { at: [side * 0.16, 0.66, 0], col: s.night ? c.glass : c.gold, glow: true, sides: 5 });
		own.drum(0.075, 0.01, 0.05, { at: [side * 0.16, 0.76, 0], col: c.deep, sides: 5 });
	}
}
function seat({ c, p }: Town, x: number, z: number, turn: number): void {
	const own = p.sub([x, 0.08, z], turn, 0.62);
	own.box(1.3, 0.07, 0.34, { at: [0, 0.3, 0], col: c.tone });
	own.box(1.3, 0.28, 0.06, { at: [0, 0.46, -0.17], turn: [-0.16, 0, 0], col: c.tone });
	for (const side of SIDES) own.box(0.08, 0.3, 0.32, { at: [side * 0.5, 0, 0], col: c.line });
}

/** Whether a place is clear of all that stands there. */
const clear = ({ stands }: Town, x: number, z: number, by: number): boolean =>
	stands.every((one) => Math.hypot(x - one.x, z - one.z) > Math.max(one.w, one.d) / 2 + by);
/** Whether a tree there would stand on the line from one of the larger to where it is looked at from when it is gone near
 * to. */
const inTheWay = ({ stands }: Town, x: number, z: number): boolean =>
	stands.slice(0, 9).some((one) => {
		const way = 0.9 * clamp(Math.atan2(one.x, one.z + 11.5), -0.95, 0.95);
		const [dx, dz] = [x - one.x, z - one.z];
		const before = dx * Math.sin(way) + dz * Math.cos(way);
		const aside = Math.abs(dx * Math.cos(way) - dz * Math.sin(way));
		return before > 0 && before < 7 && aside < one.w / 2 + 0.7;
	});

/** Where trees like to stand behind the back row, where trees and hedges do along the rim, and where hedges do at the
 * front, as angles: in a crowd only the first few of each. */
const BEHIND = [2.62, 2.9, -2.84, -2.5, 3.14, 2.3, -2.2] as const;
const BESIDE = [1.15, -1.2, 0.86, -0.9, 1.5, -1.52, 1.8, -1.85] as const;
const BEFORE = [0.42, -0.45, 0.66, -0.68] as const;

function planting(town: Town, square: Square): void {
	const { die, edge, crowd, terraces, stands } = town;
	const few = stands.length < 8;
	const tall = nth(stands, 0).h;
	const [back, front] = [nth(terraces, 0).y, nth(terraces, terraces.length - 1).y];
	const at = (angle: number, part: number): Pair => {
		const out = edge(angle) * part;
		return [Math.sin(angle) * out, Math.cos(angle) * out];
	};
	for (const angle of BEHIND.slice(0, crowd ? 4 : 7)) {
		const [x, z] = at(angle, 0.855);
		if (!clear(town, x, z, few ? 0.35 : 0.1) || inTheWay(town, x, z)) continue;
		roundTree(town, [x, back, z], (few ? 0.5 : 0.62) * tall * (0.75 + die() * 0.35));
	}
	BESIDE.slice(0, crowd ? 2 : 8).forEach((angle, i) => {
		const [x, z] = at(angle, i % 2 ? 0.84 : 0.82);
		if (!clear(town, x, z, 0.5)) return;
		const y = z < square.from - 0.2 ? front : 0;
		if (i % 4 < 2 && !inTheWay(town, x, z)) roundTree(town, [x, y, z], 2.1 + die() * 0.9);
		else hedge(town, [x, y, z], 0.42 + die() * 0.16);
	});
	if (square.half > ROOM) furnish(town, square, clamp(tall * 0.36, 1.5, 2.5));
	for (const angle of BEFORE.slice(0, crowd ? 2 : 4)) {
		const [x, z] = at(angle, 0.9);
		hedge(town, [x, 0, z], 0.26 + die() * 0.1);
	}
}
/** Lamps down both sides of the avenue, a bench on each side of the square where it is wide enough, and hedges. */
function furnish(town: Town, { z, half }: Square, lamp: number): void {
	const [beside, wide] = [town.plan.lane / 2, half * 1.18];
	for (const side of SIDES) {
		for (const along of [-0.72, 0.78]) streetLamp(town, side * (beside + 0.4), z + half * along, lamp);
		if (half > 1.3) seat(town, side * wide * 0.72, z, side * -0.9);
		hedge(town, [side * (wide + 0.35), 0, z - 0.5], 0.4);
		hedge(town, [side * (wide + 0.2), 0, z + 0.45], 0.3);
		hedge(town, [side * (beside + 0.55), 0, town.edge(side * 0.2) * 0.9], 0.3);
	}
}

/* ---------- the island ---------- */

/** The camera frames an island by its highest point, and must stand where it stood before the street was there. Nothing
 * is drawn here: three.js measures whatever has corners, and draws only a mesh. */
function headroom({ T }: Stuff, high: number): THREE.Object3D {
	const geometry = new T.BufferGeometry();
	geometry.setAttribute('position', new T.BufferAttribute(new Float32Array([0, high, 0]), 3));
	return Object.assign(new T.Object3D(), { name: 'room', geometry });
}

export const cash: KindMaker = (s, { things: records, r, tone, seed = 'cash', hidden = false }) => {
	const { T } = s;
	const node = new T.Group();
	node.name = 'cash';
	const land = makeIsle(s, { tone, r, seed, bare: true });
	clearGround(s, land.node, tone);
	const count = records.length;
	const level = count > 1 && records.every(({ part }) => part === 1);
	node.add(land.node, headroom(s, ((level ? 2.2 : 2.99) * r) / 5));
	const things: Record<string, ThingModel> = {};
	if (!count) return { node, hooks: land.hooks, things };

	const unit = r / FIELD;
	const shops = shopsOf(s, records, hidden);
	const [plan, edge, crowd] = [planFor(count), reachOf(land, r), count > CROWD];
	const terraces = terracesOf(street(shops, plan, edge), crowd);
	const stands = terraces.flatMap(({ stands: row, y }) => row.map((one) => ({ ...one, y: y + 0.01 })));

	const b = s.build();
	const p = benchOf(s, b, b, new T.Matrix4());
	const die = s.dice('high street');
	const town: Town = { s, c: paintsOf(s, tone), b, p, tone, die, edge, plan, crowd, terraces, stands };
	const square = squareOf(town);
	ground(town);
	avenue(town, square);
	planting(town, square);
	const scene = b.done('street');
	scene.scale.setScalar(unit);
	node.add(scene);

	const bed = leanHeaps(s);
	shops.forEach(({ thing, what, look, made }, i) => {
		const { x, y, z, w, h, turn, scale: k } = nth(stands, i);
		const scale = k * unit;
		const at: Vec3 = [x * unit, y * unit, z * unit];
		/* A picture's own middle is not always the middle of its foot. */
		const [mx, mz] = [(-(made.x0 + made.x1) / 2) * scale, (-(made.z0 + made.z1) / 2) * scale];
		const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
		const [dx, dz] = [cos * mx + sin * mz, cos * mz - sin * mx];
		const built = { ...look, ...grain(i, count) };
		const model = { at, h: h * unit, r: (w / 2) * unit };
		if (crowd && i >= OWN) {
			pour(s, bed, what, built, { at: [at[0] + dx, at[1], at[2] + dz], turn, scale });
			things[thing.id] = { ...model, node: null };
			return;
		}
		const heaps = count > 6 ? leanHeaps(s) : heapsOf(s);
		pour(s, heaps, what, built, { at: [dx, 0, dz], turn, scale });
		const own = pouredOut(s, heaps, thing.id);
		own.position.set(...at);
		node.add(own);
		things[thing.id] = { ...model, node: own };
	});
	if (crowd) node.add(pouredOut(s, bed, 'bed'));
	return { node, hooks: land.hooks, things };
};
