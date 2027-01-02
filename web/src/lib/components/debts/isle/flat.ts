/** The things on their islands drawn flat (MA-496, MA-503): what is seen where there is no 3D, and for the moment before it
 * is here. An island is a list of shapes on one plane, from the back to the front. The rock, the turf and what grows on it
 * are painted by `isle.css`, from the tokens; the thing and the card's raft are `pictures/flat/`'s, which bring their own
 * colours by day and by night. 0, 0 is the middle of the turf, which is 208 wide; y goes down. */
import { card } from '#lib/pictures/flat/debts-card.ts';
import { look as seen } from '#lib/pictures/flat/debts-eye.ts';
import { FLATS } from '#lib/pictures/flat/pictures.ts';
import { PicPen } from '#lib/pictures/pen.ts';
import type { Colour } from '#lib/pictures/pen.ts';
import { pictured, plotOf, PLOTS, RAFT } from '#lib/world/debt-plots.ts';
import type { Plot } from '#lib/world/debt-plots.ts';
import { shadeOf } from '#lib/world/debt-shades.ts';
import type { Shape } from '#lib/world/flat/pen.ts';
import { DAY, NIGHT, stepped } from '#lib/world/paint.ts';
import type { PaintStep, Vec3 } from '#lib/world/types.ts';
import type { DebtLook } from '../parts.ts';
import { hookOf } from './lens.ts';
import { nameOf } from './name.ts';

/** A tone from its darkest to white, and the ring the chain hangs from. */
type FlatPaint = 'deep' | 'base' | 'lit' | 'pale' | 'white' | 'ring';

/** The ring its chain hangs from is this far under the turf. */
const RING = 80;

/** The square a flat island is seen in: `[x, y, side]` in its own units. `tight` fills the square, for one that stands
 * still; else it stands where the 3D one stands, its ring in the same place. */
export function flatSquare(tight: boolean): readonly [number, number, number] {
	const side = tight ? 226 / 0.97 : 208 / 0.82;
	const down = tight ? 0.985 : hookOf({ what: 'mortgage' }).y;
	return [-side / 2, RING - down * side, side];
}

/** A path or a transform with numbers in it, each to two places. */
const d = (words: TemplateStringsArray, ...numbers: number[]): string =>
	words.reduce((said, word, i) => said + String(Number((numbers[i - 1] ?? 0).toFixed(2))) + word);

/* ---------- the land ---------- */

/** Puts shapes down one after the other, and knows how to draw what more than one island has. */
function penOf(shapes: Shape[]) {
	let at = '';
	const put = (kind: 'f' | 'l', paint: FlatPaint, path: string, more: Shape['at'] = {}): void => {
		const shape = { class: `${kind}-${paint}`, d: path, ...more, ...(at && { transform: at }) };
		shapes.push({ tag: 'path', at: shape, kids: [] });
	};
	const pen = {
		fill(paint: FlatPaint, path: string): void {
			put('f', paint, path);
		},
		line(paint: FlatPaint, path: string, thick: number, dash?: string): void {
			put('l', paint, path, { 'stroke-width': thick, ...(dash && { 'stroke-dasharray': dash }) });
		},
		within(transform: string, go: () => void): void {
			at = transform;
			go();
			at = '';
		},
		tree(x: number, y: number, size: number): void {
			pen.within(d`translate(${x} ${y}) scale(${size})`, () => {
				pen.fill('deep', 'M-3 0 L-2 -20 L-9 -28 L-7 -30 L-1 -24 L0 -34 L3 -34 L2.5 -23 L9 -29 L10.5 -27 L3 -18 L4 0Z');
				pen.fill(
					'base',
					'M-24 -34 q-8 -12 4 -18 q0 -14 15 -14 q10 -9 20 0 q15 2 12 16 q9 10 -2 17 q-8 7 -19 2 q-9 7 -18 1 q-9 2 -12 -4Z'
				);
				pen.fill('lit', 'M-19 -40 q-4 -9 5 -12 q1 -10 12 -9 q7 -5 13 0 q-9 2 -9 8 q-9 0 -9 8 q-7 -1 -12 5Z');
			});
		},
		bush(x: number, y: number, w: number): void {
			pen.fill(
				'base',
				d`M${x - w} ${y}q-1 ${-0.7 * w} ${0.6 * w} ${-0.7 * w}q${0.3 * w} ${-0.5 * w} ${0.8 * w} ${-0.1 * w}q${0.7 * w} 0 ${0.6 * w} ${0.8 * w}Z`
			);
			pen.fill(
				'lit',
				d`M${x - 0.8 * w} ${y - 0.3 * w}q0 ${-0.4 * w} ${0.5 * w} ${-0.4 * w}q${-0.1 * w} ${0.3 * w} ${-0.5 * w} ${0.4 * w}Z`
			);
		},
		road(): void {
			pen.fill('base', 'M-102 -1 Q-60 -9 0 -9 T102 -1 Q80 12 0 14 Q-80 12 -102 -1Z');
			pen.line('white', 'M-86 7Q0 15 86 7', 1.8, '9 7');
		},
		path(): void {
			pen.fill('white', 'M-16 6H18L30 19Q4 23 -24 20Z');
		}
	};
	return pen;
}
type Pen = ReturnType<typeof penOf>;

