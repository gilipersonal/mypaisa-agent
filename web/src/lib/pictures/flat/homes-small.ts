/** The homes at 48 and 32 px (MA-503): the same ones from the front, in a few bold shapes, and the key beside them. The
 * box is 100 wide and high. */
import { way } from '#lib/world/flat/pen.ts';
import { wallsUp } from '../homes-form.ts';
import type { Build } from '../homes-form.ts';
import type { Colour, PicPen } from '../pen.ts';
import type { Look } from '../types.ts';
import { pin } from './homes-land.ts';

function coloursOf(f: PicPen) {
	const { night } = f;
	return {
		wall: night ? f.mix('cream', 'c2', 0.3) : f.mix('cream', 'tone-pale', 0.35),
		roof: 'tone',
		line: 'tone-dark',
		brick: f.mix('tone-lit', 'tone', 0.25),
		glass: night ? 'gold' : 'glass',
		/** The floors that are somebody else's, and their windows. */
		quiet: night ? f.mix('tone-pale', 'c2', 0.4) : 'tone-pale',
		dim: night ? f.mix('ink', 'c2', 0.3) : f.mix('tone-lit', 'tone-pale', 0.25),
		warm: night ? 'gold' : f.mix('gold', 'white', 0.15),
		turf: night ? f.mix('tone-pale', 'c2', 0.3) : 'tone-pale'
	} satisfies Record<string, Colour>;
}

/** A block `high` and `w` wide in `floors` floors, the third from the ground the family's. */
function block(f: PicPen, high: number, floors: number, w: number): void {
	const c = coloursOf(f);
	const h = (high - 6) / floors;
	for (let i = 0; i < floors; i++) {
		const own = i === 2;
		const [y, out] = [-6 - (i + 1) * h, own ? 4 : 0];
		f.rect(own ? c.roof : c.quiet, -w / 2 - out, y, w + out * 2, h + 0.4);
		for (const side of [-1, 1])
			f.rect(own ? c.warm : c.dim, side * w * 0.24 - w * 0.16, y + h * 0.24, w * 0.32, h * 0.5, 0.5);
	}
	f.rect(c.brick, -w / 2 - 3, -6, w + 6, 6);
}

