/** Investments (MA-503): a small financial quarter inside its old wall. Every holding stands on a pavement as what it is, a
 * tower, a basket, a tray, a pyramid of bars or a briefcase (`#lib/pictures`), the greatest at the head of the walk, and
 * streets run between the rows. What is true is seen from the front: a thing covers an area true to its amount whatever
 * its shape, and what rose or fell is its picture's to say. three.js comes in through `Stuff`. */
import type * as THREE from 'three';
import { benchOf } from '#lib/pictures/bench.ts';
import type { InvestmentLook } from '#lib/pictures/gain.ts';
import { paintsOf } from '#lib/pictures/paints.ts';
import { fitOf, heapsOf, pour, pouredOut, sizeOf, type Heaps, type ThingLook } from '#lib/pictures/solid/things.ts';
import { lookOf, whatOf } from '#lib/pictures/tone.ts';
import type { AssetWhat } from '#lib/wealth/what.ts';
import { isle as makeIsle } from './land.ts';
import { clamp, lengthOf, most, nth, strip } from './things.ts';
import type { Pair } from './things.ts';
import type { IsleModel, IsleTone, KindMaker, Stuff, ThingModel, Vec3, WorldThing } from './types.ts';

const PI = Math.PI;

/* ---------- what stands there ---------- */

/** What the front of the largest covers when it is one unit large. */
const COVER = 0.76;
/** The smallest a thing is drawn, against the largest's length. */
const LEAST_THING = 0.055;
/** How many have a node of their own before the smallest are poured into one bed. */
const OWN = 40;
/** The towers' tops in the order they are built, so that no two neighbours are the same. */
const TOWERS = ['', 'step', 'round', 'wedge', 'twin'];
/** The greatest have a price board beside them, and so has every tower of the first shape: here and there one shows among
 * the small. */
const BOARDS = 5;
function towerForm(nthTower: number, rank: number): string {
	const top = nth(TOWERS, nthTower % TOWERS.length);
	return rank < BOARDS || !top ? top : `${top} bare`;
}

/** How finely a thing is built. */
interface Cut {
	plain: boolean;
	low: boolean;
	tiny: boolean;
}

/** One record as it stands, its lengths for a quarter whose unit is 1. */
interface Lot {
	record: WorldThing;
	what: AssetWhat;
	form: string | undefined;
	cut: Cut;
	/** How large its picture is drawn. */
	size: number;
	wide: number;
	deep: number;
	high: number;
	/** What brings the middle of its front over its foot. */
	shift: number;
	/** One of the many small ones that share a bed. */
	bed: boolean;
	x: number;
	z: number;
}

/** What each is, how large, and the ground it takes: all of it by the very drawing it gets, for the few-cornered one of a
 * thing does not cover what the whole one does. */
function lotsOf(s: Stuff, records: readonly WorldThing[], cuts: readonly Cut[]): Lot[] {
	let towers = 0;
	return records.map((record, i): Lot => {
		const what = whatOf('investments', record);
		const form = what === 'share' ? towerForm(towers++, i) : record.form;
		const cut = nth(cuts, i);
		const look = { form, country: lookOf(record, true).country, ...cut };
		const made = sizeOf(s, what, look);
		const size = fitOf(s, what, look, COVER * Math.max(LEAST_THING, lengthOf(record)) ** 2);
		return {
			record,
			what,
			form,
			cut,
			size,
			wide: made.w * size,
			deep: Math.max(made.d * 0.9, made.w * 0.5) * size,
			high: made.h * size,
			shift: (-(made.x0 + made.x1) / 2) * size,
			bed: inBed(i, records.length),
			x: 0,
			z: 0
		};
	});
}

/* ---------- the rows ---------- */

type Side = -1 | 1;
const SIDES: readonly Side[] = [-1, 1];

