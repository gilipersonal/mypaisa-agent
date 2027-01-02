/** Where the plates over the picture stand (MA-497, 3a): at most five labels, each beside what it names and tied to it by a
 * thin pole, never touching another, never lying on what they name. Every place each could stand is given a cost, and the
 * set of places that costs least together is taken; a plate with no good place is left out, since one beside the wrong
 * thing is worse than none. Pure: the component measures the plates and asks the world where things are. */
import type { Box, Spot } from '#lib/world/types.ts';

/** More than this many labels and the picture is a diagram. */
export const MOST = 5;

/** Where a plate would like best to stand: over its thing, beside it, under it, on its foot, or on an island's own rock. */
export type PlatePlace = 'over' | 'side' | 'under' | 'on' | 'rock';

export interface PlateAsk {
	id: string;
	/** Its size as it is drawn. */
	w: number;
	h: number;
	like?: PlatePlace | undefined;
	/** How far over its thing it keeps; 12 px when left out. */
	up?: number | undefined;
	/** Where it stood before, from its thing: a plate stays where it was unless there is a better place. */
	was?: { x: number; y: number } | undefined;
}

export interface PlateRoom {
	/** What the plates may stand in, in px of the host. */
	room: Box;
	/** What lies over the picture already: a control, a date. */
	keep?: readonly Box[];
	/** The island in front, which they keep off as far as they can. */
	lead?: Box | undefined;
	/** What hides the things behind it: no plate is tied to a foot nobody can see. */
	solid?: readonly Box[];
	/** Other things no plate may lie on, by id. */
	off?: readonly { id: string; box: Box }[];
}

/** From inside the plate to what it names, and how much of it is seen. */
export interface Pole {
	x1: number;
	y1: number;
	x2: number;
	y2: number;
	seen: number;
}

export interface Placed {
	x: number;
	y: number;
	pole: Pole | undefined;
	/** Where the thing was when this was worked out, so the plate can follow it. */
	from: { x: number; y: number };
}

/** What a plate names: its box, where its foot stands, and whether the plate means to lie on it. */
type Named = Box & { ax: number; big: boolean };

interface Try {
	cost: number;
	/** None: the plate is left out, at this cost. */
	at: Box | undefined;
	pole: Pole | undefined;
}

/** What leaving a plate out costs: the first is the one that matters most. */
const LEFT_OUT = [320, 190, 120, 95, 80] as const;
const LIKED = -14;
/** The best few places of each plate that are tried together. */
const FEW = 9;

const within = (low: number, x: number, high: number): number => Math.max(low, Math.min(high, x));

export function meets(a: Box, b: Box, by = 0): boolean {
	return a.l < b.r + by && a.r > b.l - by && a.t < b.b + by && a.b > b.t - by;
}

function shared(a: Box, b: Box): number {
	return Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
}

/** Whether a pole goes through a box, or within `by` of it. */
export function crosses(pole: Pole | undefined, box: Box, by: number): boolean {
	if (!pole) return false;
	for (let i = 0; i <= 14; i++) {
		const x = pole.x1 + ((pole.x2 - pole.x1) * i) / 14;
		const y = pole.y1 + ((pole.y2 - pole.y1) * i) / 14;
		if (x > box.l - by && x < box.r + by && y > box.t - by && y < box.b + by) return true;
	}
	return false;
}

/** From the plate's nearest edge to the near edge of what it names; none where the two all but touch. */
export function poleOf(plate: Box, named: Box & { ax?: number }): Pole | undefined {
	const middle = (plate.l + plate.r) / 2;
	const across = within(named.l + 2, middle, named.r - 2);
	let x: number;
	let y: number;
	if (plate.b <= named.t) {
		x = named.ax !== undefined && named.ax > plate.l + 10 && named.ax < plate.r - 10 ? named.ax : across;
		y = named.t + Math.min(12, (named.b - named.t) * 0.12);
	} else if (plate.t >= named.b) {
		x = across;
		y = named.b - 2;
	} else {
		const wide = named.r - named.l;
		const top = named.ax ?? (named.l + named.r) / 2;
		const left = plate.r <= named.l + 1;
		y = within(named.t + 6, (plate.t + plate.b) / 2, named.b - 6);
		// a chair has only its back up there, and a tower its mast: where the highest point is well off the middle, the pole
		// goes to what stands under that point, and lower down to the near side, where a thing is as wide as its box
		const lean = Math.abs(top - (named.l + named.r) / 2) > wide * 0.2 && y < named.t + (named.b - named.t) * 0.45;
		const inward = lean ? wide : wide * 0.26;
		x = left
			? Math.max(named.l + 2, Math.min(top - 4, named.l + inward))
			: Math.min(named.r - 2, Math.max(top + 4, named.r - inward));
	}
	const seen = Math.hypot(x - within(plate.l, x, plate.r), y - within(plate.t, y, plate.b));
	if (seen < 4) return undefined;
	return { x1: within(plate.l + 12, x, plate.r - 12), y1: within(plate.t + 10, y, plate.b - 10), x2: x, y2: y, seen };
}

