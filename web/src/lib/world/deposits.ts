/** Deposits (MA-497): a hill of violet terraces with a lidded jar for each, the soonest to pay lowest and nearest. A jar's
 * width is true to its amount; it is filled to exactly how far its term has gone; a padlock hangs on it while it cannot
 * be opened, and it flies a flag when it pays within the month. three.js comes in through `Stuff`. */
import { isle as makeIsle } from './land.ts';
import { TAU, between, clamp, gem, heap, lengthOf, mix, most, nth, thrown, wideAt } from './things.ts';
import type { Pair } from './things.ts';
import type {
	Builder,
	IsleModel,
	IsleTone,
	KindModel,
	PartOptions,
	Stuff,
	ThingModel,
	Vec3,
	WorldThing
} from './types.ts';
import type * as THREE from 'three';

const PI = Math.PI;

/* ---------- when they pay ---------- */

/** The stretches of time, the soonest first: this year and before, next year, the one after, up to five years, later,
 * and no day at all. One with nothing in it is not drawn. */
function stretchesOf(jars: readonly Jar[], today: string): Jar[][] {
	const year = Number(today.slice(0, 4));
	const stretches: Jar[][] = [[], [], [], [], [], []];
	for (const jar of jars) {
		const { pays } = jar.record;
		const ahead = pays === undefined ? null : Number(pays.slice(0, 4)) - year;
		const which = ahead === null ? 5 : ahead <= 0 ? 0 : ahead <= 2 ? ahead : ahead <= 5 ? 3 : 4;
		stretches[which]?.push(jar);
	}
	return stretches.filter((stretch) => stretch.length);
}

