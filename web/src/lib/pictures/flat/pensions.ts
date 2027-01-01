/** The pensions drawn flat (MA-503): the solid ones' own corners seen from one side, and small a few bold shapes each, the
 * gate left out: a rocking chair from the side, a hammock between two palms, a jhoola. */
import type { PensionWhat } from '#lib/wealth/what.ts';
import { TAU } from '#lib/world/shapes.ts';
import type { Corner } from '#lib/world/shapes.ts';
import type { Vec3 } from '#lib/world/types.ts';
import { arc, rounded } from '../bench.ts';
import type { Corner2 } from '../bench.ts';
import type { PicPen } from '../pen.ts';
import {
	ageLines,
	crown,
	foils,
	frond,
	frondsOf,
	GATE,
	GATE_TOP,
	HANG,
	hung,
	lawn,
	PALMS,
	rayEnd,
	RAYS,
	ROCKER,
	ROCKER_ARM,
	ROCKER_LEG,
	ROCKER_POST,
	runner,
	slope,
	steps,
	SWING,
	SWING_POST,
	trunk
} from '../pension-shapes.ts';
import type { Gated, Palm } from '../pension-shapes.ts';
import type { Flat, Look } from '../types.ts';
import { dyesOf, Eye, shaded } from './pension-eye.ts';
import type { Dyes } from './pension-eye.ts';

type PensionLook = Look & Gated;
const STILL: Vec3 = [0, 0, 0];

/** Large, what the eye sees; small, the few shapes. */
const picture =
	(large: (eye: Eye, o: PensionLook) => void, small: (f: PicPen, dyes: Dyes) => void): Flat =>
	(f, o: PensionLook) => {
		const dyes = dyesOf(f);
		if (f.small) {
			small(f, dyes);
			return;
		}
		const eye = new Eye(dyes);
		large(eye, o);
		eye.layOn(f);
	};

/* ---------- the garden's front ---------- */

function front(eye: Eye, o: PensionLook): void {
	const { dyes } = eye;
	const z = 0.96;
	const { w, r, y } = GATE;
	const half = w / 2;
	const rail: Corner[] = [
		[-0.98, 0.14, z - 0.03],
		[0.1, 0.14, z - 0.03]
	];
	eye.rod(dyes.white, rail, 0.04);
	for (let i = 0; i < 7; i++) {
		const x = -0.98 + (1.08 * i) / 6;
		const picket: Corner2[] = [
			[x - 0.05, 0],
			[x + 0.05, 0],
			[x + 0.05, 0.23],
			[x, 0.28],
			[x - 0.05, 0.23]
		];
		eye.slab(picket, z - 0.02, z + 0.02, dyes.white);
	}

	const gate = eye.sub([0.62, 0, z], STILL, 0.84);
	for (const x of [-half - 0.08, half + 0.08]) post(gate, x);
	const leaf = gate.sub([-half, 0.05, 0], [0, o.lock === false ? -1.2 : 0, 0]).sub([half, 0, 0], STILL);
	for (const ray of RAYS) {
		const at = (far: number): Corner => [Math.cos(ray) * far, y + Math.sin(ray) * far, 0];
		leaf.rod(dyes.glow, [at(0.26), at(rayEnd(ray))], 0.05);
	}
	const arch = GATE_TOP.map(([ax, ay]): Corner => [ax, ay, 0]);
	leaf.rod(dyes.tone, [[half - 0.035, 0.03, 0], ...arch, [0.035 - half, 0.03, 0]], 0.062);
	leaf.box([-half + 0.02, half - 0.02], [y - 0.1, y], [-0.035, 0.035], dyes.tone);
	leaf.flat(
		dyes.glow,
		arc(0, y, r, 0, Math.PI, 12).map(([ax, ay]): Corner => [ax, ay, 0.05])
	);
	for (const { line } of ageLines(o.age))
		leaf.rod(
			dyes.line,
			line.map(([ax, ay]): Corner => [ax, ay, 0.055]),
			0.036
		);
}
function post(gate: Eye, x: number): void {
	const { tone, white } = gate.dyes;
	const r = 0.092;
	const tip: Corner = [x, 0.97, 0];
	gate.box([x - 0.065, x + 0.065], [0, 0.84], [-0.065, 0.065], white);
	gate.side(tone, [[x - r, 0.84, -r], [x - r, 0.84, r], tip]);
	gate.side(tone, [[x - r, 0.84, r], [x + r, 0.84, r], tip]);
}

/* ---------- the rocking chair ---------- */

