/** What a record's own island is told (MA-501): its dated facts put on the rim, and the lengths it is drawn from at every
 * place between them. Every length is the api's, from zero. Between two dates nothing is claimed: the thing only passes
 * from the one to the other. Pure. */
import type { Timeline, TimeStop } from '#lib/wealth/picture.ts';
import type { AssetWhat, WhatForm } from '#lib/wealth/what.ts';
import { toneFor } from '#lib/pictures/tone.ts';
import type { IsleTone } from '#lib/world/types.ts';
import { clamp, mix, soft } from '../../through/sums.ts';
import type { Pose } from '../../through/types.ts';
import { signsOf, type Sign } from './signs.ts';

/** A What if: the island at a figure nobody has on record, on the timeline's own scale. */
export interface Tried {
	size?: number;
	line?: number;
	/** The heights of a deposit's quarters at the rate tried. */
	steps?: readonly number[];
}

/** What a thing does as its dates go by. */
export type Family = 'home' | 'building' | 'held' | 'pension' | 'term' | 'money';
const FAMILY: Record<AssetWhat, Family> = {
	house: 'home',
	flat: 'home',
	villa: 'home',
	plot: 'home',
	building: 'building',
	savings_account: 'money',
	cash: 'money',
	rent_deposit: 'money',
	fixed_deposit: 'term',
	fixed_saver: 'term',
	mis: 'term',
	kvp: 'term',
	ppf: 'term',
	life_policy: 'term',
	ulip: 'term',
	share: 'held',
	mutual_fund: 'held',
	oeic: 'held',
	etf: 'held',
	commodity: 'held',
	investment_account: 'held',
	workplace_pension: 'pension',
	sipp: 'pension',
	nps: 'pension'
};

/** A payment as a stone of the path: from its own place to the next one's. */
export interface Flow {
	from: number;
	to: number;
	out: boolean;
}

export interface Tale {
	id: string;
	what: AssetWhat;
	form: WhatForm | undefined;
	country: 'UK' | 'IN';
	tone: IsleTone;
	family: Family;
	/** It is a heap of coins, a thicker one for each time interest came. */
	coins: boolean;
	/** Its dates pay its interest out, so what was put in stays as it was and each payout is a coin beside it. */
	payouts: boolean;
	stops: readonly TimeStop[];
	signs: readonly Sign[];
	last: number;
	now: number;
	/** How far a place turns the ground, in radians. */
	step: number;
	/** How far the path goes back before the first date: its payments came first. */
	lead: number;
	flows: readonly Flow[];
	/** The place where its term ends, its home is handed over or its pension opens; null where there is none. */
	gate: number | null;
}

const DEGREE = Math.PI / 180;
const ROUND = 334 * DEGREE;
/** A date turns the ground by this much at the least, so that two marks never touch, and at the most. */
const STEP: readonly [number, number] = [14 * DEGREE, 50 * DEGREE];
/** Further round than this a mark is behind the thing, and the next time round begins. */
export const BEHIND = 167 * DEGREE;

/** An item of a list at a whole place, held to its ends. */
const at = <X>(list: readonly X[], i: number): X | undefined => list[clamp(i, 0, list.length - 1)];

/** Where a point of the ruler is among the stops on either side of it. */
function placeOf(stops: readonly TimeStop[], ruler: number, lead: number): number {
	const last = stops.length - 1;
	let i = 0;
	while (i < last - 1 && (stops[i + 1]?.at ?? 1) <= ruler) i++;
	const [from, to] = [stops[i]?.at ?? 0, stops[i + 1]?.at ?? 1];
	return clamp(i + (ruler - from) / Math.max(1e-3, to - from), -lead, last);
}

/** The narrowest stone of the path, as a part of a place: thinner, and payments are one stone. */
const LEAST = 0.05;

function flowsOf(time: Timeline, lead: number, now: number): Flow[] {
	const places = (time.flows ?? [])
		.map(({ at: ruler, way }) => ({ from: placeOf(time.stops, ruler, lead), out: way === 'out' }))
		.filter(({ from }) => from < now)
		.sort((a, b) => a.from - b.from);
	const kept: { from: number; out: boolean }[] = [];
	for (const flow of places) {
		const before = kept.at(-1);
		if (before?.out !== flow.out || flow.from - before.from >= LEAST) kept.push(flow);
	}
	return kept.map(({ from, out }, i) => ({ from, to: kept[i + 1]?.from ?? now, out }));
}

