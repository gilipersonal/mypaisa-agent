/** The deposits drawn flat (MA-503): the same objects in the same pose as in `solid/deposits.ts`. Small, each has fewer and
 * bolder shapes. */
import type { DepositWhat } from '#lib/wealth/what.ts';
import { way } from '#lib/world/flat/pen.ts';
import { TAU } from '#lib/world/shapes.ts';
import type { Colour, PicPen } from '../pen.ts';
import { termOf } from '../term.ts';
import type { Flat } from '../types.ts';
import { flying, medal, padlock, ring, rupee, umbrella } from './deposits-marks.ts';

const SIDES = [-1, 1] as const;

/* ---------- the safe ---------- */

const safe: Flat = (f, o) => {
	const { small } = f;
	for (const x of [-37, 21]) f.rect('tone-dark', x, -9, 16, 9, 2);
	f.rect('tone-deep', -46, -93, 92, 87, 9);
	f.rect('tone', -46, -93, 92, 82, 9);
	if (!small) f.path('tone-lit', 'M-37 -93H37Q46 -93 46 -84L40 -87H-40L-46 -84Q-46 -93 -37 -93Z');
	f.rect('tone-dark', -37, -84, 74, 67, 6);
	f.rect('tone-wash', -34, -81, 68, 61, 4);
	if (!small) {
		f.path('tone-pale', 'M34 -81V-24Q34 -20 30 -20H-30Z');
		f.path('tone-wash', 'M34 -81V-50L4 -20H-30Z');
		for (const y of [-74, -40]) f.rect('tone-dark', -41, y, 8, 14, 2);
	}
	f.oval('tone-deep', 0, -50.5, small ? 26 : 25);
	ring(f, o, { x: 0, y: -50.5, r: small ? 20 : 20.5, wide: small ? 9 : 6.5, track: 'tone-lit' });
	/* The long arm of its wheel points to where the gold has got to. */
	f.group(way`translate(0 -50.5) rotate(${(termOf(o) ?? 0) * 360})`, () => {
		f.line('white', small ? 'M0 0V-12' : 'M0 0V-14M0 0L10 6M0 0L-10 6', small ? 7 : 4.4);
		if (small) f.oval('white', 0, 0, 6);
		else f.oval('gold', 0, 0, 4.6);
	});
	padlock(f, o, 24, -20, small ? 1.1 : 0.86);
};

/* ---------- the strongbox ---------- */

const chest: Flat = (f, o) => {
	const { small } = f;
	f.rect('tone-dark', -45, -7, 90, 7, 2);
	f.path('tone-deep', 'M-45 -44H45L42 -4H-42Z');
	if (!small) {
		f.path('tone', 'M-45 -44H45L44 -28H-44Z');
		f.line('tone-dark', 'M-43.5 -27H43.5', 1.6);
	}
	f.path('tone', 'M-47 -44C-47 -68 -34 -80 -18 -80H18C34 -80 47 -68 47 -44Z');
	if (!small) f.path('tone-lit', 'M-18 -80H18C27 -80 35 -76 40 -69H-40C-35 -76 -27 -80 -18 -80Z');
	for (const side of SIDES) {
		const lid = way`M${side * 25} -80L${side * (small ? 37 : 34)} ${small ? -73 : -75}`;
		const round = way`C${side * 38} -66 ${side * 39} -56 ${side * (small ? 39 : 37)} -44`;
		f.path('tone-wash', lid + round + way`L${side * 35} -2H${side * 25}L${side * 26.5} -44Z`);
	}
	f.rect('tone-dark', -48, -47.5, 96, 6, 2);
	f.oval('white', 0, -44, small ? 21 : 18.5);
	ring(f, o, { x: 0, y: -44, r: small ? 14.5 : 13.2, wide: small ? 8 : 5.6 });
	f.oval('tone-dark', 0, -46, small ? 4.6 : 3.8);
	f.path('tone-dark', small ? 'M-2.5 -46h5l1.5 9h-8z' : 'M-2 -46h4l1.6 8.4h-7.2z');
	padlock(f, o, 0, -3, small ? 1 : 0.84);
};

/* ---------- the calendar of coins ---------- */

/** Where its days are: how many in a row, the first one's corner, and a day's size and step. */
const DAYS = {
	large: { cols: 4, rows: 3, x: -41.2, y: -61, w: 16.4, h: 16.4, dx: 19.2, dy: 18.4 },
	small: { cols: 3, rows: 2, x: -41, y: -60, w: 22, h: 24, dx: 26, dy: 28 }
} as const;

