/** Cash drawn flat (MA-503): a bank branch, an open wallet and a door key on its tag, the twins of `solid/cash.ts`. The sign
 * on a coin and on a note is the account's own money. */
import type { CashWhat } from '#lib/wealth/what.ts';
import { way } from '#lib/world/flat/pen.ts';
import { signOf } from '../cash-signs.ts';
import type { Colour, PicPen } from '../pen.ts';
import type { Flat, Look } from '../types.ts';

/** The sign of its money as one path, `size` high about x, y. */
const signPath = (o: Look, size: number, x: number, y: number): string =>
	signOf(o.country)
		.flatMap((line) => line.map(([dx, dy], i) => way`${i ? 'L' : 'M'}${x + dx * size} ${y - dy * size}`))
		.join('');

function coin(f: PicPen, o: Look, x: number, y: number, r: number): void {
	f.oval(f.mix('gold', 'tone-dark', 0.3), x, y, r);
	f.oval('gold', x - r * 0.05, y - r * 0.05, r * 0.84);
	f.line('tone-dark', signPath(o, r * 1.2, x, y), f.small ? Math.max(2.6, r * 0.3) : r * 0.2);
}

/* ---------- a savings account: a bank branch ---------- */

const COLUMNS = [-36.5, -12.5, 12.5, 36.5] as const;
const WINDOWS = [-24.5, 24.5] as const;
const POTS = [-47, 47] as const;

function door(f: PicPen): void {
	if (f.small) {
		f.rect('glass', -6.5, -46, 13, 33);
		return;
	}
	f.rect('cream', -8, -52, 16, 39);
	f.rect('tone', -6, -41, 12, 28);
	f.rect('glass', -6, -50, 12, 7);
	f.line('tone-dark', 'M0 -41V-13', 1.2);
	f.oval('gold', 2.8, -27, 1.3);
	for (const x of WINDOWS) {
		f.rect('cream', x - 6.5, -50, 13, 28);
		f.rect('glass', x - 4.5, -48, 9, 24);
		f.line('cream', way`M${x} -48V-24M${x - 4.5} -38H${x + 4.5}`, 1.4);
	}
}
function columns(f: PicPen, shade: Colour): void {
	const wide = f.small ? 13 : 9.5;
	for (const x of COLUMNS) {
		f.rect('white', x - wide / 2, -63, wide, 50);
		f.rect(shade, x + wide * 0.16, -63, wide * 0.34, 50);
		if (f.small) continue;
		f.rect('white', x - 7, -63, 14, 4, 0.8);
		f.rect('white', x - 7, -16.5, 14, 4, 0.8);
	}
}
/** The beam the columns carry, the gable over it and the two slopes of its roof. */
function gable(f: PicPen, shade: Colour): void {
	const slope = f.small ? 9 : 7.5;
	f.rect('cream', -45, -69, 90, 7);
	f.rect(shade, -45, -64, 90, 2);
	f.path('cream', 'M-46 -69H46L0 -98Z');
	f.path(shade, 'M0 -98L46 -69H8Z');
	f.line('tone', 'M-47 -70.5L0 -98L47 -70.5', slope);
	f.line('tone-deep', 'M4 -95.7L47 -70.5', slope);
	f.rect('white', -49, -72.5, 98, f.small ? 6 : 4.5, 1);
}
const branch: Flat = (f, o) => {
	const shade = f.mix('cream', 'tone-lit', 0.5);
	f.rect(f.mix('cream', 'tone-lit', 0.3), -50, -6.5, 100, 6.5, 1.5);
	f.rect('cream', -46, -13, 92, 7, 1);
	f.rect('tone-deep', -42, -63, 84, 50);
	if (!f.small) f.rect('tone-dark', -42, -63, 84, 6);
	door(f);
	columns(f, shade);
	gable(f, shade);
	coin(f, o, 0, -81, f.small ? 9.5 : 8.6);
	if (f.small) return;
	for (const x of POTS) {
		f.path('cream', way`M${x - 4} -7H${x + 4}L${x + 3} 0H${x - 3}Z`);
		f.oval('tone', x, -12, 5.4);
		f.oval('tone-lit', x - 1.4, -13.6, 2.8);
	}
};

/* ---------- cash: a wallet standing open ---------- */

