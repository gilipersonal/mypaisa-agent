/** The balance curve's wire shape (MA-459; docs/backend/investments-design.md, section 2): an investment account's
 * recorded balances against the money put in, or every account's together. The api works out every figure and every
 * place up the chart; the web slices by `from` and `to`, places by day and by `y` against `low` and `high`, and says
 * which point the pointer is on. */
import type { Fig } from './overview.ts';
import type { ChartTick } from './records.ts';

/** A piece of a sentence: words or an amount, exactly one, so an amount never sits in a string. */
export interface Bit {
	text?: string;
	fig?: Fig;
	/** MA-462: the piece the sentence turns on, set heavier. */
	strong?: boolean;
}

/** What the money did: `fig` is the size of it with "▲ " or "▼ " before it; at nothing, "Gain" with neither. */
export interface GainFig {
	word: 'Gain' | 'Loss';
	fig: Fig;
	/** Of what went in, as printed: "19.0%", "−4.0%". */
	pct?: string;
	up?: boolean;
}

/** One recorded balance: `y` is its height, `inY` the money in's on that day, each a part of the largest amount. */
export interface CurvePoint {
	day: string;
	label: string;
	balance: Fig;
	moneyIn?: Fig;
	gain?: GainFig;
	y: number;
	inY?: number;
}

/** The net money in from that day on. */
export interface CurveStep {
	day: string;
	y: number;
}

/** A dated payment, for its mark on the time axis. */
/** What a payment was: put in, withdrawn, or a fee, which counts as money withdrawn (MA-468). */
export type PaymentWay = 'in' | 'out' | 'fee';

export interface CurveMark {
	day: string;
	way: PaymentWay;
}

export type CurveRangeId = '1m' | '6m' | '1y' | 'tax' | 'all';

export interface CurveRange {
	id: CurveRangeId;
	label: string;
	/** Why it cannot be drawn: "one balance in the last month". */
	off?: string;
	from: string;
	to: string;
	/** The window's foot and head, on the scale of `y`. */
	low: number;
	high: number;
	xs: ChartTick[];
	ys: ChartTick[];
	/** What the range did, in a sentence. */
	said?: Bit[];
}

export interface CurveSection {
	kind: 'curve';
	title: string;
	points: CurvePoint[];
	steps: CurveStep[];
	marks: CurveMark[];
	ranges: CurveRange[];
	start: CurveRangeId;
	/** The money in's name in the reading: "Money in", or "Money in, net" once something was taken out. */
	putLabel: string;
	legend: { key: 'balance' | 'in' | 'gain' | 'loss' | 'paid' | 'taken' | 'fee'; text: string }[];
	foot: string;
	aria: string;
}