/** What a plate names, when it can be named at all: seen, and inside the room. */
function namedAt(spot: Spot | null | undefined, room: Box, big: boolean): Named | undefined {
	if (!spot?.seen || !Number.isFinite(spot.x) || !Number.isFinite(spot.y)) return undefined;
	if (spot.x < room.l - 6 || spot.x > room.r + 6 || spot.y > room.b + 40) return undefined;
	return { ...spot.box, ax: spot.x, big };
}

/** Every place it could stand: `[which kind of place, x, y, what it costs]`. */
function* places(
	ask: PlateAsk,
	named: Named,
	room: Box,
	alone: boolean
): Generator<[PlatePlace, number, number, number]> {
	const { w, h, up = 12 } = ask;
	const wide = named.r - named.l;
	const tall = named.b - named.t;
	const middle = (named.l + named.r) / 2 - w / 2;
	for (const dy of [0, -12, -28, -46, -70])
		for (const dx of [0, -0.3, 0.3, -0.55, 0.55])
			yield ['over', named.ax - w / 2 + dx * w, named.t - up - h + dy, Math.abs(dx) * 16];
	for (const [n, down] of [0.12, 0.35, 0.6, 0.85].entries())
		for (const dx of [9, 20, 38]) {
			const y = named.t + tall * down - h / 2;
			yield ['side', named.r + dx, y, 8 + n * 2];
			yield ['side', named.l - dx - w, y, 8 + n * 2];
		}
	for (const dy of [8, 20])
		for (const dx of [0, -0.3, 0.3]) yield ['under', middle + dx * w, named.b + dy, 13 + Math.abs(dx) * 16];
	// on the island's rock, under its ground, where there is nothing to hide
	if (ask.like === 'rock' && wide > w * 0.72) yield ['rock', middle, named.t + tall * 0.655 - h / 2, 0];
	if (wide > w * 1.04 && tall > h * 1.5) {
		const y = Math.min(named.b, room.b) - h - Math.min(14, tall * 0.08);
		yield ['on', middle, y, 10];
		// half off the corner of a large one it hides less of its face; alone, it is not to stand nearer to something else
		if (!alone && wide > w * 1.6) for (const x of [named.l - w * 0.45, named.r - w * 0.55]) yield ['on', x, y, 5];
	}
}

/** Whether what a pole would end at stands behind something solid. */
function behind(kind: PlatePlace, plate: Box, named: Named, solid: readonly Box[]): boolean {
	const middle = (named.l + named.r) / 2;
	const x = kind === 'under' ? middle : plate.r <= named.l + 1 ? named.l + 4 : named.r - 4;
	const y = kind === 'over' ? named.t : kind === 'under' ? named.b : (plate.t + plate.b) / 2;
	return solid.some((wall) => {
		const tall = wall.b - wall.t;
		return named.b < wall.b - tall * 0.06 && x > wall.l && x < wall.r && y > wall.t + tall * 0.12 && y < wall.b;
	});
}

/** The best few places of one plate, the cheapest first, and leaving it out. */
function triesOf(
	{ ask, spot, named, first, out }: { ask: PlateAsk; spot: Spot; named: Named; first: boolean; out: number },
	all: readonly Named[],
	over: PlateRoom
): Try[] {
	const { room, keep = [], lead, solid = [], off = [] } = over;
	const { was } = ask;
	const found: Try[] = [];
	for (const [kind, x, y, asked] of places(ask, named, room, all.length < 2)) {
		const l = within(room.l, x, room.r - ask.w);
		const plate: Box = { l, t: y, r: l + ask.w, b: y + ask.h };
		const lies = kind === 'on' || kind === 'rock';
		if (plate.t < room.t || plate.b > room.b || keep.some((box) => meets(plate, box, 6))) continue;
		if (!lies && meets(plate, named, 2) && shared(plate, named) > 30) continue;
		if (!first && behind(kind, plate, named, solid)) continue;
		const pole = lies ? undefined : poleOf(plate, named);
		let cost = asked + Math.abs(l - x) * 0.4 + (kind === (ask.like ?? 'over') ? LIKED : 0);
		if (pole) cost += pole.seen * 0.8 + 90 * keep.filter((box) => crosses(pole, box, 2)).length;
		for (const other of off) {
			if (other.id === ask.id) continue;
			if (kind !== 'rock') cost += shared(plate, other.box) / 9;
			if (crosses(pole, other.box, -3)) cost += 70;
		}
		for (const other of all) {
			if (other === named || other.big || named.big) continue;
			cost += Math.min(90, shared(plate, other) / 26);
			if (crosses(pole, other, -3)) cost += 70;
		}
		if (lead && !lies) cost += shared(plate, lead) / 70;
		if (was && Math.hypot(plate.l - spot.x - was.x, plate.t - spot.y - was.y) < 12) cost -= 12;
		found.push({ cost, at: plate, pole });
	}
	return [...fewest(found), { cost: out, at: undefined, pole: undefined }];
}

