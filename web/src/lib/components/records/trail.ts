/** The money trail's picture (MA-469, option 1c; board Web v5 · Visual assets 1c): where each bar stands, from the
 * backend's own figures. Lengths only: no amount is worked out here. Wide, the bars stand side by side, each starting
 * where the last one ended; narrow, each is a row with its bar on a track. */
import type { Fig } from '#lib/wealth/overview.ts';
import type { ListRow } from '#lib/wealth/records.ts';
import type { TrailStep, TrailWay, WhatIfStop } from '#lib/wealth/trail.ts';

/** The least room a bar and its words stand in side by side. */
const COLUMN = 92;
const BASE = 216;
const TALLEST = 174;
const THINNEST = 4;
/** One row of the narrow picture. */
export const ROW = 52;

export const WIDE_HEIGHT = 250;

/** What a step does to what is there: adds, takes away, or is the end of it. */
export function signOf(way: TrailWay): 1 | -1 | 0 {
	if (way === 'now') return 0;
	return way === 'out' || way === 'fee' || way === 'down' ? -1 : 1;
}

/** Before a step's amount: a withdrawal and a fee leave, a rise and a fall wear their triangle. */
export function preOf(way: TrailWay | undefined): string {
	if (way === 'up') return '▲ ';
	if (way === 'down') return '▼ ';
	return way === 'out' || way === 'fee' ? '−' : '';
}

/** The colour an amount wears: its step's own, as its bar does (MA-468), or none for what is there now. */
export function toneOf(way: TrailWay | undefined): string {
	if (way === 'up') return 'mp-up';
	if (way === 'down') return 'mp-dq';
	return way === 'in' || way === 'out' || way === 'fee' ? `way way-${way}` : '';
}

/** What a step's rows are called: "Show all 46 payments". */
export function nounOf(step: TrailStep): string {
	if (step.way === 'in') return 'payments';
	if (step.way === 'out') return step.label === 'Paid out' ? 'payouts' : 'withdrawals';
	return step.way === 'fee' ? 'fees' : 'rows';
}

export interface TrailBar {
	step: TrailStep;
	/** The bar's box: from the left and the top in px, or from the left in per cent of the track when narrow. */
	left: number;
	top: number;
	width: number;
	height: number;
	/** The line to the next bar, at the height this one ends (wide only). */
	join?: number;
}

export interface TrailLayout {
	wide: boolean;
	height: number;
	/** A step's own width (wide only). */
	column: number;
	bars: TrailBar[];
}

const size = (fig: Fig) => Math.abs(Number(fig.amount));

/** Where each step starts and ends, one after the other. */
function runs(steps: readonly TrailStep[]): { from: number; to: number }[] {
	let at = 0;
	return steps.map((s) => {
		const from = s.way === 'now' ? 0 : at;
		const to = s.way === 'now' ? size(s.fig) : at + signOf(s.way) * size(s.fig);
		at = to;
		return { from, to };
	});
}

export function layOut(steps: readonly TrailStep[], width: number): TrailLayout {
	const ends = runs(steps);
	const most = Math.max(...ends.flatMap((e) => [e.from, e.to]), 0);
	const n = Math.max(steps.length, 1);
	const column = width / n;
	const wide = column >= COLUMN;
	const bars = steps.map((step, i): TrailBar => {
		const { from, to } = ends[i] ?? { from: 0, to: 0 };
		const low = Math.max(0, Math.min(from, to));
		const high = Math.max(from, to);
		if (!wide) {
			const part = most > 0 ? 100 / most : 0;
			const length = Math.max((high - low) * part, 1.5);
			return { step, left: Math.min(low * part, 100 - length), top: 0, width: length, height: 14 };
		}
		const scale = most > 0 ? TALLEST / most : 0;
		const w = Math.min(104, column - 16);
		const height = Math.max(THINNEST, (high - low) * scale);
		const bar = { step, left: (column - w) / 2, top: BASE - Math.max(high * scale, height), width: w, height };
		return i < steps.length - 1 ? { ...bar, join: BASE - Math.max(to, 0) * scale } : bar;
	});
	return { wide, height: wide ? WIDE_HEIGHT : steps.length * ROW, column, bars };
}

/** The step a picture opens on: what it rose by, else the last one before what is there now. */
export function firstStep(steps: readonly TrailStep[]): number {
	const rose = steps.findIndex((s) => s.way === 'up');
	return rose === -1 ? Math.max(0, steps.length - 2) : rose;
}

/** The step an arrow key moves to; undefined for any other key. */
export function keyStep(key: string, at: number, count: number): number | undefined {
	if (key === 'ArrowRight' || key === 'ArrowDown') return Math.min(count - 1, at + 1);
	if (key === 'ArrowLeft' || key === 'ArrowUp') return Math.max(0, at - 1);
	if (key === 'Home') return 0;
	if (key === 'End') return count - 1;
	return undefined;
}

/** The picture at another place of a what-if: the same money in and out, its own rise or fall and its own end. A figure
 * the reader supposed has no record behind it, so those steps have no rows. */
export function supposed(steps: readonly TrailStep[], stop: WhatIfStop, note: string): TrailStep[] {
	const named = (way: 'up' | 'down') => steps.find((s) => s.way === way);
	const made = (way: 'up' | 'down', fig: Fig | undefined): TrailStep[] => {
		if (!fig) return [];
		const label = named(way)?.label ?? (way === 'up' ? 'Rose' : 'Fell');
		return [{ way, label, name: named(way)?.name ?? label, note: [{ text: note }], fig, rows: [] }];
	};
	return [
		...steps.filter((s) => s.way !== 'up' && s.way !== 'down' && s.way !== 'now'),
		...made('up', stop.up),
		...made('down', stop.down),
		...steps
			.filter((s) => s.way === 'now')
			.map((s) => ({ ...s, note: [{ text: note }], fig: stop.now ?? s.fig, rows: [] }))
	];
}

/** The records behind a step of the page's trail, largest first; behind `now`, every record the trail counts, at its own value. A home, a pension and cash have no part. */
export function rowsBehind(rows: readonly ListRow[], way: TrailWay): { row: ListRow; fig: Fig }[] {
	return rows
		.flatMap((row) => {
			const fig = way === 'now' && row.moved ? (row.alt ?? row.fig) : row.moved?.find((p) => p.way === way)?.fig;
			return fig ? [{ row, fig }] : [];
		})
		.sort((a, b) => size(b.fig) - size(a.fig));
}

/** Whether the records behind a step can be ranked: a viewer's copy has nought for every amount (MA-396). */
export const ranked = (behind: readonly { fig: Fig }[]): boolean => behind.some((b) => size(b.fig) > 0);

/** Over a step's rows: "Rose: the largest 3 of 14", "Fees: one record"; "Rose: 3 of 14 records" when none is known to be
 * the largest. */
export function rowsHead(name: string, shown: number, all: number, byAmount = true): string {
	if (shown < all && !byAmount) return `${name}: ${String(shown)} of ${String(all)} records`;
	if (shown < all) return `${name}: the largest ${String(shown)} of ${String(all)}`;
	return `${name}: ${all === 1 ? 'one record' : `${String(all)} records`}`;
}
