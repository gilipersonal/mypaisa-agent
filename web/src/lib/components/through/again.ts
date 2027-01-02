/** How a scene opens the subjects it is given, one after another (MA-501, MA-505): the first arrives, and one that takes its
 * place (a record was corrected, or is read in another currency) opens where the last one stood. Pure. */
import { clamp } from './sums.ts';
import type { Subject } from './types.ts';

type Dialled = Pick<Subject, 'dial' | 'stops'>;

/** Where a subject opens that takes another's place. One that stood at today's figure opens at today's, whose place is
 * another once an earlier date has come; at any other stop it opens at that stop, and where that has gone, at today's. A
 * dial that rests on any place keeps as far from today as it was: its places are counted from its first day. */
export function placeAgain(was: Dialled, place: number, is: Dialled): number {
	if (is.dial.whole) return was.dial.whole ? place : is.dial.now;
	const at = was.dial.rest === 'stops' ? Math.round(place) : place;
	if (at === was.dial.now) return is.dial.now;
	const stop = was.stops.find((s) => s.at === at);
	const again = stop && is.stops.find((s) => s.id === stop.id);
	if (again) return again.at;
	return is.dial.rest === 'stops' ? is.dial.now : clamp(at - was.dial.now + is.dial.now, 0, is.dial.last);
}

export class Openings {
	#last: { subject: Dialled; through: { readonly to: number } } | null = null;

	/** Where the next one opens (left out, at its own today), and whether it arrives: once, unless the page says not to. */
	next(subject: Dialled, arrive: boolean | undefined): { place?: number; arrives: boolean } {
		if (!this.#last) return { arrives: arrive !== false };
		const { subject: was, through } = this.#last;
		return { place: placeAgain(was, through.to, subject), arrives: false };
	}
	/** This one is there now, turned by `through`. */
	opened(subject: Dialled, through: { readonly to: number }): void {
		this.#last = { subject, through };
	}
}
