/** One label over the picture (MA-497), as a page asks for it: a button, for a press goes to what it names. */
import type { IsleTone } from '#lib/world/types.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { PlatePlace } from './plates.ts';

export interface Plate {
	/** The kind's, the record's or the loan's own id: the world knows its place by it. */
	id: string;
	name: string;
	fig?: Fig | undefined;
	note?: string | undefined;
	tone: IsleTone | 'stone';
	/** On paper, for a thing; left out, it wears its kind's colour, as the island in front does. */
	small?: boolean | undefined;
	/** The one being read. */
	on?: boolean | undefined;
	like?: PlatePlace | undefined;
	up?: number | undefined;
	/** What a screen reader hears, when the words on it are not enough. */
	say?: string | undefined;
	/** A press leads further in, and it says so with an arrow. */
	leads?: boolean | undefined;
	go: () => void;
}