interface Half {
	side: Side;
	lots: Lot[];
	/** How far the ground goes on this side, and how much of it is taken. */
	room: number;
	taken: number;
}
interface Row {
	z: number;
	/** How deep its deepest thing is. */
	deep: number;
	/** The greatest, at the head of the walk. */
	middle: Lot | null;
	halves: [Half, Half];
}
interface Quarter {
	rows: Row[];
	/** How large one unit is. */
	scale: number;
	/** Half the width of the walk. */
	aisle: number;
	back: number;
	/** Where a row lies at a distance from the walk: the rows bend round the greatest. */
	bend: (z: number, x: number) => number;
	roomAt: (z: number, side: Side) => number;
}

/** Plans the rows from the back, the great ones first, each side of the walk filled in turn, as large as the ground
 * allows, and gives every thing its place. */
function quarterOf(land: IsleModel, r: number, lots: readonly Lot[]): Quarter {
	const count = lots.length;
	const aisle = 0.075 * r;
	const back = -land.edge(-PI / 2) * 0.8;
	const front = land.edge(PI / 2) * 0.62;
	const bend = (z: number, x: number): number => z * (1 - 0.2 * (x / r) ** 2);

	/** How far the ground goes to one side at a depth. The rows are tried many times, so each is worked out once. */
	const known = new Map<string, number>();
	const roomAt = (z: number, side: Side): number => {
		const key = `${String(Math.round((z / r) * 60))}|${String(side)}`;
		const before = known.get(key);
		if (before !== undefined) return before;
		let x = 0;
		while (x < r * 1.3 && Math.hypot(x, z) < land.edge(Math.atan2(z, side * x)) * 0.9) x += r * 0.02;
		known.set(key, x);
		return x;
	};
	/* No row before the last is so full that the ones after it are left bare. */
	const caps = count > 14 ? [3, 5, 7] : count > 7 ? [3, 4, 6] : count > 3 ? [3, 4] : [3];

	/** The rows when a unit is `scale` large, or null when they do not all fit. */
	function lay(scale: number): Row[] | null {
		const rows: Row[] = [];
		let i = 0;
		let z = back;
		let before = 0;
		while (i < count) {
			const cap = caps[rows.length];
			const deep = Math.max(...lots.slice(i, i + (cap ?? 9)).map((lot) => lot.deep)) * scale;
			z += rows.length ? (before + deep) * 0.5 + 0.03 * r : deep * 0.5;
			if (z + deep * 0.3 > front) return null;
			const middle = rows.length ? null : nth(lots, i++);
			const taken = middle ? middle.wide * scale * 0.54 : aisle;
			const halves: [Half, Half] = [
				{ side: -1, lots: [], room: roomAt(z, -1), taken },
				{ side: 1, lots: [], room: roomAt(z, 1), taken }
			];
			const [left, right] = halves;
			while (i < count && left.lots.length + right.lots.length + (middle ? 1 : 0) < (cap ?? Infinity)) {
				const lot = nth(lots, i);
				const wide = lot.wide * scale * 1.1;
				const [first, second] = left.room - left.taken >= right.room - right.taken ? [left, right] : [right, left];
				const half = [first, second].find((one) => one.taken + wide <= one.room);
				if (!half) break;
				half.taken += wide;
				half.lots.push(lot);
				i++;
			}
			if (!middle && !left.lots.length && !right.lots.length) return null;
			rows.push({ z, deep, middle, halves });
			before = deep;
		}
		return rows;
	}

	const largest = r * (count === 1 ? 0.92 : count < 7 ? 0.68 : 0.66);
	/* A crowd may need the least thing smaller still: the scale goes down until every one has its place. */
	let least = 0.03 * r;
	while (count && !lay(least)) least /= 2;
	const scale = count ? most(least, largest, (unit) => lay(unit) !== null) : 0.5 * r;
	const rows = lay(scale) ?? [];
	settle();
	return { rows, scale, aisle, back, bend, roomAt };

	/** What room is left over goes between the rows, and between the buildings of a row. */
	function settle(): void {
		const last = rows.at(-1);
		const loose = last ? Math.max(0, front - last.z - last.deep * 0.3) : 0;
		rows.forEach((row, i) => {
			row.z += rows.length > 1 ? ((loose * i) / (rows.length - 1)) * 0.92 : loose * 0.2;
			if (row.middle) row.middle.z = row.z;
			for (const half of row.halves) {
				if (i % 2) half.lots.reverse();
				const free = half.room * 0.98 - half.taken;
				/* Every other row stands a little further out, so that its buildings look through the gaps of the one before. */
				const first = half.lots[0];
				const shy = i && i % 2 === 0 && first ? Math.min(Math.max(0, free) * 0.6, first.wide * scale * 0.55) : 0;
				const gap = first ? Math.min((free - shy) / half.lots.length, scale * (count < 8 ? 0.5 : 0.2)) : 0;
				let x = (row.middle ? row.middle.wide * scale * 0.54 : aisle) + shy;
				for (const lot of half.lots) {
					const step = gap * 0.5 + lot.wide * scale * 0.55;
					x += step;
					lot.x = half.side * x;
					lot.z = bend(row.z, x);
					x += step;
				}
				half.taken = x;
			}
		});
	}
}

