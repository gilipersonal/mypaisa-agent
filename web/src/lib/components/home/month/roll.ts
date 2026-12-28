/** Home's figures roll to another month's (MA-477): in about 300 ms on a pick, all of them together, and in each only the
 * digits that change (MA-492). While a finger, a mouse or a key moves the line they are simply the month's own, and under
 * Reduce Motion they simply change. Not a headline's count (loading/count.ts), whose frames it plays through: several
 * figures go together, from wherever they stand, no curtain holds them, and a stop leaves them there for the next month's
 * roll to take on. */
import { browserCountEnv, playFrames, type CountEnv } from '#lib/components/loading/count.ts';
import type { Decimal } from '#lib/formatting/money.ts';

export const TURN_MS = 300;

const PARTS = /^(-?)(\d+)(.*)$/;

/** A figure part way, `gone` from 0 to 1: a digit both have in the same place stands still, and each other one is on its
 * way from the old to the new, quick at first. It is as long as it ends, so nothing beside it moves. */
export function digitsAt(from: Decimal, to: Decimal, gone: number): Decimal {
	const [, sign = '', whole = '', rest = ''] = PARTS.exec(to) ?? [];
	const old = PARTS.exec(from)?.[2] ?? '';
	const eased = 1 - Math.pow(1 - gone, 3);
	const digits = Array.from(whole, (digit, i) => {
		const was = Number(old.at(i - whole.length) ?? digit);
		const now = Math.round(was + (Number(digit) - was) * eased);
		// a figure never leads with nought on its way
		return i === 0 ? Math.max(now, Math.min(1, Number(digit))) : now;
	});
	return whole === '' ? to : `${sign}${digits.join('')}${rest}`;
}

/** Rolls each figure from where it stands to where it goes: `show` gets every frame's, then `undefined` once they have
 * landed (the caller then shows the figures themselves). Returns a stop, which leaves them where they are. */
export function rollTo(
	from: readonly Decimal[],
	to: readonly Decimal[],
	show: (figures: readonly Decimal[] | undefined) => void,
	env: Pick<CountEnv, 'reduced' | 'frame' | 'cancel'> = browserCountEnv()
): () => void {
	if (to.every((figure, i) => figure === from[i]) || env.reduced()) {
		show(undefined);
		return () => undefined;
	}
	show(from);
	return playFrames(env, (gone) => {
		const landed = gone >= TURN_MS;
		show(landed ? undefined : to.map((figure, i) => digitsAt(from[i] ?? figure, figure, gone / TURN_MS)));
		return !landed;
	});
}
