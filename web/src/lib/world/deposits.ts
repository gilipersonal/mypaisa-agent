/** Deposits (MA-497, MA-503): a hill of violet terraces, the soonest to pay lowest and nearest, and on it the very thing
 * each record is (`#lib/pictures/solid/`). The area of a thing's front is true to its amount, whatever its shape. Its gold
 * ring is how far its term has gone, a padlock hangs on it while it cannot be opened, and it flies a flag when it pays
 * within the month. three.js comes in through `Stuff`. */
import { fitOf, heapsOf, pour, pouredOut, sizeOf } from '#lib/pictures/solid/things.ts';
import type { ThingLook } from '#lib/pictures/solid/things.ts';
import { lookOf, whatOf } from '#lib/pictures/tone.ts';
import type { AssetWhat } from '#lib/wealth/what.ts';
import { isle as makeIsle } from './land.ts';
import { TAU, gem, heap, lengthOf, mix, most, nth } from './things.ts';
import type { Pair } from './things.ts';
import type { IsleModel, IsleTone, KindModel, Stuff, ThingModel, Vec3, WorldThing } from './types.ts';
import type * as THREE from 'three';

const PI = Math.PI;

/* ---------- when they pay ---------- */

/** The stretches of time, the soonest first: this year and before, next year, the one after, up to five years, later,
 * and no day at all. One with nothing in it is not drawn. */
function stretchesOf(all: readonly Kept[], today: string): Kept[][] {
	const year = Number(today.slice(0, 4));
	const stretches: Kept[][] = [[], [], [], [], [], []];
	for (const one of all) {
		const { pays } = one.record;
		const ahead = pays === undefined ? null : Number(pays.slice(0, 4)) - year;
		const which = ahead === null ? 5 : ahead <= 0 ? 0 : ahead <= 2 ? ahead : ahead <= 5 ? 3 : 4;
		stretches[which]?.push(one);
	}
	return stretches.filter((stretch) => stretch.length);
}

