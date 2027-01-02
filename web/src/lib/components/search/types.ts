/** One place to look (MA-502, option 2b, picked 1 Jan 2027): what a page hands the search, the same from Assets and from
 * Debts, and what it gets back. Every figure is the api's own and is only ever shown whole; nothing here adds one up.
 * Types only. */
import type { Look } from '#lib/pictures/types.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { What } from '#lib/wealth/what.ts';
import type { DebtLook } from '../debts/parts.ts';

/** What stands for a type or a record: its flat picture, the classes that give it its kind's colours, and for a debt the
 * island it has on its page. */
export interface FindPic {
	what: What;
	look: Look;
	/** "isl-c1": its kind's own colours (`isles.css`). */
	paint: string;
	debt?: DebtLook | undefined;
}

/** What a record is found by besides its name, and what is said where that is why it was found. */
export interface FindTag {
	id: string;
	words: string;
	say: string;
	/** Words of `say` that alone ask for the opposite: "owed", of "Nothing owed". They find it beside a better one. */
	weak?: string | undefined;
}

export interface FindRecord {
	id: string;
	/** Its kind's id, and its finer type's where it has one. */
	type: string;
	sub?: string | undefined;
	/** Without who holds it, which stands on its second line. */
	name: string;
	held?: string | undefined;
	/** Every member it counts for, by the name they go by. */
	who: readonly string[];
	/** "Joint", "Akash". */
	whose: string;
	where: string;
	/** "ISA". */
	line?: string | undefined;
	/** When it ends: "2027" and where it is known the month, 0 to 11; `on` sorts. */
	end?: { year: string; month?: number | undefined; on: string; say: string } | undefined;
	/** The record's own end where its payments make another: "Oct 2026", and what is said of it. It is found by both. */
	planned?: { words: string; say: string } | undefined;
	tags: readonly FindTag[];
	/** Said where it has no end. */
	state: string;
	/** Words that find it and are nowhere else on it. */
	also?: string | undefined;
	fig: Fig;
	facts: readonly { label: string; text?: string; fig?: Fig }[];
	pic: FindPic;
}

export interface FindType {
	id: string;
	/** The kind a finer type is one of; a kind has none. */
	of?: string | undefined;
	name: string;
	/** Its name where there is one of it. */
	each: string;
	one: string;
	many: string;
	/** What people call it: these find the type and each of its records. */
	words: readonly string[];
	/** These find the type, and a record only where its own words have them. */
	narrow?: readonly string[] | undefined;
	/** A word it shares with others, which finds it beside a better one and never alone. */
	weak?: readonly string[] | undefined;
	/** Offered when nothing at all is found. */
	nearby?: readonly string[] | undefined;
	count: number;
	/** What all of them come to, as the api says it. */
	fig?: Fig | undefined;
	pic: FindPic;
}

export type FacetId = 'type' | 'sub' | 'year' | 'tag' | 'who' | 'where' | 'held';

/** One way to narrow. With a title it is a line of the wall too. */
export interface FindFacet {
	id: FacetId;
	title?: string;
	/** Offered whatever was found, and not only for one type's records. */
	narrow?: true;
	/** A value fewer records have than this is left off the wall. */
	least?: number;
	/** Its values in their order, with their names; left out, a value is its own name. */
	values?: readonly { id: string; label: string }[];
}

/** What is not here but on the other page. */
export interface FindOther {
	words: readonly string[];
	say: string;
	go: string;
	to: '/debts' | '/assets';
}

export interface FindSource {
	page: 'assets' | 'debts';
	/** Amounts are hidden: one written in a name or a note is no word to be found by. */
	hidden: boolean;
	one: string;
	many: string;
	/** What the field says: on a wide page, on a phone, and on the narrowest. */
	hints: { wide: string; phone: string; small: string };
	/** The household's year, for "this year". */
	year: number;
	/** In the order that says nothing of an amount. */
	types: readonly FindType[];
	subs: readonly FindType[];
	records: readonly FindRecord[];
	facets: readonly FindFacet[];
	other: FindOther;
}

/** One thing the answers are narrowed to. */
export interface FindMark {
	f: FacetId;
	v: string;
}
export type Sort = 'big' | 'soon' | 'name';
