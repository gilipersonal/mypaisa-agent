/** The conversation as the web door holds it (MA-199), built from the stream's frames (ARCHITECTURE §19.5) by one pure
 * reducer, so the fake transport here and the real stream (MA-352) fill the same cache the same way. Frames carry an
 * event id when they come from the log; a frame at or before the last one applied is skipped, so nothing lands twice. */
import { isCardEnvelope, type CardEnvelope } from '#lib/cards/types.ts';
import type { StreamFrame } from '#lib/api/stream.ts';
import type { Span } from '#lib/privacy/mask.ts';

export type Role = 'member' | 'agent';

/** Where a member's own message stands: kept in this browser while offline, on its way, or taken by the api. MA-37: a
 * file that was not sent has `failed`, and never waits: offline, or its upload stopped. */
export type Delivery = 'waiting' | 'sending' | 'sent' | 'failed';

/** MA-37: why a file was not sent, as the line under it says. */
export type Failure = 'offline' | 'stopped';

/** The small icon before a message's quiet line: the door it came from, or where its file stands (MA-37). */
export type MetaIcon = 'phone' | 'check' | 'copy' | 'folder' | 'lock' | 'file-x' | 'shield';
export const META_ICONS: readonly MetaIcon[] = ['phone', 'check', 'copy', 'folder', 'lock', 'file-x', 'shield'];

/** How far an agent's turn has got: words still arriving, a file being read, or finished. */
export type Phase = 'streaming' | 'reading' | 'done';

export interface Chip {
	id: string;
	label: string;
}

/** MA-35 (b1): a chip a reply puts above the composer, as the conversation goes: its words, what it sends (as if typed,
 * or the door's own `chat.<what>`), its glyph, and whether it leads, tinted. The door adds Help, always last. */
export interface FollowChip {
	label: string;
	run: string;
	icon?: string;
	lead?: boolean;
}

export interface FileRef {
	name: string;
	/** A plain description of the file: its kind and size. */
	meta: string;
}

export interface ChatMessage {
	/** The member's client id; an agent's turn carries the id of the message it answers. */
	id: string;
	role: Role;
	/** ISO 8601, when it was written. */
	at: string;
	text: string;
	delivery?: Delivery;
	/** MA-37: a file not sent, and why. */
	failure?: Failure;
	/** Set when a message waited offline: when it went, in the member's words. */
	sentLate?: string;
	file?: FileRef;
	/** The one question's answers (ask_user): chosen once, the rest stay as they were drawn. */
	chips?: Chip[];
	chosen?: string;
	cards?: CardEnvelope[];
	/** A quiet line under an agent's words: where its figures come from, or what happens next. Under a member's own:
	 * the door or the page it was sent from (MA-39: "20:40 · in the iPhone app"; MA-80: "from Flat, Pune’s page"). */
	meta?: string;
	/** `phone` draws a phone before the member's line: the door it was sent from; MA-37 draws where a file stands. */
	metaIcon?: MetaIcon;
	/** MA-37: a PDF with a password: the agent asks for it, for this file (its name), once. */
	secret?: string;
	/** MA-37: the member's own line for a password sent: "Password sent · not kept". It never holds the password. */
	secretSent?: boolean;
	phase?: Phase;
	/** MA-39: a guided flow's answers tapped offline, by card: the card folds with a clock until they are sent. */
	waiting?: Record<string, string>;
	/** MA-35: the chips that follow this reply, while it is the last. */
	follow?: FollowChip[];
	/** MA-35 (b1): the words `text` opens with, drawn in bold ("Welcome to MyPaisa.", "You’re set up."). */
	lead?: string;
	/** MA-372 (R1-f2): where in a member's own `text` the chat read an amount; Hide amounts hides exactly these, with
	 * the money words' own rules (`saidParts`). A later frame for the same words adds to them. */
	amounts?: Span[];
}

export interface Timeline {
	messages: ChatMessage[];
	/** The id of the last logged frame applied; 0 before any. */
	lastEventId: number;
}

export const emptyTimeline = (): Timeline => ({ messages: [], lastEventId: 0 });

/** Messages are keyed by role and id together: an agent's turn shares its id with the message it answers. */
export const messageKey = (m: Pick<ChatMessage, 'role' | 'id'>): string => `${m.role}:${m.id}`;

function upsert(messages: ChatMessage[], next: ChatMessage): ChatMessage[] {
	const key = messageKey(next);
	const at = messages.findIndex((m) => messageKey(m) === key);
	if (at === -1) return [...messages, next];
	const copy = messages.slice();
	copy[at] = { ...messages[at], ...next };
	return copy;
}

function find(messages: ChatMessage[], role: Role, id: string): ChatMessage | undefined {
	return messages.find((m) => m.role === role && m.id === id);
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);

