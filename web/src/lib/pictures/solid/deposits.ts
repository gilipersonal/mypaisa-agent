/** The deposits (MA-503), picked by the owner on 1 Jan 2027: what is put away until a day. A safe, a strongbox, a calendar of
 * coins, a framed certificate with a sheaf of wheat, a strapped passbook, and the two that are cover besides
 * (`deposits-umbrellas.ts`). On each a gold ring closes as its term runs. */
import type { DepositWhat } from '#lib/wealth/what.ts';
import { PI, TAU } from '#lib/world/shapes.ts';
import type { Vec3 } from '#lib/world/types.ts';
import { rounded } from '../bench.ts';
import type { Bench, Corner2 } from '../bench.ts';
import { momentOf, settled, termOf } from '../term.ts';
import type { SolidLook, SolidPicture } from '../types.ts';
import { deposit, KEYHOLE, oblong, padlock, ring, rupee, seal, shapeOf, sheet } from './deposits-marks.ts';
import type { Gilt, Make } from './deposits-marks.ts';
import { LIFE_POLICY, ULIP } from './deposits-umbrellas.ts';

const SIDES = [-1, 1] as const;
/** Still moving: a door or a lid is not quite shut. */
const MOVING = 0.001;

/* ---------- the safe ---------- */

const DOORWAY: readonly Corner2[] = [
	[-0.7, 0.16],
	[-0.7, 1.56],
	[0.7, 1.56],
	[0.7, 0.16]
];
/** What was put in, on its two shelves: where each pile stands, and how many coins high it is. */
const PILES: readonly Vec3[] = [
	[-0.42, 0.17, 4],
	[0, 0.17, 6],
	[0.42, 0.17, 3],
	[-0.22, 0.9, 3],
	[0.26, 0.9, 5]
];

const safe: Make = (p, c, o) => {
	const { plain } = o;
	const [w, h, d] = [1.78, 1.72, 1.36];
	const front = d / 2;
	const open = 1 - settled(momentOf(o));
	const hollow = open > MOVING;
	const skin = { col: c.tone, top: c.tone.clone().lerp(c.lit, 0.32) };
	for (const side of SIDES) {
		if (plain) p.box(0.3, 0.16, d * 0.86, { at: [side * 0.6, 0, 0], col: c.line });
		else for (const end of SIDES) p.drum(0.13, 0.18, 0.17, { at: [side * 0.6, 0, end * 0.42], col: c.line, sides: 8 });
	}

	const body = p.sub([0, 0.15, 0]);
	if (hollow) inside();
	else body.cut(rounded(w, h, 0.16, plain ? 1 : 3), d, { bevel: plain ? 0 : 0.05, ...skin });
	const frame = rounded(1.52, 1.46, 0.1, plain ? 1 : 2);
	const way = hollow ? DOORWAY.map(([x, y]): Corner2 => [x, y - 0.13]) : undefined;
	sheet(body, o, frame, { at: [0, 0.13, front + 0.006], col: c.line }, way);

	/* The door is hung on the left. */
	const door = body.sub([-0.69, 0.19, front + 0.02], -2 * open).sub([0.69, 0, 0]);
	const pale = { at: [0, 0, 0.02], col: c.wash, top: c.white } as const;
	if (plain) door.box(1.38, 1.34, 0.14, pale);
	else door.cut(rounded(1.38, 1.34, 0.08, 2), 0.16, { bevel: 0.03, ...pale });
	for (const y of [0.2, 0.9]) {
		const hinge = { at: [-0.7, y, 0.05], col: c.line } as const;
		if (plain) door.box(0.12, 0.26, 0.12, hinge);
		else door.drum(0.075, 0.075, 0.27, { ...hinge, sides: 8 });
	}
	dial(door.sub([0.02, 0.67, 0.1]), c, o);
	padlock(door, c, o, [0.43, 0.06, 0.16], 0.78);

	/** Hollow while its door is open: a shelf, and what was put in. */
	function inside(): void {
		const walls = new o.s.T.ExtrudeGeometry(shapeOf(o.s.T, rounded(w, h, 0.16, 2), DOORWAY), {
			depth: d,
			bevelEnabled: false
		});
		body
			.add(walls.translate(0, 0, -d / 2), skin)
			.box(1.5, 1.5, 0.1, { at: [0, 0.12, -front + 0.06], col: c.line })
			.box(1.42, 0.06, 1.1, { at: [0, 0.84, 0], col: c.lit });
		const top = c.gold.clone().lerp(c.white, 0.3);
		for (const [x, y, coins] of PILES)
			body.drum(0.18, 0.18, coins * 0.075, { at: [x, y, 0.28], col: c.gold, top, sides: 10 });
	}
};