const GATES: readonly TimeStop['mark'][] = ['end', 'handover', 'unlock'];

export function taleOf(o: { what: AssetWhat; form?: WhatForm; where?: string; id: string; time: Timeline }): Tale {
	const { stops } = o.time;
	const last = Math.max(0, stops.length - 1);
	const now = clamp(Math.round(o.time.here), 0, last);
	const first = stops[0]?.at ?? 0;
	const lead = last > 0 && o.time.flows?.some((flow) => flow.at < first) ? 1.1 : 0;
	const gate = stops.findLastIndex(({ mark }) => GATES.includes(mark));
	// the api says coins of both: what a date does is in its mark
	const payouts = stops.some(({ mark }) => mark === 'payout');
	return {
		id: o.id,
		what: o.what,
		form: o.form,
		country: o.where === 'IN' ? 'IN' : 'UK',
		tone: toneFor(o.what) as IsleTone,
		family: FAMILY[o.what],
		coins: o.time.shows === 'coins' && last > 0 && !payouts,
		payouts,
		stops,
		signs: signsOf(o.time),
		last,
		now,
		step: clamp(ROUND / (stops.length + lead), ...STEP),
		lead,
		flows: last > 0 ? flowsOf(o.time, lead, now) : [],
		gate: gate < 0 ? null : gate
	};
}

/** Whether a place of the rim is round the front, or the next time round hides it. */
export function shows(tale: Tale, place: number, pos: number): boolean {
	return (tale.last + tale.lead) * tale.step <= ROUND + 1e-6 || Math.abs(place - pos) * tale.step < BEHIND;
}

/* ---------- a length at a place ---------- */

/** The list at a place between two stops. */
export function between(list: readonly number[], pos: number): number {
	const i = clamp(Math.floor(pos), 0, Math.max(0, list.length - 1));
	return mix(at(list, i) ?? 0, at(list, i + 1) ?? 0, clamp(pos - i, 0, 1));
}

/** Each stop's own length, and the last one before it where it has none; `first` where there was none yet. */
function held(list: readonly (number | undefined)[], first: number): number[] {
	let before = list.find((one) => one !== undefined) ?? first;
	return list.map((one) => (before = one ?? before));
}

/** A share that is only there at some of the dates comes up as the dial gets there, and is never spread over the way. */
function shareAt(list: readonly (number | undefined)[], pos: number): number {
	const i = clamp(Math.floor(pos), 0, Math.max(0, list.length - 1));
	const [a, b] = [at(list, i), at(list, i + 1)];
	const t = clamp(pos - i, 0, 1);
	if (a === undefined) return b === undefined ? 0 : b * soft(t * 1.8 - 0.8);
	return b === undefined ? a * (1 - soft(t * 1.8)) : mix(a, b, t);
}

/** One try followed by another before the first was drawn in full: it goes on from where it had got to. */
function halfWay(was: Tried, is: Tried, t: number): Tried {
	const part = (a: number | undefined, b: number | undefined) =>
		a === undefined || b === undefined ? b : mix(a, b, t);
	const [size, line] = [part(was.size, is.size), part(was.line, is.line)];
	return {
		...(size === undefined ? {} : { size }),
		...(line === undefined ? {} : { line }),
		...(is.steps ? { steps: is.steps.map((step, i) => part(was.steps?.[i], step) ?? step) } : {})
	};
}

export class Lengths {
	readonly #tale: Tale;
	/** The figure of each stop against the largest there is; 1 for every one where no length was sent. */
	readonly #sizes: readonly number[];
	readonly #lines: readonly (number | undefined)[];
	readonly #gone: readonly number[] | null;
	#was: Tried = {};
	#is: Tried = {};
	/** How far a try has come, 0 to 1, as it was last drawn. */
	#told = 1;

