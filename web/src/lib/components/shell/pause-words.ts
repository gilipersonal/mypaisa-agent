/** The words of the household's pause as this door shows it (MA-35, b1): read from the `household.paused` frame, and
 * worked out from its names and times; nothing is written by hand. */
import { timeOf } from '#lib/chat/days.ts';

export interface DoorPause {
	by: string;
	byName: string;
	/** ISO time. */
	at: string;
	/** "Tue 1 Dec close": the prices every page stays at until it is resumed. */
	prices: string;
}

/** Reads a `household.paused` frame: the pause standing, or none once resumed; undefined leaves the state as it was. */
export function pauseOf(data: Record<string, unknown>): DoorPause | null | undefined {
	if (data.paused === false) return null;
	const { by, by_name: byName, at, prices } = data;
	if (data.paused !== true || typeof by !== 'string' || typeof at !== 'string') return undefined;
	return {
		by,
		byName: typeof byName === 'string' ? byName : by,
		at,
		prices: typeof prices === 'string' ? prices : 'last close'
	};
}

/** "today", or "on Wed 2 Dec" for a pause made on an earlier day. */
function when(at: Date, now: Date): string {
	if (at.toDateString() === now.toDateString()) return 'today';
	const day = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(at);
	return `on ${day.replace(',', '')}`;
}

/** The chat's top line: "Paused by Akash at 21:10." and "Nothing scheduled runs." (and, for a member, who resumes). */
export function chatLine(p: DoorPause, admin: boolean): { head: string; rest: string } {
	return {
		head: `Paused by ${p.byName} at ${timeOf(new Date(p.at))}.`,
		rest: admin ? 'Nothing scheduled runs.' : 'Nothing scheduled runs. An admin can resume it.'
	};
}

/** The banner under a page's head. */
export function bannerWords(p: DoorPause, now: Date = new Date()): { title: string; text: string } {
	const at = new Date(p.at);
	return {
		title: 'MyPaisa is paused for the household',
		text: `${p.byName} paused it at ${timeOf(at)} ${when(at, now)}. No check-ins, alerts or digest, and prices stay at the ${p.prices}, until it is resumed. Any admin can resume it.`
	};
}