/** The gold runs round its edge, and the long arm of its wheel points to where it has got to. */
function dial(p: Bench, c: Gilt, o: SolidLook): void {
	const { plain } = o;
	p.disc(0.5, plain ? 0.06 : 0.09, { col: c.deep, sides: plain ? 12 : 24 });
	const track = c.tone.clone().lerp(c.white, 0.34);
	ring(p, c, o, { at: [0, 0, plain ? 0.036 : 0.052], inner: 0.34, outer: 0.47, track });
	const wheel = p.sub([0, 0, 0.09], [0, 0, -TAU * (termOf(o) ?? 0)]);
	for (const i of [0, 1, 2]) {
		const arm = wheel.sub([0, 0, 0], [0, 0, (i * TAU) / 3]);
		if (plain) {
			arm.box(i ? 0.075 : 0.1, i ? 0.24 : 0.33, 0.07, { col: c.white });
			continue;
		}
		const long = i ? 0.24 : 0.34;
		const spoke: Corner2[] = [
			[-0.05, 0],
			[0.05, 0],
			[0.035, long],
			[-0.035, long]
		];
		arm
			.cut(spoke, 0.07, { col: c.white })
			.disc(i ? 0.065 : 0.05, 0.11, { at: [0, i ? 0.24 : 0.33, 0.01], col: c.white, sides: 8 });
	}
	wheel.disc(0.11, 0.13, { col: c.gold, sides: plain ? 6 : 12 });
}

const safeLow: Make = (p, c, o) => {
	const { T } = o.s;
	p.box(1.78, 1.84, 1.3, { col: c.tone, top: c.tone.clone().lerp(c.lit, 0.3) });
	sheet(p, o, oblong(1.4, 1.4), { at: [0, 0.26, 0.66], col: c.wash });
	p.add(new T.CircleGeometry(0.5, 7), { at: [0, 0.96, 0.67], col: c.deep });
	const full = termOf(o);
	if (!full) return;
	const gone = new T.CircleGeometry(0.44, Math.max(1, Math.round(6 * full)), PI / 2 - TAU * full, TAU * full);
	p.add(gone, { at: [0, 0.96, 0.69], col: c.gold });
};

/* ---------- the strongbox ---------- */

const BANDS = [-0.66, 0.66] as const;

