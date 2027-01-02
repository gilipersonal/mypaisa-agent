/** Where everything on a record's own island stands and how large it is at every place of its dial (MA-501): the one sum
 * the 3D and the drawn island are both made from, so a figure is as large in one as in the other. Pure. */
import type { Look } from '#lib/pictures/types.ts';
import type { TimeStop } from '#lib/wealth/picture.ts';
import type { AssetWhat } from '#lib/wealth/what.ts';
import { UP } from '../../through/size.ts';
import { clamp, mix } from '../../through/sums.ts';
import type { Anchor, Bounds, Pose, Vec3 } from '../../through/types.ts';
import { GARDEN, LAWN } from './garden.ts';
import { roleOf, type Role } from './keys.ts';
import { measureOf, type Measure } from './measures.ts';
import { TUBS } from './places.ts';
import { Lengths, type Family, type Tale, type Tried } from './tale.ts';

/** The top of the plot, and how flat the island's rock is pressed. */
export const FOOT = 0.1;
export const SINK = 0.6;
/** A line thinner than this is not drawn. */
export const THIN = 0.004;
/** The lowest coin lies on a base this high, and the heap is this high at its largest on record. */
const HEAP: Vec3 = [1.92, 0, 0.66];
const HEAP_FOOT = FOOT + 0.24;
const HEAP_HIGH = 4.3;
/** With amounts hidden the heap is this high, and so much of it is what was put in: the same for every record. */
const HEAP_HIDDEN = HEAP_HIGH * 0.9;
const PUT_HIDDEN = 0.6;
export const COIN = 0.66;
/** A coin that says nothing but that it came. */
const PLAIN_COIN = 0.16;
const PLAIN_HIGH = 3.2;

/** Near to a part that is read on the pole, at least this much is in sight, and the pole with it. */
const POLE_NEAR = 2.2;
const POLE_WIDE = 0.3;

/** How much taller than today's a try may stand before all of it is drawn smaller. */
const ROOM = 1.15;

interface Setting {
	at: Vec3;
	yaw: number;
	/** As wide and as high as the thing may be. */
	w: number;
	h: number;
}
const SETTINGS = {
	beside: { at: [-0.42, FOOT, -0.32], yaw: 0.34, w: 4.7, h: 4.42 },
	lawn: { at: [0, FOOT, -0.3], yaw: 0.24, w: 4.8, h: 4.5 },
	heap: { at: [-1.02, FOOT + 0.12, -0.42], yaw: 0.2, w: 3.46, h: 3.63 },
	vault: { at: [0, FOOT + 0.12, -0.4], yaw: 0.22, w: 4.5, h: 4.3 },
	square: { at: [-0.3, FOOT + 0.05, -0.35], yaw: 0.26, w: 4.07, h: 4.22 },
	court: { at: [0, FOOT + 0.06, -0.5], yaw: 0.24, w: 5.2, h: 4.55 }
} satisfies Record<string, Setting>;

/** How high a tree stands that is seen `z` in front of the thing: one behind it is seen higher up. */
const seenAt = (high: number, z: number): number => FOOT + high - z * Math.tan(UP);
const TUB_HIGH = 2.2;
/** The highest of the trees round it: where the thing itself is low the camera holds them, so that none stands on the words. */
const TREES: Partial<Record<Family, number>> = {
	home: Math.max(...GARDEN.map(({ high, at }) => seenAt(high, at[1]))),
	building: Math.max(...GARDEN.map(({ high, at }) => seenAt(high, at[1]))),
	pension: Math.max(...LAWN.map(({ high, at }) => seenAt(high, at[1]))),
	held: Math.max(...TUBS.map(([, z]) => seenAt(TUB_HIGH, z)))
};

/** One of the pictures the thing is made of: cut off at a height where another goes on from it. */
export interface Copy {
	what: AssetWhat;
	look: Look;
	role: Role;
	from: number | null;
	to: number | null;
}

