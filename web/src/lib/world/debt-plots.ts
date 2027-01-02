/** Which island a debt stands on (MA-503): what it is and which of its kind says how the land round it is laid out, so
 * that two loans of a kind never stand in the same garden. The 3D islands, the flat ones and the lens all ask here. No
 * three.js. */
import type { DebtLook } from '#lib/components/debts/parts.ts';
import { countryFor } from '#lib/pictures/tone.ts';
import type { Look } from '#lib/pictures/types.ts';
import type { DebtPicWhat } from '#lib/wealth/what.ts';
import type { Vec3 } from './types.ts';

/** Their order is the scatter of their flat rocks. */
export const PLOTS = [
	'house',
	'flats',
	'tower',
	'frame',
	'car',
	'van',
	'door',
	'letter',
	'phone',
	'raft',
	'parcel'
] as const;
export type Plot = (typeof PLOTS)[number];

/** Where the first of a kind stands, the second, and round again. */
const LAID: Record<DebtPicWhat, readonly [Plot, Plot?]> = {
	mortgage: ['house'],
	home_loan: ['flats', 'tower'],
	home_loan_building: ['frame'],
	car_loan: ['car', 'van'],
	personal_loan: ['letter', 'door'],
	bnpl: ['phone'],
	credit_card: ['raft'],
	other_loan: ['parcel']
};

/** What of a debt's look says where it stands. */
export type Placed = Pick<DebtLook, 'what'> & Partial<Pick<DebtLook, 'nth' | 'where' | 'form' | 'repaid'>>;

export function plotOf({ what, nth = 0 }: Placed): Plot {
	const [first, second = first] = LAID[what];
	return nth % 2 ? second : first;
}

/** What its picture is told: where no country is known, each picture stands in its own. The second car is a van. */
export function pictured(look: Placed): Look {
	const plot = plotOf(look);
	const { where, form, repaid } = look;
	return {
		id: plot,
		country: where === undefined ? undefined : countryFor(where),
		form: plot === 'van' ? 'van' : form,
		...(repaid !== undefined && { full: repaid })
	};
}

/** What the card's raft is made of, 3D and flat alike. */
export const RAFT: {
	logs: readonly number[];
	beams: readonly number[];
	card: readonly [Vec3, Vec3];
	feet: readonly number[];
	rope: readonly Vec3[];
} = {
	/** Where each of its six logs lies, and the two beams over them. */
	logs: Array.from({ length: 6 }, (_, i) => -1.3 + i * 0.52),
	beams: [-1.75, 1.75],
	/** Where the card stands and how it leans, and the two feet that hold it. */
	card: [
		[0.14, 0.2, -0.1],
		[-0.12, 0, 0.055]
	],
	feet: [-1.35, 1.55],
	/** The rope from its post. */
	rope: [
		[-2.2, 1.18, 0.86],
		[-1.9, 0.62, 1.05],
		[-1.55, 0.3, 1],
		[-1.2, 0.16, 0.8]
	]
};