/** A barrel lid, two bands, and a round clasp where the two halves meet. */
const chest: Make = (p, c, o) => {
	const { T } = o.s;
	const { plain } = o;
	const [w, h, d] = [1.94, 0.84, 1.24];
	const front = d / 2;
	const open = 1 - settled(momentOf(o));
	const bevel = plain ? 0 : 0.03;
	const staves = plain ? 5 : 10;
	const barrel = (deep: number, high: number): Corner2[] =>
		Array.from({ length: staves + 1 }, (_, i): Corner2 => {
			const a = (PI * i) / staves;
			return [Math.cos(a) * deep, Math.sin(a) * high];
		});

	p.box(w * 0.96, 0.1, d * 0.96, { col: c.line });
	const side: Corner2[] = [
		[-0.9, 0.08],
		[0.9, 0.08],
		[w / 2, h],
		[-w / 2, h]
	];
	p.cut(side, d, { bevel, col: c.deep.clone().lerp(c.tone, 0.3), top: c.tone });
	if (!plain) for (const y of [0.34, 0.6]) p.box(1.86, 0.025, d + 0.01, { at: [0, y, 0], col: c.deep });
	if (open > MOVING) heaped();

	const lid = p.sub([0, h + 0.03, -front], [-1.5 * open, 0, 0]).sub([0, 0, front]);
	lid.sub([0, 0, 0], PI / 2).cut(barrel(front + 0.03, 0.6), w + 0.04, {
		bevel,
		col: c.tone,
		top: c.tone.clone().lerp(c.lit, 0.45)
	});
	p.box(w + 0.05, 0.07, d + 0.05, { at: [0, h - 0.03, 0], col: c.line });
	const iron = { col: c.wash, top: c.white };
	for (const x of BANDS) {
		p.box(0.2, h - 0.1, d + 0.07, { at: [x, 0.06, 0], ...iron });
		lid.sub([x, 0, 0], PI / 2).cut(barrel(front + 0.075, 0.645), 0.2, iron);
	}
	if (!plain) {
		for (const x of SIDES) {
			const handle = new T.TorusGeometry(0.17, 0.04, 5, 9, PI);
			p.add(handle, { at: [x * (w / 2 + 0.03), 0.62, 0], turn: [PI, PI / 2, 0], col: c.wash });
		}
		for (const x of BANDS)
			for (const y of [0.2, 0.52]) p.disc(0.035, 0.03, { at: [x, y, front + 0.05], col: c.line, sides: 6 });
	}
	clasp(p.sub([0, h + 0.02, front + 0.1]), c, o);
	padlock(p, c, o, [0, 0.02, front + 0.16], 0.78);

	/** What is in it, seen while the lid is up. */
	function heaped(): void {
		p.box(w - 0.14, 0.03, d - 0.14, { at: [0, h, 0], col: c.line });
		const top = c.gold.clone().lerp(c.white, 0.3);
		for (const [i, [x, z]] of (
			[
				[-0.55, 0.1],
				[-0.15, -0.16],
				[0.22, 0.14],
				[0.6, -0.05]
			] as const
		).entries())
			p.ball(0.26, { at: [x, h, z], fine: 0, scale: [1.2, 0.8, 1], turn: [i, i, 0], col: c.gold, top });
	}
};
function clasp(p: Bench, c: Gilt, o: SolidLook): void {
	p.disc(0.37, 0.1, { col: c.white, sides: o.plain ? 12 : 24 });
	ring(p, c, o, { at: [0, 0, 0.056], inner: 0.22, outer: 0.34, track: c.tone.clone().lerp(c.white, 0.5) });
	if (o.plain) {
		sheet(p, o, KEYHOLE, { at: [0, 0, 0.058], col: c.line });
		return;
	}
	const slot: Corner2[] = [
		[-0.065, -0.15],
		[0.065, -0.15],
		[0.03, 0.04],
		[-0.03, 0.04]
	];
	p.disc(0.075, 0.03, { at: [0, 0.05, 0.06], col: c.line, sides: 10 }).cut(slot, 0.03, {
		at: [0, 0, 0.06],
		col: c.line
	});
}

const chestLow: Make = (p, c, o) => {
	p.box(1.94, 0.86, 1.2, { col: c.deep, top: c.tone });
	const lid: Corner2[] = [
		[-0.62, 0],
		[0.62, 0],
		[0.34, 0.54],
		[-0.34, 0.54]
	];
	p.sub([0, 0.86, 0], PI / 2).cut(lid, 1.98, { col: c.tone, top: c.tone.clone().lerp(c.lit, 0.45) });
	for (const x of BANDS) sheet(p, o, oblong(0.2, 0.86), { at: [x, 0, 0.625], col: c.wash });
	const known = Boolean(termOf(o));
	p.add(new o.s.T.CircleGeometry(0.34, 6), { at: [0, 0.86, 0.66], col: known ? c.gold : c.white });
};

/* ---------- the calendar of coins ---------- */

/** Twelve places are the whole term, and there is a coin in each that has been paid. */
const PLACES = 12;

