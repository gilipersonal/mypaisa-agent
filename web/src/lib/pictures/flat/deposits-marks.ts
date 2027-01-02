/** The signs the flat deposits share (MA-503): the gold ring of the term, a padlock, a flag, the rupee, an umbrella. Their
 * solid twins are in `solid/deposits-marks.ts`. */
import { way } from '#lib/world/flat/pen.ts';
import { TAU } from '#lib/world/shapes.ts';
import type { Colour, PicPen } from '../pen.ts';
import { termOf } from '../term.ts';
import type { Flat, Look } from '../types.ts';

export interface RingLook {
	x: number;
	y: number;
	r: number;
	/** How broad the ring is. */
	wide: number;
	/** What the gold runs on. */
	track?: Colour;
}
/** The track, and on it the gold as far as the term has gone, from the top and round with the clock. */
export function ring(f: PicPen, o: Look, { x, y, r, wide, track = 'tone-pale' }: RingLook): void {
	f.oval(null, x, y, r, r, track, wide);
	const full = termOf(o);
	if (!full) return;
	if (full > 0.995) {
		f.oval(null, x, y, r, r, 'gold', wide);
		return;
	}
	/* An outline and not a line: a line's round ends would say more than has gone. */
	const [sin, cos] = [Math.sin(TAU * full), Math.cos(TAU * full)];
	const [far, near] = [r + wide / 2, r - wide / 2];
	const large = full > 0.5 ? 1 : 0;
	const out = way`M${x} ${y - far}A${far} ${far} 0 ${large} 1 ${x + sin * far} ${y - cos * far}`;
	const back = way`L${x + sin * near} ${y - cos * near}A${near} ${near} 0 ${large} 0 ${x} ${y - near}Z`;
	f.path('gold', out + back);
}
/** A white medal that the ring runs round, where the term is on record. */
export function medal(f: PicPen, o: Look, { disc, ...look }: RingLook & { disc: number }): void {
	if (termOf(o) === null) return;
	f.oval('white', look.x, look.y, disc);
	ring(f, o, look);
}

/** Its foot on y, where the record cannot be reached yet. */
export function padlock(f: PicPen, o: Look, x: number, y: number, big: number): void {
	if (!o.lock) return;
	f.group(way`translate(${x} ${y}) scale(${big})`, () => {
		f.line('tone-dark', 'M-7 -17v-5a7 7 0 0 1 14 0v5', 5);
		f.rect('gold', -13, -19, 26, 20, 4);
		f.oval('tone-dark', 0, -11, 3.2);
		f.path('tone-dark', 'M-1.8 -11h3.6l1.2 8h-6z');
	});
}

export function rupee(f: PicPen, x: number, y: number, big: number, wide: number): void {
	f.group(way`translate(${x} ${y}) scale(${big})`, () => {
		f.line('tone', 'M-6 -9H6M-6 -4H6M-3 -9C3.7 -9 3.7 1 -3 1H-6L2.6 9', wide);
	});
}

/** An open umbrella, its rim's middle on x, y: panels of two colours by turns, hanging in scallops. */
export function umbrella(
	f: PicPen,
	{ x, y, r, h, tilt, other }: Record<'x' | 'y' | 'r' | 'h' | 'tilt', number> & { other: Colour }
): void {
	const ribs = f.small ? [-1, -0.38, 0.38, 1] : [-1, -0.62, -0.2, 0.28, 0.7, 1];
	f.group(way`translate(${x} ${y}) rotate(${tilt})`, () => {
		f.line('tone-dark', way`M0 ${-h}v-5`, f.small ? 4.5 : 3.4);
		ribs.slice(1).forEach((rib, i) => {
			const [from, to] = [(ribs[i] ?? 0) * r, rib * r];
			const left = way`M0 ${-h}C${from * 0.62} ${-h} ${from * 0.98} ${-h * 0.5} ${from} 0`;
			const rim = way`Q${(from + to) / 2} ${-h * 0.24} ${to} 0`;
			const right = way`C${to * 0.98} ${-h * 0.5} ${to * 0.62} ${-h} 0 ${-h}Z`;
			f.path(i % 2 ? other : 'tone', left + rim + right);
		});
	});
}

/** When it pays within the month a flag flies at x from `foot`, and the thing makes room for it in its box. On an island it
 * has none: it keeps the size that says its amount, and the flag, as large against it, goes over it. */
export const flying =
	(x: number, foot: number, draw: Flat): Flat =>
	(f, o) => {
		if (!o.soon) {
			draw(f, o);
			return;
		}
		const flag = (): void => {
			f.line('tone-dark', way`M${x} ${foot + 4}V-100`, f.small ? 4 : 2.4);
			f.path('gold', way`M${x} -101L${x + (f.small ? 22 : 18)} -94L${x} -86Z`);
		};
		if (o.free) {
			draw(f, o);
			f.group('scale(1.19)', flag);
			return;
		}
		f.group('scale(.84)', () => {
			draw(f, o);
		});
		flag();
	};
