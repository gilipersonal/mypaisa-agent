/* eslint-disable svelte/prefer-svelte-reactivity -- each map is made whole and put in place of the last, never changed
   where it is drawn */
/** The plates while the picture moves (MA-497): away at a turn, back when it is still, and following a slow drift. The
 * component gives it what it needs to know and draws what it says; nothing here touches the page, so a test turns its
 * clock by hand. */
import type { Spot } from '#lib/world/types.ts';
import { Stillness, farthest, placed, type Placed, type PlateAsk, type PlateRoom } from './plates.ts';

/** No frame for this long and the picture is still: nothing is drawn at rest, so no frame says so. */
export const QUIET_MS = 110;

export interface PlatesEnv {
	/** The plates there are, as they are measured now, in their order of weight. */
	asks: () => readonly Omit<PlateAsk, 'was'>[];
	at: (id: string) => Spot | null;
	room: () => PlateRoom;
	/** Calls `go` once after so long; returns a stop. */
	later?: (go: () => void, ms: number) => () => void;
}

export interface Stands {
	x: number;
	y: number;
	/** How far it has drifted since it was placed, which its pole has too. */
	dx: number;
	dy: number;
	pole: Placed['pole'];
}

const browserLater = (go: () => void, ms: number): (() => void) => {
	const timer = setTimeout(go, ms);
	return () => {
		clearTimeout(timer);
	};
};

export class PlatesShow {
	/** They can be seen; while they are away each keeps its place, and the keyboard's. */
	there = $state(false);
	#places = $state.raw<ReadonlyMap<string, Placed>>(new Map());
	#drift = $state.raw<ReadonlyMap<string, { x: number; y: number }>>(new Map());
	readonly #env: PlatesEnv;
	readonly #still = new Stillness();
	#last = new Map<string, Spot>();
	#quiet: (() => void) | undefined;

	constructor(env: PlatesEnv) {
		this.#env = env;
	}

	/** Where a plate stands now; nothing for one with no good place. */
	of(id: string): Stands | undefined {
		const place = this.#places.get(id);
		if (!place) return undefined;
		const { x: dx, y: dy } = this.#drift.get(id) ?? { x: 0, y: 0 };
		return { x: place.x + dx, y: place.y + dy, dx, dy, pole: place.pole };
	}

	/** After each drawn frame. */
	frame(): void {
		const asks = this.#env.asks();
		if (asks.length === 0) return;
		const now = new Map(asks.map(({ id }) => [id, this.#env.at(id)] as const));
		const what = this.#still.frame(farthest(this.#last, now));
		for (const [id, spot] of now) if (spot) this.#last.set(id, spot);
		if (what === 'come') {
			this.#come();
			return;
		}
		if (what === 'leave') this.there = false;
		if (what === 'follow') this.#follow(now);
		this.#wait();
	}

	/** The room has changed, or the words on them: they are placed again where they are, or once it is still. */
	place(): void {
		if (this.there) this.#solve();
		else this.#wait();
	}

	/** Other plates: away, until they are measured and the picture is still. */
	anew(): void {
		this.#last = new Map();
		this.#still.leave();
		this.there = false;
		this.#wait();
	}

	stop(): void {
		this.#quiet?.();
		this.#quiet = undefined;
	}

	#wait(): void {
		this.stop();
		this.#quiet = (this.#env.later ?? browserLater)(() => {
			this.#come();
		}, QUIET_MS);
	}

	#come(): void {
		this.stop();
		this.#still.come();
		this.#solve();
		this.there = true;
	}

	#follow(now: ReadonlyMap<string, Spot | null>): void {
		const drift = new Map<string, { x: number; y: number }>();
		for (const [id, { from }] of this.#places) {
			const spot = now.get(id);
			if (spot) drift.set(id, { x: spot.x - from.x, y: spot.y - from.y });
		}
		this.#drift = drift;
	}

	#solve(): void {
		const asks = this.#env.asks().map((ask): PlateAsk => {
			const was = this.#places.get(ask.id);
			return { ...ask, was: was && { x: was.x - was.from.x, y: was.y - was.from.y } };
		});
		const found = placed(asks, this.#env.at, this.#env.room());
		this.#places = new Map(
			asks.flatMap(({ id }, i) => {
				const place = found[i];
				return place ? [[id, place] as const] : [];
			})
		);
		this.#drift = new Map();
	}
}
