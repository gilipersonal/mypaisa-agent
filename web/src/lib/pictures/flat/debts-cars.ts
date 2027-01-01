/** A car loan drawn flat (MA-503): the same two cars as in 3D, their noses to the right. */
import { PI, TAU } from '#lib/world/shapes.ts';
import type { Vec3 } from '#lib/world/types.ts';
import { arc } from '../bench.ts';
import type { Corner2 } from '../bench.ts';
import { HATCH, isVan, outline, WAGON, WAGON_GLASS } from '../debts-shapes.ts';
import type { Car, Line } from '../debts-shapes.ts';
import type { PicPen } from '../pen.ts';
import type { Flat } from '../types.ts';
import { huesOf, look } from './debts-eye.ts';
import type { Hues, Spot } from './debts-eye.ts';

/** Where the two differ besides their shape. */
interface Trim {
	car: Car;
	/** The windscreen from its top to its foot, and where the nose is. */
	screen: readonly [Corner2, Corner2];
	nose: number;
	lamps: number;
	waist: Line;
	doors: readonly number[];
	handles: readonly number[];
	/** Small, its panes are one, with one post before them. */
	glass: Line;
	post: { at: Corner2; size: Corner2 };
}
const TRIM: Record<'hatch' | 'van', Trim> = {
	hatch: {
		car: HATCH,
		screen: [
			[0.5, 2.06],
			[1.1, 1.46]
		],
		nose: 2.35,
		lamps: 0.9,
		waist: outline('-2.24 1.02, 2.3 0.98, 2.3 1.07, -2.24 1.11'),
		doors: [-0.54, 0.84],
		handles: [-0.3],
		glass: outline('-1.8 1.5, -1.5 1.98, -0.62 2.2, 0.1 2.12, 0.8 1.5'),
		post: { at: [-0.54, 1.48], size: [0.2, 0.76] }
	},
	van: {
		car: WAGON,
		screen: [
			[0.98, 2.38],
			[1.44, 1.6]
		],
		nose: 2.45,
		lamps: 1,
		waist: outline('-2.4 1.33, 2.4 1.3, 2.4 1.38, -2.4 1.42'),
		doors: [-1.2, -0.16, 1.08],
		handles: [-0.96, 0.08],
		glass: WAGON_GLASS,
		post: { at: [-0.7, 1.6], size: [0.2, 0.7] }
	}
};

const wheel = (x: number, r: number, z: number): Vec3[] =>
	arc(x, 0.5, r, 0, TAU, 20).map(([cx, cy]): Vec3 => [cx, cy, z]);

function glass(c: Spot, f: PicPen, { car, screen, glass: whole, post }: Trim, wall: ReturnType<PicPen['c']>): void {
	const z = car.wide / 2;
	const [[tx, ty], [bx, by]] = screen;
	const across = z * 0.8;
	c.face('glass', [
		[tx + 0.03, ty + 0.03, across],
		[bx + 0.03, by + 0.03, across],
		[bx + 0.03, by + 0.03, -across],
		[tx + 0.03, ty + 0.03, -across]
	]);
	if (f.small) c.cut('glass', whole, z + 0.02).box(wall, post.at, post.size, z + 0.03);
	else for (const pane of car.panes) c.cut('glass', pane, z + 0.02);
}
/** A pale waist, the doors' lines and handles, its sill. */
function sides(c: Spot, hues: Hues, { car, waist, doors, handles }: Trim): void {
	const z = car.wide / 2 + 0.02;
	c.cut('white', waist, z);
	for (const x of doors)
		c.line(
			hues.deep,
			[
				[x, 0.5, z],
				[x, 1.36, z]
			],
			0.9
		);
	for (const x of handles) c.box('white', [x, 1.18], [0.26, 0.07], z + 0.01);
	c.box('tone-dark', [0.03, 0.42], [1.55, 0.12], z);
}
function front(c: Spot, f: PicPen, { car: { wide }, nose, lamps }: Trim): void {
	const [across, high] = f.small ? [0.27, 0.25] : [0.21, 0.2];
	for (const z of [0.62, -0.62]) {
		const lamp = arc(0, 0, 1, 0, TAU, 12).map(([x, y]): Vec3 => [nose, lamps + y * high, z + x * across]);
		c.face(f.mix('gold', 'white', 0.45), lamp);
	}
	if (!f.small)
		c.face('tone-dark', [
			[2.4, 0.66, 0.32],
			[2.4, 0.66, -0.32],
			[2.4, 0.84, -0.32],
			[2.4, 0.84, 0.32]
		]);
	const bumper = outline('2.24 0.42, 2.46 0.42, 2.46 0.6, 2.24 0.6');
	c.cut('white', bumper, wide * 0.48, { deep: wide * 0.96, side: 'white' });
}
function wheels(c: Spot, f: PicPen, hues: Hues, { axles, wide }: Car): void {
	const z = wide / 2;
	for (const x of axles) {
		c.cut('tone-dark', arc(x, 0.46, 0.68, 0, PI, 12), z + 0.02);
		c.face(hues.tyre, wheel(x, 0.5, z + 0.05)).face('white', wheel(x, f.small ? 0.25 : 0.31, z + 0.06));
		if (!f.small) c.face(hues.paint, wheel(x, 0.13, z + 0.07));
	}
}
/** On the van's roof: a rack, two cases, a rolled rug. */
function packed(t: Spot, f: PicPen, { deep, paint, nose, roof }: Hues): void {
	const rail = (y: number, from: number, to: number, z: number): Vec3[] => [
		[from, y, z],
		[to, y, z]
	];
	if (!f.small) t.line('tone-dark', rail(2.66, -2.1, 0.5, 0.78), 1.6);
	t.box(deep, [-1.2, 2.62], [1.5, 0.66], 0.65, {
		deep: 1.3,
		side: f.mix(deep, 'tone-dark', 0.5),
		top: f.mix(deep, 'tone', 0.6)
	});
	if (!f.small) for (const x of [-1.6, -0.8]) t.box('cream', [x, 2.62], [0.13, 0.66], 0.67);
	t.box(paint, [0.08, 2.62], [0.86, 0.46], 0.55, { deep: 1.1, side: nose, top: roof });
	if (!f.small) t.line('tone-lit', rail(3.42, -1.85, -0.55, 0), 7);
}

export const carLoan: Flat = (f, o) => {
	const big = isVan(o);
	const trim = TRIM[big ? 'van' : 'hatch'];
	const { car } = trim;
	const { much, from } = car.lean;
	const z = car.wide / 2;
	const hues = huesOf(f);
	const { paint, roof, nose, shade, tyre } = hues;
	look(f, 0.4, 0.17, (place) => {
		const c = place.bend(([x, y, side]) => [x, y, side * (1 - much * Math.max(0, y - from))]);
		for (const x of car.axles) c.face(tyre, wheel(x, 0.5, -z + 0.25));
		c.box(tyre, [0, 0.34], [4.1, 0.3], z - 0.3, { deep: car.wide - 0.5, side: tyre });
		c.cut(paint, car.body, z, { deep: car.wide, side: nose, top: roof });
		const wall = big ? f.c('cream') : paint;
		const walls = big ? { side: shade, top: f.c('white') } : { side: paint, top: roof };
		c.cut(wall, car.cabin, z * 0.97, { deep: car.wide * 0.96, ...walls });
		glass(c, f, trim, wall);
		if (!f.small) sides(c, hues, trim);
		front(c, f, trim);
		wheels(c, f, hues, car);
		if (big) packed(c.sub([0, 0, 0]), f, hues);
	});
};