function porch(eye: Eye, o: PensionLook): void {
	const { dyes } = eye;
	eye.box([-1.08, 1.08], [0, 0.1], [-0.87, 0.75], dyes.cream);
	const board = (colour: `#${string}`, z: number): Eye =>
		eye.flat(colour, [
			[-1.05, 0.13, z],
			[1.05, 0.13, z],
			[1.05, 0.13, z + 0.24],
			[-1.05, 0.13, z + 0.24]
		]);
	for (let i = 0; i < 6; i++) board(i % 2 ? dyes.sand : dyes.wood, -0.84 + 0.26 * i);
	/* The chair's shadow. */
	eye.flat(shaded(dyes, dyes.wood, 0.26), [
		[-0.75, 0.135, 0.3],
		[0.3, 0.135, 0.42],
		[0.75, 0.135, -0.3],
		[-0.2, 0.135, -0.62]
	]);
	chair(eye.sub([ROCKER.x, 0.13, ROCKER.z], [0, ROCKER.turn, 0], ROCKER.k));
	front(eye, o);
}
function chair(eye: Eye): void {
	const { dyes } = eye;
	const { w, seat } = ROCKER;
	const top = seat + 0.18;
	chairSide(eye, w, { frame: dyes.bark, curve: dyes.bark, arm: dyes.bark });

	/* Its back: a point up it from 0 to 1, `lift` in front of its slats. */
	const at = (up: number, x: number, lift = 0): Corner => {
		const [z, y] = slope(up);
		return [x, y + 0.03, z + lift];
	};
	const band = (from: number, to: number, x: number, colour: `#${string}`, lift: number): Eye =>
		eye.face(colour, [at(from, -x, lift), at(from, x, lift), at(to, x, lift), at(to, -x, lift)]);
	for (const x of [-0.3, -0.1, 0.1, 0.3]) eye.rod(dyes.wood, [at(0, x), at(0.95, x)], 0.06);
	band(0.9, 1.1, w + 0.06, dyes.wood, 0);
	band(0.02, 1.1, w * 0.72, dyes.tone, 0.07);
	band(0.24, 0.34, w * 0.72, dyes.cream, 0.075);
	band(0.66, 0.76, w * 0.72, dyes.cream, 0.075);

	eye.box([-w, w], [seat - 0.08, seat], [-0.46, 0.42], dyes.wood);
	const cushion = rounded(w * 2 - 0.08, 0.18, 0.07, 3).map(([x, y]): Corner2 => [x, y + seat]);
	eye.slab(cushion, -0.42, 0.42, dyes.lit, dyes.tone);
	eye.face(dyes.lit, [
		[-w + 0.09, top, 0.4],
		[w - 0.09, top, 0.4],
		[w - 0.09, top, -0.4],
		[-w + 0.09, top, -0.4]
	]);
	eye.sub([0.05, top, -0.26], [-0.42, 0, 0.16]).slab(rounded(0.42, 0.36, 0.08, 3), -0.06, 0.06, dyes.gold);
	chairSide(eye, -w, { frame: dyes.wood, curve: dyes.curve, arm: dyes.sand });
}
function chairSide(eye: Eye, x: number, colours: Record<'frame' | 'curve' | 'arm', `#${string}`>): void {
	const line = (colour: `#${string}`, points: readonly Corner2[], wide: number, lift = 0): Eye =>
		eye.rod(
			colour,
			points.map(([z, y]): Corner => [x, y + lift, z]),
			wide
		);
	line(colours.curve, runner(8), 0.1, 0.05);
	line(colours.frame, ROCKER_LEG, 0.085);
	line(colours.frame, ROCKER_POST, 0.09);
	line(colours.arm, ROCKER_ARM, 0.1, 0.03);
}
/** From the side, as a rocking chair is known. */
function smallChair(f: PicPen, dyes: Dyes): void {
	f.line(dyes.bark, 'M-46 -13Q-4 7 40 -13', 8);
	f.line(dyes.wood, 'M-22 -6L-27 -48L-41 -95M20 -7L22 -58', 8);
	f.line(dyes.tone, 'M-20 -50L-32 -90', 15);
	f.line(dyes.cream, 'M-29 -64L-20 -67M-34 -80L-25 -83', 5);
	f.rect(dyes.tone, -29, -45, 56, 13, 6);
	f.rect(dyes.lit, -29, -45, 56, 6, 3);
	f.line(dyes.wood, 'M-28 -62L28 -62', 8);
}

/* ---------- the hammock ---------- */