const month: Flat = (f, o) => {
	const { small } = f;
	const pale = f.mix('gold', 'white', 0.4);
	f.rect('tone-dark', -47, -7, 86, 7, 2);
	f.path('tone-deep', 'M-43 -86H37L41 -5H-46Z');
	f.rect('white', -45, -87, 82, 82, 5);
	f.path('tone', 'M-45 -66V-82Q-45 -87 -40 -87H32Q37 -87 37 -82V-66Z');
	if (!small) {
		f.path('tone-lit', 'M-40 -87H32Q37 -87 37 -82L33 -84H-41L-45 -82Q-45 -87 -40 -87Z');
		f.rect('white', -20, -76, 32, 4.4, 2);
	}
	for (const x of small ? [-27, -4, 19] : [-34, -19, -4, 11, 26])
		f.line('tone-dark', way`M${x} -94V-80`, small ? 7 : 4.2);

	const { cols, rows, w, h, dx, dy, ...first } = DAYS[small ? 'small' : 'large'];
	const paid = Math.round(cols * rows * (termOf(o) ?? 0));
	for (let i = 0; i < cols * rows; i++) {
		const [x, y] = [first.x + (i % cols) * dx, first.y + Math.floor(i / cols) * dy];
		f.rect('tone-wash', x, y, w, h, 3);
		if (i >= paid) continue;
		f.oval('gold', x + w / 2, y + h / 2, small ? 9.5 : 7);
		if (!small) f.oval(pale, x + w / 2, y + h / 2, 4.2);
	}
	/* This month's, in a pile by its foot. */
	const coin = small ? { x: 20, w: 30, h: 8.4, r: 4 } : { x: 27, w: 22, h: 4.6, r: 2 };
	const [dull, bright] = [f.mix('gold', 'ink', 0.16), f.mix('gold', 'white', 0.25)];
	for (let i = 0; i < (small ? 3 : 5); i++)
		f.rect(i % 2 ? bright : dull, coin.x - (i % 2), -coin.h * (i + 1), coin.w, coin.h, coin.r);
	if (!small) f.oval(pale, 37.5, -24, 10.5, 2.8);
	padlock(f, o, -30, -6, small ? 1 : 0.8);
};

/* ---------- the grower's certificate ---------- */

/** Where the sheaf stands, and how high it is tied. */
const SHEAF = -28;
const TIE = -33;
/** Each ear: how far to its side, and how high. */
const EARS = {
	large: [
		[-20, 70],
		[-12.5, 82],
		[-4, 91],
		[4.5, 94],
		[12, 86],
		[19, 74]
	],
	small: [
		[-16, 74],
		[0, 90],
		[16, 76]
	]
} as const;

const framed: Flat = (f, o) => {
	const { small } = f;
	f.rect('tone-dark', -24, -6, 66, 6, 2);
	f.rect('tone', -33, -80, 83, 75, 4);
	if (!small) {
		f.path('tone-lit', 'M-33 -80H50L45 -74H-28Z');
		f.rect('gold', -28, -75, 73, 65, 1);
	}
	f.rect('white', small ? -26 : -25, -72, small ? 68 : 67, 59, 1);
	rupee(f, 14, small ? -44 : -46, small ? 2.3 : 1.85, small ? 4.2 : 3.2);
	if (!small) {
		f.line('tone-lit', 'M4 -21H20M4 -16H14', 2.2);
		rosette();
	} else if (termOf(o) !== null) {
		f.oval('tone-deep', 37, -16, 13);
		ring(f, o, { x: 37, y: -16, r: 7.5, wide: 5.5 });
	}
	sheaf(f);
	padlock(f, o, 8, 0, small ? 0.9 : 0.74);

	function rosette(): void {
		f.path('tone-dark', 'M29 -22L25 -2L31 -5L35 0L38 -20Z');
		f.path('tone-deep', 'M36 -22L38 -2L43 -5L48 -1L44 -22Z');
		const pleats = Array.from({ length: 24 }, (_, i) => {
			const [a, r] = [(i / 24) * TAU, i % 2 ? 10.6 : 12.8];
			return way`${37 + Math.cos(a) * r} ${-22 + Math.sin(a) * r}`;
		});
		f.path('tone-deep', `M${pleats.join('L')}Z`);
		ring(f, o, { x: 37, y: -22, r: 7.2, wide: 3.6 });
		f.oval('white', 37, -22, 3);
	}
};