/** The rock under the turf: lit from the left, darker to the right, never twice the same. */
function rock(pen: Pen, seed: number): void {
	let s = seed * 9301 + 49297;
	const about = (most: number): number => {
		s = (s * 9301 + 49297) % 233280;
		return (s / 233280 - 0.5) * 2 * most;
	};
	/* The flank as drawn, each corner but the first and the last a little off its place. */
	const flank = (corners: readonly (readonly [number, number])[]): string[] =>
		corners.map(([x, y], i) => (i && i < corners.length - 1 ? d`${x + about(4)} ${y + about(3)}` : d`${x} ${y}`));
	const [l0 = '', l1 = '', l2 = '', l3 = '', l4 = '', l5 = '', l6 = '', ...left] = flank([
		[-101, 3],
		[-93, 17],
		[-78, 21],
		[-70, 35],
		[-53, 40],
		[-45, 53],
		[-28, 57],
		[-18, 68],
		[0, 70]
	]);
	const right = flank([
		[101, 3],
		[95, 15],
		[80, 23],
		[67, 32],
		[56, 43],
		[40, 49],
		[30, 60],
		[14, 66],
		[0, 70]
	]);
	const [, , r2 = '', r3 = '', , r5 = '', r6 = ''] = right;
	const back = right.toReversed().join('L');
	const spine = [18, 26, 12, 16, 2].map((x, i) => d`${x + about(7)} ${12 * (i + 1)}`).join('L');
	pen.fill('base', `M${[l0, l1, l2, l3, l4, l5, l6, ...left].join('L')}L${back}Z`);
	pen.fill('deep', `M30 4L${spine}L${back}Z`);
	pen.fill('lit', `M${l0}L${l1}L${l2}L-60 12Z`);
	pen.fill('lit', `M-52 14L${l3}L${l4}L-34 26Z`);
	pen.fill('lit', `M-28 34L${l5}L${l6}L-14 46Z`);
	pen.fill('base', `M58 12L${r2}L${r3}L44 26Z`);
	pen.fill('base', `M34 34L${r5}L${r6}L22 46Z`);
	pen.line('deep', 'M-44 16l10 9l-4 11l12 9M-8 14l6 12l-7 9l5 13M-76 12l9 7', 1.2);
	pen.line('deep', 'M-88 14q-5 12 1 22M-58 32q-4 10 2 19M72 26q5 10 -1 19M90 14q4 8 0 15M20 58q4 8 1 14', 1.3);
	pen.fill('base', d`M${-70 + about(6)} 56l9 -3l4 7l-8 4Z`);
	pen.fill('deep', d`M${56 + about(6)} 62l7 -4l6 5l-5 6l-7 -2Z`);
	pen.fill('base', d`M${-36 + about(6)} 72l5 -2l2 4l-5 2Z`);
	pen.line('deep', 'M0 68v4', 5);
	pen.line('ring', 'M-4 75a4 4 0 1 0 8 0a4 4 0 1 0 -8 0', 2.4);
}

