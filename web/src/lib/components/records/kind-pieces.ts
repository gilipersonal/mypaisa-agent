/** The pieces a kind's bar goes off in when it is opened (MA-484, the pick 2a "Follow the money"): one for each record
 * shown under it, as long as the record's part of the kind, and the last for the rest line. Every part is the api's own
 * share: none here, or amounts hidden, and there are no pieces. */
import type { ListGroup } from '#lib/wealth/records.ts';

export interface Piece {
	/** Where it starts along the bar, and its length, both 0 to 1. */
	at: number;
	part: number;
}

export interface Pieces {
	/** By the record each stands for. */
	rows: Readonly<Record<string, Piece>>;
	rest?: Piece;
}

/** The pieces of a kind showing its first `shown` records; undefined when a share is missing, or there is nothing to
 * send off. A record worth nothing has no piece. */
export function piecesOf(group: ListGroup, shown: number, hidden: boolean): Pieces | undefined {
	if (hidden) return undefined;
	let at = 0;
	const next = (part: number): Piece => {
		const piece = { at: Math.min(at, 1), part };
		at += part;
		return piece;
	};
	const rows: Record<string, Piece> = {};
	for (const { id, part } of group.rows.slice(0, shown)) {
		if (part === undefined) return undefined;
		if (part > 0) rows[id] = next(part);
	}
	if (group.rest && group.rest.part === undefined) return undefined;
	const rest = group.rest?.part ? next(group.rest.part) : undefined;
	return at > 0 ? { rows, ...(rest ? { rest } : {}) } : undefined;
}

/** The colour of a kind's pieces, from the bar they leave: the kind's own, or on a bar of what went in, rose and fell
 * (MA-469) what went in, and with none of that on record the grey of the rest. Never the green or the red: a piece is a
 * record, not a rise. */
export function pieceTone(group: ListGroup): string {
	if (!group.bar) return `tone-${group.tone}`;
	return group.bar.kept > 0 ? 'b-in' : 'b-rest';
}
