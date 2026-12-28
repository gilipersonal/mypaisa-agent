/** What the drawings of a deposit, an MIS and a term share (MA-489): the days, the figures the page already has for a part,
 * and the arrival, once, as a drawing is first seen. A day is read from its own text and counted in UTC, so it says the
 * same on any clock. No amount is worked out here. */
import { Player, browserLeavesEnv, type LeavesEnv } from '#lib/components/home/month/leaves-motion.ts';
import type { Bit } from '#lib/wealth/curve.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { Picture } from '#lib/wealth/picture.ts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 86_400_000;

/** A day in its parts, `m` from 0, and its month's short name. */
export interface DayParts {
	d: number;
	m: number;
	y: number;
	month: string;
}

const timeOf = (iso: string): number => {
	const [y = 0, m = 1, d = 1] = iso.split('-').map(Number);
	return Date.UTC(y, m - 1, d);
};

const partsAt = (time: number): DayParts => {
	const date = new Date(time);
	const m = date.getUTCMonth();
	return { d: date.getUTCDate(), m, y: date.getUTCFullYear(), month: monthOf(m) };
};

/** "Jun", counting months from 0 and on past December. */
export const monthOf = (m: number): string => MONTHS[m % 12] ?? '';

export const partsOf = (iso: string): DayParts => partsAt(timeOf(iso));

/** The day `days` after `iso`, or before it when below nothing. */
export const dayAfter = (iso: string, days: number): DayParts => partsAt(timeOf(iso) + days * DAY_MS);

export const daysBetween = (from: string, to: string): number => Math.round((timeOf(to) - timeOf(from)) / DAY_MS);

/** A count of days or months with its commas: "1,096". */
export const counted = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

/** "1 premium", "7 premiums". */
export const many = (n: number, one: string): string => `${counted(n)} ${one}${n === 1 ? '' : 's'}`;

/** The figure the page has for a part of the drawing: the sum's under it, else the first round it that `key` lights. */
export function figOf(picture: Picture | undefined, ...keys: readonly string[]): Fig | undefined {
	for (const key of keys) {
		const fig =
			picture?.sums?.find((s) => s.key === key)?.fig ??
			picture?.facts?.find((f) => f.fig !== undefined && f.lights?.[0] === key)?.fig;
		if (fig) return fig;
	}
	return undefined;
}

/** A crore and up, or its like: it takes the small type where its place is a phone's column. */
export const isLong = (fig: Fig): boolean => (fig.amount.split('.')[0] ?? '').length > 7;

/** The sentence a part shows, when the api sent one. */
export const sayOf = (picture: Picture | undefined, key: string): readonly Bit[] | undefined =>
	picture?.says?.find((s) => s.key === key)?.text;

/** The amounts in a part's sentence, in the order it says them. */
export const saysFigs = (picture: Picture | undefined, key: string): readonly Fig[] =>
	(sayOf(picture, key) ?? []).flatMap((b) => (b.fig ? [b.fig] : []));

/** The first of `keys` the api has a sentence for; the first of them when it has none. */
export const keyOf = (picture: Picture | undefined, keys: readonly [string, ...string[]]): string =>
	keys.find((k) => sayOf(picture, k) !== undefined) ?? keys[0];

/** Plays a drawing's arrival once, when enough of it is on the screen and the curtain is up. Under Reduce Motion nothing
 * ever starts, so the drawing simply stands. Returns what stops everything. */
export function arriveOnce(
	card: HTMLElement,
	play: (player: Player) => void,
	env: LeavesEnv = browserLeavesEnv()
): () => void {
	const player = new Player(env);
	let unwatch = (): void => undefined;
	if (!env.reduced()) {
		const watch = () => {
			unwatch = env.seen(card, () => {
				play(player);
			});
		};
		if (env.curtained()) unwatch = env.onLift(watch);
		else watch();
	}
	return () => {
		unwatch();
		player.stop();
	};
}