function chipsOf(v: unknown): Chip[] | undefined {
	if (!Array.isArray(v)) return undefined;
	const chips = v.filter(isObject).flatMap((c) => {
		const id = str(c.id);
		const label = str(c.label);
		return id && label ? [{ id, label }] : [];
	});
	return chips.length > 0 ? chips : undefined;
}

function followOf(v: unknown): FollowChip[] | undefined {
	if (!Array.isArray(v)) return undefined;
	const chips = v.filter(isObject).flatMap((c) => {
		const label = str(c.label);
		const run = str(c.run);
		if (!label || !run) return [];
		const icon = str(c.icon);
		return [{ label, run, ...(icon ? { icon } : {}), ...(c.lead === true ? { lead: true } : {}) }];
	});
	return chips.length > 0 ? chips : undefined;
}

/** A frame's `amounts`: each `{from, to}` a stretch of whole indexes, `from` before `to`; anything else is left out. */
function amountsOf(v: unknown): Span[] | undefined {
	if (!Array.isArray(v)) return undefined;
	const spans = v
		.filter(isObject)
		.flatMap((s) =>
			Number.isInteger(s.from) && Number.isInteger(s.to) && Number(s.from) >= 0 && Number(s.from) < Number(s.to)
				? [{ from: Number(s.from), to: Number(s.to) }]
				: []
		);
	return spans.length > 0 ? spans : undefined;
}

function fileOf(v: unknown): FileRef | undefined {
	if (!isObject(v)) return undefined;
	const name = str(v.name);
	const meta = str(v.meta);
	return name && meta !== undefined ? { name, meta } : undefined;
}

/** Applies one frame. Unknown events and malformed data leave the timeline as it was. */
export function applyFrame(timeline: Timeline, frame: StreamFrame, now: () => Date = () => new Date()): Timeline {
	if (frame.id !== undefined && frame.id <= timeline.lastEventId) return timeline;
	const lastEventId = frame.id ?? timeline.lastEventId;
	const data = frame.data;
	if (frame.event === 'resync') return { messages: [], lastEventId: 0 };
	if (!isObject(data)) return { ...timeline, lastEventId };
	const { messages } = timeline;

	switch (frame.event) {
		case 'delta': {
			const id = str(data.turn_id);
			const text = str(data.text);
			if (!id || text === undefined) break;
			const was = find(messages, 'agent', id);
			if (was?.phase === 'done') break; // a stopped or finished turn takes no more words
			const next: ChatMessage = {
				id,
				role: 'agent',
				at: was?.at ?? now().toISOString(),
				text: (was?.phase === 'streaming' ? was.text : '') + text,
				phase: 'streaming'
			};
			return { messages: upsert(messages, next), lastEventId };
		}
		case 'reading': {
			const id = str(data.turn_id);
			if (!id) break;
			const was = find(messages, 'agent', id);
			const next: ChatMessage = {
				id,
				role: 'agent',
				at: was?.at ?? now().toISOString(),
				text: str(data.text) ?? 'Reading it…',
				phase: 'reading'
			};
			const meta = str(data.meta);
			if (meta) next.meta = meta;
			return { messages: upsert(messages, next), lastEventId };
		}
		case 'message': {
			const id = str(data.id);
			const role = data.role === 'member' ? 'member' : data.role === 'agent' ? 'agent' : undefined;
			if (!id || !role) break;
			const was = find(messages, role, id);
			let list = messages;
			const next: ChatMessage = {
				id,
				role,
				at: str(data.at) ?? was?.at ?? now().toISOString(),
				text: str(data.text) ?? was?.text ?? ''
			};
			if (role === 'member') {
				next.delivery = 'sent';
				// MA-372 (R1-f2): the amounts read in the same words are kept, and the new ones added; other words drop them
				const kept = was?.text === next.text ? (was.amounts ?? []) : [];
				const read = [...kept, ...(amountsOf(data.amounts) ?? [])];
				if (read.length > 0) next.amounts = read;
				else if (was?.amounts) {
					const { amounts: _, ...rest } = was;
					list = messages.map((m) => (m === was ? rest : m));
				}
			} else next.phase = 'done';
			const cards = Array.isArray(data.cards) ? data.cards.filter(isCardEnvelope) : [];
			// a message sent again with no cards clears the ones it had (MA-39: a question moved under a typed answer)
			if (cards.length > 0 || (Array.isArray(data.cards) && was?.cards)) next.cards = cards;
			const chips = chipsOf(data.chips);
			if (chips) next.chips = chips;
			const meta = str(data.meta);
			if (meta) next.meta = meta;
			const icon = META_ICONS.find((i) => i === data.meta_icon);
			if (icon) next.metaIcon = icon;
			const secret = str(data.secret);
			if (secret) next.secret = secret;
			const follow = followOf(data.follow);
			if (follow) next.follow = follow;
			const file = fileOf(data.file);
			if (file) next.file = file;
			const lead = str(data.lead);
			if (lead && next.text.startsWith(lead)) next.lead = lead;
			return { messages: upsert(list, next), lastEventId };
		}
		case 'card': {
			const card = data.card;
			if (!isCardEnvelope(card)) break;
			const updated = messages.map((m) =>
				m.cards?.some((c) => c.id === card.id) ? { ...m, cards: m.cards.map((c) => (c.id === card.id ? card : c)) } : m
			);
			return { messages: updated, lastEventId };
		}
		case 'chosen': {
			const id = str(data.message_id);
			const chip = str(data.chip_id);
			if (!id || !chip) break;
			return {
				messages: messages.map((m) => (m.role === 'agent' && m.id === id ? { ...m, chosen: chip } : m)),
				lastEventId
			};
		}
	}
	return { ...timeline, lastEventId };
}

