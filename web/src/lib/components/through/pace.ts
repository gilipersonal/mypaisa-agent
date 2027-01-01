/** What the 3D picture gives up when its frames come late (MA-501): pixels first, then its shadows, and it never says so.
 * Only frames that follow one another count: the first after a rest is always long. Pure. */
const RATIOS = [2, 1.5, 1.15, 1.15] as const;
/** A frame is late after this many ms, and a gap past this one is a rest. */
const LATE_MS = 25;
const REST_MS = 160;
/** So many frames are let go by before any is counted, and so many more before anything is given up. */
const WARM = 6;
const SURE = 16;

export class Pace {
	#step = 0;
	#run = 0;
	#gap = 0;

	get shadows(): boolean {
		return this.#step < RATIOS.length - 1;
	}
	/** How many px of the picture one px of the page gets, at most. */
	ratio(screen: number): number {
		return Math.min(Math.max(1, screen), RATIOS[this.#step] ?? 1);
	}
	/** After a frame that came `gap` ms after the last; true when something more is given up. */
	frame(gap: number): boolean {
		if (gap <= 0 || gap > REST_MS) {
			this.#run = this.#gap = 0;
			return false;
		}
		this.#run++;
		if (this.#run < WARM) return false;
		this.#gap = this.#gap ? this.#gap * 0.86 + gap * 0.14 : gap;
		if (this.#run <= SURE || this.#gap <= LATE_MS || !this.shadows) return false;
		this.#step++;
		this.#run = this.#gap = 0;
		return true;
	}
}