/** Ripe wheat, tied, before the frame. */
function sheaf(f: PicPen): void {
	const { small } = f;
	const straw = f.mix('sand', 'gold', 0.55);
	const ears = EARS[small ? 'small' : 'large'];
	for (const [x, h] of ears) {
		const low = way`M${SHEAF - x * 0.66} 0Q${SHEAF + x * 0.05} ${TIE + 6} ${SHEAF + x * 0.14} ${TIE}`;
		f.line(straw, low + way`Q${SHEAF + x * 0.5} ${TIE - 18} ${SHEAF + x} ${14 - h}`, small ? 5 : 2.6);
	}
	for (const [x, h] of ears)
		f.group(way`translate(${SHEAF + x} ${15 - h}) rotate(${x * 1.3})`, () => {
			if (small) boldEar(f);
			else ear(f);
		});
	f.rect('tone-deep', SHEAF - (small ? 10 : 7.5), TIE - 4, small ? 20 : 15, small ? 9 : 7, 2.5);
	if (small) return;
	const knot = way`M${SHEAF} ${TIE}`;
	f.path('tone', `${knot}l-12 -5v10z${knot}l12 -5v10z`);
	f.path('tone-deep', `${knot}l-9 14l5 1z${knot}l9 14l-5 1z`);
}
function boldEar(f: PicPen): void {
	f.path('gold', 'M0 6C-11 -4 -10 -18 0 -27C10 -18 11 -4 0 6Z');
	f.line(f.mix('gold', 'tone-dark', 0.28), 'M0 2V-16', 3);
}
/** Three pairs of grains and one at the tip. */
function ear(f: PicPen): void {
	const ripe = f.mix('gold', 'white', 0.24);
	for (const pair of [0, 1, 2])
		for (const side of SIDES) {
			const out = way`M0 ${3 - pair * 6}q${side * 6.4} -1.4 ${side * 5.6} -9`;
			f.path(pair % 2 ? ripe : 'gold', out + way`q${-side * 5} 1 ${-side * 5.6} 9Z`);
		}
	f.path('gold', 'M0 -14q-3.6 -4 0 -12q3.6 8 0 12Z');
}

/* ---------- the passbook ---------- */

/** Its back to the left, its pages on top between the two covers. */
const book: Flat = (f, o) => {
	const { small } = f;
	const edge = small ? 38 : 40;
	f.path('tone-deep', 'M-24 0L-42 -8V-97L-24 -88Z');
	if (!small) for (const y of [-78, -52, -14]) f.path('gold', way`M-24 ${y}L-42 ${y - 6}v-4L-24 ${y - 4}Z`);
	f.path('tone-deep', 'M-24 -87H40L24 -97H-42Z');
	f.path('white', 'M-25 -89.5H35L25 -95.6H-36Z');
	if (!small) f.line('tone-pale', 'M-28 -91.5H31M-32 -93.6H28', 1.1);
	const cover = way`M-24 -88H${edge - 4}Q${edge} -88 ${edge} -84V-4Q${edge} 0 ${edge - 4} 0H-24Z`;
	f.path(small ? 'tone-pale' : 'tone-wash', cover);
	f.rect('tone', -24, -88, small ? 9 : 11, 88);
	if (!small) {
		f.rect('gold', -13, -88, 1.8, 88);
		f.path('tone', 'M40 -70V-84Q40 -88 36 -88H22ZM40 -18V-4Q40 0 36 0H22Z');
	}
	rupee(f, small ? 11 : 12, small ? -60 : -61, small ? 2.1 : 1.95, small ? 4.4 : 3.8);
	f.path('tone-dark', way`M-24 -16L-42 -23V-33L-24 -27H${edge + 1}V-16Z`);

	/* The lock on its strap; its hoop stands open once the record can be reached. */
	const hoop = o.lock === false ? 'M12 -39v-6a8.6 8.6 0 0 1 17.2 0' : 'M13.4 -32v-5a8.6 8.6 0 0 1 17.2 0v5';
	f.line('tone-dark', hoop, small ? 6.4 : 5);
	f.oval('tone-deep', 22, -21.5, small ? 17 : 15, small ? 17 : 15, 'tone-pale', small ? 0.01 : 0.8);
	ring(f, o, { x: 22, y: -21.5, r: small ? 12 : 11.2, wide: small ? 6.4 : 4.6 });
	f.oval('white', 22, -23.5, small ? 4 : 3.2);
	f.path('white', 'M20.2 -23.5h3.6l1.4 7.4h-6.4z');
};

/* ---------- the family ---------- */

