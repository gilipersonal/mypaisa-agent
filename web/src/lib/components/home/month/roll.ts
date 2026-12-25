/** Home's figures roll to another month's (MA-477): in about 300 ms on a pick, all of them together. While a finger, a
 * mouse or a key moves the line they are simply the month's own, and under Reduce Motion they simply change. */
import { browserCountEnv, type CountEnv } from '#lib/components/home/count.ts';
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
	let id = 0;
	let start: number | undefined;
	const step = (t: number) => {
		start ??= t;
		const gone = t - start;
		if (gone >= TURN_MS) {
			show(undefined);
			return;
		}
		show(to.map((figure, i) => rollAt(from[i] ?? figure, figure, gone, TURN_MS)));
		id = env.frame(step);
	};
	show(from);
	id = env.frame(step);
	return () => {
		env.cancel(id);
	};
}
