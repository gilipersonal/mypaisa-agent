/** The household's pause flag, as the stub keeps it (MA-35, b1): MyPaisa's kill switch. Every scheduled run checks it
 * first (ARCHITECTURE §7), so check-ins, alerts, the digest and the nightly prices and Projection run stop for everyone,
 * while the chat and every page keep working. It is the household's, not a member's: kept in this browser's storage so a
 * member opened with `?as=` sees the pause the owner made, as the api will keep it for every door. Any admin may resume
 * it (the owner, 1 Dec 2026). Storage may be blocked: the flag then lasts as long as the page. */
import type { KeyValue } from '#lib/chat/outbox.ts';
import { HouseholdClock, shiftDay } from './clock.ts';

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
 * Projection run at 06:00 (ARCHITECTURE §7's nightly jobs), on the household's clock, which keeps London's time
 * (§5.3), so the runs and their day names are the same whatever zone the browser is in. "Monday night’s prices",
 * "this morning’s Projection run". */
export function missedRuns(from: Date, to: Date, clock: HouseholdClock = new HouseholdClock()): string[] {
	const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
	const a = clock.wall(from);
	const b = clock.wall(to);
	const start = `${a.date} ${a.time}`;
	const end = `${b.date} ${b.time}`;
	const missed: string[] = [];
	for (let d = a.date; d <= b.date; d = shiftDay(d, 1)) {
		const today = d === b.date;
		const name = names[new Date(`${d}T12:00:00Z`).getUTCDay()] ?? '';
		const projection = `${d} 06:00`;
		const prices = `${d} 22:00`;
		if (projection > start && projection <= end) missed.push(`${today ? 'this' : name} morning’s Projection run`);
		if (prices > start && prices <= end) missed.push(`${today ? 'tonight’s' : `${name} night’s`} prices`);
	}
	return missed;
}