interface Figure {
	x: number;
	h: number;
	r: number;
	cloth: Colour;
}
const FAMILY: Record<'large' | 'small', readonly Figure[]> = {
	large: [
		{ x: -25, h: 53, r: 12, cloth: 'tone' },
		{ x: 1, h: 48, r: 12.5, cloth: 'tone-wash' },
		{ x: -12, h: 31, r: 9, cloth: 'gold' },
		{ x: 12, h: 24, r: 8, cloth: 'tone' }
	],
	small: [
		{ x: -25, h: 54, r: 13, cloth: 'tone' },
		{ x: 3, h: 49, r: 13, cloth: 'tone-pale' },
		{ x: -11, h: 32, r: 10, cloth: 'gold' }
	]
};

/** A wooden peg with no face. */
function peg(f: PicPen, { x, h, r, cloth }: Figure): void {
	const { small } = f;
	const head = r * (small ? 0.74 : 0.68);
	const body = h - head * 1.7;
	const neck = r * 0.44;
	if (small) f.oval('tone-dark', x, -body - head * 0.7, head + 1.6);
	const right = way`Q${x + r} 0 ${x + r} -2L${x + neck} ${-body}`;
	const left = way`M${x - r} -2Q${x - r} 0 ${x - r + 2} 0H${x + r - 2}`;
	f.path(cloth, left + right + way`H${x - neck}Z`, small ? 'tone-dark' : null, 1.6);
	if (!small) {
		const shade = way`M${x + r * 0.2} 0H${x + r - 2}` + right + way`H${x + r * 0.1}Z`;
		f.path(f.mix(cloth, 'tone-dark', 0.16), shade);
		f.rect(cloth === 'tone-wash' ? 'tone' : 'white', x - r * 0.46, -body - 1, r * 0.92, 3, 1);
	}
	f.oval(f.mix('cream', 'gold', 0.32), x, -body - head * 0.7, head);
}

const policy: Flat = (f, o) => {
	const { small } = f;
	f.line('tone-dark', 'M4 -88L33 -11', small ? 5.5 : 3.6);
	f.line('gold', 'M33 -11Q34.5 -3 41 -3.4Q47 -4 46 -12', small ? 6 : 4.4);
	for (const figure of FAMILY[small ? 'small' : 'large']) peg(f, figure);
	medal(f, o, { x: small ? 24 : 26, y: -12, disc: small ? 12 : 10.5, r: small ? 8 : 7.2, wide: small ? 6 : 4.4 });
	padlock(f, o, small ? -38 : -39, 0, small ? 0.9 : 0.74);
	umbrella(f, { x: -3, y: -59, r: 47, h: 35, tilt: -7, other: 'tone-wash' });
};

/* ---------- cover and investment in one ---------- */

/** Each bar: where it stands, and how high. */
const BARS = {
	large: [
		[-37, 15],
		[-18, 27],
		[1, 40],
		[20, 54]
	],
	small: [
		[-35, 20],
		[-11, 34],
		[13, 50]
	]
} as const;

const linked: Flat = (f, o) => {
	const { small } = f;
	f.line('tone-dark', 'M0 -90V-4', small ? 5.5 : 3.6);
	f.rect('tone-dark', -42, -5, 84, 5, 2);
	const golds = [0.5, 0.34, 0.17, 0].slice(small ? 1 : 0).map((much) => f.mix('gold', 'white', much));
	const wide = small ? 21 : 16;
	BARS[small ? 'small' : 'large'].forEach(([x, h], i) => {
		const gold = golds[i] ?? 'gold';
		f.rect(gold, x, -5 - h, wide, h, 2);
		if (!small) f.rect(f.mix(gold, 'ink', 0.12), x + wide - 4.5, -5 - h, 4.5, h, 2);
	});
	const disc = small ? { x: -24.5, y: -36.5, disc: 11.5, wide: 6 } : { x: -29, y: -30.5, disc: 10.5, wide: 4.4 };
	medal(f, o, { ...disc, r: 7 });
	padlock(f, o, small ? 2 : 1, -2, small ? 0.96 : 0.8);
	umbrella(f, { x: 0, y: -64, r: 48, h: 30, tilt: 0, other: 'tone-lit' });
};

export const DEPOSITS: Record<Exclude<DepositWhat, 'rent_deposit'>, Flat> = {
	fixed_deposit: flying(0, -78, safe),
	fixed_saver: flying(0, -66, chest),
	mis: flying(-3, -78, month),
	kvp: flying(16, -67, framed),
	ppf: flying(4, -80, book),
	life_policy: flying(-5.5, -86, policy),
	ulip: flying(0, -86, linked)
};