function turf(pen: Pen): void {
	pen.fill('pale', 'M-105 1 C-104 -13 -58 -20 0 -20 C58 -20 104 -13 105 1 C104 11 66 21 0 21 C-66 21 -104 11 -105 1Z');
	const rim = [101, 92, 84, 73, 62, 52, 40, 29, 17, 6, -6, -18, -28, -41, -51, -63, -73, -84, -93, -101];
	/* Turf that hangs over the rock in tongues, a long one after each short one. */
	const fringe = rim.map((x, i) => d`L${x} ${21 * Math.sqrt(Math.max(0, 1 - (x * x) / 11200)) + (i % 2 ? 11 : 4)}`);
	pen.fill('lit', `M-105 1 C-104 11 -66 21 0 21 C66 21 104 11 105 1${fringe.join('')}Z`);
	pen.line('base', 'M-80 -4l2 -5l2 5M-24 13l2 -5l2 5M58 -8l2 -5l2 5M36 14l2 -5l2 5M92 3l2 -5l2 5', 1.2);
}

/** What grows round each thing: behind it, and the bushes before it. */
const GARDENS: Record<Exclude<Plot, 'raft'>, { behind: (pen: Pen) => void; before?: (pen: Pen) => void }> = {
	house: {
		behind(pen) {
			pen.tree(-82, -8, 0.95);
		},
		before(pen) {
			pen.bush(-78, 8, 9);
		}
	},
	flats: {
		behind(pen) {
			pen.tree(-74, -6, 0.9);
		},
		before(pen) {
			pen.bush(-54, 15, 9);
		}
	},
	tower: {
		behind(pen) {
			pen.tree(-80, -8, 1);
			pen.tree(-58, 2, 0.6);
		}
	},
	frame: {
		behind(pen) {
			pen.tree(-80, -6, 0.75);
		},
		before(pen) {
			pen.bush(-64, 13, 9);
		}
	},
	car: {
		behind(pen) {
			pen.road();
			pen.line('deep', 'M-88 -4V-62q0 -7 8 -7h6', 2.4);
			pen.fill('white', 'M-77 -72h13l-3 6h-7Z');
			pen.tree(84, -7, 0.85);
		}
	},
	van: {
		behind(pen) {
			pen.road();
			pen.tree(-88, -6, 0.9);
		}
	},
	letter: {
		behind(pen) {
			pen.path();
			pen.tree(-82, -5, 0.95);
		},
		before(pen) {
			pen.bush(-62, 14, 9);
			pen.bush(80, 9, 10);
		}
	},
	door: {
		behind(pen) {
			pen.path();
			pen.tree(84, -5, 0.8);
			pen.bush(-86, 6, 11);
		},
		before(pen) {
			pen.bush(66, 15, 9);
		}
	},
	phone: {
		behind(pen) {
			pen.path();
			pen.tree(85, -4, 0.85);
			pen.bush(-84, 7, 11);
		},
		before(pen) {
			pen.bush(62, 14, 9);
		}
	},
	parcel: {
		behind(pen) {
			pen.path();
			pen.tree(-84, -6, 0.95);
		},
		before(pen) {
			pen.bush(74, 13, 10);
		}
	}
};

/* ---------- the thing ---------- */

/** One island as it is drawn: in which light, and whether it is one of the small ones, in fewer and bolder shapes. */
export interface FlatIsle extends DebtLook {
	pale: boolean;
	night: boolean;
	small: boolean;
}

/** The pictures' own pen, with this debt's shade for its tone. */
class ShadedPen extends PicPen {
	private readonly own: string;

