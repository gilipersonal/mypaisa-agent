/** What a record's picture in a list says of it (MA-503): its type, its country and how it stands. A record on an island
 * brings its lengths; a row of a list has them in its small picture's own parts (MA-469). Neither ever says an amount.
 * No framework. */
import { thingOf } from '#lib/components/isles/islands.ts';
import { countryFor, isWhat, lookOf } from '#lib/pictures/tone.ts';
import type { Look } from '#lib/pictures/types.ts';
import type { IsleThing } from '#lib/wealth/isles.ts';
import type { ListRow } from '#lib/wealth/records.ts';
import type { RowPic } from '#lib/wealth/trail.ts';
import type { AssetWhat } from '#lib/wealth/what.ts';

export interface RecPicture {
	what: AssetWhat;
	look: Look;
}

/** A record on its island; nothing where the api has not said what it is, or says a word with no picture here yet, and the
 * list draws the small one it has always had. */
export function ofThing(thing: IsleThing, hidden: boolean): RecPicture | undefined {
	if (!thing.what) return undefined;
	const what = thing.built === false ? 'building' : thing.what;
	return isWhat(what) ? { what, look: lookOf(thingOf(thing), hidden) } : undefined;
}

/** What was paid and what it is worth now, on one scale. */
function worthOf({ kind, share = 0, up, points, base }: RowPic): [paid: number, now: number] | undefined {
	if (kind === 'block') return up ? [share, 1] : [1, share];
	const now = points?.at(-1);
	return kind === 'account' && base !== undefined && now !== undefined ? [base, now] : undefined;
}
/** How much of what it is worth now it rose or fell by, as the islands measure it. */
function wentOf(pic: RowPic): Look {
	const worth = worthOf(pic);
	if (!worth) return {};
	const [paid, now] = worth;
	const by = now > 0 ? Math.min(1, Math.abs(now - paid) / now) : 1;
	return now >= paid ? { up: by } : { down: by };
}
/** How far through its term it is, or how much of it is built. */
const fullOf = ({ kind, share }: RowPic): Look =>
	share !== undefined && (kind === 'steps' || kind === 'months' || kind === 'floors') ? { full: share } : {};

/** A row of a list; nothing where there is no picture of what it is. */
export function ofRow({ id, what, where, form, pic }: ListRow, hidden: boolean): RecPicture | undefined {
	if (!what || !isWhat(what)) return undefined;
	return {
		what,
		look: {
			id,
			country: countryFor(where),
			form,
			hidden,
			...(pic ? { ...fullOf(pic), ...(hidden ? {} : wentOf(pic)) } : {})
		}
	};
}