	constructor(tale: Tale) {
		this.#tale = tale;
		this.#sizes = held(
			tale.stops.map(({ size }) => size),
			1
		);
		this.#lines = tale.stops.map(({ line }) => line);
		const gone = tale.stops.map((stop) => stop.gone);
		this.#gone = gone.some((one) => one !== undefined) ? held(gone, 0) : null;
	}

	/** The largest figure on record, on the api's scale: under 1 where a What if goes higher. */
	get most(): number {
		return Math.max(0.02, ...this.#sizes);
	}
	/** The largest there is to draw, a try's with it. */
	get tallest(): number {
		return Math.max(this.most, this.#is.size ?? 0, ...(this.#is.steps ?? []));
	}
	/** Something of it has a line: what is owed on it, or what was put in. */
	get lined(): boolean {
		return this.#lines.some((one) => one !== undefined);
	}

	try(to: Tried | null): void {
		this.#was = halfWay(this.#was, this.#is, this.#told);
		this.#is = to ?? {};
		this.#told = 0;
	}
	/** From the try that was to the one that is, as far as the frame has come. */
	#mixed(pose: Pose, of: (tried: Tried) => number): number {
		this.#told = pose.told ?? 1;
		return mix(of(this.#was), of(this.#is), this.#told);
	}

	/** The figure at the place; 1 while amounts are hidden. */
	size(pose: Pose): number {
		const real = between(this.#sizes, pose.pos);
		return mix(
			this.#mixed(pose, (tried) => tried.size ?? real),
			1,
			pose.hidden
		);
	}
	/** The figure of one stop: the height a coin lies at. */
	step(pose: Pose, i: number): number {
		const real = this.#sizes[i] ?? 0;
		const { length } = this.#sizes;
		return this.#mixed(
			pose,
			({ steps }) =>
				// a deposit's first day is no quarter: what was put in stays as it is
				(steps && (steps.length === length ? steps[i] : i > 0 ? steps[i - 1] : undefined)) ?? real
		);
	}
	/** What was there at a stop, on record: the notches of the pole. */
	get record(): readonly number[] {
		return this.#sizes;
	}
	/** What is owed, as a part of the figure; 0 where none is on record, and while amounts are hidden. */
	line(pose: Pose): number {
		const real = shareAt(this.#lines, pose.pos);
		const line = this.#mixed(pose, (tried) => tried.line ?? real);
		return clamp(line, 0, 1) * (1 - pose.hidden);
	}
	/** What it grew by, as a part of the figure; null where what was put in is not on record, and while amounts are hidden. */
	gain(pose: Pose): number | null {
		const near = [Math.floor(pose.pos), Math.ceil(pose.pos)].some((i) => at(this.#lines, i) !== undefined);
		if (pose.hidden > 0.5 || (!near && this.#is.line === undefined)) return null;
		const real = shareAt(
			this.#lines.map((one) => (one === undefined ? undefined : 1 - one)),
			pose.pos
		);
		const gain = this.#mixed(pose, ({ line }) => (line === undefined ? real : 1 - line));
		return clamp(gain, 0, 1) * (1 - 2 * pose.hidden);
	}
	/** How much of its term is behind it; undefined where no term is on record. */
	gone(pose: Pose): number | undefined {
		return this.#gone ? clamp(between(this.#gone, pose.pos), 0, 1) : undefined;
	}
	/** How old it is, 0 on the first day to 1 today: what grows round a home. */
	age(pose: Pose): number {
		const { stops, now } = this.#tale;
		const days = stops.map((stop) => stop.at);
		const [from, to] = [days[0] ?? 0, days[now] ?? 1];
		if (now === 0) return 1;
		const age = (between(days, pose.pos) - from) / Math.max(1e-3, to - from);
		return mix(clamp(age, 0, 1.15), 1, pose.hidden);
	}
	/** How far its gate has come open: only as the dial gets to the day. */
	open(pose: Pose): number {
		const { gate, last } = this.#tale;
		if (gate === null) return 0;
		if (last === 0) return this.#tale.stops[0]?.done ? 1 : 0;
		return soft(clamp(pose.pos - gate + 1, 0, 1) * 1.55 - 0.55);
	}
}