	constructor({ tone, nth, pale, night, small }: FlatIsle) {
		// a pale one is never brightened with gold, as the amber of a car is
		super({ tone: tone === 'owed' ? 'navy' : pale ? 'stone' : tone, night, small });
		this.own = shadeOf({ tone, nth, pale }, night, (kind) => (night ? NIGHT : DAY)[kind].hex);
	}
	override c(colour: Colour): `#${string}` {
		const [word, step] = colour.split('-') as [string, PaintStep | undefined];
		return word === 'tone' ? (stepped(this.own, step) as `#${string}`) : super.c(colour);
	}
}

/** How large each thing stands on its turf. */
const LARGE: Record<Exclude<Plot, 'raft'>, number> = {
	house: 1.42,
	flats: 1.42,
	tower: 1.42,
	frame: 1.42,
	car: 1.5,
	van: 1.48,
	letter: 1.24,
	door: 1.24,
	phone: 1.2,
	parcel: 1.22
};

/** The raft with the card on it: the same corners as the solid one. */
function raft(f: PicPen): void {
	const { night, small } = f;
	const wood = night ? f.mix('cream', 'c4', 0.5) : f.mix('sand', 'c4', 0.3);
	const wet = f.mix(wood, 'ink', night ? 0.35 : 0.3);
	const lit = f.mix(wood, 'white', night ? 0.2 : 0.3);
	seen(f, -0.26, 0.2, (p) => {
		const level = (x: number, y: number, z: number): Vec3[] => [
			[-x, y, z],
			[x, y, z]
		];
		RAFT.logs.forEach((z, i) => {
			const half = 2.5 - ((i * 7) % 3) * 0.08;
			p.line(i % 2 ? wood : f.mix(wood, wet, 0.4), level(half, -0.27, z), 12.4);
			if (!small) p.line(lit, level(half - 0.1, -0.12, z), 2.4);
		});
		for (const x of RAFT.beams)
			p.line(
				wet,
				[
					[x, 0.05, -1.5],
					[x, 0.05, 1.5]
				],
				6
			);
		for (const x of RAFT.feet) p.box(wet, [x, 0.05], [0.3, 0.3], -0.25, { deep: 0.2, side: wet });
		card(p.sub(...RAFT.card), f);
		for (const x of RAFT.feet) p.box(wood, [x, 0.02], [0.34, 0.36], 0.3, { deep: 0.2, side: wet, top: lit });
		const mast = p
			.sub([-2.28, -0.55, 0.72], [0, 0, 0.05])
			.rod(wet, [0, 2.3], [0.2, 0.18], wood)
			.rod(f.mix('gold', 'white', 0.3), [2.28, 2.58], [0.15, 0.15])
			.rod('c1', [2.56, 2.8], [0.29, 0.08]);
		if (!small) for (const y of [1.62, 1.76, 1.9]) mast.line('white', level(0.2, y, 0.1), 2);
		p.line('white', RAFT.rope, small ? 3 : 1.8);
	});
}

function draw(isle: FlatIsle): Shape[] {
	const plot = plotOf(isle);
	const f = new ShadedPen(isle);
	if (plot === 'raft') {
		f.group('translate(0 54) scale(1.98)', () => {
			raft(f);
		});
		return f.shapes;
	}
	const [land, front]: [Shape[], Shape[]] = [[], []];
	const pen = penOf(land);
	rock(pen, PLOTS.indexOf(plot) * 7 + 3);
	turf(pen);
	const { behind, before } = GARDENS[plot];
	behind(pen);
	before?.(penOf(front));
	f.group(`translate(0 9) scale(${String(LARGE[plot])})`, () => {
		FLATS[isle.what](f, pictured(isle));
	});
	return [...land, ...f.shapes, ...front];
}

const drawn = new Map<string, readonly Shape[]>();

/** A thing on its island, or on its raft, from the back to the front; the same list for the same look. */
export function flatOf(isle: FlatIsle): readonly Shape[] {
	const key = [nameOf(isle), isle.night ? 'night' : 'day', isle.small ? 'small' : ''].join(' ');
	const shapes = drawn.get(key) ?? draw(isle);
	drawn.set(key, shapes);
	return shapes;
}