export interface Heap {
	/** The stop each coin comes with. */
	comes: readonly number[];
	/** Each is as thick as its amount; else they only say that they came. */
	true: boolean;
}

/** How finely a picture that changes is drawn anew. */
const FINE = 120;
/** As it opens, for what is made once and then only moved. */
const restAt = (pos: number): Pose => ({ pos, sway: 0, free: 0, spin: 0, hidden: 0, night: false, lit: () => 0 });
const finely = (part: number): number => Math.round(part * FINE) / FINE;

export class Plan {
	readonly tale: Tale;
	readonly lengths: Lengths;
	readonly at: Vec3;
	readonly yaw: number;
	readonly measure: Measure;
	/** The measuring pole beside a thing whose picture has no height of its own to read. */
	readonly pole: Vec3 | null;
	readonly heap: Heap | null;
	readonly heapAt: Vec3 = HEAP;
	readonly heapFoot = HEAP_FOOT;
	readonly heapHigh = HEAP_HIGH;
	readonly #k: number;
	readonly #hidden: () => boolean;

	/** `hidden`: whether amounts are. The camera asks it, which holds the picture as it will stand, not as it is on the way. */
	constructor(tale: Tale, hidden: () => boolean = () => false) {
		this.tale = tale;
		this.#hidden = hidden;
		this.lengths = new Lengths(tale);
		const { family } = tale;
		this.heap = heapOf(tale);
		// one day's figure with no line has nothing to be measured by
		const standing = ['home', 'building', 'pension'].includes(family) && (tale.last > 0 || this.lengths.lined);
		this.pole = standing ? [2.72, FOOT, 0.72] : null;
		const { at, yaw, w, h } = this.#setting(standing);
		this.at = at;
		this.yaw = yaw;
		this.measure = measureOf(tale.what, tale.country);
		this.#k = Math.min(w / this.measure.w, h / this.measure.h);
	}
	#setting(standing: boolean): Setting {
		const { family } = this.tale;
		if (standing) return SETTINGS.beside;
		if (family === 'pension' || family === 'home' || family === 'building') return SETTINGS.lawn;
		if (family === 'term') return this.heap ? SETTINGS.heap : SETTINGS.vault;
		return family === 'money' ? SETTINGS.court : SETTINGS.square;
	}

	/* ---------- how large it is ---------- */

	/** Money lent for a term stays as it was put in, and what is known on one day only has nothing to be measured by. */
	get grows(): boolean {
		return this.tale.family !== 'term' && this.tale.family !== 'money';
	}
	/** Its front covers its figure: the scale goes with the root. */
	#scaleOf(size: number): number {
		if (!this.grows) return this.#k;
		const { most } = this.lengths;
		return this.#k * Math.min(1, ROOM * Math.sqrt(most)) * Math.sqrt(Math.max(0.01, size) / most);
	}
	/** While amounts are hidden, as large as its plot allows: its own largest figure, which the scale is cut to, says something
	 * of its amounts too. */
	scale(pose: Pose): number {
		return mix(this.#scaleOf(this.lengths.size(pose)), this.#k, pose.hidden);
	}
	/** How high it stands over its foot. */
	high(pose: Pose): number {
		return this.scale(pose) * this.measure.h;
	}
	/** Where it stood at each date on record. */
	get notches(): readonly number[] {
		return [...new Set(this.lengths.record.map((size) => this.#scaleOf(size) * this.measure.h))];
	}
	/** Whether a notch is seen: on the wood, never over it, and not while amounts are hidden. */
	notched(pose: Pose, notch: number): boolean {
		return pose.hidden < 0.5 && notch <= this.high(pose) + 0.03;
	}
	/** The part of it under the gold line. */
	line(pose: Pose): number {
		if (!this.pole) return 0;
		const line = this.lengths.line(pose);
		return line > THIN ? line : 0;
	}
	/** A point in the thing's own measure, on the island. */
	place([x, y, z]: Vec3, k: number): Vec3 {
		const [cos, sin] = [Math.cos(this.yaw), Math.sin(this.yaw)];
		return [this.at[0] + (x * cos + z * sin) * k, this.at[1] + y * k, this.at[2] + (z * cos - x * sin) * k];
	}

	/* ---------- its picture ---------- */

	#look(pose: Pose): Look {
		const { tale, lengths } = this;
		const look: Look = { id: tale.id, country: tale.country, form: tale.form };
		if (tale.family === 'term') return { ...look, ...this.#term(pose) };
		// a page with one date has its thing arrive: the coin comes down, the seat comes to rest
		const arriving = tale.last === 0 && (pose.come ?? 1) < 1 ? { t: finely(pose.come ?? 1) } : {};
		if (tale.family === 'pension') {
			const open = tale.gate !== null && lengths.open(pose) > 0.5;
			return { ...look, ...arriving, ...(open ? { lock: false } : {}) };
		}
		if (tale.family === 'building') return { ...look, ...arriving, form: undefined, full: this.#walls(pose) };
		if (tale.family !== 'held') return { ...look, ...arriving };
		const gain = lengths.gain(pose);
		return { ...look, ...arriving, ...(gain === null ? {} : { up: gain > THIN ? finely(gain) : 0 }) };
	}
	#term(pose: Pose): Look {
		const { what, last } = this.tale;
		const gone = this.lengths.gone(pose);
		const open = this.lengths.open(pose);
		const full = gone === undefined ? {} : { full: finely(gone) };
		if (what === 'ppf') return { ...full, ...(open > 0.5 ? { lock: false } : {}) };
		// its moment of arriving, turned round: the door, the lid and the canopy go back to where they came from
		if (what !== 'mis' && open > 0) return { ...full, t: finely(1 - open) };
		return last === 0 && (pose.come ?? 1) < 1 ? { ...full, t: finely(pose.come ?? 1) } : full;
	}
	/** How much of a home being built has its walls; unknown, its picture shows half. */
	#walls(pose: Pose): number | undefined {
		const gone = this.lengths.gone(pose);
		return gone === undefined ? undefined : finely(gone);
	}
	/** What stands there, from the ground up. */
	copies(pose: Pose): Copy[] {
		const { what, family } = this.tale;
		const look = this.#look(pose);
		const high = this.high(pose);
		const open = family === 'building' ? this.lengths.open(pose) : 0;
		if (open > 0) {
			// it is finished from the ground up, under its crane
			const level = high * open;
			const home = { what: this.#built(), look: { ...look, full: undefined }, role: 'whole', from: null } as const;
			const site = { what, look, role: 'whole', from: level, to: null } as const;
			return open < 1 ? [{ ...home, to: level }, site] : [{ ...home, to: null }];
		}
		const line = this.line(pose);
		if (!line) return [{ what, look, role: family === 'term' ? 'gate' : 'whole', from: null, to: null }];
		const [under, over]: [Role, Role] = family === 'pension' ? ['in', 'grew'] : ['owed', 'own'];
		const level = high * line;
		return [
			{ what, look, role: under, from: null, to: level },
			{ what, look, role: over, from: level, to: null }
		];
	}
	#built(): AssetWhat {
		const { form } = this.tale;
		return form === undefined || form === 'silver' || form === 'building' ? 'flat' : form;
	}

	/* ---------- its coins ---------- */

	/** Where each coin lies, from the put-in's top: one more than there are coins. */
	levels(pose: Pose): number[] {
		const { heap, lengths } = this;
		if (!heap) return [];
		if (!heap.true) {
			const thick = Math.min(PLAIN_COIN, PLAIN_HIGH / heap.comes.length);
			return [HEAP_FOOT, ...heap.comes.map((_, i) => HEAP_FOOT + thick * (i + 1))];
		}
		if (pose.hidden > 0.5) {
			const each = (1 - PUT_HIDDEN) / heap.comes.length;
			return this.tale.stops.map((_, i) => HEAP_FOOT + HEAP_HIDDEN * (PUT_HIDDEN + each * i));
		}
		const unit = (HEAP_HIGH * Math.min(1, ROOM * lengths.most)) / lengths.most;
		return this.tale.stops.map((_, i) => HEAP_FOOT + lengths.step(pose, i) * unit);
	}
	/** How thick each is on record, what was put in first: what its edge is cut for. */
	get thick(): number[] {
		const levels = this.levels(restAt(this.tale.now));
		return levels.map((level, i) => Math.max(0.01, level - (levels[i - 1] ?? HEAP_FOOT)));
	}
	/** How far a coin has come: 0 not yet, 1 it lies there. */
	came(pose: Pose, coin: number): number {
		const stop = this.heap?.comes[coin] ?? 0;
		return stop === 0 ? 1 : clamp(pose.pos - stop + 1, 0, 1);
	}
	/** The top of what lies there. */
	heapTop(pose: Pose): number {
		const levels = this.levels(pose);
		if (this.heap?.true && pose.hidden > 0.5) return HEAP_FOOT + HEAP_HIDDEN;
		const there = this.heap?.comes.filter((_, i) => this.came(pose, i) > 0.9).length ?? 0;
		return levels[there] ?? HEAP_FOOT;
	}

	/* ---------- where the page's words point, and what the camera holds ---------- */

	/** With amounts hidden nothing of them is in it: neither the thing's own size nor the heap's. */
	get bounds(): Bounds {
		const { tallest, most } = this.lengths;
		const hidden = this.#hidden();
		const k = hidden ? this.#k : this.#scaleOf(this.grows ? Math.max(tallest, most) : 1);
		const thing = this.at[1] + k * this.measure.h;
		const coins = hidden ? HEAP_HIDDEN : (HEAP_HIGH * Math.min(1, ROOM * most) * tallest) / most;
		const heap = this.heap?.true ? HEAP_FOOT + coins + 0.1 : 0;
		const trees = TREES[this.tale.family] ?? 0;
		return { top: Math.max(thing, heap, trees) + (this.pole ? 0.2 : 0.05), depth: 2.95, r: 5.5, foot: 1 };
	}
	/** On the right of the thing, at a part of its height. */
	#edge(part: number, k: number): Vec3 {
		return this.place([this.measure.w * 0.42, this.measure.h * part, 0.4], k);
	}
	#coin(pose: Pose, from: number, to: number, r: number): Anchor {
		const y = (from + to) / 2;
		return { at: [HEAP[0], y, HEAP[2]], tip: [HEAP[0] + COIN * 0.96, y, HEAP[2] + 0.1], r };
	}
	#heapAnchor(role: Role, pose: Pose): Anchor | null {
		const levels = this.levels(pose);
		const [first, last] = [levels[0] ?? HEAP_FOOT, levels.at(-1) ?? HEAP_FOOT];
		const top = this.heapTop(pose);
		if (role === 'in' && this.heap?.true) return this.#coin(pose, HEAP_FOOT, first, 2.5);
		if (role === 'grew') return this.#coin(pose, first, Math.max(top, first + 0.1), 1.5);
		if (role === 'due' && last > top) {
			// of coins all alike only the next one is outlined
			const next = this.heap?.true ? last : (levels.find((level) => level > top + 1e-9) ?? last);
			return this.#coin(pose, top, next, 1.5);
		}
		return null;
	}
	/** Near to it, the pole it is measured on is in sight too. */
	#withPole({ at: [x, y, z], tip, r }: Anchor): Anchor {
		if (!this.pole) return { at: [x, y, z], tip, r };
		const wide = Math.max(r, POLE_NEAR);
		return { at: [Math.max(x, this.pole[0] + POLE_WIDE - wide), y, z], tip, r: wide };
	}
	/** Its two parts, either side of the line: on the pole, or on the thing itself. */
	#partAnchor(role: Role, pose: Pose): Anchor | null {
		const [k, high] = [this.scale(pose), this.high(pose)];
		const line = this.pole ? this.line(pose) : 1 - (this.lengths.gain(pose) ?? 0);
		const over = role === 'own' || role === 'grew';
		if (role === 'whole' || line <= 0 || (over && line >= 1)) {
			if (role === 'owed' || role === 'grew') return null;
			const tip: Vec3 = this.pole
				? [this.pole[0] + 0.1, FOOT + high * (role === 'whole' ? 0.9 : 0.6), this.pole[2]]
				: this.#edge(0.62, k);
			return this.#withPole({ at: this.place([0, this.measure.h * 0.5, 0], k), tip, r: Math.max(1.8, high * 0.72) });
		}
		const part = over ? (1 + line) / 2 : line / 2;
		const tip: Vec3 = this.pole ? [this.pole[0] + 0.1, FOOT + high * part, this.pole[2]] : this.#edge(part, k);
		return this.#withPole({ at: this.place([0, this.measure.h * part, 0.3], k), tip, r: Math.max(1.3, high * 0.56) });
	}
	anchor(key: string, pose: Pose): Anchor | null {
		const coin = this.heap?.comes.findIndex((stop) => this.tale.stops[stop]?.id === key) ?? -1;
		if (coin >= 0) {
			const levels = this.levels(pose);
			return this.#coin(pose, levels[coin] ?? HEAP_FOOT, levels[coin + 1] ?? HEAP_FOOT, 1.25);
		}
		const role = roleOf(key, this.tale);
		if (role === null) return null;
		if (role === 'gate') {
			if (this.tale.family !== 'term' && this.tale.family !== 'pension') return null;
			const { w, h } = this.measure;
			const k = this.scale(pose);
			return { at: this.place([0, h * 0.5, 0.5], k), tip: this.place([-w * 0.42, h * 0.62, 0.4], k), r: h * k * 0.62 };
		}
		const there = this.heap ? this.#heapAnchor(role, pose) : null;
		return there ?? (role === 'due' ? null : this.#partAnchor(role, pose));
	}

	try(to: Tried | null): void {
		this.lengths.try(to);
	}
}

