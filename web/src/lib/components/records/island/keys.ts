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
const ROLES = Object.keys(KEYS) as Role[];

/** What a key of the api's is on the island; null for what has no part of its own. */
export function roleOf(key: string): Role | null {
	if (key.startsWith('owner:')) return 'own';
	return ROLES.find((role) => KEYS[role].includes(key)) ?? null;
}

/** Everything a part answers to: itself, and the whole it is part of. */
const WITH: Record<Role, readonly string[]> = {
	whole: [...KEYS.whole, ...KEYS.own, ...KEYS.in, ...KEYS.grew],
	own: [...KEYS.own, ...KEYS.whole],
	owed: [...KEYS.owed, ...KEYS.whole],
	in: [...KEYS.in, ...KEYS.whole],
	grew: [...KEYS.grew, ...KEYS.whole],
	due: KEYS.due,
	gate: KEYS.gate
};

/** Money for a term stands in the thing that keeps it, so that is its gate; where it has no coins of its own, all of the
 * record is in it. Anywhere else the day it opens lights the whole thing. */
function withOf({ family, coins }: Tale): Record<Role, readonly string[]> {
	if (family === 'term') return coins ? WITH : { ...WITH, gate: [...WITH.gate, ...WITH.whole] };
	const too = (role: Role): readonly string[] => [...WITH[role], ...KEYS.gate];
	return { ...WITH, whole: too('whole'), own: too('own'), owed: too('owed'), in: too('in'), grew: too('grew') };
}

/** How each part is lit. A key the island has no part for dims nothing: then all of it stays as it is. */
export class Lamps {
	readonly #asked: readonly string[];
	readonly #with: Record<Role, readonly string[]>;
	#pose: Pose | null = null;
	#some = 0;

	constructor(tale: Tale) {
		this.#with = withOf(tale);
		this.#asked = [...Object.values(KEYS).flat(), ...tale.stops.map(({ id }) => id)];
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
	const names = role === 'gate' ? [...KEYS.gate, ...KEYS.whole, ...KEYS.in] : KEYS[role];
	return names.find((name) => said.has(name)) ?? names[0] ?? role;
}
