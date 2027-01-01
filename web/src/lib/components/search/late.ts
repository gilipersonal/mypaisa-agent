/** Looked at lately (MA-502): the ids of the last few records found, newest first, on this device alone and never with a
 * name or an amount. They go at sign-out with the rest of what the browser kept (`auth/session.ts`). */
import type { KeyValue } from '#lib/chat/outbox.ts';
import type { FindSource } from './types.ts';

const PAGES = ['assets', 'debts'] as const;
const keyFor = (page: FindSource['page']): string => `mp.find.${page}`;
/** A few more than are shown, for one of them may have been deleted since. */
const KEPT = 8;

export function lateOf(store: KeyValue | undefined, page: FindSource['page']): string[] {
	try {
		const held: unknown = JSON.parse(store?.getItem(keyFor(page)) ?? '[]');
		return Array.isArray(held) ? held.filter((id) => typeof id === 'string').slice(0, KEPT) : [];
	} catch {
		// blocked, or not ours: as if nothing had been looked at
		return [];
	}
}

/** Puts a record first, and says what is kept now. */
export function keepLate(store: KeyValue | undefined, page: FindSource['page'], id: string): string[] {
	const all = [id, ...lateOf(store, page).filter((x) => x !== id)].slice(0, KEPT);
	try {
		store?.setItem(keyFor(page), JSON.stringify(all));
	} catch {
		// blocked: it is only a convenience
	}
	return all;
}

export function dropLate(store: KeyValue | undefined): void {
	for (const page of PAGES) {
		try {
			store?.removeItem(keyFor(page));
		} catch {
			// blocked: then nothing was kept
		}
	}
}
