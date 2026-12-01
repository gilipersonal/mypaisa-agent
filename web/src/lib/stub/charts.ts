/** The record sheets' charts from dated values (MA-217, MA-214): each day placed along the axis, each amount up its
 * scale, and the scale's labels as the boards write them ("₹6 lakh", "£400k", "₹1 crore"). */
import { currencySymbol } from '#lib/formatting/money.ts';
import type { RecordCurrency } from './household.ts';
import type { ChartTick, LineChart } from '#lib/wealth/records.ts';
import type { Fig } from '#lib/wealth/overview.ts';

const DAY_MS = 86_400_000;
const ms = (day: string) => Date.parse(day.length === 7 ? `${day}-01` : day.slice(0, 10));

/** A label on an amount scale. */
export function scaleLabel(n: number, ccy: RecordCurrency): string {
	const s = currencySymbol(ccy);
	const trim = (v: number) => String(Number(v.toFixed(2)));
	if (ccy === 'INR') {
		if (n >= 10_000_000) return `${s}${trim(n / 10_000_000)} crore`;
		if (n >= 100_000) return `${s}${trim(n / 100_000)} lakh`;
		return `${s}${trim(n / 1000)}k`;
	}
	if (n >= 1_000_000) return `${s}${trim(n / 1_000_000)}m`;
	return `${s}${trim(n / 1000)}k`;
}

export interface Axis {
	from: string;
	to: string;
	min: number;
	max: number;
}

export function at(axis: Axis, day: string): number {
	const span = ms(axis.to) - ms(axis.from);
	return span <= 0 ? 0 : Math.min(1, Math.max(0, (ms(day) - ms(axis.from)) / span));
}

export function up(axis: Axis, n: number): number {
	return axis.max === axis.min ? 0 : Math.min(1, Math.max(0, (n - axis.min) / (axis.max - axis.min)));
}

export function points(axis: Axis, series: readonly (readonly [string, number])[]): [number, number][] {
	return series.map(([day, n]) => [at(axis, day), up(axis, n)]);
}

export function yTicks(axis: Axis, values: readonly number[], ccy: RecordCurrency): ChartTick[] {
	return values.map((v) => ({ label: scaleLabel(v, ccy), at: up(axis, v), amount: true }));
}

export function xTicks(axis: Axis, ticks: readonly (readonly [string, string])[]): ChartTick[] {
	return ticks.map(([day, label]) => ({ label, at: at(axis, day) }));
}

/** A dot on the line with what it is: "Now ₹5,17,908", "Bought £330,000". */
export function dot(
	axis: Axis,
	day: string,
	n: number,
	amount?: Fig,
	pre?: string,
	below?: boolean
): LineChart['dots'][number] {
	return {
		x: at(axis, day),
		y: up(axis, n),
		...(amount ? { amount } : {}),
		...(pre ? { pre } : {}),
		...(below ? { below } : {})
	};
}

/** Days between two ISO dates, for the working's years. */
export function daysBetween(from: string, to: string): number {
	return Math.round((ms(to) - ms(from)) / DAY_MS);
}
