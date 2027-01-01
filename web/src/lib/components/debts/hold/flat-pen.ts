/** What the drawn island is drawn with (MA-505): its colours, which are the 3D one's, and a few shapes put down through the
 * engine's own camera, so that a height is as true here as in 3D. */
import { PicPen } from '#lib/pictures/pen.ts';
import type { PicTone } from '#lib/pictures/types.ts';
import type { Shape } from '#lib/world/flat/pen.ts';
import { liftOf } from '../../through/size.ts';
import type { Pose, Put, Vec3 } from '../../through/types.ts';
import type { HoldPart } from './parts.ts';

export type Seen = ReturnType<Put>;

/** One frame: what it is drawn from, and where a point of the world lies on the page. `on` lifts it with the island;
 * `round` is a point of the ground, turned as the ground is. */
export interface Frame {
	pose: Pose;
	put: Put;
	/** How far the ground is turned, in radians, and how high the island rides. */
	turn: number;
	up: number;
	on: (at: Vec3) => Seen;
	round: (angle: number, r: number, y: number) => Seen;
}
export function frameOf(pose: Pose, put: Put, step: number): Frame {
	const up = liftOf(pose.free);
	const on = ([x, y, z]: Vec3): Seen => put([x, y + up, z]);
	const turn = -pose.pos * step + pose.spin;
	return { pose, put, turn, up, on, round: (a, r, y) => on([Math.sin(a) * r, y, Math.cos(a) * r]) };
}

export function paintsOf(tone: PicTone, night: boolean) {
	const p = new PicPen({ tone, night, small: false });
	const rock = tone === 'navy' ? 'c2' : 'tone';
	return {
		pen: p,
		owed: [p.mix('ink', rock, 0.3), p.mix('ink', rock, 0.12), p.mix(p.mix('white', 'ink', 0.95), rock, 0.24)] as const,
		own: [p.mix('gold', 'leaf', 0.74), p.mix('ink', 'leaf', 0.88), p.mix('gold', 'leaf', 0.88)] as const,
		turf: p.mix('leaf-pale', 'leaf-lit', night ? 0.7 : 0.55),
		lip: p.mix('leaf-lit', 'leaf', 0.5),
		plot: p.mix('leaf-pale', 'leaf-lit', 0.8),
		path: p.mix(p.mix('tone-wash', 'sand', 0.34), 'tone-pale', 0.2),
		seam: p.mix('sand', 'leaf', 0.4),
		line: p.mix('white', 'gold', 0.72),
		off: p.mix('gold', 'leaf', 0.86),
		offTop: p.mix('white', 'leaf', 0.56),
		interest: p.mix('ink', 'gold', 0.88),
		interestTop: p.mix('white', 'gold', 0.52),
		whole: p.c('tone-lit'),
		wholeTop: p.c('tone-wash'),
		over: p.c('leaf-deep'),
		iron: p.mix('white', 'ink', night ? 0.46 : 0.97),
		coil: p.mix('stone', 'ink', night ? 0.7 : 0.88),
		stone: p.mix('ink', 'white', 0.78),
		glass: p.mix('white', 'stone', night ? 0.35 : 0.5),
		ink: p.c('ink'),
		gold: p.c('gold'),
		flag: p.c('tone'),
		wall: p.c('cream'),
		leaf: p.c('leaf'),
		leafDeep: p.mix('leaf', 'leaf-dark', 0.35),
		leafLit: p.c('leaf-lit')
	};
}
export type Paints = ReturnType<typeof paintsOf>;

/** A colour in more or less light, -1 to 1. */
export const shaded = ({ pen }: Paints, colour: `#${string}`, light: number): string =>
	pen.mix(colour, light > 0 ? 'white' : 'ink', Math.abs(light));

const near = (n: number): string => String(Math.round(n * 10) / 10);
export const lineOf = (points: readonly Seen[]): string =>
	points.map(({ x, y }, i) => `${i ? 'L' : 'M'}${near(x)} ${near(y)}`).join('');
export const faceOf = (points: readonly Seen[]): string => `${lineOf(points)}Z`;

/** A point of a shape's own, so that one look at it says which part it is. */
const partAt = (part: HoldPart | undefined): Shape['at'] => (part ? { 'data-part': part } : {});
export const filled = (fill: string, d: string, part?: HoldPart, more: Shape['at'] = {}): Shape => ({
	tag: 'path',
	at: { d, fill, ...partAt(part), ...more },
	kids: []
});
export const stroked = (stroke: string, d: string, wide: number, part?: HoldPart, more: Shape['at'] = {}): Shape => ({
	tag: 'path',
	at: {
		d,
		fill: 'none',
		stroke,
		'stroke-width': Math.round(wide * 100) / 100,
		'stroke-linecap': 'round',
		'stroke-linejoin': 'round',
		...partAt(part),
		...more
	},
	kids: []
});
export const oval = (
	fill: string,
	x: number,
	y: number,
	rx: number,
	ry: number,
	part?: HoldPart,
	more: Shape['at'] = {}
): Shape => ({ tag: 'ellipse', at: { cx: x, cy: y, rx, ry, fill, ...partAt(part), ...more }, kids: [] });
export const group = (kids: Shape[], at: Shape['at'], part?: HoldPart): Shape => ({
	tag: 'g',
	at: { ...at, ...partAt(part) },
	kids
});
/** A drawing in units of its own, set down with its foot at a point, one unit of it `k` px. */
export const placed = (kids: Shape[], { x, y }: { x: number; y: number }, k: number, part?: HoldPart): Shape =>
	group(kids, { transform: `translate(${near(x)} ${near(y)}) scale(${k.toFixed(4)})` }, part);