function hammock(eye: Eye, o: PensionLook): void {
	const { dyes } = eye;
	const patch = lawn(1.22, 1, 0.14, 1);
	const ground = (y: number): Corner[] => patch.map(([x, z]) => [x, y, z]);
	const edge = shaded(dyes, dyes.sand, 0.3);
	eye.flat(edge, ground(0)).flat(edge, ground(0.025)).flat(dyes.sand, ground(0.05));
	for (const own of PALMS)
		steps(trunk(own, 4)).forEach((piece, i) => eye.rod(i % 2 ? dyes.wood : dyes.bark, piece, 0.17 - i * 0.02));
	for (const end of [1, 0])
		for (const v of [0, 1]) eye.rod(dyes.wood, [[(end * 2 - 1) * HANG.post, HANG.tie, HANG.z], hung(end, v)], 0.03);
	for (let i = 0; i < 5; i++) {
		const along = (v: number): Corner[] => Array.from({ length: 11 }, (_, j) => hung(j / 10, v));
		const colour = i % 2 ? dyes.cream : dyes.tone;
		eye.flat(i < 2 ? shaded(dyes, colour, 0.16) : colour, [...along((i + 1) / 5), ...along(i / 5).reverse()]);
		/* The cushion lies on the far stripes, and the near ones hang before it. */
		if (i === 2)
			eye
				.sub([-0.42, 0.8, HANG.z - 0.03], [-0.2, 0.1, -0.55])
				.slab(rounded(0.34, 0.15, 0.06, 2), -0.19, 0.19, dyes.gold);
	}
	for (const own of PALMS) leaves(eye, own);
	lantern(eye.sub([-0.66, 0.04, 0.44], STILL, 1.1));
	front(eye, o);
}
/** A palm's leaves, the farthest first, and its two nuts. */
function leaves(eye: Eye, own: Palm): void {
	const { tone, lit, bark } = eye.dyes;
	const head = crown(own);
	const [x, y, z] = head;
	for (const { angle, long, dark } of frondsOf(own, 7).sort((a, b) => Math.cos(a.angle) - Math.cos(b.angle))) {
		const ribs = frond(head, angle, long, 4);
		const [left, rib, right] = [ribs.map(([a]) => a), ribs.map(([, b]) => b), ribs.map(([, , c]) => c)];
		const colour = dark ? tone : lit;
		eye.face(colour, [...left, ...[...rib].reverse()]).face(colour, [...rib, ...right.reverse()]);
	}
	for (const side of [-0.08, 0.08]) eye.ball(bark, [x + side, y - 0.06, z + 0.1], 0.075);
}
function lantern(eye: Eye): void {
	const { line, glow } = eye.dyes;
	eye.turned(line, [
		[0.1, 0],
		[0.1, 0.03]
	]);
	eye.turned(glow, [
		[0.075, 0.03],
		[0.085, 0.22]
	]);
	eye.turned(line, [
		[0.115, 0.22],
		[0.02, 0.32]
	]);
}
/** A palm's leaves, small: how far out, how far down, how high they bow, and whether they are in the light. */
const LEAVES: readonly (readonly [number, number, number, 'tone' | 'lit'])[] = [
	[-20, 11, 17, 'tone'],
	[20, 11, 17, 'tone'],
	[-11, 20, 7, 'lit'],
	[11, 20, 7, 'lit'],
	[-13, -11, 9, 'tone'],
	[13, -11, 9, 'tone']
];
function smallHammock(f: PicPen, dyes: Dyes): void {
	f.line(dyes.wood, 'M-28 -3Q-24 -36 -29 -66', 8);
	f.line(dyes.wood, 'M28 -3Q24 -42 29 -76', 8);
	f.path(dyes.tone, 'M-27 -50Q0 -28 27 -50Q20 -9 0 -9Q-20 -9 -27 -50Z');
	f.line(dyes.pale, 'M-23 -39Q0 -16 23 -39', 5);
	for (const [x, y] of [
		[-29, -68],
		[29, -79]
	] as const)
		for (const [out, down, bow, colour] of LEAVES) {
			const at = (dx: number, dy: number): string => `${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}`;
			const over = `Q${at(out * 0.6, -bow)} ${at(out, down)}`;
			const under = `Q${at(out * 0.5, 15 - bow)} ${at(0, 5)}`;
			f.path(dyes[colour], `M${at(0, 0)}${over}${under}Z`);
		}
}

/* ---------- the jhoola ---------- */