/* ---------- the quarter itself ---------- */

/** How high the pavements are over the ground, as a part of its radius. */
const KERB = 0.014;

/** The pavements and streets, the walk, the wall, the gate and what stands about in them. */
function grounds(s: Stuff, tone: IsleTone, land: IsleModel, r: number, quarter: Quarter, count: number): THREE.Group {
	const { T } = s;
	const b = s.build();
	const die = s.dice('garden');
	const { rows, scale, aisle, back, bend, roomAt } = quarter;
	const c = paintsOf(s, tone);
	const deep = s.paint(tone, 'deep');
	const street = mixed(c.tone, c.lit, 0.62);
	/** The gate, and where the walk ends before the greatest. */
	const gate = land.edge(PI / 2) * 0.83;
	const first = rows[0];
	const end = first ? first.z + first.deep * 0.5 : back;

	rows.forEach((row, i) => {
		pavement(row);
		const next = rows[i + 1];
		if (next && count <= 60) road(row, next);
	});
	walk();
	if (count && count < 4) square();
	wall();
	gateway();
	bench();
	for (const side of SIDES) lamp(side * 0.2 * r, gate * 0.99);
	clock();
	return b.done('quarter');

	function mixed(from: THREE.Color, to: THREE.Color, much: number): THREE.Color {
		return from.clone().lerp(to, much);
	}
	/** A strip of ground on one side of the walk that bends with its row, a little narrower at its outer end. */
	function band(o: { z: number; side: Side; from: number; to: number; half: number; top: number; col: THREE.Color }) {
		const parts = 7;
		const line = (way: Side): Pair[] =>
			Array.from({ length: parts + 1 }, (_, q): Pair => {
				const x = o.from + ((o.to - o.from) * q) / parts;
				return [o.side * x, bend(o.z, x) + way * o.half * (q === parts ? 0.7 : 1)];
			});
		b.add(strip(T, line(-1), line(1), -0.01 * r, o.top), { col: o.col, rough: 0.015 });
	}
	/** Half the depth of a row's pavement. */
	function halfOf(row: Row): number {
		return Math.max(0.035 * r, row.deep * 0.5);
	}

	function pavement(row: Row): void {
		const { z, middle } = row;
		for (const { side, lots, taken, room } of row.halves) {
			if (!lots.length && !middle) continue;
			const to = middle && !lots.length ? middle.wide * scale * 0.56 : Math.min(taken + 0.01 * r, room);
			band({ z, side, from: middle ? 0 : aisle * 1.1, to, half: halfOf(row), top: KERB * r, col: c.wash });
		}
	}

	/** Between two rows runs a street, with a broken line down it. */
	function road(row: Row, next: Row): void {
		const [from, to] = [row.z + halfOf(row), next.z - halfOf(next)];
		const z = (from + to) / 2;
		const half = Math.min((to - from) / 2 - 0.006 * r, 0.045 * r);
		if (half < 0.008 * r) return;
		row.halves.forEach(({ side, taken }, i) => {
			const far = Math.min(roomAt(z, side), Math.max(taken, next.halves[i]?.taken ?? 0)) * 0.99;
			band({ z, side, from: aisle * 1.1, to: far, half, top: 0.004 * r, col: street });
			for (let x = aisle * 1.7; x < far - 0.05 * r; x += 0.1 * r)
				b.box(0.045 * r, 0.002 * r, 0.007 * r, { at: [side * x, 0.004 * r, bend(z, x)], col: c.white });
		});
	}

	/** Flagstones from the gate to the greatest, no two the same. */
	function walk(): void {
		const stone = mixed(c.pale, c.wash, 0.5);
		for (let z = gate + 0.03 * r; z > end;) {
			const step = r * (0.085 + die() * 0.03);
			b.box(aisle * (1.36 + die() * 0.3), 0.013 * r, step * 0.8, {
				at: [(die() - 0.5) * aisle * 0.22, 0, z - step / 2],
				turn: [0, (die() - 0.5) * 0.12, 0],
				col: stone,
				rough: 0.03
			});
			z -= step;
		}
	}

	/** With few records there is room for a square before the greatest: a ring of paler stone, and lamps in a curve. */
	function square(): void {
		const z = end + (gate - end) * 0.42;
		const wide = Math.min(0.2 * r, (gate - end) * 0.3);
		for (const [part, high, col] of [
			[1, 0.008, c.wash],
			[0.62, 0.011, street],
			[0.5, 0.014, c.wash]
		] as const)
			b.drum(wide * part, wide * part, high * r, { at: [0, 0, z], sides: 18, col });
		for (const side of SIDES) {
			lamp(side * 0.4 * r, z - 0.04 * r);
			lamp(side * 0.62 * r, z - 0.14 * r);
		}
	}

	/** The old wall round the back, cream with a coping, and a pillar at each end. */
	function wall(): void {
		const high = 0.13 * r;
		const parts = 12;
		const line = (far: number): Pair[] =>
			Array.from({ length: parts + 1 }, (_, i): Pair => {
				const a = -PI / 2 - 1.36 + (2.72 * i) / parts;
				const edge = land.edge(a) * far;
				return [Math.cos(a) * edge, Math.sin(a) * edge];
			});
		const body = { col: mixed(c.wall, c.pale, 0.35), top: c.wall };
		b.add(strip(T, line(0.925), line(0.885), -0.02 * r, high), body);
		b.add(strip(T, line(0.937), line(0.873), high, high + 0.022 * r), { col: c.tone });
		const middle = line(0.905);
		for (const [x, z] of [nth(middle, 0), nth(middle, parts)]) {
			b.box(0.062 * r, high * 1.3, 0.062 * r, { at: [x, 0, z], col: c.wall });
			b.drum(0.052 * r, 0, 0.055 * r, { at: [x, high * 1.3, z], sides: 4, turn: [0, PI / 4, 0], col: c.tone });
		}
	}

	/** Two posts a side and a small tiled roof you walk in under, a lamp in it. */
	function gateway(): void {
		const [wide, high, thick] = [aisle * 1.08, 0.15 * r, 0.038 * r];
		for (const side of SIDES) {
			for (const way of SIDES)
				b.box(0.024 * r, high, 0.024 * r, { at: [side * wide, 0, gate + way * thick], col: c.wall });
			b.box(0.018 * r, 0.05 * r, thick * 2, { at: [side * wide, 0.03 * r, gate], col: c.tone });
			b.box(0.03 * r, 0.018 * r, thick * 2.5, { at: [side * wide, high, gate], col: deep });
		}
		const on: Vec3 = [0, high + 0.012 * r, gate];
		b.roof(wide * 2.9, 0.104 * r, thick * 3.1, { at: on, col: c.tone, top: mixed(c.tone, c.gold, 0.35) });
		b.roof(wide * 1.9, 0.068 * r, thick * 3.2, { at: on, col: c.wall });
		b.box(0.026 * r, 0.036 * r, 0.026 * r, { at: [0, high - 0.03 * r, gate + thick], col: c.gold, glow: true });
	}

	/** A bench by the gate. */
	function bench(): void {
		const a = PI * 0.635;
		const far = land.edge(a) * 0.83;
		const turn = 0.3;
		const seat = 0.05;
		const plank = (w: number, h: number, d: number, [x, y, z]: Vec3): void => {
			b.box(w * r, h * r, d * r, {
				at: [
					Math.cos(a) * far + (x * Math.cos(turn) + z * Math.sin(turn)) * r,
					y * r,
					Math.sin(a) * far + (z * Math.cos(turn) - x * Math.sin(turn)) * r
				],
				turn: [0, turn, 0],
				col: c.tone,
				top: c.lit
			});
		};
		plank(0.17, 0.013, 0.055, [0, seat, 0]);
		plank(0.17, 0.034, 0.012, [0, seat + 0.028, -0.03]);
		for (const side of SIDES) {
			plank(0.014, seat, 0.05, [side * 0.07, 0, 0]);
			plank(0.012, 0.05, 0.012, [side * 0.07, seat, -0.03]);
		}
	}

	function lamp(x: number, z: number): void {
		b.drum(0.008 * r, 0.006 * r, 0.085 * r, { at: [x, 0, z], sides: 4, col: c.ink });
		b.box(0.026 * r, 0.032 * r, 0.026 * r, { at: [x, 0.085 * r, z], col: c.gold, glow: true });
		b.drum(0.026 * r, 0, 0.018 * r, { at: [x, 0.117 * r, z], sides: 4, turn: [0, PI / 4, 0], col: c.ink });
	}

	/** The clock the quarter keeps time by. */
	function clock(): void {
		const a = PI * 0.33;
		const far = land.edge(a) * 0.84;
		const face: Vec3 = [0, 0.212, 0];
		benchOf(s, b, b, new T.Matrix4())
			.sub([Math.cos(a) * far, 0, Math.sin(a) * far], -0.2, r)
			.drum(0.022, 0.016, 0.03, { col: c.ink, sides: 6 })
			.drum(0.008, 0.007, 0.15, { at: [0, 0.03, 0], col: c.ink, sides: 5 })
			.disc(0.04, 0.026, { at: face, col: c.ink, sides: 12 })
			.disc(0.033, 0.03, { at: face, col: c.white, sides: 12, glow: true })
			.box(0.005, 0.022, 0.034, { at: face, col: c.ink })
			.box(0.005, 0.016, 0.034, { at: face, turn: [0, 0, -2], col: c.ink });
	}
}

