/** What the pictures of a home, a flat being built and a record's slice share (MA-489): the words a share, a day and an
 * owner's part are written in, what a part is heard as, the opening a part is seen through, and when a drawing arrives.
 * No figure is worked out here: a length is the api's, laid on the drawing's own box. */
import type { LeavesEnv, Player } from '#lib/components/home/month/leaves-motion.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { PicFact } from '#lib/wealth/picture.ts';
import type { RecordSheet } from '#lib/wealth/records.ts';
import type { WhatIfOut, WhatIfStop } from '#lib/wealth/trail.ts';

/** A length kept inside its box. */
export const within = (n: number, low = 0, high = 1): number => Math.min(Math.max(n, low), high);

/** A share as it is read: "46.3%", "30%"; the least of them is not nothing, nor the most all of it. */
export function shareWords(share: number): string {
	const tenths = Math.round(share * 1000) / 10;
	if (tenths === 0 && share > 0) return 'under 0.1%';
	return tenths === 100 && share < 1 ? 'over 99.9%' : `${String(tenths)}%`;
}

const percentOf = (words: string): number => parseFloat(words.replace(/^\D+/, ''));

/** A part's share in the api's own words, from its sentence about that part, so the picture never rounds a length the
 * other way; else the length's. A length that fills its box may be cut short: more is owed than the value, and only the
 * sentence says how much. */
export function saidShare(sheet: RecordSheet, key: string, share: number): string {
	const said = (sheet.picture?.says ?? [])
		.filter((s) => s.key === key)
		.flatMap((s) => s.text.flatMap((bit) => bit.text?.match(/(?:under |over )?\d+(?:\.\d+)?%/g) ?? []));
	const full = share >= 1;
	return (
		said.find((pct) => Math.abs(percentOf(pct) - share * 100) < 0.11 || (full && percentOf(pct) > 100)) ??
		shareWords(share)
	);
}

/** What an owner's share of a record is called: "half", "third". */
export function partWord(share: number): string {
	const words: [number, string][] = [
		[1 / 2, 'half'],
		[1 / 3, 'third'],
		[1 / 4, 'quarter']
	];
	return words.find(([of]) => Math.abs(of - share) < 0.004)?.[1] ?? 'part';
}

/** A figure as a screen reader hears it, never one that is hidden. */
export function spokenFig(fig: Fig, masked: boolean): string {
	if (masked) return 'hidden';
	return formatMoney(fig.amount, fig.currency, { whole: !/\.\d*[1-9]/.test(fig.amount) });
}

/** A day under a drawing: its weekday goes, and where there is no room its number does too. */
export function dayWords(label: string, short = false): string {
	const parts = label.replace(',', '').split(' ');
	if (/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/.test(parts[0] ?? '')) parts.shift();
	return (short && parts.length === 3 ? parts.slice(1) : parts).join(' ');
}

const slide = (by: number, up: boolean): string => {
	const at = `${String(Math.round(by * 1e5) / 1e3)}%`;
	return up ? `translateY(${at})` : `translateX(${at})`;
};

/** The three slides that show a box only from `from` to `to`: its near edge, its far edge, and what is in it back in its
 * own place. They add up to nothing. */
export function slides(from: number, to: number, up: boolean): [string, string, string] {
	const low = within(from);
	const high = Math.max(within(to), low);
	const near = up ? 1 - high : low;
	const far = up ? low : 1 - high;
	return [slide(near, up), slide(-(near + far), up), slide(far, up)];
}

/** What `home-cut.svelte` lets its owner do: open from another place to its own. */
export interface Opening {
	open(player: Player, was: { from: number; to: number }, ms: number, delay: number): void;
}

/** The fact that lights `key`, which says a figure the drawing does not carry itself. */
export const factOf = (sheet: RecordSheet, key: string): PicFact | undefined =>
	sheet.picture?.facts?.find((f) => f.lights?.[0] === key) ??
	sheet.picture?.facts?.find((f) => f.lights?.includes(key) === true);

/** What a What if comes to for a part: by its key, else by which way it went. */
export const triedOf = (stop: WhatIfStop | undefined, key: 'own' | 'gain'): WhatIfOut | undefined =>
	stop?.outs.find((o) => o.key === key) ??
	stop?.outs.find((o) => o.key === undefined && o.fig !== undefined && (o.up === undefined) === (key === 'own'));

/** Calls `play` once when enough of a drawing is on the screen and nothing covers it; never under Reduce Motion. */
export function whenSeen(env: LeavesEnv, node: Element, play: () => void): () => void {
	if (env.reduced()) return () => undefined;
	let stop = (): void => undefined;
	const watch = () => {
		stop = env.seen(node, play);
	};
	if (env.curtained()) stop = env.onLift(watch);
	else watch();
	return () => {
		stop();
	};
}
