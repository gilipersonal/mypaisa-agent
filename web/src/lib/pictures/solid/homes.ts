/** The homes in 3D (MA-503): a house, a flat, a villa, a plot and a home still being built, each as it looks in Britain or
 * in India, and the loans that bought them, which stand the very same home behind the lender's key. What is true in them:
 * the form and the country are the record's, a flat is one floor of its block, and a home being built has as much of its
 * walls as its loan has drawn. */
import type { HomeWhat, OwedHomeWhat } from '#lib/wealth/what.ts';
import type { Bench } from '../bench.ts';
import { buildOf, wallsUp } from '../homes-form.ts';
import type { AnyHome, Build } from '../homes-form.ts';
import type { Paints } from '../paints.ts';
import type { Solid, SolidLook, SolidPicture } from '../types.ts';
import { building, turned } from './homes-building.ts';
import { flatIN, flatUK } from './homes-flat.ts';
import { gardenIN, gardenUK, houseIN, houseUK } from './homes-house.ts';
import { key, swing } from './homes-key.ts';
import { kitOf } from './homes-kit.ts';
import type { Kit } from './homes-kit.ts';
import { plot, villa } from './homes-land.ts';
import { FEW, SPECKS } from './homes-low.ts';

type Maker = (p: Bench, k: Kit, o: SolidLook, flip: boolean) => void;
interface Home {
	draw: Maker;
	/** What grows round it, and stays on the ground when it is lifted. */
	garden?: (p: Bench, k: Kit) => void;
	/** How large a storey is, so that the home is about two units across or high. */
	storey: number;
	/** Where the key's post stands, and how long its key is, in the home's own storeys. */
	gate: { x: number; z: number; long: number };
}
const BUILT: Record<Build, Home> = {
	houseUK: { draw: houseUK, garden: gardenUK, storey: 0.37, gate: { x: 3.55, z: 1.5, long: 2.5 } },
	houseIN: { draw: houseIN, garden: gardenIN, storey: 0.38, gate: { x: 3.5, z: 1.9, long: 2.5 } },
	flatUK: { draw: flatUK, storey: 0.26, gate: { x: 3.15, z: 1.3, long: 3.1 } },
	flatIN: {
		draw: (p, k, _, flip) => {
			flatIN(p, k, flip);
		},
		storey: 0.235,
		gate: { x: 3, z: 1.3, long: 3.3 }
	},
	villa: { draw: villa, storey: 0.345, gate: { x: 3.9, z: 1.5, long: 2.5 } },
	plot: { draw: plot, storey: 0.36, gate: { x: 3.55, z: 1.2, long: 2.4 } },
	building: { draw: building, storey: 0.232, gate: { x: 3.5, z: 1.4, long: 3.4 } }
};

/** How finely a home is drawn, where it is not drawn whole: without its garden, for a crowd, for hundreds. */
export type HomeCut = 'bare' | 'few' | 'speck';

/** A home that is owned, about the middle of its plot. Some stand the other way round, so a street is not one house. */
export function home(p: Bench, c: Paints, o: SolidLook, what: AnyHome, cut?: HomeCut): void {
	const build = buildOf(what, o);
	const { draw, garden, storey } = BUILT[build];
	const place = p.sub([0, 0, 0], 0, storey);
	const k = kitOf(o.s, c, o.die);
	if (cut === 'few' || cut === 'speck') {
		(cut === 'few' ? FEW : SPECKS)[build](place, k, wallsUp(o));
		return;
	}
	draw(place, k, o, o.id !== undefined && o.die() > 0.5);
	if (!cut) garden?.(place, k);
}

/** What grows round a home, for an island that lifts the home out of it. */
export function garden(p: Bench, c: Paints, o: SolidLook, what: AnyHome): void {
	const { garden: grow, storey } = BUILT[buildOf(what, o)];
	grow?.(p.sub([0, 0, 0], 0, storey), kitOf(o.s, c, o.die));
}

/** The home a loan bought, a little to the left, and the lender's key at its gate. */
function owed(p: Bench, c: Paints, o: SolidLook, what: OwedHomeWhat, low: boolean): void {
	const build = buildOf(what, o);
	const { draw, garden: grow, storey, gate } = BUILT[build];
	const place = p.sub([-gate.x * 0.16 * storey, 0, 0], 0, storey * 0.94);
	const k = kitOf(o.s, c, o.die);
	if (low) {
		FEW[build](place, k, wallsUp(o));
		place.box(0.3, gate.long, 0.2, { at: [gate.x, 0.3, gate.z], col: c.gold });
		return;
	}
	draw(place, k, o, false);
	grow?.(place, k);
	key(place.sub([gate.x, 0, gate.z]), k, gate.long, o.t ?? 1);
}

const owned = (what: HomeWhat): SolidPicture => {
	const draw: Solid = (p, c, o) => {
		home(p, c, o, what);
	};
	const low: Solid = (p, c, o) => {
		home(p, c, o, what, 'few');
	};
	return { draw, low };
};
const bought = (what: OwedHomeWhat): SolidPicture => ({
	draw: (p, c, o) => {
		owed(p, c, o, what, false);
	},
	low: (p, c, o) => {
		owed(p, c, o, what, true);
	},
	move: swing
});
export const HOMES: Record<HomeWhat | OwedHomeWhat, SolidPicture> = {
	house: owned('house'),
	flat: owned('flat'),
	villa: owned('villa'),
	plot: owned('plot'),
	building: { ...owned('building'), move: turned },
	mortgage: bought('mortgage'),
	home_loan: bought('home_loan'),
	home_loan_building: bought('home_loan_building')
};
