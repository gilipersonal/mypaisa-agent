/** What `Islands.svelte` works out (MA-497): the api's `isles` as the world's options, and what a changed prop asks of the
 * world. No Svelte and no DOM here, so it is tested in Node. */
import type { Isles, IsleThing } from '#lib/wealth/isles.ts';
import type { KindId } from '#lib/wealth/records.ts';
import type { Level, World, WorldIsle, WorldPad, WorldStone, WorldThing } from '#lib/world/types.ts';

/** How long the camera takes to settle when a sheet or a card comes or goes. */
export const PAD_MS = 420;
/** A sheet under a finger moves less than this from one frame to the next, and the picture goes with it at once. */
const FOLLOWED = 28;

export interface Pose {
	front: KindId | undefined;
	level: Level;
	thing: string | null;
}

/** A record as the world wants it: what it is and how it stands, never its name or its amount. */
export const thingOf = (t: IsleThing): WorldThing => ({
	id: t.id,
	part: t.part,
	where: t.where,
	...(t.what === undefined ? {} : { what: t.what }),
	...(t.form === undefined ? {} : { form: t.form }),
	...(t.up === undefined ? {} : { up: t.up }),
	...(t.down === undefined ? {} : { down: t.down }),
	...(t.built === undefined ? {} : { built: t.built }),
	...(t.drawn === undefined ? {} : { drawn: t.drawn }),
	...(t.pays === undefined ? {} : { pays: t.pays }),
	...(t.gone === undefined ? {} : { gone: t.gone }),
	...(t.locked === undefined ? {} : { locked: t.locked })
});

/** The islands and stones as the world wants them: lengths and days, never a name's amount, and the day they are of. */
export function worldOf(isles: Isles): { isles: WorldIsle[]; stones: WorldStone[]; today?: string } {
	return {
		...(isles.today === undefined ? {} : { today: isles.today }),
		isles: isles.kinds.map((k) => ({
			id: k.id,
			tone: k.tone,
			label: k.label,
			part: k.part,
			things: k.things.map(thingOf)
		})),
		stones: (isles.stones ?? []).map((s): WorldStone => ({
			id: s.id,
			part: s.part,
			...(s.on === undefined ? {} : { on: s.on })
		}))
	};
}

/** How much of each island a member or a country has; null for everyone's, or for an id nobody has. A kind they have
 * nothing in is 0: the island sinks away. */
export function partsOf(isles: Isles, id: string | null | undefined): Partial<Record<KindId, number>> | null {
	const whose = id ? [...isles.members, ...isles.places].find((x) => x.id === id) : undefined;
	if (!whose) return null;
	return Object.fromEntries(isles.kinds.map((k) => [k.id, whose.kinds.find((x) => x.id === k.id)?.ofIsle ?? 0]));
}

/** Moves the world to where the page's props say, when they say anything new. What was just told wins over what stands:
 * a new thing goes to it, a lower level leaves it. Answers whether it moved anything. */
export function steer(w: World, told: Pose, to: Pose, isles: readonly WorldIsle[]): boolean {
	if (to.front === told.front && to.level === told.level && to.thing === told.thing) return false;
	const holds = (id: string): KindId | undefined => isles.find((k) => k.things.some((t) => t.id === id))?.id;
	const newThing = to.thing !== null && to.thing !== told.thing ? to.thing : null;
	const thing = newThing ?? (to.level === 2 ? to.thing : null);
	if (thing !== null) {
		const kind = holds(thing);
		if (kind) w.near({ kind, record: thing });
		return true;
	}
	const front = to.front ?? w.front ?? undefined;
	// a thing taken away with nothing else said is a step back to its island
	const level: Level = to.level === 2 ? 1 : to.level;
	if (level === 0) {
		if (w.level !== 0) w.near(null);
		if (front && front !== w.front) w.go(front);
	} else if (front && (w.level !== level || front !== w.front)) w.near(front);
	return true;
}

/** A sheet that follows the finger takes the picture with it; one that jumps lets it glide. */
export function padMs(from: Partial<WorldPad>, to: Partial<WorldPad>): number {
	const far = (['top', 'right', 'bottom', 'left'] as const).reduce(
		(most, side) => Math.max(most, Math.abs((to[side] ?? 0) - (from[side] ?? 0))),
		0
	);
	return far < FOLLOWED ? 0 : PAD_MS;
}