export const SMALL: Record<Build, (f: PicPen, o: Look) => void> = {
	houseUK(f) {
		const c = coloursOf(f);
		f.rect(c.brick, 20, -88, 13, 30);
		f.rect(c.line, 17, -91, 19, 7);
		f.rect(c.wall, -38, -52, 78, 30);
		f.rect(c.brick, -38, -28, 78, 28);
		f.path(c.roof, 'M-14 -76H36L47 -46H-14Z');
		f.path(c.wall, 'M-38 -28V-54L-19 -84L0 -54V-28Z');
		f.line(c.roof, 'M-46 -47L-19 -88L8 -47', 9);
		f.rect(c.glass, -28, -55, 18, 17, 1);
		f.rect(c.glass, -31, -23, 24, 16, 1);
		f.rect(c.roof, 5, -33, 14, 33, 1);
		f.rect(c.glass, 25, -25, 12, 15, 1);
		f.rect(c.glass, 25, -43, 10, 10, 1);
	},
	houseIN(f) {
		const c = coloursOf(f);
		f.path(c.line, 'M17 -76V-92L22 -97H34L39 -92V-76Z');
		f.rect(c.wall, -4, -74, 44, 30);
		f.rect(c.roof, -9, -79, 54, 8);
		f.rect(c.glass, 11, -65, 20, 13, 1);
		f.rect(c.wall, -41, -42, 82, 42);
		f.line(c.roof, 'M-41 -54H-4M-39 -54V-44M-27 -54V-44M-15 -54V-44', 4);
		f.rect(c.roof, -46, -46, 92, 8);
		f.path(c.roof, 'M-40 -40H12L18 -24H-47Z');
		f.rect(c.line, -47, -27, 65, 5);
		f.rect(c.roof, -21, -22, 15, 22);
		f.rect(c.glass, 24, -27, 13, 14, 1);
		f.line(c.brick, 'M-41 -22V0M-28 -22V0M1 -22V0M14 -22V0', 4.5);
		f.rect(c.brick, -47, -4, 92, 5);
	},
	flatUK(f) {
		const c = coloursOf(f);
		f.rect(c.quiet, -23, -98, 10, 20);
		f.rect(c.quiet, 13, -98, 10, 20);
		f.path(c.dim, 'M-30 -79L-17 -94H17L30 -79Z');
		block(f, 80, 4, 52);
	},
	flatIN(f) {
		const c = coloursOf(f);
		f.path(c.brick, 'M-20 -84V-95L-15 -99H-7L-2 -95V-84Z');
		f.rect(c.quiet, 5, -95, 15, 12);
		f.rect(c.dim, -27, -87, 54, 6);
		block(f, 82, 5, 46);
	},
	villa(f, { country }) {
		const c = coloursOf(f);
		if (country === 'UK') {
			f.rect(c.brick, 14, -72, 11, 24);
			f.rect(c.line, 11, -75, 17, 6);
		} else {
			f.line(c.line, 'M36 -2Q42 -40 34 -74', 5);
			for (const [x, y] of [
				[-24, 10],
				[20, 12],
				[-17, -12],
				[14, -14]
			] as const)
				f.path(c.roof, way`M34 -75q${x * 0.4} -13 ${x} ${y}q${x * -0.5} -4 ${-x} ${-y}Z`);
		}
		f.rect(c.wall, -43, -34, 82, 32);
		f.path(c.roof, 'M-50 -31L-30 -56H22L44 -31Z');
		for (const x of [-27, -4, 19]) f.path(c.glass, way`M${x - 8} -2V-16a8 8 0 0 1 16 0V-2Z`);
		f.rect(c.brick, -50, -4, 97, 5);
	},
	plot(f) {
		const c = coloursOf(f);
		f.path(c.turf, 'M-33 -42H33L49 -9H-49Z');
		f.rect(c.brick, -49, -9.5, 98, 9.5);
		f.line(c.line, 'M-31 -42H31M-33 -50V-36M33 -50V-36', 4.5);
		f.line(c.line, 'M-15 -36V-58M15 -36V-58', 5);
		f.rect(c.roof, -27, -92, 54, 37, 2);
		f.rect('white', -21.5, -86.5, 43, 26);
		f.path(c.roof, 'M-13 -60.5H12L16 -73H-9Z');
		pin(f, 1, -66, 7.5, 15.5, 'gold');
		f.line(c.line, 'M-45 -31V-8M45 -31V-8', 7);
		f.line(c.line, 'M-43 -22H-20M43 -22H20', 4.5);
	},
	building(f, o) {
		const c = coloursOf(f);
		f.rect(c.roof, 27, -84, 8, 84);
		f.rect(c.roof, -40, -90, 84, 7);
		f.line(c.line, 'M-22 -84V-73', 4);
		f.rect(c.line, 37, -84, 10, 11);
		f.line(c.roof, 'M31 -100L-16 -88', 4);
		const done = wallsUp(o) * 3;
		for (let i = 0; i < 3; i++) {
			const high = 16 * Math.max(0, Math.min(1, done - i));
			f.rect(c.brick, -38, -4 - i * 20 - high, 52, high);
		}
		f.line(c.dim, 'M-36 0V-62M-12 0V-62M12 0V-62', 6);
		f.line(c.line, 'M-42 -2H18M-42 -22H18M-42 -42H18M-42 -62H18', 5);
	}
};

/** The key alone, its foot at [x, y] and `h` long. */
export function smallKey(f: PicPen, x: number, y: number, h: number): void {
	f.group(way`translate(${x} ${y}) scale(${h / 50})`, () => {
		f.path('gold', 'M0 -50a13 13 0 1 1 -0.01 0ZM0 -43a6 6 0 1 0 0.01 0Z');
		f.path('gold', 'M-3.5 -26H3.5V0H-3.5ZM3 -7H13V0H3ZM3 -17H10V-11H3Z');
	});
}
