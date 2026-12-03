/** The plan card (MA-222; board Web v4 · Plans in the chat, 2a a card per step, and its states): one card per step of
 * a plan made by talking, built from a few blocks, as the boards draw them. The questions (only what the admin's words
 * left out), each with its chips; the impact from the engine, with its own Confirm; the plan saved, with its audit
 * row; or a refusal. MA-174 owns the schema and may rename a field; MA-352 carries any such change over. Shared by
 * both doors: no framework, no Intl. A line is text the agent wrote from the draft or the engine; its amounts are
 * masked at the door. A chart's amounts are decimal strings; the door only places them. */
import { isDecimal, type Decimal } from '#lib/formatting/money.ts';
import type { CardEnvelope } from './types.ts';

export interface PlanChip {
	id: string;
	label: string;
}

/** A chart of a yearly figure, before and after: bars for after, a dashed line for before, a year flagged ▼. Or, as
 * `cash` (MA-263, the wedding), cash at each month's end: no line, its scale at the right, ▼ under each month below
 * zero. */
export interface PlanBars {
	kind: 'bars';
	/** `cash`: each month's cash, the bars across `span` of the plot and the scale beside them. */
	variant?: 'cash';
	/** What a screen reader hears, in words, with its amounts. */
	aria: string;
	values: Decimal[];
	/** The dashed line of before; none for a cash chart. */
	before: Decimal[];
	flagged: boolean[];
	/** The top and foot of the plot. */
	max: Decimal;
	min: Decimal;
	/** The share of the plot's width the bars take, 0 to 1; the rest holds the scale. All of it when unset. */
	span?: number;
	grid: { amount: Decimal; label: string }[];
	axis: { label: string; at: number }[];
	/** The legend: the bars, then the dashed line or the ▼ mark. */
	legend: { bar: string; line?: string; flag?: string };
}

/** A button under a card's rows that takes the member somewhere or shows something again (MA-263): "See November's
 * budget", "See the three ways"; or, on a refusal, what the agent can do instead (MA-96): "Tell" and the admin's name, "Show it as a
 * what-if". `action` is what the tap sends; `primary` draws the one the card leads with. */
export interface PlanLink {
	action: `go.${string}` | `ways.${string}` | `ask.${string}`;
	label: string;
	primary?: boolean;
}

export type PlanBlock =
	| { kind: 'kv'; k: string; v: string }
	| { kind: 'q'; id: string; q: string; chips: PlanChip[]; chosen?: string }
	| { kind: 'sec'; t: string; r?: string }
	| { kind: 'mp3'; rows: { y: string; v: string; chg: string; dir: 'up' | 'down' | 'same' }[] }
	| { kind: 'foot'; t: string }
	| { kind: 'flag'; t: string }
	| { kind: 'ok'; t: string }
	| { kind: 'lock'; t: string }
	/** An audit row; with `undo`, its Undo sends `undo.<undo>` (MA-263). */
	| { kind: 'aud'; t: string; undo?: string }
	| PlanBars;

export interface PlanBody {
	/** The small line over the title: "New plan item", "Not saved yet", "Added to the plan". */
	over: string;
	/** Drawn with the tick, in the add colour: the plan is saved. */
	done?: boolean;
	title: string;
	sub?: string;
	blocks: PlanBlock[];
	/** The card's own buttons: Confirm, Change (the questions again) and Cancel. */
	acts?: ('confirm' | 'edit' | 'cancel')[];
	/** Buttons that go somewhere or show something again, after the rows (MA-263). */
	links?: PlanLink[];
	/** The audit row, as a quiet strip at the card's foot. */
	audit?: string;
	/** What the agent called and wrote, under a fold. */
	tech?: { label: string; open: boolean; lines: string[] };
}

