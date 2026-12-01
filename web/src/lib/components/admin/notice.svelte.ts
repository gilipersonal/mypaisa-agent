/** What the Admin center says after a change (MA-184 1a, MA-32 1a): a toast where the boards draw one ("Invite
 * cancelled. The link no longer works."), and always a line for a screen reader, since a change elsewhere on the page
 * is otherwise silent. A toast stays four seconds. */
import { getContext, setContext } from 'svelte';
import type { Outcome } from '#lib/api/admin.ts';

const KEY = Symbol('mp.admin.notice');
export const TOAST_MS = 4000;

export class AdminNotice {
	toast = $state('');
	said = $state('');
	#timer: ReturnType<typeof setTimeout> | undefined;

	tell(outcome: Pick<Outcome, 'toast' | 'said'>): void {
		this.said = outcome.said;
		if (this.#timer) clearTimeout(this.#timer);
		this.toast = outcome.toast ?? '';
		if (this.toast) {
			this.#timer = setTimeout(() => {
				this.toast = '';
			}, TOAST_MS);
		}
	}
}

export function provideNotice(notice: AdminNotice): AdminNotice {
	setContext(KEY, notice);
	return notice;
}

export function useNotice(): AdminNotice {
	const notice = getContext<AdminNotice | undefined>(KEY);
	if (!notice) throw new Error('the Admin center notice is used outside its layout');
	return notice;
}
