/** Where the reader is taken once the list has taken a word (MA-491, 2a), whichever of the two lists it is: on a screen the
 * list is out of sight of, a press elsewhere brings it into view, and a record's own press goes to its word in the key,
 * since the pop-up it was pressed in is gone. */
import type { Choice } from './keep.ts';
import type { From } from './view.svelte.ts';

export function arrive(card: HTMLElement | undefined, from: From | undefined, choice: Choice | undefined): void {
	if (!from || !card) return;
	const { top } = card.getBoundingClientRect();
	const away = top < 0 || top > window.innerHeight * 0.45;
	if (away && (choice || from === 'record')) {
		const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		card.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
	}
	if (from === 'record') {
		const key = choice ? `[data-word="${choice}"]` : '[data-word]:not(:disabled)';
		card.querySelector<HTMLElement>(key)?.focus({ preventScroll: true });
	} else if (away && choice) card.querySelector<HTMLElement>('#kinds-h')?.focus({ preventScroll: true });
}
