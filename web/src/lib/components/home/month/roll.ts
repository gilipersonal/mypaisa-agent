/** Home's figures roll to another month's (MA-477): in about 300 ms on a pick, all of them together. While a finger, a
 * mouse or a key moves the line they are simply the month's own, and under Reduce Motion they simply change. Not a
 * headline's count (loading/count.ts), whose frames it plays through: several figures go together, from wherever they
 * stand, no curtain holds them, and a stop leaves them there for the next month's roll to take on. */
import { browserCountEnv, playFrames, type CountEnv } from '#lib/components/loading/count.ts';
import type { Decimal } from '#lib/formatting/money.ts';
import { rollAt } from '#lib/wealth/fresh.ts';

export const TURN_MS = 300;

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
		show(landed ? undefined : to.map((figure, i) => rollAt(from[i] ?? figure, figure, gone, TURN_MS)));
		return !landed;
	});
}