/* ---------- the records on it ---------- */

/** How many are drawn with every part they have, how many as more than a few blocks, and how many with their windows lit. */
const WHOLE = 4;
const SHAPED = 14;
const LIT = 20;

/** The smallest of a crowd are poured into one bed. */
const inBed = (i: number, of: number): boolean => of > OWN && i >= OWN - 8;
/** When its turn comes. All are of one size while amounts are hidden, so the ones in front are then the ones drawn whole. */
const rankOf = (i: number, of: number, hidden: boolean): number => (hidden && of > SHAPED ? of - 1 - i : i);

/** How a thing is built: with fewer parts the later its turn comes, and sooner in a crowd, so that two hundred are as light
 * to draw as thirty. */
function cutFor(i: number, of: number, hidden: boolean): Cut {
	const rank = rankOf(i, of, hidden);
	const crowd = of > OWN;
	return {
		plain: rank >= WHOLE,
		tiny: crowd && rank >= LIT,
		low: inBed(i, of) || rank >= (crowd ? WHOLE : SHAPED)
	};
}

/** The lots and their rows. With fewer parts, too, the smaller it comes out; and since one that is cut down covers
 * something else, all are then laid again by what they will be, until nothing more is cut. */
function laidOut(
	s: Stuff,
	land: IsleModel,
	r: number,
	records: readonly WorldThing[],
	cuts: readonly Cut[]
): { lots: Lot[]; quarter: Quarter } {
	const lots = lotsOf(s, records, cuts);
	const quarter = quarterOf(land, r, lots);
	const next = lots.map(({ cut, size }): Cut => {
		const k = quarter.scale * size;
		return { ...cut, plain: cut.plain || k < 0.1 * r, low: cut.low || k < 0.05 * r };
	});
	const settled = next.every(({ plain, low }, i) => plain === nth(cuts, i).plain && low === nth(cuts, i).low);
	return settled ? { lots, quarter } : laidOut(s, land, r, records, next);
}

