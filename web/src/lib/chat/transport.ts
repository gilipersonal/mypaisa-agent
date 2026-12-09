/** The one seam between the chat and whatever answers it (MA-199). MA-199 ships the fake in `fake.ts`; MA-352 adds the
 * transport over the chat api (MA-31) and the stream (MA-30), and the chat's components do not change. */
import type { StreamFrame } from '#lib/api/stream.ts';
import type { FileRef } from './timeline.ts';

export interface Outgoing {
	/** The door's client id: the api takes a message once per id (MA-31). */
	id: string;
	text: string;
	file?: FileRef;
	/** MA-39: a guided flow's tapped answer, which waits offline like a typed message but makes no bubble. */
	answer?: { card: string; action: CardAction };
	/** MA-80: the page a message was sent from ("Flat, Pune"), said under it: "from Flat, Pune’s page". */
	from?: string;
	/** MA-37: the file itself, which the upload sends to the documents bucket. It is never kept in the outbox: a file
	 * that cannot go fails at once. */
	upload?: File;
	/** MA-37: an admin's "Read it into a card" from Files: the id of the file, kept and not read, to read now. */
	read?: string;
}

/** A card waiting for typed words, as one script has it (MA-37, R2-f1): the card or the line that asks, by its id in the
 * conversation, and its answer to the words, false when they do not read as one. The scripted chat answers every named
 * ask first, then gives typed words only to the newest of every script's, the one the member sees asking. */
export interface OpenAsk {
	id: string;
	take(message: Outgoing): boolean;
}

/** What a card's buttons ask for. A check-in card's buttons send their own ids, `checkin.<answer>` (MA-205). The ways
 * to cover a gap (MA-263): `way.<id>` confirms one, `undo.<id>` undoes one applied, `ways.<gap>` shows them again, and
 * `go.<page>` opens a page (the door goes there; the script says it in the conversation). A guided flow's card (MA-39)
 * sends `flow.<answer>`: an answer, Cancel, a folded line reopened, Start again. A draft card (MA-197):
 * `draft.line.<field>` reopens a line in Edit, `draft.done` leaves Edit, `draft.again` starts an expired draft again;
 * a new kind's card: `kind.approve.<passkey|apple>` once the second check passed, `kind.change`, `kind.reject`. */
export type CardAction =
	| 'confirm'
	| 'edit'
	| 'cancel'
	| `checkin.${string}`
	| `way.${string}`
	| `undo.${string}`
	| `ways.${string}`
	| `go.${string}`
	| `draft.${string}`
	| `kind.${string}`
	| `flow.${string}`
	/** MA-96: what the agent offers instead of a change it refused ("Tell" and the admin's name, "Show it as a what-if"). */
	| `ask.${string}`
	/** MA-34: `confirm.undo`, a saved Confirm card's Undo, an admin's until the record next changes. */
	| `confirm.${string}`
	/** MA-36: `chat.add`, the empty Portfolio card's Add anything: the chat asks for the sentence, as the suggestion does.
	 * MA-35: `chat.file` opens the file picker (Help's Send a statement, the setup's Send a file). */
	| `chat.${string}`
	/** MA-35: a notice's buttons (`basics.resume`, `basics.tell`, `basics.quiet`, `basics.again`, `basics.show`). */
	| `basics.${string}`
	/** MA-309: the delete card's: `delete.mistake` and `delete.paid` answer a debt's question, `delete.check.<passkey|apple>`
	 * is Confirm once the second check passed, `delete.again` tries the engine again, `delete.restore` drafts the restore,
	 * `delete.undo` undoes a close, `delete.pause` pauses a plan item instead. */
	| `delete.${string}`;

export interface ChatTransport {
	/** Starts delivering frames, in order; returns a function that stops. */
	connect(onFrame: (frame: StreamFrame) => void): () => void;
	/** Rejects when the message could not be handed off; the chat then keeps it in the outbox. */
	send(message: Outgoing): Promise<void>;
	/** The member's answer to a question asked with chips. */
	choose(messageId: string, chipId: string): Promise<void>;
	tap(cardId: string, action: CardAction): Promise<void>;
	/** Stops the turn that is streaming; what was written stays. */
	stop(turnId: string): Promise<void>;
	/** MA-37: a PDF's password, for the file the turn asked about: used once to read it, then forgotten. It is never a
	 * message: it is not in the outbox, the conversation or a log. */
	unlock?(turnId: string, password: string): Promise<void>;
}
