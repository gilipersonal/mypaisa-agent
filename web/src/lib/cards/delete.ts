/** MA-309: the delete card (board Web v4 · Delete and restore, g1, gclose and gs): a delete, a restore or a close drafted
 * in the chat, as one card that edits in place. It names what goes with the record, then every figure that moves as
 * before → after, then what is kept. A delete's Confirm is the red one and asks for the second check; a restore asks for
 * it too with the coral Confirm; a close keeps the coral Confirm and Edit of any change and asks for no check. A debt
 * asks first, "paid off, or added by mistake?", with nothing drafted. MA-174 owns the schema. Shared by both doors: no
 * framework, no Intl; every value is text the agent wrote from the engine's dry run, amounts formatted already. */
import type { CardLink } from './kinds.ts';
import type { CardEnvelope } from './types.ts';

export type DeleteMode = 'delete' | 'restore' | 'close';

/** `asking`: a debt's question first; `working`: the engine works out what moves; `failed`: it could not; `open`: the
 * card waits for Confirm; `done`: deleted, restored or closed; `cancelled`; `undone`: a close undone; `refused`: a
 * member who is not an admin, before anything is drafted. */
export type DeleteState = 'asking' | 'working' | 'failed' | 'open' | 'done' | 'cancelled' | 'undone' | 'refused';

export interface DeleteLine {
	label: string;
	value: string;
}

/** One place that changes: "Net worth £457,951 → £466,890", with the line under it, and a second before → after in
 * that line ("left over £3,072 → £3,419"). */
export interface MoveLine {
	label: string;
	before: string;
	after: string;
	sub?: string;
	also?: { lead: string; before: string; after: string };
}

export interface DeleteBody {
	mode: DeleteMode;
	state: DeleteState;
	/** The small line over the title: "Delete · not done yet", "Deleted · not erased". */
	over: string;
	/** The tag beside it: "delete", "plan", "restore", "close". */
	tag?: string;
	title: string;
	/** The line under the title: whose, what it owes, how far paid. */
	sub?: string;
	/** A paragraph in place of the sections: the debt's question, the engine's failure, the refusal. */
	lead?: string;
	/** "What goes", "What closes". */
	goesTitle?: string;
	goes: DeleteLine[];
	/** A plan item that pays it, paused with it (g1, the HDFC frame). */
	depends?: string;
	/** A record linked to it that stays ("Flat, Pune stays, without its link to this loan."). */
	stays?: string;
	moves: MoveLine[];
	kept?: string;
	/** The line for a change of mind: paid off after all, it is closed instead. */
	info?: string;
	/** Under the actions: "Confirm asks you to sign in again: a passkey, or Apple once more". */
	asks?: string;
	/** The second check's rows (§4.5): a delete's and a restore's; a close has none. */
	check?: { change: string; goes?: string; asked: string; thing: string };
	/** A plan item's card offers Pause it instead. */
	pause?: boolean;
	/** After Confirm: what it is now, the line under it, Restore or Undo, and the audit line. */
	done?: { rows: DeleteLine[]; note?: string; foot: string; restore?: string; undo?: string };
	/** A refusal's two buttons: Tell the admin, and the record's page. */
	refusal?: { admin: string; show?: CardLink };
	tech: DeleteLine[];
	/** ISO 8601: when it was done, cancelled or undone. */
	at?: string;
}

export type DeleteCard = CardEnvelope<'delete', DeleteBody>;

const MODES: readonly string[] = ['delete', 'restore', 'close'];
const STATES: readonly string[] = ['asking', 'working', 'failed', 'open', 'done', 'cancelled', 'undone', 'refused'];

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isText = (v: unknown): v is string => typeof v === 'string';
const optional = (v: unknown, test: (x: unknown) => boolean) => v === undefined || test(v);
const isLine = (v: unknown) => isObject(v) && isText(v.label) && isText(v.value);
const isLines = (v: unknown) => Array.isArray(v) && v.every(isLine);

function isMove(v: unknown): boolean {
	return (
		isObject(v) &&
		isText(v.label) &&
		isText(v.before) &&
		isText(v.after) &&
		optional(v.sub, isText) &&
		optional(v.also, (a) => isObject(a) && isText(a.lead) && isText(a.before) && isText(a.after))
	);
}

export function isDeleteCard(card: CardEnvelope): card is DeleteCard {
	const b = card.body;
	return (
		card.type === 'delete' &&
		isObject(b) &&
		MODES.includes(b.mode as string) &&
		STATES.includes(b.state as string) &&
		isText(b.over) &&
		isText(b.title) &&
		isLines(b.goes) &&
		Array.isArray(b.moves) &&
		b.moves.every(isMove) &&
		isLines(b.tech) &&
		['tag', 'sub', 'lead', 'goesTitle', 'depends', 'stays', 'kept', 'info', 'asks', 'at'].every((k) =>
			optional(b[k], isText)
		) &&
		optional(
			b.check,
			(c) => isObject(c) && isText(c.change) && isText(c.asked) && isText(c.thing) && optional(c.goes, isText)
		) &&
		optional(b.pause, (p) => typeof p === 'boolean') &&
		optional(
			b.done,
			(d) =>
				isObject(d) &&
				isLines(d.rows) &&
				isText(d.foot) &&
				optional(d.note, isText) &&
				optional(d.restore, isText) &&
				optional(d.undo, isText)
		) &&
		optional(
			b.refusal,
			(r) => isObject(r) && isText(r.admin) && optional(r.show, (l) => isObject(l) && isText(l.label) && isText(l.page))
		)
	);
}

/** Whether the card's Confirm is the red one: a delete's, and only a delete's (g1: "The red Confirm is for deletes
 * only"). */
export function isRed(body: DeleteBody): boolean {
	return body.mode === 'delete';
}

/** Whether Confirm asks for the second check first: a delete's and a restore's, never a close's (§4.5). */
export function needsCheck(body: DeleteBody): boolean {
	return body.mode !== 'close' && body.check !== undefined;
}