function jhoola(eye: Eye, o: PensionLook): void {
	const { dyes } = eye;
	const { w, top, z } = SWING;
	const rug = (colour: `#${string}`, [x0, x1]: Corner2, [z0, z1]: Corner2, y: number): Eye =>
		eye.flat(colour, [
			[x0, y, z1],
			[x1, y, z1],
			[x1, y, z0],
			[x0, y, z0]
		]);
	const turned = SWING_POST.map(([r, y]): Corner2 => [r, y + 0.07]);
	const standing = (x: number): Eye =>
		eye.box([x - 0.13, x + 0.13], [0.07, 0.22], [z - 0.15, z + 0.15], dyes.deep).turned(dyes.tone, turned, x, z);
	eye.box([-1.18, 1.18], [0, 0.07], [-0.77, 1.09], dyes.wash);
	rug(dyes.pale, [-0.85, 0.85], [-0.61, 0.45], 0.08);
	/* The seat's shadow. */
	rug(shaded(dyes, dyes.pale, 0.22), [-0.5, 0.85], [-0.5, 0.3], 0.085);
	standing(w);
	eye.slab(foils(6), z - 0.04, z + 0.04, dyes.cream);
	eye.box([-1.17, 1.17], [top - 0.01, top + 0.16], [z - 0.12, z + 0.12], dyes.tone);
	swingSeat(eye.sub([0, 0, z], STILL));
	standing(-w);
	const finial: Corner2[] = [
		[0.1, top + 0.15],
		[0.05, top + 0.24],
		[0.085, top + 0.3],
		[0.03, top + 0.38],
		[0.005, top + 0.48]
	];
	for (const x of [-w, w]) eye.turned(dyes.gold, finial, x, z);
	front(eye, o);
}
/** The seat from back to front: the far chains, its back, the seat, the right bolster, the cushions, and the rest. */
function swingSeat(eye: Eye): void {
	const { dyes } = eye;
	const { top, y, e, d } = SWING;
	const back = -d + 0.03;
	const chains = (at: number): void => {
		for (const x of [0.05 - e, e - 0.05])
			eye.rod(
				dyes.gold,
				[
					[x, y + 0.05, at],
					[x, top, at * 0.3]
				],
				0.045
			);
	};
	const bolster = (x: number): void => {
		const at = y + 0.42;
		eye.rod(
			dyes.tone,
			[
				[x, at, -0.14],
				[x, at, 0.18]
			],
			0.33
		);
		const end = arc(x, at, 0.09, 0, TAU, 12).slice(1);
		eye.flat(
			dyes.gold,
			end.map(([ex, ey]): Corner => [ex, ey, d - 0.04])
		);
	};
	const cushion = (x: number, colour: `#${string}`): Eye =>
		eye.sub([x, y + 0.25, -0.12], [-0.25, 0, 0]).slab(rounded(0.4, 0.38, 0.08, 2), -0.06, 0.06, colour);

	chains(-d + 0.05);
	for (let i = 0; i < 7; i++) {
		const x = -0.63 + i * 0.21;
		eye.rod(
			dyes.wood,
			[
				[x, y + 0.1, back],
				[x, y + 0.62, back]
			],
			0.05
		);
	}
	const rail: Corner[] = [
		[0.05 - e, y + 0.6, back],
		[-0.4, y + 0.7, back],
		[0, y + 0.75, back],
		[0.4, y + 0.7, back],
		[e - 0.05, y + 0.6, back]
	];
	eye.rod(dyes.wood, rail, 0.08);
	eye.box([-e, e], [y, y + 0.09], [-d, d], dyes.wood);
	eye.box([0.04 - e, e - 0.04], [y + 0.09, y + 0.25], [back, d - 0.02], dyes.wash);
	bolster(e - 0.24);
	cushion(0.2, dyes.lit);
	cushion(-0.2, dyes.gold);
	bolster(0.24 - e);
	chains(d - 0.05);
}
function smallJhoola(f: PicPen, dyes: Dyes): void {
	f.rect(dyes.tone, -46, -84, 10, 82, 2);
	f.rect(dyes.tone, 36, -84, 10, 82, 2);
	f.rect(dyes.tone, -51, -88, 102, 11, 3);
	f.path(dyes.gold, 'M-48 -88L-41 -101L-34 -88Z');
	f.path(dyes.gold, 'M34 -88L41 -101L48 -88Z');
	f.line(dyes.gold, 'M-28 -76L-28 -22', 5);
	f.line(dyes.gold, 'M28 -76L28 -22', 5);
	f.rect(dyes.wood, -31, -58, 62, 8, 4);
	f.rect(dyes.gold, -22, -50, 22, 22, 5);
	f.rect(dyes.lit, 2, -50, 22, 22, 5);
	f.rect(dyes.tone, -34, -30, 68, 12, 5);
	f.rect(dyes.wood, -36, -19, 72, 7, 3);
}

export const PENSIONS: Record<PensionWhat, Flat> = {
	workplace_pension: picture(porch, smallChair),
	sipp: picture(hammock, smallHammock),
	nps: picture(jhoola, smallJhoola)
};
