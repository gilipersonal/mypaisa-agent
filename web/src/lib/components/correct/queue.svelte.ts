/** The corrections waiting in this browser (MA-201; board Web v4 · Correct in place, f1, offline and back), for every
 * page at once: the shell holds one queue, so a correction saved offline on Budget is sent when the connection is back
 * whichever page is open, and the row it came from says what became of it. */
import { getContext, setContext } from 'svelte';
import type { WealthSource } from '#lib/api/wealth.ts';
import type { Connectivity } from '#lib/chat/session.svelte.ts';
import type { CorrectionOutbox, CorrectionSend, PendingCorrection } from '#lib/wealth/correct-outbox.ts';

/** What became of a waiting correction once the connection came back: sent at a time, or refused with the reason. */
export type Settled = { sent: string } | { refused: string };

const clock = (at: Date) => `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;

export class CorrectionQueue {
	online = $state(true);
	pending = $state<PendingCorrection[]>([]);
	settled = $state<Record<string, Settled>>({});

	constructor(
		private readonly outbox: CorrectionOutbox,
		private readonly source: WealthSource,
		/** Every wealth page reads again once a waiting correction is taken or refused. */
		private readonly refresh: () => unknown,
		private readonly net: Connectivity,
		/** Who is signed in: the queue keeps, shows and sends only their corrections (S1). */
		private readonly member: string,
		now?: () => Date,
		private readonly newId: () => string = () => crypto.randomUUID()
	) {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a timestamp read once, never mutated or rendered
		this.#now = now ?? (() => new Date());
	}

	readonly #now: () => Date;

	/** Shows what this member left waiting on an earlier visit, sends it if the browser is online, and listens. Returns a
	 * stop. */
	start(): () => void {
		this.online = this.net.online();
		this.pending = this.outbox.mine(this.member);
		const goOnline = () => {
			this.online = true;
			void this.flush();
		};
		const goOffline = () => {
			this.online = false;
		};
		this.net.addEventListener('online', goOnline);
		this.net.addEventListener('offline', goOffline);
		if (this.online) void this.flush();
		return () => {
			this.net.removeEventListener('online', goOnline);
			this.net.removeEventListener('offline', goOffline);
		};
	}

	/** Keeps a correction saved while offline, with its clock, for the figure `key`. */
	queue(key: string, send: CorrectionSend, words: string, what: string): PendingCorrection {
		const pending: PendingCorrection = {
			id: this.newId(),
			member: this.member,
			key,
			at: this.#now().toISOString(),
			words,
			what,
			send
		};
		this.outbox.add(pending);
		this.pending = [...this.pending.filter((p) => p.key !== key), pending];
		this.forget(key);
		return pending;
	}

	/** Don't send. */
	drop(id: string): void {
		this.outbox.remove(id);
		this.pending = this.pending.filter((p) => p.id !== id);
	}

	waiting(key: string): PendingCorrection | undefined {
		return this.pending.find((p) => p.key === key);
	}

	result(key: string): Settled | undefined {
		return this.settled[key];
	}

	/** What a figure's saved line opens with: when a correction that waited was sent, "Changed at another door" when it was refused (the line is the other door's), or "Saved". */
	head(key: string): string {
		const r = this.settled[key];
		if (r && 'refused' in r) return 'Changed at another door';
		return r && 'sent' in r ? `Sent at ${r.sent}, when you were back online` : 'Saved';
	}

	/** Clears what became of a figure's last waiting correction, once the member moves on (opens it again). */
	forget(key: string): void {
		if (!(key in this.settled)) return;
		const { [key]: _gone, ...rest } = this.settled;
		this.settled = rest;
	}

	/** Sends what waits, each once, and records what became of each. */
	async flush(): Promise<void> {
		const outcomes = await this.outbox.flush(
			this.member,
			(p) => this.#send(p),
			() => !this.net.online()
		);
		if (outcomes.length === 0) return;
		const at = clock(this.#now());
		const next = { ...this.settled };
		for (const o of outcomes) next[o.pending.key] = 'sent' in o ? { sent: at } : { refused: o.refused };
		this.settled = next;
		this.pending = this.outbox.mine(this.member);
		await this.refresh();
	}

	#send(p: PendingCorrection): Promise<void> {
		if (p.send.to === 'record') return this.source.correctRecord(p.send.correction);
		if (p.send.to === 'projection') return this.source.correctProjection(p.send.correction);
		return this.source.correctBudget(p.send.correction);
	}
}

const KEY = Symbol('mp.corrections');

export function provideCorrections(queue: CorrectionQueue): void {
	setContext(KEY, queue);
}

export function useCorrections(): CorrectionQueue {
	const queue = getContext<CorrectionQueue | undefined>(KEY);
	if (!queue) throw new Error('a correction is made outside the shell that holds the queue');
	return queue;
}
