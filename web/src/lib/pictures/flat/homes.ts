/** The homes drawn flat (MA-503): the same ones as in 3D, seen from the same side, and under 64 px in a few bold shapes. A
 * loan that bought a home stands the very same home behind the lender's key. */
import type { HomeWhat, OwedHomeWhat } from '#lib/wealth/what.ts';
import { way } from '#lib/world/flat/pen.ts';
import { buildOf } from '../homes-form.ts';
import type { Build } from '../homes-form.ts';
import type { PicPen } from '../pen.ts';
import type { Flat, Look } from '../types.ts';
import { flatIN, flatUK } from './homes-flat.ts';
import { houseIN, houseUK } from './homes-house.ts';
import { building, plot, villa } from './homes-land.ts';
import { Sight } from './homes-sight.ts';
import type { Sit } from './homes-sight.ts';
import { SMALL, smallKey } from './homes-small.ts';

interface Home {
	draw: (v: Sight, o: Look) => void;
	sit: Sit;
}
const SEEN: Record<Build, Home> = {
	houseUK: { draw: houseUK, sit: { k: 15.6, x: -1.5, y: -9 } },
	houseIN: { draw: houseIN, sit: { k: 14.4, x: -5, y: -9 } },
	flatUK: { draw: flatUK, sit: { k: 12.6, x: 0, y: -6.5 } },
	flatIN: { draw: flatIN, sit: { k: 11, x: 0, y: -7 } },
	villa: { draw: villa, sit: { k: 13.9, x: -0.5, y: -8.5 } },
	plot: { draw: plot, sit: { k: 14.8, x: 0, y: -8 } },
	building: { draw: building, sit: { k: 10.6, x: 3, y: -7 } }
};

function home(f: PicPen, build: Build, o: Look): void {
	if (f.small) {
		SMALL[build](f, o);
		return;
	}
	const { draw, sit } = SEEN[build];
	draw(new Sight(f, sit), o);
}

/** The lender's key on its post at the gate, its foot at [x, y] and `h` long, with the lender's tag: a bank. */
function key(f: PicPen, x: number, y: number, h: number): void {
	const dark = 'tone-dark';
	const gold = f.night ? f.mix('gold', 'ink', 0.12) : 'gold';
	f.group(way`translate(${x} ${y}) scale(${(h / 2.4).toFixed(4)})`, () => {
		f.rect(dark, -0.72, -3.5, 0.2, 3.5);
		f.rect(dark, -0.82, -3.6, 0.4, 0.14);
		f.oval('gold', -0.62, -3.72, 0.13);
		f.rect(dark, -0.66, -3.26, 1, 0.15);
		f.line(dark, 'M-0.62 -2.6L-0.1 -3.14', 0.1);
		f.line(dark, 'M0.12 -3.2v0.3', 0.08);

		f.path(gold, 'M0.12 -2.9a0.52 0.52 0 1 1 -0.001 0ZM0.12 -2.64a0.26 0.26 0 1 0 0.001 0Z');
		f.rect(gold, 0.02, -1.9, 0.2, 1.34);
		f.rect(f.mix('gold', dark, 0.35), -0.07, -1.86, 0.38, 0.14);
		f.rect(gold, 0.16, -0.78, 0.42, 0.22);
		f.rect(gold, 0.16, -1.16, 0.32, 0.22);
		f.line(dark, 'M0.2 -2.0L0.44 -1.86', 0.05);
		f.group('translate(0.42 -2.02) rotate(-17)', () => {
			f.path('tone', 'M-0.18 0H0.18L0.44 0.26V1.22H-0.44V0.26Z');
			f.path('white', 'M-0.15 0.06H0.15L0.37 0.29V1.15H-0.37V0.29Z');
			f.path(
				dark,
				'M-0.28 0.679L0 0.466L0.28 0.679ZM-0.28 1.06h0.56v-0.078h-0.56Z' +
					[-0.235, -0.045, 0.146].map((column) => way`M${String(column)} 0.959h0.09v-0.246h-0.09Z`).join('')
			);
			f.oval(dark, 0, 0.17, 0.055);
		});
	});
}

const owned =
	(what: HomeWhat): Flat =>
	(f, o) => {
		home(f, buildOf(what, o), o);
	};

const bought =
	(what: OwedHomeWhat): Flat =>
	(f, o) => {
		const build = buildOf(what, o);
		/* A tall home leaves its key less room beside it, and a wide one is drawn smaller. */
		const tall = build === 'flatUK' || build === 'flatIN' || build === 'building';
		if (f.small) {
			f.group(tall ? 'translate(-15 0) scale(0.96)' : 'translate(-12 0) scale(0.76)', () => {
				home(f, build, o);
			});
			smallKey(f, tall ? 30 : 33, -1, tall ? 54 : 56);
			return;
		}
		f.group(tall ? 'translate(-11 0) scale(0.94)' : 'translate(-11.5 -3) scale(0.78)', () => {
			home(f, build, o);
		});
		key(f, tall ? 33 : 35.5, -2, tall ? 38 : 34);
	};

export const HOMES: Record<HomeWhat | OwedHomeWhat, Flat> = {
	house: owned('house'),
	flat: owned('flat'),
	villa: owned('villa'),
	plot: owned('plot'),
	building: owned('building'),
	mortgage: bought('mortgage'),
	home_loan: bought('home_loan'),
	home_loan_building: bought('home_loan_building')
};