/** The cheapest few, no two in all but the same place. */
function fewest(all: Try[]): Try[] {
	const few: Try[] = [];
	for (const one of all.sort((a, b) => a.cost - b.cost)) {
		if (few.length === FEW) break;
		const near = few.some((f) => one.at && f.at && Math.hypot(one.at.l - f.at.l, one.at.t - f.at.t) < 7);
		if (!near) few.push(one);
	}
	return few;
}

/** What two plates cost together, or nothing where they cannot both stand there. */
function together(a: Try, b: Try): number | undefined {
	if (!a.at || !b.at) return 0;
	if (meets(a.at, b.at, 7)) return undefined;
	return crosses(a.pole, b.at, 3) || crosses(b.pole, a.at, 3) ? 160 : 0;
}

/** The set of places that costs least together; a way that is already dearer than the best is not followed. */
function cheapest(tries: readonly Try[][]): (Try | undefined)[] {
	let best = Infinity;
	let taken: (Try | undefined)[] = [];
	const now: (Try | undefined)[] = [];
	const next = (i: number, cost: number): void => {
		if (cost >= best) return;
		const mine = tries[i];
		if (!mine) {
			best = cost;
			taken = [...now];
			return;
		}
		if (mine.length === 0) {
			now[i] = undefined;
			next(i + 1, cost);
			return;
		}
		for (const one of mine) {
			let sum = cost + one.cost;
			let stands = true;
			for (const other of now.slice(0, i)) {
				const more = other ? together(one, other) : 0;
				if (more === undefined) {
					stands = false;
					break;
				}
				sum += more;
			}
			if (!stands) continue;
			now[i] = one;
			next(i + 1, sum);
		}
	};
	next(0, 0);
	return taken;
}

/** Where each plate stands, in the order asked, which is their order of weight; nothing for one that is left out. */
export function placed(
	asks: readonly PlateAsk[],
	at: (id: string) => Spot | null | undefined,
	over: PlateRoom
): (Placed | undefined)[] {
	const five = asks.slice(0, MOST);
	const spots = five.map((ask) => at(ask.id));
	const named = five.map((ask, i) => namedAt(spots[i], over.room, ask.like === 'rock'));
	const all = named.filter((n) => n !== undefined);
	const tries = five.map((ask, i) => {
		const [mine, spot] = [named[i], spots[i]];
		return mine && spot ? triesOf({ ask, spot, named: mine, first: i === 0, out: LEFT_OUT[i] ?? 80 }, all, over) : [];
	});
	const taken = cheapest(tries);
	return asks.map((_ask, i) => {
		const one = taken[i];
		const spot = spots[i];
		return one?.at && spot ? { x: one.at.l, y: one.at.t, pole: one.pole, from: { x: spot.x, y: spot.y } } : undefined;
	});
}

/* ---------- when they are there ---------- */

/** What the plates do after a drawn frame: go, follow what they name, come back, or wait for the picture to be still. */
export type Do = 'leave' | 'follow' | 'come' | 'wait';

/** They step aside while the picture moves and come back when it is still: how far the things went since the last frame
 * says which. A slow drift is followed. */
export class Stillness {
	#there = false;
	#calm = 0;

	get there(): boolean {
		return this.#there;
	}

	frame(far: number): Do {
		if (this.#there) {
			if (far <= 3.2) return 'follow';
			this.leave();
			return 'leave';
		}
		this.#calm = far < 0.5 ? this.#calm + 1 : 0;
		return this.#calm > 2 ? 'come' : 'wait';
	}

	come(): void {
		this.#there = true;
	}

	leave(): void {
		this.#there = false;
		this.#calm = 0;
	}
}

/** How far the things went between two frames; far, when one of them has gone out of sight. */
export function farthest(before: ReadonlyMap<string, Spot>, now: ReadonlyMap<string, Spot | null>): number {
	let far = 0;
	for (const [id, spot] of now) {
		const was = before.get(id);
		if (spot && was) far = Math.max(far, Math.hypot(spot.x - was.x, spot.y - was.y));
		else if (was) far = 99;
	}
	return far;
}
