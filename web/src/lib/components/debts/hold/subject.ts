/** The island a debt's own page turns (MA-505, d2: the island that is held). The rock is the loan, what it bought stands on
 * it, and it hangs on the lender's chain until the last payment. Everything drawn is the document's own; the page says it
 * in words. A debt whose document has changed is another subject.
 *
 * `hidden` needs no other subject: the engine's own `hide` makes every size the same. */
import type { DebtDrawn } from '#lib/wealth/debt-drawn.ts';
import type { IsleTone } from '#lib/world/types.ts';
import type { Pose, Subject } from '../../through/types.ts';
import type { Known } from '../known.ts';
import { anchorOf, isPart } from './anchors.ts';
import { flatOf } from './flat.ts';
import { modelOf } from './look.ts';
import { ROOF } from './measure.ts';
import type { HoldPart } from './parts.ts';
import { monthAt } from './places.ts';
import { solidOf } from './solid.ts';

export type { HoldPart } from './parts.ts';

export interface HoldOptions {
	/** The engine is opened with it and its `hide` says it from then on: nothing here is drawn from it. */
	hidden: boolean;
	/** The word of its picture on Debts where the document has none: `van` for the second car of a household. */
	form?: string | undefined;
	/** What the whole sheet says of the debt: whether it is over and how, and what is on record. */
	known?: Known | undefined;
}

const INK = new Set<string>(['c1', 'c2', 'c3', 'c4', 'c5', 'stone']);
const wordsOf = (node: unknown): Record<string, unknown> =>
	typeof node === 'object' && node !== null && 'userData' in node ? (node.userData as Record<string, unknown>) : {};

export function holdOf(d: DebtDrawn, o: HoldOptions): Subject<HoldPart> {
	const m = modelOf(d, o.form ?? d.form, o.known);
	const { held, build } = m;
	return {
		dial: held.dial,
		stops: held.stops,
		bounds: {
			top: build.top + 0.12,
			depth: build.rock.depth - ROOF,
			r: 5.1,
			foot: build.rock.foot,
			...(build.up !== undefined && { up: build.up })
		},
		...(INK.has(m.rock) && { tone: m.rock as IsleTone | 'stone' }),
		small: held.gaps,
		solid: (s) => solidOf(s, m),
		flat: (night) => flatOf(m, night),
		anchor: (part, pose) => anchorOf(m, part, pose),
		partOf(node) {
			const { part } = wordsOf(node);
			return isPart(part) ? part : null;
		},
		placeOf(node, pose: Pose) {
			const { slot, place } = wordsOf(node);
			if (typeof place === 'string') return Number(place);
			return typeof slot === 'number' ? monthAt(slot, pose.pos) : null;
		},
		hour: held.hour
	};
}
