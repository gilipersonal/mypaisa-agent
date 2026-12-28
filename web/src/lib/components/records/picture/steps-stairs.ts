/** Where a deposit's stairs stand (MA-489, 1a): a step a quarter, as tall as the interest it adds, a flight a year. The
 * api's heights are the deposit's whole value; the stairs start at what was put in, which the cut across it says. All in
 * px from the drawing's foot. */
import type { StepsDraw } from '#lib/wealth/picture.ts';
import type { TriedStep, WhatIf } from '#lib/wealth/trail.ts';

export const A_YEAR = 4;
/** The space a pressed thin step opens to. */
export const OPEN_PX = 20;
/** The least height a year's words need in the column beside the stairs. */
const YEAR_PX = 20;

export interface Stair {
	/** Its foot and its height, px. */
	y: number;
	h: number;
}

export interface Stairs {
	/** One year or less: tall steps with their interest written in them. */
	single: boolean;
	/** How many years, each a flight. */
	flights: number;
	/** The top of what was put in, where the first step stands. */
	foot: number;
	/** The record's own steps, and the steps now drawn: the tried ones while a rate is tried. */
	own: readonly Stair[];
	now: readonly Stair[];
	/** The whole drawing's height. */
	height: number;
}

export const topOf = (steps: readonly Stair[], foot: number): number => {
	const last = steps.at(-1);
	return last ? last.y + last.h : foot;
};

/** Each step's part of all the interest, of the record's own total: equal when the heights are hidden or not sent. */
function lengths(heights: readonly number[], put: number | undefined, own: number, masked: boolean): number[] {
	const equal = heights.map(() => 1 / heights.length);
	if (masked || put === undefined || own <= put) return equal;
	return heights.map((y, i) => Math.max(0, y - (heights[i - 1] ?? put)) / (own - put));
}

/** The steps tried are on the slider's own scale, which reaches its highest stop: what the record's own maturity
 * measures there puts them back on the record's. */
function scaleOf(own: number, whatIf: WhatIf | undefined): number {
	const there = whatIf?.real ? whatIf.stops[whatIf.at]?.steps?.at(-1)?.y : undefined;
	return there ? own / there : 1;
}

export interface StairsAsk {
	masked: boolean;
	/** The What if is open, so the drawing keeps room for its highest stop. */
	trying: boolean;
	tried?: readonly TriedStep[] | undefined;
	whatIf?: WhatIf | undefined;
}

export function stairsOf(draw: StepsDraw, { masked, trying, tried, whatIf }: StairsAsk): Stairs {
	const count = draw.steps.length;
	const flights = Math.max(1, Math.ceil(count / A_YEAR));
	const single = flights === 1;
	const [foot, between, apart] = single ? [88, 2, 0] : [84, 1, 3];
	const start = foot + (single ? 2 : 4);
	const gaps = (flights - 1) * apart;
	const rise = single ? Math.min(92, count * 30) : Math.max(112, flights * YEAR_PX);

	const mine = draw.steps.map((s) => s.y);
	const own = mine.at(-1) ?? 1;
	const back = scaleOf(own, whatIf);
	const partsOf = (steps: readonly { y: number }[]) =>
		lengths(
			steps.map((s) => s.y * back),
			draw.putY,
			own,
			masked
		);
	const open = trying && !masked;
	const reach = open
		? Math.max(1, ...(whatIf?.stops ?? []).map(({ steps = [] }) => partsOf(steps).reduce((all, h) => all + h, 0)))
		: 1;
	const room = Math.min(60, Math.round((reach - 1) * rise));
	const unit = (rise + room - gaps) / reach;

	const stand = (parts: readonly number[]): Stair[] => {
		let y = start;
		return parts.map((part, i) => {
			if (i > 0 && i % A_YEAR === 0) y += apart;
			const step = { y, h: Math.max(2, part * unit - between) };
			y += part * unit;
			return step;
		});
	};
	const ownStairs = stand(lengths(mine, draw.putY, own, masked));
	return {
		single,
		flights,
		foot,
		own: ownStairs,
		now: open && tried?.length === count ? stand(partsOf(tried)) : ownStairs,
		height: start + rise + room + (single ? 28 : 26)
	};
}

/** Which steps a key lights, and how far each stands up from its place, px. */
export function liftOf(
	key: string | undefined,
	stairs: Stairs,
	done: number
): { step?: number; year?: number; on: boolean[]; up: number[] } {
	const { now, single } = stairs;
	const nth = (word: string) => (key?.startsWith(`${word}:`) ? Number(key.slice(word.length + 1)) : undefined);
	const [step, year] = [nth('step'), nth('year')];
	const mine = (i: number) =>
		(single && i === step) || Math.floor(i / A_YEAR) === year || key === 'interest' || (key === 'sofar' && i < done);
	const on = now.map((_, i) => mine(i));
	const [first, last] = [on.indexOf(true), on.lastIndexOf(true)];
	const opens = single || step === undefined ? 0 : Math.max(0, OPEN_PX - (now[step]?.h ?? OPEN_PX));
	const up = now.map((_, i) => {
		if (!single && step !== undefined) return i > step ? opens : 0;
		if (first < 0 || i < first) return 0;
		return i > last ? 8 : key === 'interest' && !single ? 0 : 4;
	});
	return { ...(step === undefined ? {} : { step }), ...(year === undefined ? {} : { year }), on, up };
}

/** The dates that fit under the stairs, by their place across (per cent): the first and the last always, and between
 * them each one at least `room` from its neighbours. */
export function ticksOf(places: readonly number[], room: number): number[] {
	const end = places.length - 1;
	const kept: number[] = [];
	places.forEach((x, i) => {
		const before = places[kept.at(-1) ?? -1] ?? -Infinity;
		const after = i === end ? Infinity : (places[end] ?? 0);
		if (i === 0 || i === end || (x - before >= room && after - x >= room)) kept.push(i);
	});
	return kept;
}

/** Labels one above another, each as near its own place as the others let it be. */
export function spread(places: readonly number[], room: number): number[] {
	const out: number[] = [];
	for (const y of places) out.push(Math.max(y, (out.at(-1) ?? -Infinity) + room));
	return out;
}
