/** The calendar leaves between the day a figure was taken and today (MA-489, 1a): a month each, so how old it is can be
 * seen. The days are the record's own; this counts the months between them and folds the ones there is no room for. */

import type { Player } from '#lib/components/home/month/leaves-motion.ts';

export interface Leaf {
	/** "Apr", or "+14" where months are folded together. */
	month: string;
	/** The day, on the first leaf and the last. */
	day?: string;
	what: 'then' | 'between' | 'folded' | 'now';
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

const read = (iso: string): { months: number; day: number } | undefined => {
	const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
	return m ? { months: Number(m[1]) * 12 + Number(m[2]) - 1, day: Number(m[3]) } : undefined;
};
const nameOf = (months: number): string => MONTHS[months % 12] ?? '';

/** The leaves, `room` of them at the most. None when the day is not one, or is still to come. */
export function leavesOf(taken: string, today: string, room: number): Leaf[] {
	const from = read(taken);
	const to = read(today);
	if (!from || !to || from.months > to.months || (from.months === to.months && from.day > to.day)) return [];
	const now: Leaf = { month: nameOf(to.months), day: String(to.day), what: 'now' };
	if (from.months === to.months && from.day === to.day) return [now];
	const then: Leaf = { month: nameOf(from.months), day: String(from.day), what: 'then' };
	const between: Leaf[] = [];
	for (let m = from.months + 1; m < to.months; m++) between.push({ month: nameOf(m), what: 'between' });
	const most = Math.max(room, 4);
	if (between.length + 2 <= most) return [then, ...between, now];
	// the folded leaf is two wide
	const kept = most - 4;
	const folded: Leaf = { month: `+${String(between.length - kept)}`, what: 'folded' };
	return [then, folded, ...between.slice(between.length - kept), now];
}

/** The leaves flip past, one after another, from the day it was taken to today; never under Reduce Motion. */
export function flipPast(player: Player, leaves: readonly HTMLElement[], step: number, wait: number): void {
	if (player.env.reduced()) return;
	const frames = [{ transform: 'none' }, { transform: 'rotateX(-86deg)', offset: 0.35 }, { transform: 'none' }];
	leaves.slice(1).forEach((leaf, i) => {
		player.move(leaf, frames, 380, { delay: wait + i * step, fill: 'none' });
	});
}
