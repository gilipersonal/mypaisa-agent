/** Corrections saved while offline (MA-201; board Web v4 · Correct in place, f1, offline and back): kept in this
 * browser with the clock they were saved at, as the chat's outbox keeps its messages (MA-199, `#lib/chat/outbox.ts`),
 * and sent once each, oldest first, when the connection is back, with the figure the screen showed. The service
 * refuses one whose record moved meanwhile, and it then leaves the outbox with the reason: nothing moves until MyPaisa
 * takes a correction. Only a refusal drops one (MA-459): with no answer, a 5xx or a 401 it stays, and goes again under
 * its own id, so one that did land is not written twice, from this tab or another. Each is kept with the member who
 * saved it, and only that member's own session sends it or shows it waiting: on a shared browser the next member signed
 * in never sends it in their name (S1, the threat model's offline corrections). */
import { ApiError } from '#lib/api/client.ts';
import { refusedForGood } from '#lib/api/wealth-api.ts';
import type { KeyValue } from '#lib/chat/outbox.ts';
import type { BudgetCorrection } from './budget.ts';
import type { ProjectionCorrection } from './projection.ts';
import type { Kept, RecordCorrection } from './records.ts';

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
	/** The record's figure, for the line its row keeps once sent: "Home, Reading · value" (MA-459). */
	title?: string;
}

/** How a flush went for one correction: taken, with what the service answered, or refused with its reason. One still
 * waiting has no outcome. */
export type Outcome =
	{ pending: PendingCorrection; sent: true; answer?: Kept } | { pending: PendingCorrection; refused: string };

/** Whether the service answered no, for good. The api says so with a 4xx, except a 401: signing in again may still save
 * it. A record's correction goes to the api, so any other error is no answer. The Projection and Budget are answered in
 * the page by the stub, whose error is its refusal unless the connection went. */
function isRefusal(e: unknown, to: CorrectionSend['to'], offline: boolean): boolean {
	if (e instanceof ApiError) return refusedForGood(e);
	return to !== 'record' && !offline;
}

const NOTHING = 'Nothing has changed.';

/** What the api's refusals say, by code (MA-459, investments-design §9.2). None names a figure. */
const REFUSALS: Readonly<Record<string, string>> = {
	figure_moved:
		'this figure changed somewhere else after this page read it, so it must be read again. Check what it is now, then correct it again if it is still wrong.',
	stale_version: `someone else was saving to this record at the same moment. ${NOTHING} Save again.`,
	audit_chain_moved: `someone else was saving at the same moment. ${NOTHING} Save again.`,
	figure_follows: `other figures on this record follow this one, and MyPaisa cannot work them out again yet. Until it can, this one cannot be saved here. ${NOTHING}`,
	does_not_fit_kind: `MyPaisa does not take this value for this figure. ${NOTHING} Check it, then Save again.`,
	not_correctable: `this figure cannot be corrected in place. ${NOTHING}`,
	not_a_writer: `only an admin can correct a figure. ${NOTHING}`,
	not_a_member: `you are not a member of this household. ${NOTHING}`,
	paused: `your access is paused. ${NOTHING}`,
	origin_refused: `MyPaisa does not take corrections from this address. ${NOTHING}`,
	not_found: `this record is no longer in the household’s records. ${NOTHING}`
};

/** Why a day, or what a home is, does not fit, by its field. */
function misfit(field: string): string | undefined {
	if (/^event\.\d+\.day$/.test(field))
		return `a payment or a balance cannot be dated after today, and two balances cannot share a day. ${NOTHING}`;
	if (field === 'opened' || field === 'bought_on')
		return `this day cannot be after today, or after the maturity. ${NOTHING}`;
	if (field === 'maturity_date') return `the maturity cannot be before the opening day. ${NOTHING}`;
	if (field === 'form') return `a home is one of four: a house, a flat, a villa or a plot. ${NOTHING}`;
	return undefined;
}

/** What a request that got no answer throws: a failed fetch, one cut off, or a body that is not the api's. */
const NO_ANSWER = new Set(['TypeError', 'SyntaxError', 'AbortError', 'TimeoutError', 'NetworkError']);
const UNANSWERED = 'MyPaisa did not answer. Save again: if the first one did get through, it is not saved twice.';

/** Why a correction was not saved, in the words that follow "Not saved:", for the field it corrects. The api's codes are
 * said here, never with an amount; the stub's own reasons pass through as they are. */
export function refusalWords(error: unknown, field = ''): string {
	if (!(error instanceof ApiError)) {
		if (!(error instanceof Error)) return String(error);
		return NO_ANSWER.has(error.name) ? UNANSWERED : error.message;
	}
	if (error.status >= 500) return UNANSWERED;
	if (error.status === 401) return `you are signed out. ${NOTHING} Sign in, then correct it again.`;
	if (error.code === 'figure_follows' && field === 'units')
		return `the value follows the number held, and MyPaisa cannot work the value out again yet. Until it can, this number cannot be saved here. ${NOTHING}`;
	return (
		(error.code === 'does_not_fit_kind' ? misfit(field) : undefined) ??
		REFUSALS[error.code] ??
		`MyPaisa could not take this correction. ${NOTHING} Load the page again, then try once more.`
	);
}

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
		send.correction !== null &&
		(p.title === undefined || typeof p.title === 'string')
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
	 * resolves when the service took it and rejects with its reason when it refused it. One the service did not answer
	 * stays for the next time: a 5xx may be that record's alone, so the rest still go, and after anything else (the
	 * connection went, the session ended) the rest wait too. A second call while one runs does nothing. */
	async flush(
		member: string,
		send: (pending: PendingCorrection) => Promise<Kept | undefined>,
		offline: () => boolean
	): Promise<Outcome[]> {
		if (this.#flushing) return [];
		this.#flushing = true;
		const done: Outcome[] = [];
		try {
			for (const pending of this.mine(member)) {
				try {
					const answer = await send(pending);
					done.push({ pending, sent: true, ...(answer === undefined ? {} : { answer }) });
				} catch (e) {
					if (!isRefusal(e, pending.send.to, offline())) {
						if (e instanceof ApiError && e.status >= 500) continue;
						break;
					}
					const field = pending.send.to === 'record' ? pending.send.correction.field : undefined;
					done.push({ pending, refused: refusalWords(e, field) });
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
