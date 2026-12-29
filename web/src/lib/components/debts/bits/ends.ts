/** How a loan's end is said where the record and its payments do not agree (MA-496): the month the payments make wins, and
 * the record's own is said beside it. A planned payoff that has gone by is never spoken of as still to come. Pure. */
import type { DebtEnd } from '#lib/wealth/debt-drawn.ts';
import type { Stat } from '#lib/wealth/records.ts';

/** Its planned payoff has gone by, so its last month is one that is taken, not one the record promises. */
export const goneBy = (end: DebtEnd): boolean => end.how === 'payoff' && end.recorded !== undefined;

/** "its record says May 2027", as Debts has it; nothing where the record has no month of its own. */
export const recordSays = (end: DebtEnd): string | undefined =>
	end.recorded === undefined ? undefined : `its record says ${end.recorded}`;

/** "Ends" among a loan's figures, the same as the picture has it; one that names the record's month already is as it came. */
export function endsStat(stat: Stat, end: DebtEnd): Stat {
	if (stat.id !== 'ends' || end.recorded === undefined) return stat;
	if (`${stat.text ?? ''} ${stat.note}`.includes(end.recorded)) return stat;
	// an end date alone is all there is to say; the line does not come down to it
	if (end.how === 'none') return { ...stat, text: end.recorded, note: 'its end date on record' };
	if (goneBy(end)) return { ...stat, note: `taken as cleared; planned for ${end.recorded}` };
	return { ...stat, note: [stat.note, recordSays(end)].filter(Boolean).join('; ') };
}