const month: Make = (p, c, o) => {
	const { T } = o.s;
	const { plain } = o;
	const [w, h] = [1.86, 1.62];
	const paid = Math.round(PLACES * (termOf(o) ?? 0) * momentOf(o));
	const bright = c.gold.clone().lerp(c.white, 0.34);
	/* Its back leg and its foot. */
	p.sub([-0.08, 0.06, -0.38], [0.24, 0, 0]).box(w - 0.1, h - 0.06, 0.05, { col: c.deep });
	p.box(w + 0.06, 0.09, 0.94, { at: [-0.08, 0, 0], col: c.line });

	const page = p.sub([-0.08, 0.06, 0.36], [-0.2, 0, 0]);
	if (plain) page.box(w, h, 0.06, { col: c.white });
	else page.cut(rounded(w, h, 0.09, 2), 0.07, { col: c.white });
	page.box(w, 0.38, 0.1, { at: [0, h - 0.38, 0.005], col: c.tone, top: c.tone.clone().lerp(c.lit, 0.3) });
	sheet(page, o, oblong(0.8, 0.1), { at: [0, h - 0.25, 0.062], col: c.white });
	if (plain) for (const x of [-0.6, -0.2, 0.2, 0.6]) page.box(0.08, 0.26, 0.16, { at: [x, h - 0.13, 0], col: c.line });
	else
		for (const x of [-0.7, -0.42, -0.14, 0.14, 0.42, 0.7])
			page.add(new T.TorusGeometry(0.11, 0.032, 4, 7), { at: [x, h, 0], turn: [0, PI / 2, 0], col: c.line });

	const place = plain ? oblong(0.36, 0.33) : rounded(0.36, 0.33, 0.05, 1);
	const pale = c.tone.clone().lerp(c.white, 0.72);
	for (let i = 0; i < PLACES; i++) {
		const [x, y] = [-0.64 + (i % 4) * 0.427, 0.99 - Math.floor(i / 4) * 0.39];
		sheet(page, o, place, { at: [x, y - 0.165, 0.04], col: pale });
		if (i < paid) coin(x, y);
	}
	if (plain) pile(0.8, 0.64);
	else {
		stack(0.82, 0.62, 4);
		stack(0.42, 0.74, 2);
	}
	padlock(page, c, o, [-0.64, -0.02, 0.14], 0.72);

	function coin(x: number, y: number): void {
		const gold = { col: c.sun, glow: true };
		if (plain) {
			page.add(new T.CircleGeometry(0.15, 8), { at: [x, y, 0.06], ...gold });
			return;
		}
		page
			.add(new T.CylinderGeometry(0.15, 0.15, 0.06, 9, 1, true).rotateX(PI / 2), { at: [x, y, 0.06], ...gold })
			.add(new T.CircleGeometry(0.15, 9), { at: [x, y, 0.09], ...gold })
			.add(new T.CircleGeometry(0.1, 9), { at: [x, y, 0.096], col: bright });
	}
	/** This month's, by its foot. */
	function stack(x: number, z: number, coins: number): void {
		const dull = c.gold.clone().lerp(c.line, 0.12);
		for (let i = 0; i < coins; i++)
			p.drum(0.23, 0.23, 0.08, {
				at: [x + (i % 2 ? 0.02 : -0.01), i * 0.095, z + (i % 3) * 0.01],
				col: i % 2 ? c.gold : dull,
				top: bright,
				sides: 8
			});
		const face = new T.CircleGeometry(0.14, 10).rotateX(-PI / 2);
		p.add(face, { at: [x, coins * 0.095 - 0.008, z], col: c.gold });
	}
	function pile(x: number, z: number): void {
		const col = c.gold.clone().lerp(c.line, 0.14);
		for (const i of [0, 1, 2])
			p.drum(0.25, 0.25, 0.12, { at: [x + (i === 1 ? -0.035 : 0.01), i * 0.13, z], col, top: bright, sides: 8 });
	}
};

