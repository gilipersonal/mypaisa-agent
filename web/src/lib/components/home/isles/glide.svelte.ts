/** The month on its way (MA-497, MA-504): the house and the strip under it stand at one place, which is the month itself
 * under a hand and glides to one that is picked. Under Reduce Motion it is there at once. */
import { browserCountEnv, playFrames, type CountEnv } from '#lib/components/loading/count.ts';

export const GLIDE_MS = 760;
const eased = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

export class Glide {
	at = $state(0);
	#to: number;
	#stop: (() => void) | undefined;

	constructor(
		at: number,
		private readonly env: () => Pick<CountEnv, 'reduced' | 'frame' | 'cancel'> = browserCountEnv
	) {
		this.at = this.#to = at;
	}

	/** Goes to a month: at once when `direct`, or when it is the next one along. */
	to(month: number, direct: boolean, ms = GLIDE_MS): void {
		if (month === this.#to && !direct) return;
		this.stop();
		this.#to = month;
		const from = this.at;
		const env = this.env();
		if (direct || Math.abs(month - from) <= 1 || env.reduced()) {
			this.at = month;
			return;
		}
		this.#stop = playFrames(env, (gone) => {
			const t = Math.min(1, gone / ms);
			this.at = t < 1 ? from + (month - from) * eased(t) : month;
			return t < 1;
		});
	}

	stop(): void {
		this.#stop?.();
		this.#stop = undefined;
	}
}