/** Whether a day is within a month from today. */
function soon(pays: string | undefined, today: string): boolean {
	if (pays === undefined) return false;
	const days = (Date.parse(`${pays.slice(0, 10)}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 864e5;
	return days >= 0 && days <= 31;
}

/** By the day they pay, then by name. */
function byDay(a: WorldThing, b: WorldThing): number {
	const [x, y] = [(a.pays ?? '9999') + a.id, (b.pays ?? '9999') + b.id];
	return x < y ? -1 : x > y ? 1 : 0;
}

/* ---------- a thing, before it has a place ---------- */

interface Kept {
	record: WorldThing;
	what: AssetWhat;
	look: ThingLook;
	/** Its length against the largest's. */
	size: number;
	/** The ground it takes, its height, and how much it is scaled, on a hill whose measure is 1. */
	wide: number;
	deep: number;
	high: number;
	k: number;
	/** One of the many small ones that share a bed. */
	bed: boolean;
	at: Vec3;
	yaw: number;
}

/** What the front of the largest covers on a hill whose measure is 1. */
const FRONT = 0.8;
/** The least length, so that a small one is still seen and can be pressed. */
const SMALLEST = 0.055;
/** An umbrella's rim may pass over its neighbour: it needs less ground than it is wide. */
const RIM = 0.84;
/** What a flag adds to a thing's height, as it is made. */
const FLAG = 0.95;

/** Past this the hill is a crowd, and its smallest share one bed. */
const MANY = 40;
/** How many are drawn with all or most of their corners; the rest in a few triangles each. */
const nearOf = (count: number): number =>
	count > 120 ? 11 : count > 80 ? 20 : count > MANY ? 26 : count > 34 ? 32 : count;
/** How many of those have all of them, so that the whole island stays light enough for a phone. */
function fineOf(count: number, near: number): number {
	if (count < 9) return 8;
	return Math.max(0, Math.floor((10300 - 290 * near - 35 * (count - near)) / 800));
}

/** What each record is, how it is drawn and the ground it needs. */
function keptOf(s: Stuff, records: readonly WorldThing[], hidden: boolean, today: string): Kept[] {
	const count = records.length;
	const near = nearOf(count);
	const fine = fineOf(count, near);
	/* Of the small ones, a few that pay within the month are drawn larger, so that their flag has a thing to fly from. */
	let flagged = 0;
	return records.map((record, i): Kept => {
		const what = whatOf('deposits', record);
		const flag = soon(record.pays, today);
		const low = i >= near && !(flag && flagged++ < 4);
		const look = { ...lookOf(record, hidden), soon: flag, low, plain: i >= fine };
		const { country, form } = look;
		const size = Math.max(SMALLEST, lengthOf(record));
		const front = FRONT * size * size;
		const whole = sizeOf(s, what, { country, form });
		const k = fitOf(s, what, { country, form }, front);
		return {
			record,
			what,
			look,
			size,
			wide: whole.w * k * (what === 'life_policy' || what === 'ulip' ? RIM : 1),
			deep: Math.min(whole.d, whole.w * 0.8) * k,
			high: whole.h * k,
			k: low ? fitOf(s, what, { country, form, low }, front) : k,
			bed: low && count > MANY,
			at: [0, 0, 0],
			yaw: 0
		};
	});
}

/* ---------- the hill ---------- */

interface Step {
	/** Its place from the foot of the hill, which is step 0. */
	q: number;
	kept: Kept[];
	/** Half its width, where its front and its back are, how much of it is seen, and how high it stands. */
	half: number;
	front: number;
	back: number;
	deep: number;
	y: number;
	/** How far forward its edge comes at an x. */
	edge: (x: number) => number;
}

interface Hill {
	steps: Step[];
	/** What the hill's measure comes to: what a thing that covers `FRONT` is scaled by. */
	scale: number;
	rise: number;
	/** Half the room the way up takes. */
	stair: number;
	/** How much room a step has from side to side, without the way up. */
	across: (step: number) => number;
	outline: (step: Step, grow: number) => Pair[];
}

/** The corners round a step's outline. */
const CORNERS = 34;
/** The outline is a squared circle, which leaves more room along its front. */
const SQUARED = 2.35;
/** The ground a thing has to itself from side to side, against its width. */
const APART = 1.05;

/** The most any of them needs of something. */
const largestOf = (kept: readonly Kept[], what: 'wide' | 'deep'): number =>
	kept.reduce((largest, one) => Math.max(largest, one[what]), 0);

/** The things in lines, the biggest first, none wider than `wide`. */
function linesOf(kept: readonly Kept[], scale: number, wide: number): Kept[][] {
	const lines: Kept[][] = [];
	let taken = Infinity;
	for (const one of kept) {
		const room = one.wide * scale * APART;
		if (taken + room > wide) {
			lines.push([]);
			taken = 0;
		}
		lines.at(-1)?.push(one);
		taken += room;
	}
	return lines;
}

/** As many lines, each as wide as the others, or the last would be one or two on their own. */
function evenLines(kept: readonly Kept[], scale: number, wide: number): Kept[][] {
	const lines = linesOf(kept, scale, wide);
	if (lines.length < 2) return lines;
	let [low, high] = [wide * 0.3, wide];
	for (let i = 0; i < 12; i++) {
		const middle = (low + high) / 2;
		if (linesOf(kept, scale, middle).length <= lines.length) high = middle;
		else low = middle;
	}
	return linesOf(kept, scale, high);
}

/** Plans the steps so that the things stand as large as the hill allows, never larger than `largest`; `fair` is the size
 * a second line is taken for. */
function hillOf(
	s: Stuff,
	land: IsleModel,
	r: number,
	stretches: readonly Kept[][],
	{ largest, fair }: { largest: number; fair: number }
): Hill {
	const die = s.dice('hill');
	const [wave1, wave2] = [die() * TAU, die() * TAU];
	const found = stretches.length;
	/* Never fewer than three, or it would not be a hill; and one bare step on top for the pavilion. */
	const count = Math.max(3, found + (found < 5 ? 1 : 0));
	const rise = r * (count > 5 ? 0.15 : 0.165);
	const front = land.edge(PI / 2) * 0.93;
	const back = -land.edge(-PI / 2) * 0.86;
	const half = Math.min(land.edge(0), land.edge(PI)) * 0.93;
	const stair = 0.08 * r;
	const room = (front - back) * 0.82;
	const taper = count > 5 ? 0.074 : count > 4 ? 0.09 : 0.12;
	const halfOf = (q: number): number => half * (1 - q * taper);

	/** The most lines a step may have: one while that leaves the things a fair size, more only for a crowd. */
	let limit = 1;
	const across = (q: number): number =>
		2 * (halfOf(q) * 0.88 - (q < count - 1 ? stair * 1.12 : 0)) * (limit > 1 ? 0.92 : 0.99);

	/** How deep each step must be for its things at a scale; null when the hill has no such room. */
	function depths(scale: number): number[] | null {
		const deep: number[] = [];
		for (let q = 0; q < count; q++) {
			const kept = stretches[q] ?? [];
			const wide = across(q);
			const lines = linesOf(kept, scale, wide);
			if (lines.length > limit || largestOf(kept, 'wide') * scale > wide / 2) return null;
			const air = lines.length > 1 ? 1.06 : 1.16;
			const needs = lines.reduce((sum, line) => sum + largestOf(line, 'deep') * scale * air, 0);
			deep.push(Math.max(needs, (kept.length ? 0.15 : 0.1) * r));
		}
		return deep.reduce((sum, d) => sum + d, 0) <= room ? deep : null;
	}
	const biggest = (): number => most(0.001 * r, largest * r, (scale) => depths(scale) !== null);
	let scale = biggest();
	let lines = 1;
	for (limit = 2; scale < fair * r && limit <= 6; limit++) {
		const larger = biggest();
		if (larger > scale) [scale, lines] = [larger, limit];
	}
	limit = lines;
	const plan = depths(scale) ?? Array.from({ length: count }, () => room / count);
	const spare = Math.max(0, room - plan.reduce((sum, d) => sum + d, 0)) / count;

	/** A step's outline: a bank of earth that follows the hill; the same slow wave runs through them all, like a rice
	 * field's. */
	function outline(step: Step, grow: number): Pair[] {
		const [middle, deep] = [(step.front + step.back) / 2, (step.front - step.back) / 2];
		return Array.from({ length: CORNERS }, (_, i): Pair => {
			const a = (i / CORNERS) * TAU;
			const [cos, sin] = [Math.cos(a), Math.sin(a)];
			const wave = 1 + 0.04 * Math.sin(3 * a + wave1 + step.q * 0.45) + 0.028 * Math.sin(5 * a + wave2 - step.q * 0.6);
			const out = Math.pow(Math.pow(Math.abs(cos), SQUARED) + Math.pow(Math.abs(sin), SQUARED), -1 / SQUARED);
			/* Along the front, where the way up is, the wave is laid flat. */
			const waveZ = sin > 0 ? 1 + (wave - 1) * Math.min(1, Math.abs(cos) * 2) : wave;
			return [cos * out * (step.half * wave + grow), middle + sin * out * (deep * waveZ + grow)];
		});
	}
	/** Read off the outline itself; the lowest step is the island's own ground. */
	function edgeOf(step: Step, corners: readonly Pair[] | null, x: number): number {
		if (!corners) {
			let z = 0;
			while (z < r * 1.4 && Math.hypot(x, z) < land.edge(Math.atan2(z, x)) * 0.93) z += r * 0.02;
			return z;
		}
		const crossings = corners.flatMap((a, i) => {
			const b = nth(corners, (i + 1) % corners.length);
			if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) return [];
			return [mix(a[1], b[1], (x - a[0]) / (b[0] - a[0]))];
		});
		return crossings.length ? Math.max(...crossings) : (step.front + step.back) / 2;
	}

	let from = front;
	const steps = Array.from({ length: count }, (_, q): Step => {
		const deep = nth(plan, q) + spare;
		const step: Step = {
			q,
			kept: stretches[q] ?? [],
			half: halfOf(q),
			front: from,
			back: back + q * 0.035 * r,
			deep,
			y: q * rise,
			edge: () => 0
		};
		const corners = q ? outline(step, 0) : null;
		step.edge = (x) => edgeOf(step, corners, x);
		from -= deep;
		return step;
	});
	return { steps, scale, rise, stair, across, outline };
}

/** How deep a step is seen at an x: from its own edge to the foot of the next. */
function deepAt(hill: Hill, step: Step, x: number): { front: number; deep: number } {
	const front = step.edge(x);
	const next = hill.steps[step.q + 1];
	const back = next ? Math.max(next.edge(x), front - step.deep * 1.25) : front - step.deep;
	return { front, deep: front - back };
}

/** Where a thing stands, and what it takes there. */
interface Foot {
	x: number;
	y: number;
	z: number;
	wide: number;
	deep: number;
	high: number;
}
interface Spot extends Foot {
	one: Kept;
}
/** One way to stand the things of a line, and what it costs. */
interface Way {
	spots: Spot[];
	cost: number;
}
const cheaper = (a: Way, b: Way): Way => (b.cost < a.cost - 1e-6 ? b : a);

/** How far out, of the room they leave, the things left and right of the way up may stand: by it, half way, at the edge. */
const OUTS: readonly Pair[] = [
	[0, 0],
	[0.5, 0],
	[0, 0.5],
	[0.5, 0.5],
	[1, 0],
	[0, 1],
	[1, 0.5],
	[0.5, 1],
	[1, 1]
];
const HALVES = [0, 0.5, 1] as const;

/** Stands the things. In a line the biggest go beside the way up and the rest away from it, a line of small ones in front
 * of a line of big ones; of a few ways to stand, the one that hides the least. */
function standAll(hill: Hill, r: number, crowd: boolean): void {
	const { steps, scale, stair } = hill;
	/* A step with one or two things keeps them by the way up, half way out or at its edge: whichever leaves the most in
	   sight above it. */
	const loose = crowd
		? []
		: steps.slice(0, -1).flatMap(({ q, kept }) => (kept.length === 1 || kept.length === 2 ? [q] : []));
	let ways = [new Map<number, number>()];
	for (const q of loose.slice(0, 3)) ways = HALVES.flatMap((out) => ways.map((way) => new Map(way).set(q, out)));
	const best = ways.map(standing).reduce(cheaper);
	for (const { one, x, y, z } of best.spots) {
		one.at = [x, y + (y ? 0.003 * r : 0), z];
		one.yaw = (x / r) * 0.35;
	}

	/** All of them, from the front of the hill up, with how far out some steps must keep theirs. */
	function standing(outs: ReadonlyMap<number, number>): Way {
		const all: Way = { spots: [], cost: 0 };
		for (const step of steps) {
			const lines = evenLines(step.kept, scale, hill.across(step.q));
			const used = lines.reduce((sum, line) => sum + largestOf(line, 'deep') * scale, 0);
			const air = (step.deep - used) / (lines.length + 1);
			const out = outs.get(step.q);
			let behind = step.deep - air;
			for (const [i, line] of lines.entries()) {
				const deep = largestOf(line, 'deep') * scale;
				const middle = behind - deep / 2;
				behind -= deep + air;
				/* Few to a line: either side may also stand further out, clear of what stands before it. */
				const sides = out === undefined ? OUTS.slice(0, line.length < 5 ? OUTS.length : 1) : [[out, out] as const];
				const found = (line.length === 1 ? [false] : [false, true])
					.flatMap((small) => [0, 1].map((tie) => ({ small, tie })))
					.flatMap((way) =>
						sides.map((far) => arrange(step, line, { ...way, far, middle, odd: i % 2 === 1 }, all.spots))
					)
					.reduce(cheaper);
				all.spots.push(...found.spots);
				all.cost += found.cost;
			}
		}
		return all;
	}

	/** One way to stand a line, its middle `middle` behind the step's edge: its first thing left (0) or right (1) of the
	 * way up, from its smallest or from its biggest, and each side `far` out. */
	function arrange(
		step: Step,
		line: readonly Kept[],
		{ tie, small, far, middle, odd }: { tie: number; small: boolean; far: Pair; middle: number; odd: boolean },
		before: readonly Spot[]
	): Way {
		const reach = step.half * 0.9;
		const inner = step.q < steps.length - 1 ? stair * 1.12 : 0;
		const left = { sign: -1, kept: [] as Kept[], taken: inner, out: far[0] };
		const right = { sign: 1, kept: [] as Kept[], taken: inner, out: far[1] };
		for (const one of small ? line.toReversed() : line) {
			const even = left.taken === right.taken;
			const side = (even ? tie === 0 : left.taken < right.taken) ? left : right;
			side.kept.push(one);
			side.taken += one.wide * scale * APART;
		}
		let cost = small ? 0.02 * scale * scale : 0;
		const spots: Spot[] = [];
		for (const { sign, kept, taken, out } of [left, right]) {
			const [first] = kept;
			if (!first) continue;
			const free = Math.max(0, reach - taken);
			const gap = Math.min(free / kept.length, scale * (step.kept.length < 4 ? 0.3 : 0.16));
			let x = inner + (kept.length < 3 ? gap * 0.4 : 0) + Math.max(0, free - gap * kept.length) * out * 0.9;
			/* Every other line looks through the gaps of the one before. */
			if (odd) x += Math.min(free * 0.5, first.wide * scale * 0.5);
			cost += out * 0.03 * scale * scale + Math.max(0, taken - reach) * 9;
			for (const one of kept) {
				const room = one.wide * scale * APART + gap;
				x += room / 2;
				const { front, deep } = deepAt(hill, step, sign * x);
				spots.push({
					one,
					x: sign * x,
					y: step.y,
					z: front - (deep * middle) / step.deep,
					wide: one.wide * scale,
					deep: one.deep * scale,
					high: one.high * scale
				});
				x += room / 2;
			}
		}
		for (const spot of spots) cost += hides(spot, before) * (0.5 + spot.one.size);
		return { spots, cost };
	}
}

/** How much of a thing those already standing before it hide, seen from the usual height of the camera. */
function hides(thing: Foot, before: readonly Foot[]): number {
	const foot = thing.y * 0.95 - thing.z * 0.32;
	return before.reduce((sum, front) => {
		const head = (front.y + front.high) * 0.95 - (front.z - front.deep / 2) * 0.32;
		const both = (front.wide * 1.14 + thing.wide) / 2 - Math.abs(front.x * 1.06 - thing.x);
		return head > foot && both > 0 && front.z > thing.z ? sum + both * Math.min(head - foot, thing.high) : sum;
	}, 0);
}

/** How far apart the two closest things of a step stand, against what they need; under 1 one is in the other. */
function crowding({ steps, scale }: Hill): number {
	let least = Infinity;
	for (const { kept } of steps) {
		for (const [i, a] of kept.entries())
			for (const b of kept.slice(0, i))
				least = Math.min(least, Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]) / (((a.wide + b.wide) / 2) * scale));
	}
	return least;
}

/** The terraces, the way up, the pavilion, and what grows where nothing else stands. */
function terraces(
	s: Stuff,
	tone: IsleTone,
	land: IsleModel,
	r: number,
	hill: Hill,
	kept: readonly Kept[]
): THREE.Group {
	const { T } = s;
	const b = s.build();
	const { steps, scale, rise, stair, outline } = hill;
	/* The first two throws of the hill's die made its wave. */
	const die = s.dice('hill');
	die();
	die();
	const base = s.paint(tone);
	const deep = s.paint(tone, 'deep');
	const cream = s.paint('cream');
	const gold = s.paint('gold');
	const white = new T.Color(1, 1, 1);
	const lighter = (much: number): THREE.Color => base.clone().lerp(white, much);
	const crowded = kept.length > 80;
	const top = nth(steps, steps.length - 1);
	const peak = top.kept.length ? top.back + 0.13 * r : (top.edge(0) + top.back) / 2 - 0.02 * r;

	for (const step of steps.slice(1)) terrace(step);
	for (const step of steps.slice(0, -1)) flight(step, nth(steps, step.q + 1));
	pavilion();
	if (!crowded) for (const step of steps.slice(1)) rice(step);
	bushes();
	return b.done('hill');

	/** The bank between two outlines at two heights. */
	function skin(low: readonly Pair[], y0: number, high: readonly Pair[], y1: number): THREE.BufferGeometry {
		const solid = heap(T);
		low.forEach(([x, z], i) => {
			const next = (i + 1) % low.length;
			const [x2, z2] = nth(low, next);
			const [[u, w], [u2, w2]] = [nth(high, i), nth(high, next)];
			const a = ((i + 0.5) / low.length) * TAU;
			solid.quad([x, y0, z], [x2, y0, z2], [u2, y1, w2], [u, y1, w], [Math.cos(a), 0, Math.sin(a)]);
		});
		return solid.done();
	}
	function floor(corners: readonly Pair[], y: number): THREE.BufferGeometry {
		const solid = heap(T);
		const count = corners.length;
		const [cx, cz] = corners.reduce<Pair>(([sx, sz], [x, z]) => [sx + x / count, sz + z / count], [0, 0]);
		corners.forEach(([x, z], i) => {
			const [x2, z2] = nth(corners, (i + 1) % count);
			solid.tri([cx, y, cz], [x, y, z], [x2, y, z2], [0, 1, 0]);
		});
		return solid.done();
	}

	function terrace(step: Step): void {
		const lip = 0.02 * r;
		const over = outline(step, 0.014 * r);
		const { y } = step;
		b.add(skin(outline(step, 0.022 * r), y - rise - 0.004 * r, outline(step, 0), y - lip), {
			col: deep.clone().lerp(base, 0.25),
			top: base.clone().lerp(s.paint(tone, 'lit'), 0.35),
			rough: 0.05
		});
		b.add(skin(over, y - lip, over, y), { col: lighter(0.55), rough: 0.02 });
		b.add(floor(over, y), { col: lighter(0.68) });
		b.add(floor(outline(step, -0.03 * r), y + 0.003 * r), { col: lighter(step.q % 2 ? 0.36 : 0.44) });
	}

	/** Cream steps through the middle of a bank, a lamp at the foot of every other flight. */
	function flight(step: Step, up: Step): void {
		const z = up.edge(0) + 0.01 * r;
		const run = 0.034 * r;
		const treads = 4;
		for (let i = 0; i < treads; i++)
			b.box(stair * 1.5, ((rise * (treads - i)) / treads) * 0.995, run, {
				at: [0, step.y, z + run * (i + 0.4)],
				col: cream.clone().lerp(s.paint(tone, 'pale'), 0.5),
				top: cream
			});
		for (const side of [-1, 1]) {
			b.box(0.022 * r, rise * 0.55, run * 4.6, {
				at: [side * stair * 0.86, step.y, z + run * 2],
				col: s.paint(tone, 'lit'),
				top: s.paint(tone, 'pale')
			});
			if (step.q % 2) continue;
			const at = (y: number): Vec3 => [side * stair * 0.9, step.y + y * r, z + run * 4.7];
			b.box(0.03 * r, 0.075 * r, 0.03 * r, { at: at(0), col: cream });
			b.box(0.024 * r, 0.03 * r, 0.024 * r, { at: at(0.075), col: gold, glow: true });
			b.drum(0.03 * r, 0, 0.02 * r, { at: at(0.105), sides: 4, turn: [0, PI / 4, 0], col: deep });
		}
	}

	/** Six posts, a wide roof with a lifted edge, a lamp inside. */
	function pavilion(): void {
		const k = r * (top.kept.length ? 0.105 : 0.13);
		const deck = 0.02 * r;
		const at = (y: number): Vec3 => [0, top.y + y, peak];
		const facing: Vec3 = [0, PI / 6, 0];
		b.drum(k * 1.25, k * 1.2, deck, { at: at(0), sides: 6, turn: facing, col: cream });
		for (let i = 0; i < 6; i++) {
			const a = ((i + 0.5) / 6) * TAU;
			const post: Vec3 = [Math.sin(a) * k, top.y + 0.018 * r, peak + Math.cos(a) * k];
			b.drum(0.0115 * r, 0.0095 * r, k * 1.5, { at: post, sides: 5, col: cream });
		}
		const roof: Pair[] = [
			[k * 0.9, k * 1.52],
			[k * 1.66, k * 1.44],
			[k * 1.6, k * 1.52],
			[k * 0.86, k * 1.86],
			[k * 0.3, k * 2.34],
			[0, k * 2.52]
		];
		b.turned(roof, { at: at(0.018 * r), sides: 6, turn: facing, col: deep, top: base });
		b.add(new T.IcosahedronGeometry(k * 0.13, 0), { at: at(k * 2.62), col: gold, glow: true });
		b.drum(k * 0.2, k * 0.24, k * 0.42, { at: at(deck + k * 0.7), sides: 6, col: gold, glow: true });
	}

	function clear(x: number, z: number, gap: number): boolean {
		return kept.every(({ at, wide }) => {
			const room = (wide * scale) / 2 + gap;
			return Math.abs(at[0] - x) > room || Math.abs(at[2] - z) > room;
		});
	}

	/** Young rice in two lines to a side. */
	function rice(step: Step): void {
		const tuft = lighter(0.3);
		for (const side of [-1, 1])
			for (const line of [0, 1])
				for (let i = 0; i < 7; i++) {
					const x = side * step.half * (0.3 + i * 0.095 + line * 0.045);
					const { front, deep: room } = deepAt(hill, step, x);
					const z = front - room * (line ? 0.72 : 0.36);
					if (room < 0.1 * r || Math.abs(x) > step.half * 0.88 || !clear(x, z, 0.035 * r)) continue;
					const blade = new T.ConeGeometry(0.011 * r, (0.045 + die() * 0.02) * r, 3, 1, true);
					b.add(blade.translate(0, 0.022 * r, 0), {
						at: [x, step.y, z],
						turn: [(die() - 0.5) * 0.3, die() * 3, (die() - 0.5) * 0.3],
						col: base,
						top: tuft
					});
				}
	}

	/** Round trees by the pavilion and at the hill's foot. */
	function bushes(): void {
		const round: Pair[] = [
			[0.2, 0],
			[0.42, 0.16],
			[0.46, 0.42],
			[0.3, 0.78],
			[0, 0.96]
		];
		const bush = (x: number, y: number, z: number, k: number): void => {
			if ((crowded && y) || !clear(x, z, k * 0.4)) return;
			b.drum(0.07 * k, 0.05 * k, 0.4 * k, { at: [x, y, z], sides: 4, col: s.paint(tone, 'dark') });
			b.add(gem(T, round, 8, 0.05, die), {
				at: [x, y + 0.3 * k, z],
				scale: k,
				turn: [0, die() * 3, 0],
				col: base,
				top: lighter(0.24),
				rough: 0.05
			});
		};
		for (const side of [-1, 1]) {
			bush(side * top.half * 0.52, top.y, peak + 0.02 * r, 0.17 * r);
			bush(side * top.half * 0.74, top.y, peak + 0.045 * r, 0.12 * r);
			for (const [round1, far, k] of [
				[1.02, 0.84, 0.2],
				[1.22, 0.87, 0.14]
			] as const) {
				const a = PI / 2 - side * round1;
				const edge = land.edge(a) * far;
				bush(Math.cos(a) * edge, 0, Math.sin(a) * edge, k * r);
			}
		}
	}
}

/** A `KindMaker` that also takes the day the document is of, `now`; today when left out. It decides which step a thing
 * stands on and which fly a flag. */
export const deposits = (
	s: Stuff,
	o: { things: WorldThing[]; r: number; tone: IsleTone; seed?: string; hidden?: boolean; now?: string }
): KindModel => {
	const { things: given, r, tone, seed = 'terrace0', hidden = false } = o;
	const today = (o.now ?? new Date().toISOString()).slice(0, 10);
	const node = new s.T.Group();
	node.name = 'deposits';
	const land = makeIsle(s, { tone, r, seed });
	node.add(land.node);

	/* With amounts hidden every part is the same, and nothing in the order may tell them: it is the days'. */
	const same = hidden || given.every(({ part }) => part === given[0]?.part);
	const count = given.length;
	const kept = keptOf(s, same ? given.toSorted(byDay) : given, hidden, today);
	const hill = hillOf(s, land, r, stretchesOf(kept, today), {
		largest: count < 3 ? 0.44 : count < 6 ? 0.4 : 0.34,
		fair: same ? 0.1 : 0.145
	});
	const crowd = count > MANY;
	standAll(hill, r, crowd);
	/* Where a step narrows at its sides its lines draw together: all shrink, on one scale, until none is in another. */
	for (let tries = 0; tries < 12 && crowding(hill) < 1; tries++) {
		hill.scale *= 0.96;
		standAll(hill, r, crowd);
	}
	node.add(terraces(s, tone, land, r, hill, kept));

	const things: Record<string, ThingModel> = {};
	const bed = heapsOf(s);
	for (const { record, what, look, wide, k, bed: shared, at, yaw } of kept) {
		const scale = hill.scale * k;
		const own = shared ? bed : heapsOf(s);
		const { h } = pour(s, own, what, look, { at: shared ? at : [0, 0, 0], turn: yaw, scale });
		let one: THREE.Group | null = null;
		if (!shared) {
			one = pouredOut(s, own, record.id);
			one.position.set(...at);
			node.add(one);
		}
		things[record.id] = { at, h: h + (look.soon ? FLAG * scale : 0), r: (wide * hill.scale) / 2, node: one };
	}
	if (crowd) node.add(pouredOut(s, bed, 'bed'));
	return { node, hooks: land.hooks, things };
};
