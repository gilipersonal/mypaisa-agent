/** The island a record's own page turns (MA-501): the thing itself on its plot, in the very picture it has everywhere else
 * (`#lib/pictures`), sized from zero by the figure of each date, and its dates on the rim. The engine (`components/
 * through`) turns it, lights it and looks at it; nothing here knows an amount. Load it late: the 3D pictures are many. */
import type { Timeline } from '#lib/wealth/picture.ts';
import type { AssetWhat, WhatForm } from '#lib/wealth/what.ts';
import type { Pose, Subject } from '../../through/types.ts';
import { paperOf } from './flat/body.ts';
import { nameOf, type Role } from './keys.ts';
import { hourAt, Plan } from './plan.ts';
import { bodyOf } from './solid/body.ts';
import { taleOf, type Tried } from './tale.ts';

export type { Tried };

export interface IslandOptions {
	what: AssetWhat;
	form?: WhatForm;
	/** The record's country, "GB" or "IN". */
	where?: string;
	id: string;
	time: Timeline;
	tried?: Tried;
	/** Whether amounts are hidden, asked each time the camera is set: what it holds says nothing of them then. */
	hidden?: () => boolean;
}
export interface Island extends Subject {
	/** Draws it at a figure that is not on record, or as it is again with null. Then call `Through.redraw`. */
	try: (to: Tried | null) => void;
}

/** What the mesh, or the shape, that was pressed says of itself. */
function saidBy(node: unknown, word: 'part' | 'place'): unknown {
	if (typeof node !== 'object' || node === null || !('userData' in node)) return undefined;
	const { userData } = node;
	return typeof userData === 'object' && userData !== null ? new Map(Object.entries(userData)).get(word) : undefined;
}
const ROLES: readonly Role[] = ['whole', 'own', 'owed', 'in', 'grew', 'due', 'gate'];

export function islandOf(o: IslandOptions): Island {
	const tale = taleOf(o);
	const plan = new Plan(tale, o.hidden);
	if (o.tried) plan.try(o.tried);
	return {
		dial: { last: tale.last, now: tale.now, step: tale.step, rest: 'stops' },
		stops: tale.stops.map(({ id, name, short, done }, at) => ({
			id,
			at,
			name,
			short,
			done: done === true,
			tall: tale.signs[at]?.tall ?? 1
		})),
		// a What if may stand higher than anything on record
		get bounds() {
			return plan.bounds;
		},
		tone: tale.tone,
		solid: (s) => bodyOf(s, plan),
		flat: (night) => paperOf(plan, night),
		anchor: (part, pose: Pose) => plan.anchor(part, pose),
		partOf(node) {
			const part = saidBy(node, 'part');
			if (typeof part !== 'string') return null;
			const role = ROLES.find((one) => one === part);
			return role ? nameOf(role, tale) : part;
		},
		placeOf(node) {
			const place = saidBy(node, 'place');
			return place === undefined || place === '' ? null : Number(place);
		},
		hour: (place) => hourAt(tale, place),
		try(to) {
			plan.try(to);
		}
	};
}