const monthLow: Make = (p, c, o) => {
	const page = p.sub([0, 0, 0.1], [-0.14, 0, 0]);
	const paid = Math.round(6 * (termOf(o) ?? 0));
	page.box(1.86, 1.66, 0.3, { col: c.white });
	sheet(page, o, oblong(1.86, 0.42), { at: [0, 1.24, 0.16], col: c.tone });
	for (let i = 0; i < 6; i++)
		sheet(page, o, oblong(0.4, 0.36), {
			at: [-0.56 + (i % 3) * 0.56, 0.72 - Math.floor(i / 3) * 0.5, 0.16],
			col: i < paid ? c.gold : c.pale
		});
};

/* ---------- the grower's certificate ---------- */

/** Each stalk's ear: how far to its side, how high, and how far forward. */
const STALKS: readonly Vec3[] = [
	[-0.43, 1.34, -0.04],
	[-0.27, 1.58, 0.1],
	[-0.08, 1.74, -0.05],
	[0.11, 1.72, 0.08],
	[0.29, 1.55, -0.04],
	[0.45, 1.32, 0.06]
];
/** How high the sheaf is tied. */
const TIE = 0.62;

/** A sheaf of ripe wheat. */
function wheat(p: Bench, c: Gilt, o: SolidLook, at: Vec3, big: number): void {
	const { T } = o.s;
	const { plain } = o;
	const sheaf = p.sub(at, 0.12, big);
	const ripe = c.gold.clone().lerp(c.white, 0.16);
	const dull = c.gold.clone().lerp(c.line, 0.1);
	const straw = { col: o.s.paint('sand').lerp(c.gold, 0.5), sides: 3 };
	for (const stalk of plain ? STALKS.filter((_, i) => i % 2 === 1 || i === 2) : STALKS) {
		const [x, y, z] = stalk;
		const tied: Vec3 = [x * 0.14, TIE, z * 0.3];
		sheaf.bar([-x * 0.72, 0, z * 1.2], tied, 0.075, straw).bar(tied, [x, y - 0.34, z], 0.05, straw);
		ear(sheaf.sub([x, y - 0.36, z], [0, 0, -x * 0.75]));
	}
	sheaf.drum(0.2, 0.2, 0.15, { at: [0, TIE - 0.08, 0], col: c.tone, top: c.lit, sides: plain ? 6 : 10 });
	if (!plain) for (const side of SIDES) bow(side);

	/** Its grains in pairs up a stalk that leans. */
	function ear(own: Bench): void {
		own.add(new T.OctahedronGeometry(0.1), { at: [0, 0.38, 0], scale: [0.72, 1.6, 0.72], col: c.gold, top: ripe });
		for (let i = 0; i < (plain ? 1 : 3); i++)
			for (const side of SIDES)
				own.add(new T.OctahedronGeometry(0.1), {
					at: [side * 0.07, plain ? 0.14 : 0.04 + i * 0.12, 0],
					turn: [0, 0, -side * 0.5],
					scale: [0.66, plain ? 2 : 1.25, 0.8],
					col: i % 2 ? c.gold : dull,
					top: ripe
				});
	}
	function bow(side: -1 | 1): void {
		const loop: Corner2[] = [
			[0, 0],
			[side * 0.3, 0.14],
			[side * 0.3, -0.12]
		];
		const end: Corner2[] = [
			[0, 0],
			[side * 0.18, -0.34],
			[side * 0.3, -0.26]
		];
		sheet(sheaf, o, loop, { at: [0, TIE, 0.21], col: c.tone });
		sheet(sheaf, o, end, { at: [0, TIE, 0.205], col: c.deep });
	}
}

