/** The words of the household's pause as this door shows it (MA-35, b1): read from the `household.paused` frame, and
 * worked out from its names and times on the household's clock (London's time on the household's day), the clock the
 * chat's own lines are written on, so the chat's line, the banner and the cards always agree; nothing is written by
 * hand. */
import { HouseholdClock } from '#lib/stub/clock.ts';

export interface DoorPause {
	by: string;
	byName: string;
	/** ISO time. */
	at: string;
	/** "Tue 1 Dec close": the prices every page stays at until it is resumed. */
	prices: string;
}

/** What the status region says once a pause is lifted, in the chat and on a page. */
export const RESUMED = 'Resumed · Scheduled runs are back on';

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

/** The chat's top line: "Paused by Akash at 21:10." (with its day when it was paused on an earlier one) and "Nothing
 * scheduled runs." (and, for a member, who resumes). */
export function chatLine(
	p: DoorPause,
	admin: boolean,
	now: Date = new Date(),
	clock: HouseholdClock = new HouseholdClock()
): { head: string; rest: string } {
	const at = new Date(p.at);
	const day = clock.when(at, now);
	return {
		head: `Paused by ${p.byName} at ${clock.time(at)}${day === 'today' ? '' : ` ${day}`}.`,
		rest: admin ? 'Nothing scheduled runs.' : 'Nothing scheduled runs. An admin can resume it.'
	};
}

/** The banner under a page's head. */
export function bannerWords(
	p: DoorPause,
	now: Date = new Date(),
	clock: HouseholdClock = new HouseholdClock()
): { title: string; text: string } {
	const at = new Date(p.at);
	return {
		title: 'MyPaisa is paused for the household',
		text: `${p.byName} paused it at ${clock.time(at)} ${clock.when(at, now)}. No check-ins, alerts or digest, and prices stay at the ${p.prices}, until it is resumed. Any admin can resume it.`
	};
}