/** Adds the member's own message before the api has it, so it shows at once. */
export function addOwn(
	timeline: Timeline,
	message: { id: string; text: string; at: string; file?: FileRef },
	delivery: Delivery
): Timeline {
	return {
		...timeline,
		messages: upsert(timeline.messages, { ...message, role: 'member', delivery })
	};
}

/** Marks the member's own message as it moves: sending, then sent (with when, if it had waited). */
export function markOwn(timeline: Timeline, id: string, delivery: Delivery, sentLate?: string): Timeline {
	return {
		...timeline,
		messages: timeline.messages.map((m) => {
			if (m.role !== 'member' || m.id !== id) return m;
			const { failure: _, ...rest } = m;
			return { ...rest, delivery, ...(sentLate ? { sentLate } : {}) };
		})
	};
}

/** MA-37: a file that was not sent: it stays where it is, with why, until Try again. */
export function failOwn(timeline: Timeline, id: string, failure: Failure): Timeline {
	return {
		...timeline,
		messages: timeline.messages.map((m) =>
			m.role === 'member' && m.id === id ? { ...m, delivery: 'failed', failure } : m
		)
	};
}

/** MA-37: the member's own line for a password sent, which never holds the password. */
export function addSecretSent(timeline: Timeline, id: string, at: string): Timeline {
	return {
		...timeline,
		messages: upsert(timeline.messages, { id, role: 'member', at, text: '', secretSent: true, delivery: 'sent' })
	};
}

/** MA-37: a PDF's password asked for: the turn that asks, each ask its own, and the file's name. The composer takes it
 * whole, so Show is always for one ask, never for the file (R1-f50, R2-a2). */
export interface SecretAsk {
	turn: string;
	file: string;
}

/** MA-37: the file a password is asked for, while the agent's ask is the last word and no chip has answered it. */
export function secretAsked(messages: readonly ChatMessage[]): SecretAsk | undefined {
	const last = messages.findLast(
		(m) =>
			m.role === 'agent' &&
			m.phase === 'done' &&
			(m.text !== '' || m.secret !== undefined || (m.cards?.length ?? 0) > 0)
	);
	return last?.secret && last.chosen === undefined ? { turn: last.id, file: last.secret } : undefined;
}

/** MA-39: a guided flow's answer tapped offline: the card it answers shows it waiting, with a clock. */
export function markWaiting(timeline: Timeline, card: string, action: string): Timeline {
	return {
		...timeline,
		messages: timeline.messages.map((m) =>
			m.cards?.some((c) => c.id === card) ? { ...m, waiting: { ...m.waiting, [card]: action } } : m
		)
	};
}

/** The waiting answer has gone: its card is the transport's again. */
export function clearWaiting(timeline: Timeline, card: string): Timeline {
	return {
		...timeline,
		messages: timeline.messages.map((m) => {
			if (!m.waiting || !(card in m.waiting)) return m;
			const { [card]: _, ...rest } = m.waiting;
			const { waiting: __, ...message } = m;
			return Object.keys(rest).length > 0 ? { ...message, waiting: rest } : message;
		})
	};
}

/** Ends a turn where it stands: Stop keeps what was written. */
export function finishTurn(timeline: Timeline, id: string): Timeline {
	return {
		...timeline,
		messages: timeline.messages.map((m) => (m.role === 'agent' && m.id === id ? { ...m, phase: 'done' } : m))
	};
}

/** The agent's turn still in progress, if any: the composer offers Stop while it streams. */
export function activeTurn(timeline: Timeline): ChatMessage | undefined {
	return timeline.messages.findLast((m) => m.role === 'agent' && m.phase === 'streaming');
}