/** A framed sheet with the sign of the rupee, and the sheaf tied before it. */
const framed: Make = (p, c, o) => {
	const { plain } = o;
	const [w, h, x] = [1.72, 1.42, 0.4];
	p.box(1.5, 0.1, 0.5, { at: [x, 0, 0], col: c.line });
	p.bar([x, 0, -0.52], [x, 1, -0.16], 0.1, { col: c.deep, sides: plain ? 3 : 5 });

	const frame = p.sub([x, 0.1, 0.02], [-0.13, 0, 0]);
	const wood = { col: c.tone, top: c.tone.clone().lerp(c.lit, 0.3) };
	if (plain) frame.box(w, h, 0.1, wood);
	else {
		frame.cut(rounded(w, h, 0.05, 1), 0.13, { bevel: 0.035, ...wood });
		frame.box(w - 0.24, h - 0.24, 0.15, { at: [0, 0.12, 0], col: c.gold });
	}
	sheet(frame, o, oblong(w - 0.3, h - 0.3), { at: [0, 0.15, plain ? 0.056 : 0.08], col: c.white });
	rupee(frame, o, { at: [0.14, 0.78, 0.09], big: 0.54, deep: 0.05, col: c.tone });
	if (!plain) {
		sheet(frame, o, oblong(0.3, 0.045), { at: [-0.02, 0.3, 0.084], col: c.lit });
		sheet(frame, o, oblong(0.5, 0.045), { at: [-0.02, 0.2, 0.084], col: c.lit });
	}
	seal(frame, c, o, [0.62, 0.3, 0.12], 0.66);
	wheat(p, c, o, [-0.76, 0, 0.3], 1.1);
	padlock(p, c, o, [0.2, 0, 0.5], 0.62);
};

const framedLow: Make = (p, c, o) => {
	p.box(1.72, 1.5, 0.14, { at: [0.26, 0, 0], col: c.tone });
	sheet(p, o, oblong(1.4, 1.1), { at: [0.26, 0.24, 0.08], col: c.white });
	for (const y of [1.14, 0.92]) sheet(p, o, oblong(0.6, 0.11), { at: [0.42, y, 0.09], col: c.tone });
	const leg: Corner2[] = [
		[0.14, 0.78],
		[0.34, 0.78],
		[0.62, 0.42],
		[0.42, 0.42]
	];
	sheet(p, o, leg, { at: [0, 0, 0.09], col: c.tone });
	const straw = c.gold.clone().lerp(c.line, 0.1);
	for (const [x, y] of [
		[-0.3, 1.5],
		[0, 1.86],
		[0.3, 1.5]
	] as const) {
		const stalk: Corner2[] = [
			[-x * 0.8 - 0.05, 0],
			[-x * 0.8 + 0.05, 0],
			[x + 0.03, y - 0.5],
			[x - 0.03, y - 0.5]
		];
		sheet(p, o, stalk, { at: [-0.62, 0, 0.36], col: straw });
		const grain = new o.s.T.OctahedronGeometry(0.16);
		p.add(grain, { at: [x - 0.62, y - 0.28, 0.36], scale: [0.8, 2, 0.8], col: c.gold });
	}
	p.box(0.34, 0.14, 0.2, { at: [-0.62, 0.6, 0.36], col: c.deep });
};

/* ---------- the passbook ---------- */

/** Thick with years, strapped and locked: a violet spine and violet corners on pale boards, so that it stands out from a
 * violet wall. */