/** One note, leaning `turn` degrees, its upper edge at `y`. */
function note(f: PicPen, turn: number, y: number, sheet: Colour, draw?: () => void): void {
	f.group(way`rotate(${turn})`, () => {
		f.rect(sheet, -41, y, 82, 50, 2.5);
		if (!f.small) f.rect(null, -37, y + 4, 74, 50, 1.5, f.mix('tone', 'tone-lit', 0.3), 1.8);
		draw?.();
	});
}
/** The round picture on the note in front, with the sign of its money. */
function portrait(f: PicPen, o: Look, top: number): void {
	const y = top + (f.small ? 17 : 18);
	f.oval('tone', 0, y, f.small ? 11 : 10);
	f.line('white', signPath(o, f.small ? 15 : 13, 0, y), f.small ? 3.4 : 2.2);
	if (!f.small) for (const x of [-27, 27]) f.rect(f.mix('tone', 'tone-lit', 0.3), x - 5, top + 16, 10, 4, 1);
}
/** The one dashed line there is: the pen has none. */
function stitches(f: PicPen): void {
	const d = 'M-42 -46V-14M-37 -49.5H44M-37 -11.5H44';
	f.shapes.push({
		tag: 'path',
		at: {
			d,
			fill: 'none',
			stroke: f.c('tone-pale'),
			'stroke-width': 1.5,
			'stroke-linecap': 'round',
			'stroke-dasharray': '5 4'
		},
		kids: []
	});
}
const wallet: Flat = (f, o) => {
	f.rect('tone-deep', -47, -70, 94, 66, 8);
	if (!f.small) note(f, -5, -94, f.mix('white', 'tone', 0.42));
	note(f, 4, -97, f.mix('white', 'tone', 0.24));
	note(f, -1.5, -89, f.mix('white', 'tone', 0.07), () => {
		portrait(f, o, -89);
	});
	f.rect('tone', -48, -59, 96, 57, 8);
	f.path(
		f.mix('tone', 'tone-lit', 0.45),
		'M-48 -51A8 8 0 0 1 -40 -59H40A8 8 0 0 1 48 -51V-49A8 8 0 0 0 40 -54H-40A8 8 0 0 0 -48 -49Z'
	);
	f.path('tone-deep', 'M-48 -12V-10A8 8 0 0 0 -40 -2H40A8 8 0 0 0 48 -10V-12A8 8 0 0 1 40 -7H-40A8 8 0 0 1 -48 -12Z');
	if (!f.small) stitches(f);
	f.path('tone-dark', 'M46 -42Q50 -42 50 -38V-24Q50 -20 46 -20H26Q18 -20 18 -28V-34Q18 -42 26 -42Z');
	f.oval('gold', 28, -31, f.small ? 5 : 4.2);
	if (f.small) return;
	f.oval(f.mix('gold', 'tone-dark', 0.3), -33, -4, 10, 4);
	f.oval('gold', -33, -6, 10, 3.6);
	coin(f, o, -15, -9.5, 9.5);
};

/* ---------- a deposit on a rented home: a key and its tag on one ring, the coin held between them ---------- */

/** How far each leans from upright, in degrees. */
const LEAN = 22.92;
const hung = (turn: number): string => way`translate(-1 -91.5) scale(0.93) rotate(${turn})`;

function tag(f: PicPen): void {
	f.path('tone', 'M-21 100V34L-10 11H10L21 34V100Z');
	f.path('tone-deep', 'M0 11H10L21 34V100H7Z');
	f.oval('tone-wash', 0, 21, f.small ? 5 : 4.6);
	f.path('white', 'M-12.5 86V64H-17L0 46L17 64H12.5V86Z');
	f.rect(f.night ? 'glass' : 'tone', -4.5, 71, 9, 15);
	if (!f.small) f.line('tone-lit', 'M-12 93H12', 2);
}
function key(f: PicPen): void {
	const thick = f.small ? 1.25 : 1;
	f.oval(null, 0, 13, 15, 15, 'gold', 9.5 * thick);
	if (!f.small) f.line(f.mix('gold', 'white', 0.4), 'M-13.5 6A15 15 0 0 1 4 -2', 2.6);
	f.rect('gold', -4.2 * thick, 30, 8.4 * thick, 68, 2);
	f.path('gold', 'M0 94H-22V87H-14V83H-22V71H0Z');
	if (f.small) return;
	const dark = f.mix('gold', 'tone-dark', 0.34);
	f.rect(dark, 0.6, 38, 3.6, 58, 1);
	f.rect(dark, -7.5, 31, 15, 4.5, 1);
	f.rect(dark, -6, 62, 12, 3.4, 1);
}
function padlock(f: PicPen): void {
	f.line(f.small ? 'tone-dark' : 'tone-wash', 'M-27 -14V-20A5 5.5 0 0 1 -17 -20V-14', f.small ? 4 : 3);
	f.rect('tone-dark', -32, -15, 20, 16, 3);
	f.oval('gold', -22, -7, 2.8);
}
const keyAndTag: Flat = (f, o) => {
	f.group(hung(-LEAN), () => {
		tag(f);
	});
	f.group(hung(LEAN), () => {
		key(f);
	});
	if (f.small) coin(f, o, -4, -22, 21);
	else {
		coin(f, o, -7, -20, 18.5);
		f.oval(null, 0, -84, 5.5, 10, 'tone-wash', 2.6);
	}
	if (o.lock) padlock(f);
};

export const CASH: Record<CashWhat | 'rent_deposit', Flat> = {
	savings_account: branch,
	cash: wallet,
	rent_deposit: keyAndTag
};
