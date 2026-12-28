/** Shares or units as a block (MA-489, 1a): as wide as the number held and as tall as the price, so its area is the value.
 * Every height is the api's, 0 to 1 of the drawing's scale; this cuts the width into blocks, places the parts one over the
 * other, and finds which words the page already has for them. It works out no amount. */
import { formatMoney } from '#lib/formatting/money.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { RecordSheet } from '#lib/wealth/records.ts';
import type { WhatIfStop } from '#lib/wealth/trail.ts';

/** The most blocks a holding is cut into; more would be lines. */
const MOST = 25;
/** The fewest, where the number can be cut finer: 1.6 shares are eight blocks of 0.2. */
const FEWEST = 5;

export interface Blocks {
	/** How many shares a block stands for: 1, 2, 5, 10, 20, 50 and so on. */
	each: number;
	/** Each block's width against a whole one: what is left over is a thinner one. */
	cols: number[];
}

/** While amounts are hidden the count goes too, since a price is public: always the same twelve. */
export const HIDDEN: Blocks = { each: 0, cols: Array.from({ length: 12 }, () => 1) };

/** The number in "1,240.5 units"; none when it is masked. */
export function countOf(held: string): number | undefined {
	const n = Number.parseFloat(held.replaceAll(',', ''));
	return Number.isFinite(n) && n > 0 ? n : undefined;
}

/** 1, 2, 5, 10, 20 and so on, and under one 0.5, 0.2, 0.1; `FINEST` is 0.001. */
const FINEST = -9;
const stepOf = (k: number): number => ([1, 2, 5][((k % 3) + 3) % 3] ?? 1) * 10 ** Math.floor(k / 3);

export function blocksOf(n: number): Blocks {
	let k = 0;
	while (n / stepOf(k) > MOST) k++;
	while (n / stepOf(k) < FEWEST && k > FINEST) k--;
	const each = stepOf(k);
	const whole = Math.floor(n / each + 1e-6);
	const over = n / each - whole;
	const cols = Array.from({ length: whole }, () => 1);
	return { each, cols: over > 1e-6 ? [...cols, over] : cols };
}

/** "10 to a block", beside the count. */
export function eachText({ each, cols }: Blocks): string | undefined {
	if (each === 0 || cols.length < 2) return undefined;
	return each === 1 ? 'a block each' : `${String(Number(each.toPrecision(1)))} to a block`;
}

/** The parts of a block, 0 to 1 up the plot: what went in up to `low`, and the gain or the loss from there to `high`. */
export interface Stack {
	paid: number;
	now: number;
	low: number;
	high: number;
	fell: boolean;
	/** The gain is too thin to hold its own words, which then stand over it. */
	tight: boolean;
}

/** `room` is how much of the plot a label needs. */
export function stackOf(now: number, paid: number | undefined, room: number): Stack {
	const p = paid ?? now;
	return { paid: p, now, low: Math.min(p, now), high: Math.max(p, now), fell: now < p, tight: now - p <= room };
}

/** Heights that say nothing but which way it went, for amounts hidden. */
export function hiddenHeights(put: boolean, up: boolean | undefined): { now: number; paid: number | undefined } {
	if (!put || up === undefined) return { now: 0.7, paid: undefined };
	return up ? { now: 0.75, paid: 0.55 } : { now: 0.55, paid: 0.75 };
}

/** A part as an inset from the plot's own edges, so it changes length without being laid out again. */
export const cut = (from: number, to: number): string =>
	`inset(${((1 - to) * 100).toFixed(3)}% 0 ${(from * 100).toFixed(3)}% 0)`;

/** A label rides a layer as tall as the plot, so it moves by a share of the height and never by a measured number. */
export const rise = (at: number): string => `translateY(${(-100 * at).toFixed(3)}%)`;

/* ---------- the words the page already has ---------- */

export interface Gained {
	/** Its size, led by the way it went. */
	fig: Fig;
	up: boolean;
}

const led = (fig: Fig, up: boolean): Gained => ({ fig: { ...fig, pre: up ? '▲ ' : '▼ ' }, up });

/** The gain or the loss: at a stop the What if tries, else the picture's own figure for it. */
export function gainOf(sheet: RecordSheet, stop: WhatIfStop | undefined): Gained | undefined {
	const w = sheet.trail?.whatIf;
	const at = stop ?? (w?.real ? w.stops[w.at] : undefined);
	const change = sheet.picture?.facts?.find((f) => f.change && f.lights?.includes('gain'))?.change;
	if (!stop && change) return led(change.fig, change.way === 'up');
	const out = at?.outs.find((o) => o.fig && o.up !== undefined);
	return out?.fig && out.up !== undefined ? led(out.fig, out.up) : undefined;
}

/** What it is worth: at a stop, or the record's own value. */
export const worthOf = (sheet: RecordSheet, stop: WhatIfStop | undefined): Fig =>
	stop?.now ?? stop?.outs.find((o) => o.fig && o.up === undefined)?.fig ?? sheet.value;

/** What went in, as the figure round the picture says it. */
export const putOf = (sheet: RecordSheet): Fig | undefined =>
	sheet.picture?.facts?.find((f) => f.fig && f.lights?.[0] === 'put')?.fig ??
	sheet.picture?.sums?.find((s) => s.key === 'put')?.fig;

/** A price as it is spoken, to the penny. */
export const priceSaid = (fig: Fig, hidden: boolean): string =>
	hidden ? 'amount hidden' : formatMoney(fig.amount, fig.currency, { whole: false });
