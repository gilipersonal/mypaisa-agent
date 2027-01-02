/** Privacy mode for the web door (ARCHITECTURE §13; board Browser · Dashboard, privacy on): one switch, the eye in a
 * page's head, that hides every amount on every page and in the chat beside it. The choice is kept in this browser
 * until the member's settings hold it (MA-171). */
import { getContext, setContext, untrack } from 'svelte';
import type { KeyValue } from '#lib/chat/outbox.ts';

const STORE_KEY = 'mp.privacy';

export class PrivacyMode {
	/** The member's own choice, kept in this browser. */
	#chosen = $state(false);
	/** How many documents on the page are masked by the api (MA-388 AC4): while any is, every amount is hidden. */
	#holds = $state(0);

	/** How many times amounts were asked for while a masked document holds them hidden. */
	#refused = $state(0);

	constructor(private readonly store: KeyValue | undefined) {
		try {
			this.#chosen = store?.getItem(STORE_KEY) === '1';
		} catch {
			this.#chosen = false;
		}
	}

	/** Whether amounts are hidden: the member's choice, or a document the api masked for a viewer. */
	get on(): boolean {
		return this.#chosen || this.#holds > 0;
	}

	/** Whether a masked document holds it on, whatever the member chose; the switch cannot turn it off meanwhile. */
	get forced(): boolean {
		return this.#holds > 0;
	}

	/** How many times a press asked for amounts this reader is never sent: what says so reads it (HiddenNote). */
	get refused(): number {
		return this.#refused;
	}

	/** The eye's press. Held on, it changes nothing, the reader's own choice neither, and says why. */
	toggle(): void {
		if (this.forced) this.#refused += 1;
		else this.set(!this.on);
	}

	/** MA-35: "hide amounts" or /privacy in the chat sets it at once on this browser, with no audit row. */
	set(on: boolean): void {
		this.#chosen = on;
		try {
			if (on) this.store?.setItem(STORE_KEY, '1');
			else this.store?.removeItem(STORE_KEY);
		} catch {
			// blocked storage: the choice lasts for this page only
		}
	}

	/** Holds privacy mode on while a masked document is drawn (MA-388 AC4: the api masked it for a viewer), and gives
	 * back what releases it; the member's own choice is neither read nor stored. A release counts once.
	 * The count is read untracked: tracked, an effect that holds would be run again by its own count, for ever (MA-477). */
	hold(): () => void {
		this.#holds = untrack(() => this.#holds) + 1;
		let held = true;
		return () => {
			if (!held) return;
			held = false;
			this.#holds = untrack(() => this.#holds) - 1;
		};
	}
}

const KEY = Symbol('mp.privacy');

export function providePrivacy(mode: PrivacyMode): void {
	setContext(KEY, mode);
}

export function usePrivacy(): PrivacyMode {
	const mode = getContext<PrivacyMode | undefined>(KEY);
	if (!mode) throw new Error('privacy mode is used outside the shell that provides it');
	return mode;
}