const book: Make = (p, c, o) => {
	const { plain } = o;
	const [w, h, d] = [1.36, 1.84, 0.52];
	const front = d / 2 + 0.012;
	const own = p.sub([0.04, 0, 0], 0.26);
	own.box(w - 0.1, h - 0.14, d - 0.12, { at: [0, 0.07, 0], col: c.white });
	for (const side of SIDES) {
		const board = { at: [0, 0, side * (d / 2 - 0.03)], col: c.wash } as const;
		if (plain) own.box(w, h, 0.07, board);
		else own.cut(rounded(w, h, 0.09, 2), 0.08, { bevel: 0.015, ...board });
	}
	own.box(0.11, h, d + 0.02, { at: [-w / 2 + 0.01, 0, 0], col: c.deep, top: c.tone });
	for (const y of [0.24, 1, 1.52]) own.box(0.13, 0.07, d + 0.03, { at: [-w / 2 + 0.01, y, 0], col: c.gold });
	if (!plain)
		/* The edges of its pages, at its side and on top. */
		for (let i = 0; i < 6; i++) {
			const z = -0.16 + i * 0.064;
			own.box(0.012, h - 0.18, 0.016, { at: [w / 2 - 0.045, 0.09, z], col: c.lit });
			own.box(w - 0.16, 0.012, 0.016, { at: [0, h - 0.075, z], col: c.lit });
		}

	const [edge, much] = [w / 2 - 0.02, w / 2 - 0.4];
	const corners: Corner2[][] = [
		[
			[edge, 0.02],
			[edge, 0.4],
			[much, 0.02]
		],
		[
			[edge, h - 0.02],
			[much, h - 0.02],
			[edge, h - 0.4]
		]
	];
	for (const corner of corners) sheet(own, o, corner, { at: [0, 0, front + 0.008], col: c.tone });
	sheet(own, o, oblong(0.26, h), { at: [-w / 2 + 0.13, 0, front + 0.008], col: c.tone });
	rupee(own, o, { at: [0.09, 1.25, front], big: 0.56, deep: 0.06, col: c.tone });
	own.box(0.03, h, 0.03, { at: [-w / 2 + 0.275, 0, front], col: c.gold });
	own.box(w + 0.05, 0.19, d + 0.07, { at: [0, 0.38, 0], col: c.line });
	strapLock(own.sub([0.24, 0.44, front + 0.12], 0, 0.92), c, o);
};
/** The lock on its strap, with the ring on its face. Its hoop stands open once the record can be reached. */
function strapLock(p: Bench, c: Gilt, o: SolidLook): void {
	const { plain } = o;
	const open = o.lock === false;
	const hoop = new o.s.T.TorusGeometry(0.19, 0.055, plain ? 3 : 6, plain ? 5 : 10, PI);
	p.sub([-0.19, open ? 0.34 : 0.25, 0], open ? 1.1 : 0).add(hoop, { at: [0.19, 0, 0], col: c.line });
	p.disc(0.36, 0.15, { col: c.deep, sides: plain ? 12 : 22 });
	ring(p, c, o, { at: [0, 0, 0.08], inner: 0.21, outer: 0.33, track: c.tone.clone().lerp(c.white, 0.5) });
	if (plain) {
		sheet(p, o, KEYHOLE, { at: [0, 0, 0.082], col: c.white });
		return;
	}
	const slot: Corner2[] = [
		[-0.06, -0.14],
		[0.06, -0.14],
		[0.03, 0.04],
		[-0.03, 0.04]
	];
	p.disc(0.07, 0.03, { at: [0, 0.05, 0.085], col: c.white, sides: 10 }).cut(slot, 0.03, {
		at: [0, 0, 0.085],
		col: c.white
	});
}

const bookLow: Make = (p, c, o) => {
	const own = p.sub([0, 0, 0], 0.26);
	own.box(1.28, 1.74, 0.34, { at: [0.04, 0.04, 0], col: c.white });
	own.box(1.36, 1.84, 0.12, { at: [0, 0, 0.2], col: c.wash });
	own.box(0.3, 1.84, 0.54, { at: [-0.55, 0, 0], col: c.tone });
	for (const y of [1.4, 1.14]) sheet(own, o, oblong(0.62, 0.13), { at: [0.13, y, 0.27], col: c.tone });
	const face = termOf(o) === null ? c.wash : c.gold;
	own.add(new o.s.T.CircleGeometry(0.34, 6), { at: [0.2, 0.5, 0.28], col: face });
};

/* ---------- what each is ---------- */

export const DEPOSITS: Record<Exclude<DepositWhat, 'rent_deposit'>, SolidPicture> = {
	fixed_deposit: deposit(safe, safeLow, [0, 1.84, 0], settled),
	fixed_saver: deposit(chest, chestLow, [0, 1.42, 0], settled),
	mis: deposit(month, monthLow, [-0.08, 1.64, 0.02], settled),
	kvp: deposit(framed, framedLow, [0.5, 1.5, -0.1]),
	ppf: deposit(book, bookLow, [0.1, 1.84, 0]),
	life_policy: LIFE_POLICY,
	ulip: ULIP
};
