/** The household's pause as this door shows it (MA-35, b1): the line at the top of the chat and the banner under every
 * page's head, from the `household.paused` frames the chat's stream sends, until it is resumed. Any admin may resume it
 * from either (the owner, 1 Dec 2026); a member who is not an admin sees who paused it and who can resume it, with no
 * Resume. The words are worked out here from the frame's names and times; nothing is written by hand. */
import { getContext, setContext } from 'svelte';
import { pauseOf, type DoorPause } from './pause-words.ts';

export { bannerWords, chatLine, pauseOf, type DoorPause } from './pause-words.ts';

export class PauseState {
	flag = $state<DoorPause | undefined>();

	constructor(
		/** Whether the signed-in member may resume it. */
		readonly admin: boolean,
		/** Resume, from the chat's line or a page's banner: it is said in the chat, as "resume" typed. */
		readonly resume: () => void
	) {}

	/** Applies a `household.paused` frame. */
	apply(data: Record<string, unknown>): void {
		const next = pauseOf(data);
		if (next === null) this.flag = undefined;
		else if (next) this.flag = next;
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
