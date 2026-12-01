/** The ways card (MA-263; boards Web v4 · Plans in the chat, 2a a card per step, and Web v4 · Plans in the chat 2a
 * states): when a plan leaves the household short, under the admins' floor or with cash below zero, the ways code found
 * to cover it, best fit first. Each way has its changes, its effect on every year as chips, why it ranks where it does,
 * and its own Confirm; the best fit is open and the others under What changes. Two more ways that cannot rank among
 * the three sit folded under the card. A member who is not an admin sees the same ways with a lock where Confirm would
 * be, and saves nothing. Shared by both doors: no framework, no Intl. Every line is text the agent wrote from the
 * engine's run, never a figure the door works out; its amounts are masked at the door. MA-174 owns the schema and may
 * rename a field; MA-352 carries any such change over. */
import type { CardEnvelope } from './types.ts';

/** An effect of a way on every year, as a chip: the middle path in 2046 (`neutral`), and the months it leaves under
 * the floor or whether cash stays above zero (`good`). */
export interface WayEffect {
	t: string;
	tone: 'neutral' | 'good';
}

export interface Way {
	/** What Confirm sends: `way.<id>`. */
	id: string;
	/** 1 is the best fit. */
	rank: number;
	title: string;
	/** What it changes, a line each. */
	changes: string[];
	effects: WayEffect[];
	/** Why it ranks where it does. */
	why: string;
	/** The best fit shows its changes and why; the others keep them under What changes. */
	open: boolean;
	/** Whether What changes is offered while it is shut. */
	fold: boolean;
}

/** A way that cannot rank among the three: it moves a plan, or is too small on its own. */
export interface MoreWay {
	id: string;
	title: string;
	note: string;
	/** Whether it can be confirmed by itself: one that covers only part of the gap cannot. */
	confirm: boolean;
}

export interface WaysBody {
	/** "Cover the gap", "Cover the shortfall", or "Ways code found" for a member. */
	over: string;
	title: string;
	sub: string;
	/** A member's line where Confirm would be: only an admin applies a way. */
	lock?: string;
	ways: Way[];
	/** Whether Confirm is offered: an admin's card, until a way is applied. */
	apply: boolean;
	/** Once a way is applied, what the card says in place of its Confirms. */
	done?: string;
	more?: { label: string; open: boolean; ways: MoreWay[] };
	tech: { label: string; open: boolean; lines: string[] };
}

export type WaysCard = CardEnvelope<'ways', WaysBody>;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isText = (v: unknown): v is string => typeof v === 'string';
const isTexts = (v: unknown): v is string[] => Array.isArray(v) && v.every(isText);
const ID = /^[a-z0-9-]+$/;

function isWay(v: unknown): v is Way {
	return (
		isObject(v) &&
		isText(v.id) &&
		ID.test(v.id) &&
		typeof v.rank === 'number' &&
		isText(v.title) &&
		isTexts(v.changes) &&
		Array.isArray(v.effects) &&
		v.effects.every((e) => isObject(e) && isText(e.t) && (e.tone === 'neutral' || e.tone === 'good')) &&
		isText(v.why) &&
		typeof v.open === 'boolean' &&
		typeof v.fold === 'boolean'
	);
}

function isMore(v: unknown): boolean {
	return (
		isObject(v) &&
		isText(v.label) &&
		typeof v.open === 'boolean' &&
		Array.isArray(v.ways) &&
		v.ways.every(
			(w) =>
				isObject(w) &&
				isText(w.id) &&
				ID.test(w.id) &&
				isText(w.title) &&
				isText(w.note) &&
				typeof w.confirm === 'boolean'
		)
	);
}

export function isWaysCard(card: CardEnvelope): card is WaysCard {
	const b = card.body;
	return (
		card.type === 'ways' &&
		isObject(b) &&
		isText(b.over) &&
		isText(b.title) &&
		isText(b.sub) &&
		(b.lock === undefined || isText(b.lock)) &&
		Array.isArray(b.ways) &&
		b.ways.length > 0 &&
		b.ways.every(isWay) &&
		typeof b.apply === 'boolean' &&
		(b.done === undefined || isText(b.done)) &&
		(b.more === undefined || isMore(b.more)) &&
		isObject(b.tech) &&
		isText(b.tech.label) &&
		typeof b.tech.open === 'boolean' &&
		isTexts(b.tech.lines)
	);
}