/** Interest and payouts are coins that come, and a premium is one that goes in. */
function heapOf(tale: Tale): Heap | null {
	if (tale.family !== 'term' || tale.last === 0) return null;
	if (tale.coins) return { comes: tale.stops.slice(1).map((_, i) => i + 1), true: true };
	// the last payout is paid on the day it ends
	const came = (mark: TimeStop['mark']): boolean =>
		mark === 'payout' || mark === 'premium' || (tale.payouts && mark === 'end');
	const comes = tale.stops.flatMap(({ mark }, i) => (came(mark) ? [i] : []));
	return comes.length ? { comes, true: false } : null;
}

/** A coin on its way down: how far over its place it still is, and whether it is seen yet. */
export function falling(came: number): { seen: boolean; over: number } {
	const t = clamp((came - 0.12) / 0.8, 0, 1);
	return { seen: came > 0.12, over: (1 - t * t) * 2.1 };
}
/** What grows round a home has grown this much of its full height. */
export const grown = (age: number, from: number): number => mix(from, 1, Math.pow(age, 0.7));

/** Where the sun is: low on the first day, high today, and long and warm on the last day of a term. */
export function hourAt(tale: Tale, place: number): number {
	const { now, last, family } = tale;
	if (last === 0) return 0.12;
	if (place <= now) return mix(-0.3, 0.12, now > 0 ? Math.max(0, place) / now : 1);
	return mix(0.12, family === 'term' ? 0.92 : 0.3, clamp((place - now) / Math.max(1, last - now), 0, 1));
}