export type PlanCard = CardEnvelope<'plan', PlanBody>;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isText = (v: unknown): v is string => typeof v === 'string';
const isTexts = (v: unknown): v is string[] => Array.isArray(v) && v.every(isText);
const isDecimals = (v: unknown): v is Decimal[] => Array.isArray(v) && v.every((d) => isText(d) && isDecimal(d));

function isChip(v: unknown): v is PlanChip {
	return isObject(v) && isText(v.id) && isText(v.label);
}

function isLegend(v: unknown): boolean {
	return (
		isObject(v) &&
		isText(v.bar) &&
		(v.line === undefined || isText(v.line)) &&
		(v.flag === undefined || isText(v.flag)) &&
		(v.line !== undefined || v.flag !== undefined)
	);
}

function isBars(b: Record<string, unknown>): boolean {
	return (
		(b.variant === undefined || b.variant === 'cash') &&
		(b.span === undefined || (typeof b.span === 'number' && b.span > 0 && b.span <= 1)) &&
		isText(b.aria) &&
		isDecimals(b.values) &&
		isDecimals(b.before) &&
		Array.isArray(b.flagged) &&
		b.flagged.every((f) => typeof f === 'boolean') &&
		isText(b.max) &&
		isDecimal(b.max) &&
		isText(b.min) &&
		isDecimal(b.min) &&
		Array.isArray(b.grid) &&
		b.grid.every((g) => isObject(g) && isText(g.amount) && isDecimal(g.amount) && isText(g.label)) &&
		Array.isArray(b.axis) &&
		b.axis.every((a) => isObject(a) && isText(a.label) && typeof a.at === 'number') &&
		isLegend(b.legend)
	);
}

function isBlock(v: unknown): v is PlanBlock {
	if (!isObject(v)) return false;
	switch (v.kind) {
		case 'kv':
			return isText(v.k) && isText(v.v);
		case 'q':
			return (
				isText(v.id) &&
				isText(v.q) &&
				Array.isArray(v.chips) &&
				v.chips.every(isChip) &&
				(v.chosen === undefined || isText(v.chosen))
			);
		case 'sec':
			return isText(v.t) && (v.r === undefined || isText(v.r));
		case 'mp3':
			return (
				Array.isArray(v.rows) &&
				v.rows.every(
					(r) =>
						isObject(r) &&
						isText(r.y) &&
						isText(r.v) &&
						isText(r.chg) &&
						(r.dir === 'up' || r.dir === 'down' || r.dir === 'same')
				)
			);
		case 'foot':
		case 'flag':
		case 'ok':
		case 'lock':
			return isText(v.t);
		case 'aud':
			return isText(v.t) && (v.undo === undefined || isText(v.undo));
		case 'bars':
			return isBars(v);
		default:
			return false;
	}
}

function isLink(v: unknown): v is PlanLink {
	return (
		isObject(v) &&
		isText(v.label) &&
		isText(v.action) &&
		/^(go|ways|ask)\.[a-z0-9-]+$/.test(v.action) &&
		(v.primary === undefined || typeof v.primary === 'boolean')
	);
}

export function isPlanCard(card: CardEnvelope): card is PlanCard {
	const b = card.body;
	return (
		card.type === 'plan' &&
		isObject(b) &&
		isText(b.over) &&
		isText(b.title) &&
		(b.sub === undefined || isText(b.sub)) &&
		(b.done === undefined || typeof b.done === 'boolean') &&
		Array.isArray(b.blocks) &&
		b.blocks.every(isBlock) &&
		(b.acts === undefined ||
			(Array.isArray(b.acts) && b.acts.every((a) => a === 'confirm' || a === 'edit' || a === 'cancel'))) &&
		(b.links === undefined || (Array.isArray(b.links) && b.links.every(isLink))) &&
		(b.audit === undefined || isText(b.audit)) &&
		(b.tech === undefined ||
			(isObject(b.tech) && isText(b.tech.label) && typeof b.tech.open === 'boolean' && isTexts(b.tech.lines)))
	);
}