/** Whether a day is within a month from today. */
function soon(pays: string | undefined, today: string): boolean {
	if (pays === undefined) return false;
	const days = (Date.parse(`${pays.slice(0, 10)}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 864e5;
	return days >= 0 && days <= 31;
}

/* ---------- a jar, one unit across at its widest ---------- */

interface Jar {
	record: WorldThing;
	/** Its width against the largest's. */
	size: number;
	flag: boolean;
	/** One of the many small ones that share a bed. */
	low: boolean;
	/** The hill is so full that every jar is made simply. */
	many: boolean;
	/** How many sides one in the bed has. */
	few: number;
	at: Vec3;
	yaw: number;
}

const NECK = 0.82;
const OUTLINE: readonly Pair[] = [
	[0.24, 0],
	[0.4, 0.1],
	[0.5, 0.32],
	[0.49, 0.54],
	[0.38, 0.74],
	[0.29, NECK]
];
/** The same jar with fewer rings, and as one of a crowd. */
const PLAIN: readonly Pair[] = [
	[0.24, 0],
	[0.4, 0.1],
	[0.49, 0.54],
	[0.29, NECK]
];
const CROWD: readonly Pair[] = [
	[0.24, 0],
	[0.5, 0.42],
	[0.29, NECK]
];

const white = (s: Stuff): THREE.Color => new s.T.Color(1, 1, 1);

/** Throws one jar, `k` across, its foot at `at`. The clay is dark as far up as its term has gone and pale above; one whose
 * term is not known is plain. Gives its height. */
function throwJar(s: Stuff, b: Builder, tone: IsleTone, jar: Jar, k: number, at: Vec3, r: number): number {
	const { T } = s;
	const { record, low, many, yaw } = jar;
	const known = record.gone !== undefined;
	const gone = clamp(record.gone ?? 0, 0, 1);
	const fine = !low && k / r > (many ? 0.085 : 0.06);
	const outline = low ? CROWD : fine ? OUTLINE : PLAIN;
	const sides = low ? jar.few : k / r > 0.13 && !many ? 14 : fine ? 10 : many ? 6 : 7;
	const clay = s.paint(tone);
	const cream = s.paint('cream');
	const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
	const turn: Vec3 = [0, yaw, 0];
	/** A point of the jar, wherever it stands and whichever way it faces. */
	const spot = (x: number, y: number, z: number): Vec3 => [
		at[0] + (x * cos + z * sin) * k,
		at[1] + y * k,
		at[2] + (z * cos - x * sin) * k
	];
	const turned = (rings: readonly Pair[], o: PartOptions): void => {
		b.add(thrown(T, rings, sides), { ...o, at, scale: k, turn, soft: true });
	};

	const cut = NECK * gone;
	const glaze = clay.clone().lerp(white(s), known ? 0.62 : 0.22);
	if (gone > 0.01) turned(between(outline, 0, cut), { col: s.paint(tone, 'deep'), top: clay });
	if (gone < 0.99)
		turned(between(outline, cut, NECK), {
			col: known ? glaze : clay.clone().lerp(white(s), 0.14),
			top: glaze.clone().lerp(white(s), known ? 0.3 : 0.16)
		});
	if (known && gone > 0.03 && gone < 0.97 && !low && (fine || !many)) {
		const wide = wideAt(OUTLINE, cut);
		const line: Pair[] = [
			[wide * 0.99, cut - 0.022],
			[wide + 0.02, cut],
			[wide * 0.97, cut + 0.022]
		];
		turned(line, { col: cream });
	}
	lid();
	if (record.locked && !low) padlock();
	if (jar.flag) flag();
	return (NECK + 0.24 + (jar.flag ? 0.58 : 0)) * k;

	/** Cloth tied over the mouth, with a knob to lift it by. */
	function lid(): void {
		if (low) {
			const cone: Pair[] = [
				[0.36, NECK - 0.02],
				[0, NECK + 0.2]
			];
			turned(cone, { col: cream });
			return;
		}
		const cloth: Pair[] = [
			[0.3, NECK - 0.03],
			[0.375, NECK - 0.02],
			[0.385, NECK + 0.05]
		];
		if (fine) cloth.push([0.24, NECK + 0.15]);
		cloth.push([0, NECK + 0.18]);
		turned(cloth, { col: cream.clone().lerp(clay, 0.12), top: cream });
		b.drum(0.055, 0.085, 0.085, { at: spot(0, NECK + 0.16, 0), scale: k, sides: fine ? 5 : 3, col: clay });
	}

	/** Cream on the dark clay and dark on the pale, so that it is always seen. */
	function padlock(): void {
		const dark = s.paint(tone, 'dark');
		const [iron, hole] = cut > 0.46 ? [cream, dark] : [dark, cream];
		const big = jar.size < 0.3 ? 1.25 : 1;
		b.box(0.27 * big, 0.2 * big, 0.09, { at: spot(0, 0.28, 0.5), scale: k, turn, col: iron });
		if (fine || !many) b.box(0.045, 0.085, 0.02, { at: spot(0, 0.335, 0.55), scale: k, turn, col: hole });
		const bow = new T.TorusGeometry(0.085 * big, 0.026 * big, 3, fine ? 6 : 4, PI);
		b.add(bow, { at: spot(0, 0.28 + 0.2 * big, 0.5), scale: k, turn, col: iron });
	}

	function flag(): void {
		const top = NECK + 0.24;
		const pole = new T.CylinderGeometry(0.014, 0.02, 0.6, many ? 3 : 4, 1, true).translate(0, 0.3, 0);
		b.add(pole, { at: spot(0, top - 0.02, 0), scale: k, col: s.paint(tone, 'dark') });
		const [high, foot, long] = [top + 0.57, top + 0.27, 0.4];
		const middle = (high + foot) / 2;
		const cloth = heap(T);
		for (const z of [0.014, -0.014]) {
			const out: Vec3 = [0, 0, z];
			const low1: Vec3 = [long * 0.55, middle - 0.125, z + 0.03];
			const high1: Vec3 = [long * 0.55, middle + 0.155, z + 0.03];
			cloth.quad([0.012, foot, z], low1, high1, [0.012, high, z], out).tri(low1, [long, middle + 0.02, z], high1, out);
		}
		const gold = s.paint('gold');
		b.add(cloth.done(), { at, scale: k, turn, col: gold, top: s.night ? gold : s.paint('gold', 'lit'), glow: true });
	}
}

/* ---------- the hill ---------- */

interface Step {
	/** Its place from the foot of the hill, which is step 0. */
	q: number;
	jars: Jar[];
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
	/** How wide the largest jar is. */
	scale: number;
	rise: number;
	/** Half the room the way up takes. */
	stair: number;
	/** How far to either side of the way up the jars of a step may stand. */
	across: (step: number) => number;
	outline: (step: Step, grow: number) => Pair[];
}

/** The corners round a step's outline. */
const CORNERS = 34;
/** The outline is a squared circle, which leaves more room along its front. */
const SQUARED = 2.35;

/** The jars in lines, the biggest first, none wider than `wide`. */
function linesOf(jars: readonly Jar[], scale: number, wide: number): Jar[][] {
	const lines: Jar[][] = [];
	let taken = Infinity;
	for (const jar of jars) {
		const room = jar.size * scale * 1.05;
		if (taken + room > wide) {
			lines.push([]);
			taken = 0;
		}
		lines.at(-1)?.push(jar);
		taken += room;
	}
	return lines;
}

/** As many lines, each as wide as the others, or the last would be a jar or two on its own. */
function evenLines(jars: readonly Jar[], scale: number, wide: number): Jar[][] {
	const lines = linesOf(jars, scale, wide);
	if (lines.length < 2) return lines;
	let [low, high] = [wide * 0.3, wide];
	for (let i = 0; i < 12; i++) {
		const middle = (low + high) / 2;
		if (linesOf(jars, scale, middle).length <= lines.length) high = middle;
		else low = middle;
	}
	return linesOf(jars, scale, high);
}

/** Plans the steps so that the largest jar is as wide as the hill allows. */
function hillOf(s: Stuff, land: IsleModel, r: number, stretches: readonly Jar[][], few: boolean): Hill {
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

	/** The most lines a step may have: one while that leaves the jars a fair size, more only for a crowd. */
	let limit = 1;
	const across = (q: number): number =>
		2 * (halfOf(q) * 0.88 - (q < count - 1 ? stair * 1.12 : 0)) * (limit > 1 ? 0.92 : 0.99);

	/** How deep each step must be for its jars when the largest is `scale` wide; null when the hill has no such room. */
	function depths(scale: number): number[] | null {
		const deep: number[] = [];
		for (let q = 0; q < count; q++) {
			const jars = stretches[q] ?? [];
			const wide = across(q);
			const lines = linesOf(jars, scale, wide);
			if (lines.length > limit || (jars[0]?.size ?? 0) * scale > wide / 2) return null;
			const needs = lines.reduce((sum, [first]) => sum + (first?.size ?? 0) * scale * (lines.length > 1 ? 1 : 1.12), 0);
			deep.push(Math.max(needs, (jars.length ? 0.15 : 0.1) * r));
		}
		return deep.reduce((sum, d) => sum + d, 0) <= room ? deep : null;
	}
	const least = 0.001 * r;
	const largest = (): number => most(least, r * (few ? 0.44 : 0.4), (scale) => depths(scale) !== null);
	let scale = largest();
	let lines = 1;
	for (limit = 2; scale < 0.145 * r && limit <= 6; limit++) {
		const larger = largest();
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
			jars: stretches[q] ?? [],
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

/** Stands the jars. In a line the biggest go beside the way up and the rest away from it, a line of small ones in front
 * of a line of big ones; of a few ways to stand, the one that hides the least. */
function standJars(hill: Hill, r: number): void {
	const { steps, scale, stair } = hill;
	const stood: { x: number; y: number; z: number; wide: number; high: number }[] = [];
	interface Spot {
		jar: Jar;
		x: number;
		z: number;
	}

	for (const step of steps) {
		const lines = evenLines(step.jars, scale, hill.across(step.q));
		const used = lines.reduce((sum, [first]) => sum + (first?.size ?? 0) * scale, 0);
		const air = (step.deep - used) / (lines.length + 1);
		let behind = step.deep - air;
		lines.forEach((line, i) => {
			const wide = nth(line, 0).size * scale;
			const middle = behind - wide / 2;
			behind -= wide + air;
			const best = [false, true]
				.flatMap((small) => [0, 1].map((tie) => arrange(step, line, { tie, small, middle, out: i % 2 === 1 })))
				.reduce((a, b) => (b.cost < a.cost - 1e-6 ? b : a));
			for (const { jar, x, z } of best.spots) {
				jar.at = [x, step.y + (step.q ? 0.003 * r : 0), z];
				jar.yaw = (x / r) * 0.35;
				stood.push({ x, y: step.y, z, wide: jar.size * scale, high: jar.size * scale * 1.05 });
			}
		});
	}

	/** One way to stand a line, its middle `middle` behind the step's edge: its first jar left (0) or right (1) of the
	 * way up, and from its smallest or from its biggest. */
	function arrange(
		step: Step,
		line: readonly Jar[],
		{ tie, small, middle, out }: { tie: number; small: boolean; middle: number; out: boolean }
	) {
		const far = step.half * 0.9;
		const inner = step.q < steps.length - 1 ? stair * 1.12 : 0;
		const left = { sign: -1, jars: [] as Jar[], taken: inner };
		const right = { sign: 1, jars: [] as Jar[], taken: inner };
		for (const jar of small ? line.toReversed() : line) {
			const even = left.taken === right.taken;
			const side = (even ? tie === 0 : left.taken < right.taken) ? left : right;
			side.jars.push(jar);
			side.taken += jar.size * scale * 1.05;
		}
		let cost = small ? 0.02 * scale * scale : 0;
		const spots: Spot[] = [];
		for (const { sign, jars, taken } of [left, right]) {
			const free = Math.max(0, far - taken);
			const gap = Math.min(free / (jars.length || 1), scale * (step.jars.length < 4 ? 0.3 : 0.16));
			let x = inner + (jars.length < 3 ? gap * 0.4 : 0);
			/* Every other line looks through the gaps of the one before. */
			if (out) x += Math.min(free * 0.5, (jars[0]?.size ?? 0) * scale * 0.5);
			for (const jar of jars) {
				const room = jar.size * scale * 1.05 + gap;
				x += room / 2;
				const { front, deep } = deepAt(hill, step, sign * x);
				spots.push({ jar, x: sign * x, z: front - (deep * middle) / step.deep });
				x += room / 2;
			}
			if (taken > far) cost += (taken - far) * 9;
		}
		for (const spot of spots) cost += hides(step.y, spot);
		return { spots, cost };
	}

	/** How much of a jar those already standing before it hide, seen from the usual height of the camera. */
	function hides(y: number, { jar, x, z }: Spot): number {
		const wide = jar.size * scale;
		const foot = y * 0.94 - z * 0.35;
		return stood.reduce((sum, front) => {
			const hidden = (front.y + front.high) * 0.94 - front.z * 0.35 - foot;
			const both = (front.wide + wide) / 2 - Math.abs(front.x - x);
			return hidden > 0 && both > 0 && front.z > z ? sum + both * Math.min(hidden, wide) * (0.5 + jar.size) : sum;
		}, 0);
	}
}

/** How far apart the two closest jars of a step stand, against what they need; under 1 one is in the other. */
function crowding({ steps, scale }: Hill): number {
	let least = Infinity;
	for (const { jars } of steps) {
		for (const [i, a] of jars.entries())
			for (const b of jars.slice(0, i))
				least = Math.min(least, Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]) / (((a.size + b.size) / 2) * scale));
	}
	return least;
}

/** The terraces, the way up, the pavilion, and what grows where no jar stands. */
function terraces(s: Stuff, tone: IsleTone, land: IsleModel, r: number, hill: Hill, jars: readonly Jar[]): THREE.Group {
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
	const lighter = (much: number): THREE.Color => base.clone().lerp(white(s), much);
	const crowded = jars.length > 80;
	const top = nth(steps, steps.length - 1);
	const peak = top.jars.length ? top.back + 0.13 * r : (top.edge(0) + top.back) / 2 - 0.02 * r;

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
		const k = r * (top.jars.length ? 0.105 : 0.13);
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
		return jars.every(({ at, size }) => {
			const room = (size * scale) / 2 + gap;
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

/** Past this the hill is a crowd. */
const MANY = 32;
/** How many jars of a crowd are their own; the rest are poured into one bed. */
const ownOf = (count: number): number => (count > 120 ? 11 : count > 80 ? 20 : count > MANY ? 26 : count);

/** A `KindMaker` that also takes the day the document is of, `now`; today when left out. It decides which step a jar
 * stands on and which jars fly a flag. */
export const deposits = (
	s: Stuff,
	o: { things: WorldThing[]; r: number; tone: IsleTone; seed?: string; now?: string }
): KindModel => {
	const { things: records, r, tone, seed = 'terrace0' } = o;
	const today = (o.now ?? new Date().toISOString()).slice(0, 10);
	const node = new s.T.Group();
	node.name = 'deposits';
	const land = makeIsle(s, { tone, r, seed });
	node.add(land.node);

	const count = records.length;
	/* Of the small ones, a few that pay within the month keep a jar of their own, so that their flag has a jar to fly
	 * from. */
	let flagged = 0;
	const jars = records.map((record, i): Jar => {
		const flag = soon(record.pays, today);
		const low = i >= ownOf(count) && !(flag && flagged++ < 4);
		return {
			record,
			size: Math.max(0.055, lengthOf(record)),
			flag,
			low,
			many: count > MANY,
			few: count > 80 ? 4 : 5,
			at: [0, 0, 0],
			yaw: 0
		};
	});
	const hill = hillOf(s, land, r, stretchesOf(jars, today), count < 3);
	standJars(hill, r);
	/* Where a step narrows at its sides its lines draw together: all shrink, on one scale, until no jar is in another. */
	for (let tries = 0; tries < 12 && crowding(hill) < 1; tries++) {
		hill.scale *= 0.96;
		standJars(hill, r);
	}
	node.add(terraces(s, tone, land, r, hill, jars));

	const things: Record<string, ThingModel> = {};
	const bed = s.build();
	for (const jar of jars) {
		const { record, size, low, at } = jar;
		const k = hill.scale * size;
		const own = low ? bed : s.build();
		const h = throwJar(s, own, tone, jar, k, low ? at : [0, 0, 0], r);
		let one: THREE.Group | null = null;
		if (!low) {
			one = own.done(record.id);
			one.position.set(...at);
			node.add(one);
		}
		things[record.id] = { at, h, r: k / 2, node: one };
	}
	if (jars.some(({ low }) => low)) node.add(bed.done('bed'));
	return { node, hooks: land.hooks, things };
};
