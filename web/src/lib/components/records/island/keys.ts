/** The parts of an island and what the page calls them (MA-501). The api's keys differ from drawing to drawing (a loan is
 * `owed` on a house and `drawn` on a flat being built); here each is one role, so a part lights whichever name it is
 * asked by, and a press answers in a name the record itself uses. Pure. */
import { clamp } from '../../through/sums.ts';
import type { Pose } from '../../through/types.ts';
import type { Tale } from './tale.ts';

export type Role = 'whole' | 'own' | 'owed' | 'in' | 'grew' | 'due' | 'gate';

const KEYS: Record<Role, readonly string[]> = {
	whole: ['value', 'now', 'whole', 'price', 'balances', 'values', 'share'],
	own: ['own', 'each', 'land', 'rose'],
	owed: ['owed', 'loan', 'drawn'],
	in: ['in', 'put', 'paid', 'bought'],
	grew: ['grew', 'gain', 'interest', 'growth', 'sofar', 'came'],
	due: ['due', 'next', 'later'],
	gate: ['end', 'open', 'handover', 'access', 'unlock', 'back', 'days', 'cover', 'rate']
};
/** Where a record pays its interest out, `paid` is not what was paid in: it is the coins that came, and those to come. */
const PAYING: typeof KEYS = {
	...KEYS,
	in: KEYS.in.filter((key) => key !== 'paid'),
	grew: [...KEYS.grew, 'paid', 'month'],
	due: [...KEYS.due, 'come']
};
const ROLES = Object.keys(KEYS) as Role[];
const keysOf = ({ payouts }: Pick<Tale, 'payouts'>): typeof KEYS => (payouts ? PAYING : KEYS);

/** What a key of the api's is on a record's island; null for what has no part of its own. */
export function roleOf(key: string, tale: Pick<Tale, 'payouts'>): Role | null {
	if (key.startsWith('owner:')) return 'own';
	const keys = keysOf(tale);
	return ROLES.find((role) => keys[role].includes(key)) ?? null;
}

/** Everything a part answers to: itself, and the whole it is part of. */
const withWhole = (keys: typeof KEYS): typeof KEYS => ({
	whole: [...keys.whole, ...keys.own, ...keys.in, ...keys.grew],
	own: [...keys.own, ...keys.whole],
	owed: [...keys.owed, ...keys.whole],
	in: [...keys.in, ...keys.whole],
	grew: [...keys.grew, ...keys.whole],
	due: keys.due,
	gate: keys.gate
});

/** Money for a term stands in the thing that keeps it, so that is its gate; where it has no coins of its own, all of the
 * record is in it. Anywhere else the day it opens lights the whole thing. */
function withOf(tale: Tale): Record<Role, readonly string[]> {
	const keys = keysOf(tale);
	const all = withWhole(keys);
	// what was put in to be paid out of stands in the thing itself: its coins are what came of it
	if (tale.payouts) return { ...all, gate: [...all.gate, ...keys.in, ...keys.whole] };
	if (tale.family === 'term') return tale.coins ? all : { ...all, gate: [...all.gate, ...all.whole] };
	const too = (role: Role): readonly string[] => [...all[role], ...keys.gate];
	return { ...all, whole: too('whole'), own: too('own'), owed: too('owed'), in: too('in'), grew: too('grew') };
}

/** How each part is lit. A key the island has no part for dims nothing: then all of it stays as it is. */
export class Lamps {
	readonly #asked: readonly string[];
	readonly #with: Record<Role, readonly string[]>;
	#pose: Pose | null = null;
	#some = 0;

	constructor(tale: Tale) {
		this.#with = withOf(tale);
		this.#asked = [...Object.values(keysOf(tale)).flat(), ...tale.stops.map(({ id }) => id)];
	}
	/** Before a frame. */
	set(pose: Pose): void {
		this.#pose = pose;
		this.#some = clamp(Math.max(...this.#asked.map((key) => pose.lit(key))) * 2, 0, 1);
	}
	/** How far a part steps back, 0 as it is to 1; `own` is its stop's id, for a coin. */
	dim(role: Role | 'rest', own?: string): number {
		const pose = this.#pose;
		if (!pose || !this.#some) return 0;
		if (role === 'rest') return 0.6 * this.#some;
		const keys = own === undefined ? this.#with[role] : [own, ...this.#with[role]];
		return clamp(-Math.max(...keys.map((key) => pose.lit(key))), 0, 1) * this.#some;
	}
}

/** The name the record itself has for a part. */
export function nameOf(role: Role, tale: Tale): string {
	const said = new Set(
		tale.stops.flatMap(({ lights = [], pairs = [] }) => [...lights, ...pairs.map(({ key }) => key)])
	);
	const keys = keysOf(tale);
	const names = role === 'gate' ? [...keys.gate, ...keys.whole, ...keys.in] : keys[role];
	return names.find((name) => said.has(name)) ?? names[0] ?? role;
}
