/** The days and the heights of a policy, a PPF or a certificate (MA-489, 1a): a leaf for each day that matters, the
 * columns on the api's one scale, and the months since one matured. No amount is worked out here. */
import type { Picture, PicDay, TermDraw } from '#lib/wealth/picture.ts';
import { keyOf, monthOf, partsOf, type DayParts } from './steps-common.ts';

/** The ground the drawings stand on, px from the top. */
export const GROUND = 160;

export interface TermLeaf {
	/** What it lights. */
	key: string;
	what: PicDay['what'];
	/** What goes in on it, when anything does: the last day may bring the last interest too. */
	brings?: 'premium' | 'credit';
	done: boolean;
	label: string;
	on: DayParts;
}

/** A leaf a day. The last day lights the end of it all, and a premium or an interest of that same day is on its leaf. A
 * PPF's last interest goes in on the day it opens, so its last leaf has one when it falls on the interest's own day. */
export function leavesOf(draw: TermDraw, picture: Picture | undefined): TermLeaf[] {
	const days = draw.days ?? [];
	const end = days.findIndex((d) => d.what === 'end');
	const credits = days.filter((d) => d.what === 'credit');
	const opens =
		draw.scheme === 'ppf' && credits.length > 0 && credits.every((c) => c.day.slice(4) === days[end]?.day.slice(4));
	return days.flatMap((d, i) => {
		const twin = end >= 0 && i !== end && d.day === days[end]?.day;
		if (twin) return [];
		const own = `day:${String(i)}`;
		const with_ = i === end ? days.find((o) => o !== d && o.day === d.day)?.what : d.what;
		const brings = with_ === 'premium' || with_ === 'credit' ? with_ : i === end && opens ? 'credit' : undefined;
		const names: [string, ...string[]] = draw.scheme === 'ppf' ? ['open', 'end', own] : ['end', 'open', own];
		return [
			{
				key: i === end ? keyOf(picture, names) : own,
				what: d.what,
				...(brings ? { brings } : {}),
				done: d.done === true,
				label: d.label,
				on: partsOf(d.day)
			}
		];
	});
}

/** The leaf a key lights: its own, and the last for either word that means the end. */
export function litLeaf(leaves: readonly TermLeaf[], key: string | undefined): number {
	if (key === undefined) return -1;
	const at = leaves.findIndex((l) => l.key === key);
	return at < 0 && (key === 'end' || key === 'open') && leaves.at(-1)?.what === 'end' ? leaves.length - 1 : at;
}

export interface Columns {
	now: number;
	cover?: number;
	/** What it pays at maturity; its column is open while that is not on record. */
	end?: number;
	/** A premium's own, all one height: the pile shows how many, never how much. */
	slab: number;
}

const HIDDEN = { now: 62, cover: 106, end: 148 };

/** The columns' heights, px. Hidden, they stand at the same places on every record. */
export function columnsOf(draw: TermDraw, premiums: number, masked: boolean): Columns {
	const tall = draw.coverY === 1 ? 126 : 148;
	const high = (y: number | undefined, at: number) =>
		y === undefined ? undefined : masked ? at : Math.max(4, y * tall);
	const cover = high(draw.coverY, HIDDEN.cover);
	const end = high(draw.endY, HIDDEN.end);
	const room = Math.min(74, (cover ?? 100) - 28);
	return {
		now: high(draw.nowY, HIDDEN.now) ?? HIDDEN.now,
		...(cover === undefined ? {} : { cover }),
		...(end === undefined ? {} : { end }),
		slab: Math.min(8, Math.max(2, room / Math.max(1, premiums)))
	};
}

/** Every premium or interest falls on the same day of the year: "29 Apr". */
export function sameDay(leaves: readonly TermLeaf[]): string | undefined {
	const [first] = leaves;
	if (!first || leaves.some((l) => l.on.d !== first.on.d || l.on.m !== first.on.m)) return undefined;
	return `${String(first.on.d)} ${first.on.month}`;
}

/* ---------- once it has matured ---------- */

export interface SinceLeaf {
	month: string;
	/** The day on the first and the last leaf; a year where a leaf is one. */
	day?: string;
	kind: 'then' | 'between' | 'now';
}

export interface Since {
	/** A leaf a year, once the months are too many to read. */
	years: boolean;
	leaves: readonly SinceLeaf[];
	/** On a phone the months sit twelve to a row from January: the first leaf's column, and how many rows. */
	column: number;
	rows: number;
}

/** The months from the day it matured to today; years past two of them. */
export function sinceOf(from: DayParts, to: DayParts): Since {
	const span = Math.max(0, (to.y - from.y) * 12 + to.m - from.m);
	const years = span > 23;
	const count = (years ? to.y - from.y : span) + 1;
	const leaves = Array.from({ length: count }, (_, i): SinceLeaf => {
		const kind = i === 0 ? 'then' : i === count - 1 ? 'now' : 'between';
		const on = kind === 'then' ? from : kind === 'now' ? to : undefined;
		if (!years) return { month: monthOf(from.m + i), ...(on ? { day: String(on.d) } : {}), kind };
		return { month: on ? `${String(on.d)} ${on.month}` : 'all year', day: String(from.y + i), kind };
	});
	return { years, leaves, column: from.m + 1, rows: years ? 1 : Math.ceil((from.m + count) / 12) };
}
