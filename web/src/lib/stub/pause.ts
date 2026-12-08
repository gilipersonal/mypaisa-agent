/** The household's pause flag, as the stub keeps it (MA-35, b1): MyPaisa's kill switch. Every scheduled run checks it
 * first (ARCHITECTURE §7), so check-ins, alerts, the digest and the nightly prices and Projection run stop for everyone,
 * while the chat and every page keep working. It is the household's, not a member's: kept in this browser's storage so a
 * member opened with `?as=` sees the pause the owner made, as the api will keep it for every door. Any admin may resume
 * it (the owner, 1 Dec 2026). Storage may be blocked: the flag then lasts as long as the page. */
import type { KeyValue } from '#lib/chat/outbox.ts';

export interface PauseFlag {
	/** The member who paused it. */
	by: string;
	/** When, as an ISO time. */
	at: string;
}

const KEY = 'mp.stub.pause';

function parse(raw: string | null | undefined): PauseFlag | undefined {
	if (!raw) return undefined;
	try {
		const v = JSON.parse(raw) as unknown;
		if (typeof v !== 'object' || v === null) return undefined;
		const f = v as Record<string, unknown>;
		return typeof f.by === 'string' && f.by && typeof f.at === 'string' ? { by: f.by, at: f.at } : undefined;
	} catch {
		return undefined;
	}
}

export class StubPause {
	#memory: PauseFlag | undefined;

	constructor(private readonly store?: KeyValue) {}

	/** The pause standing, if any. */
	get(): PauseFlag | undefined {
		try {
			const stored = this.store?.getItem(KEY);
			if (stored !== null && stored !== undefined) return parse(stored);
		} catch {
			// blocked: the page's own copy
		}
		return this.#memory;
	}

	pause(flag: PauseFlag): void {
		this.#memory = flag;
		try {
			this.store?.setItem(KEY, JSON.stringify(flag));
		} catch {
			// blocked: the pause lasts as long as the page
		}
	}

	resume(): void {
		this.#memory = undefined;
		try {
			this.store?.removeItem(KEY);
		} catch {
			// blocked: the page's own copy is cleared
		}
	}
}

/** The runs a pause skipped, from `from` to `to`, in the member's words: each night's prices at 22:00 and each morning's
 * Projection run at 06:00 (ARCHITECTURE §7's nightly jobs). "Monday night’s prices", "this morning’s Projection run". */
export function missedRuns(from: Date, to: Date): string[] {
	const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
	const missed: { at: number; words: string }[] = [];
	const day = new Date(from.getFullYear(), from.getMonth(), from.getDate());
	for (let d = new Date(day); d.getTime() <= to.getTime(); d.setDate(d.getDate() + 1)) {
		const prices = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 22);
		const projection = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 6);
		const today = d.toDateString() === to.toDateString();
		const name = names[d.getDay()] ?? '';
		if (projection > from && projection <= to)
			missed.push({ at: projection.getTime(), words: `${today ? 'this' : name} morning’s Projection run` });
		if (prices > from && prices <= to)
			missed.push({ at: prices.getTime(), words: `${today ? 'tonight’s' : `${name} night’s`} prices` });
	}
	return missed.sort((a, b) => a.at - b.at).map((m) => m.words);
}
