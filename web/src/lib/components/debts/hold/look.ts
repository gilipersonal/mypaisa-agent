/** What a debt's island is told of its debt beside its dial (MA-505): its picture's words, its colour and where it stands.
 * Both the 3D one and the drawn one are made from it. */
import type { DebtDrawn } from '#lib/wealth/debt-drawn.ts';
import { countryFor, repaidOf, toneFor } from '#lib/pictures/tone.ts';
import type { Look, PicTone } from '#lib/pictures/types.ts';
import type { PaintTone } from '#lib/world/types.ts';
import { buildFor, type Build } from './measure.ts';
import { knownOf, type Known } from '../known.ts';
import { heldOf, type Held } from './places.ts';

export interface Model {
	d: DebtDrawn;
	held: Held;
	known: Known;
	build: Build;
	tone: PicTone;
	/** The same for the ground, which is painted in no navy. */
	rock: PaintTone;
	/** What its picture may say at a place, today's when left out; `hidden`, nothing that gives an amount away. */
	look: (hidden: boolean, place?: number) => Look;
}

/** A picture that fills as its loan is repaid does it in so many steps, each made once: all of it only when it is. */
const STEPS = 20;
const stepped = (share: number): number =>
	share >= 1 ? 1 : Math.max(0, Math.min(STEPS - 1, Math.round(share * STEPS))) / STEPS;

/** How much of it is repaid at a place, as the stone under it has it; nothing where no record says what was borrowed. */
function repaidAt({ draw }: DebtDrawn, { what, left }: Held, place: number): number | undefined {
	if (draw.kind !== 'loan' || draw.topIs !== 'borrowed' || !left) return undefined;
	return repaidOf(what, stepped(1 - left(place)));
}

/** `form` is the picture's own word where the document has none: the second car of a household is a van. `known` is what the
 * whole sheet says of it. */
export function modelOf(d: DebtDrawn, form: string | undefined = d.form, known: Known = knownOf({ drawn: d })): Model {
	const held = heldOf(d, known);
	const tone = toneFor(held.what);
	return {
		d,
		held,
		known,
		build: buildFor(held),
		tone,
		rock: tone === 'navy' ? 'c2' : tone,
		look(hidden, place = held.dial.now) {
			const full = hidden ? undefined : (held.built ?? repaidAt(d, held, place));
			return {
				country: countryFor(d.where),
				...(form !== undefined && { form }),
				...(full !== undefined && { full }),
				hidden
			};
		}
	};
}
