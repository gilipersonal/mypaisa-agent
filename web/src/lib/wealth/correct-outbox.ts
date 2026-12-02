/** Corrections saved while offline (MA-201; board Web v4 · Correct in place, f1, offline and back): kept in this
 * browser with the clock they were saved at, as the chat's outbox keeps its messages (MA-199, `#lib/chat/outbox.ts`),
 * and sent once each, oldest first, when the connection is back, with the figure the screen showed. The service
 * refuses one whose record moved meanwhile, and it then leaves the outbox with the reason: nothing moves until MyPaisa
 * takes a correction, and none is sent twice. Each is kept with the member who saved it, and only that member's own
 * session sends it or shows it waiting: on a shared browser the next member signed in never sends it in their name
 * (S1, the threat model's offline corrections). */
import type { KeyValue } from '#lib/chat/outbox.ts';
import type { BudgetCorrection } from './budget.ts';
import type { ProjectionCorrection } from './projection.ts';
import type { RecordCorrection } from './records.ts';

/** Which write a correction is, and the correction as the door sends it. */
export type CorrectionSend =
	| { to: 'record'; correction: RecordCorrection }
	| { to: 'projection'; correction: ProjectionCorrection }
	| { to: 'budget'; correction: BudgetCorrection };

export interface PendingCorrection {
	id: string;
	/** Who saved it, as the session names them: only their session sends it or shows it (S1). */
	member: string;
	/** The figure it corrects, as the page names it, so the row it came from shows it waiting. */
	key: string;
	/** When Save was pressed, as ISO. */
	at: string;
	/** "£180 → £220", as the waiting line says it. */
	words: string;
	/** "the plan", "the value": what would have moved, for "If the plan has changed by then". */
	what: string;
	send: CorrectionSend;
}

/** How a flush went for one correction: taken, refused by the service with its reason, or still waiting. */
export type Outcome = { pending: PendingCorrection; sent: true } | { pending: PendingCorrection; refused: string };

const STORE_KEY = 'mp.correct.outbox';

const isPending = (v: unknown): v is PendingCorrection => {
	if (typeof v !== 'object' || v === null) return false;
	const p = v as Record<string, unknown>;
	const send = p.send as Record<string, unknown> | undefined;
	return (
		typeof p.id === 'string' &&
		typeof p.member === 'string' &&
		p.member !== '' &&
		typeof p.key === 'string' &&
		typeof p.at === 'string' &&
		typeof p.words === 'string' &&
		typeof p.what === 'string' &&
		typeof send === 'object' &&
		(send.to === 'record' || send.to === 'projection' || send.to === 'budget') &&
		typeof send.correction === 'object' &&
		send.correction !== null
	);
};

export class CorrectionOutbox {
	#flushing = false;

	constructor(
		private readonly store: KeyValue | undefined,
		private readonly key = STORE_KEY
	) {}

	list(): PendingCorrection[] {
		try {
			const raw = this.store?.getItem(this.key);
			if (!raw) return [];
			const parsed: unknown = JSON.parse(raw);
			return Array.isArray(parsed) ? parsed.filter(isPending) : [];
		} catch {
			return []; // storage blocked, or a value this version cannot read: nothing is waiting
		}
	}

	/** What one member saved and has not sent: what their session shows waiting and sends. */
	mine(member: string): PendingCorrection[] {
		return this.list().filter((p) => p.member === member);
	}

	/** Keeps a correction; a second one from the same member for the same figure replaces the first, so only their last
	 * word is sent. */
	add(pending: PendingCorrection): void {
		this.#write([...this.list().filter((p) => p.key !== pending.key || p.member !== pending.member), pending]);
	}

	/** Signing out: what this member saved and did not send leaves the browser unsent (S1); others' stay theirs. */
	discard(member: string): void {
		this.#write(this.list().filter((p) => p.member !== member));
	}

	/** Don't send: the correction leaves the outbox unsent. */
	remove(id: string): void {
		this.#write(this.list().filter((p) => p.id !== id));
	}

	/** Sends what `member` saved, oldest first, each once; another member's corrections wait, unsent (S1). `send`
	 * resolves when the service took it and rejects with its reason when it refused it; `offline` says the connection
	 * went again, and then the rest waits, unsent, for the next time. A second call while one runs does nothing. */
	async flush(
		member: string,
		send: (pending: PendingCorrection) => Promise<void>,
		offline: () => boolean
	): Promise<Outcome[]> {
		if (this.#flushing) return [];
		this.#flushing = true;
		const done: Outcome[] = [];
		try {
			for (const pending of this.mine(member)) {
				try {
					await send(pending);
					done.push({ pending, sent: true });
				} catch (e) {
					if (offline()) break; // not refused: the connection went, so it waits
					done.push({ pending, refused: e instanceof Error ? e.message : String(e) });
				}
				this.remove(pending.id);
			}
		} finally {
			this.#flushing = false;
		}
		return done;
	}

	#write(items: PendingCorrection[]): void {
		try {
			if (items.length === 0) this.store?.removeItem(this.key);
			else this.store?.setItem(this.key, JSON.stringify(items));
		} catch {
			// a full or blocked storage: the correction still shows as waiting in this page
		}
	}
}
