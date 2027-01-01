/** What a debt's island is told of its debt beside its dial (MA-505): its picture's words, its colour and where it stands.
 * Both the 3D one and the drawn one are made from it. */
import type { DebtDrawn } from '#lib/wealth/debt-drawn.ts';
import { countryFor, toneFor } from '#lib/pictures/tone.ts';
import type { Look, PicTone } from '#lib/pictures/types.ts';
import type { PaintTone } from '#lib/world/types.ts';
import { buildFor, type Build } from './measure.ts';
import { heldOf, type Held } from './places.ts';

export interface Model {
	d: DebtDrawn;
	held: Held;
	build: Build;
	tone: PicTone;
	/** The same for the ground, which is painted in no navy. */
	rock: PaintTone;
	/** What its picture may say; `hidden`, nothing that gives an amount away. */
	look: (hidden: boolean) => Look;
}

/** `form` is the picture's own word where the document has none: the second car of a household is a van. */
export function modelOf(d: DebtDrawn, form: string | undefined = d.form): Model {
	const held = heldOf(d);
	const tone = toneFor(held.what);
	return {
		d,
		held,
		build: buildFor(held),
		tone,
		rock: tone === 'navy' ? 'c2' : tone,
		look: (hidden) => ({
			country: countryFor(d.where),
			...(form !== undefined && { form }),
			...(held.built !== null && !hidden && { full: held.built }),
			hidden
		})
	};
}
