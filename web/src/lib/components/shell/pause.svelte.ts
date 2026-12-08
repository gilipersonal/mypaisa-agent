/** The household's pause as this door shows it (MA-35, b1): the line at the top of the chat and the banner under every
 * page's head, from the `household.paused` frames the chat's stream sends, until it is resumed. Any admin may resume it
 * from either (the owner, 1 Dec 2026); a member who is not an admin sees who paused it and who can resume it, with no
 * Resume. The words are worked out here from the frame's names and times; nothing is written by hand. One status region
 * stays in place in the chat and on a page, so a screen reader hears the resume although its button leaves. */
import { getContext, setContext } from 'svelte';
import { HouseholdClock } from '#lib/stub/clock.ts';
import { RESUMED, pauseOf, type DoorPause } from './pause-words.ts';

export { RESUMED, bannerWords, chatLine, pauseOf, type DoorPause } from './pause-words.ts';

/** Where a Resume was tapped: the chat's line (or its card), or a page's banner. */
export type ResumeFrom = 'chat' | 'page';

/** How long the status region says the resume before it clears, so it is spoken once and leaves no page holding it. */
export const RESUMED_MS = 8000;

export class PauseState {
	flag = $state<DoorPause | undefined>();
	/** What the status region says after a resume; cleared a few seconds later (R2-f52), or when it is paused again. */
	resumed = $state(false);
	#clear: (() => void) | undefined;

	constructor(
		/** Whether the signed-in member may resume it. */
		readonly admin: boolean,
		/** Resume, from the chat's line or a page's banner: it is said in the chat, as "resume" typed. */
		readonly resume: (from: ResumeFrom) => void,
		/** The household's clock, shared with the chat, so its line, the banner and the cards agree on day and time. */
		readonly clock: HouseholdClock = new HouseholdClock(),
		/** Runs `fn` after `ms`; returns what cancels it. */
		readonly later: (fn: () => void, ms: number) => () => void = (fn, ms) => {
			const t = setTimeout(fn, ms);
			return () => {
				clearTimeout(t);
			};
		}
	) {}

	/** Applies a `household.paused` frame. */
	apply(data: Record<string, unknown>): void {
		const next = pauseOf(data);
		if (next === null) {
			if (this.flag) this.#said();
			this.flag = undefined;
		} else if (next) {
			this.flag = next;
			this.#quiet();
		}
	}

	/** The resume is said, then the region clears once it has been spoken. */
	#said(): void {
		this.#clear?.();
		this.resumed = true;
		this.#clear = this.later(() => {
			this.#clear = undefined;
			this.resumed = false;
		}, RESUMED_MS);
	}

	#quiet(): void {
		this.#clear?.();
		this.#clear = undefined;
		this.resumed = false;
	}

	/** The status region's words: what stands while it is paused, the resume once it is lifted, else nothing. */
	status(words: string | undefined): string {
		if (words) return words;
		return this.resumed ? RESUMED : '';
	}
}

const KEY = Symbol('mp.pause');

export function providePause(state: PauseState): void {
	setContext(KEY, state);
}

/** The pause state, or none when no shell provided it (a page rendered on its own in a test). */
export function usePause(): PauseState | undefined {
	return getContext<PauseState | undefined>(KEY);
}