/** The same heaps with their windows painted, not lit, so that a dark night costs no more meshes than it must. */
function unlit({ poured, lit }: Heaps): Heaps {
	return { poured: { ...poured, add: (geometry, o) => poured.add(geometry, { ...o, glow: false }) }, lit };
}

/** An island is framed by its highest point, so the quarter holds the headroom an island of investments has always had,
 * whatever stands on it today: lower where all are one size. Nothing is drawn. */
function headroom(s: Stuff, high: number): THREE.Object3D {
	const geometry = new s.T.BufferGeometry();
	geometry.setAttribute('position', new s.T.BufferAttribute(new Float32Array([0, high, 0]), 3));
	return Object.assign(new s.T.Object3D(), { name: 'room', geometry });
}

export const investments: KindMaker = (s, { things: records, r, tone, seed = 'orchard11', hidden = false }) => {
	const node = new s.T.Group();
	node.name = 'investments';
	const land = makeIsle(s, { tone, r, seed });
	node.add(land.node);

	const count = records.length;
	const first = records.map((_, i) => cutFor(i, count, hidden));
	const { lots, quarter } = laidOut(s, land, r, records, first);
	const { scale } = quarter;
	node.add(grounds(s, tone, land, r, quarter, count));

	const things: Record<string, ThingModel> = {};
	const bed = heapsOf(s);
	lots.forEach((lot, i) => {
		const { record, form, cut, bed: shared } = lot;
		const look: ThingLook & InvestmentLook = {
			...lookOf(record, hidden),
			...cut,
			form,
			tone,
			empty: !(record.part > 0)
		};
		const at: Vec3 = [lot.x, KERB * r, lot.z];
		const shift = lot.shift * scale;
		const laid = { turn: (-lot.x / r) * 0.16, scale: scale * lot.size };
		const heaps = shared ? bed : heapsOf(s);
		const [x, z] = shared ? [at[0] + shift, at[2]] : [shift, 0];
		pour(s, rankOf(i, count, hidden) < LIT ? heaps : unlit(heaps), lot.what, look, {
			...laid,
			at: [x, shared ? at[1] : 0, z]
		});
		const one = shared ? null : pouredOut(s, heaps, record.id);
		if (one) {
			one.position.set(...at);
			node.add(one);
		}
		/* A frame of what it fell by stands over the roof, not over the mast. */
		const over = hidden || look.empty ? 0 : clamp(record.down ?? 0, 0, 1) * 0.8;
		things[record.id] = { at, h: lot.high * scale * (1 + over), r: (lot.wide * scale) / 2, node: one };
	});
	if (lots.some((lot) => lot.bed)) node.add(pouredOut(s, bed, 'bed'));
	node.add(headroom(s, (hidden && count > 1 ? 0.44 : 0.73) * r));
	return { node, hooks: land.hooks, things };
};
