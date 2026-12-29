/** What moves in the card's picture (MA-496, 1d), each on its own spring: which statement is in front, the boat's place,
 * how far the wave stands, how the card is held and turned, and the water's own nod. The time is passed in, so nothing here
 * has a clock and a test can step through it. */
export type Dial = 'pan' | 'day' | 'up' | 'tiltX' | 'tiltY' | 'turn' | 'nod';

/** Stiffness, and how quickly it stops: 1 without going past, less with a swing. */
const FEEL: Record<Dial, readonly [stiff: number, damp: number]> = {
	pan: [150, 0.92],
	day: [130, 1],
	up: [120, 0.86],
	tiltX: [190, 0.8],
	tiltY: [190, 0.8],
	turn: [90, 0.86],
	nod: [70, 0.34]
};
const DIALS = Object.keys(FEEL) as Dial[];

interface Spring {
	x: number;
	v: number;
	to: number;
}

export class Springs {
	readonly #all: Record<Dial, Spring>;
	/** The one the hand has: it goes where the hand goes. */
	held: Dial | undefined;

	constructor(start: Partial<Record<Dial, number>> = {}) {
		this.#all = Object.fromEntries(DIALS.map((d) => [d, { x: start[d] ?? 0, v: 0, to: start[d] ?? 0 }])) as Record<
			Dial,
			Spring
		>;
	}

	at(dial: Dial): number {
		return this.#all[dial].x;
	}
	goal(dial: Dial): number {
		return this.#all[dial].to;
	}
	/** Sends it there, with a push where the hand threw it. */
	send(dial: Dial, to: number, push = 0): void {
		this.#all[dial].to = to;
		this.#all[dial].v += push;
	}
	/** Puts it there, still. */
	put(dial: Dial, x: number): void {
		Object.assign(this.#all[dial], { x, v: 0, to: x });
	}
	/** Every one is where it was going. */
	settle(): void {
		for (const d of DIALS) if (d !== this.held) this.put(d, this.#all[d].to);
	}

	/** On by so many seconds; answers whether any has further to go. */
	step(seconds: number): boolean {
		// a frame that came late is not made up for in one jump
		const half = Math.min(0.034, seconds) / 2;
		let live = this.held !== undefined;
		for (const d of DIALS) {
			if (d === this.held) continue;
			const m = this.#all[d];
			const [stiff, damp] = FEEL[d];
			for (let i = 0; i < 2; i++) {
				m.v += (-stiff * (m.x - m.to) - 2 * damp * Math.sqrt(stiff) * m.v) * half;
				m.x += m.v * half;
			}
			if (Math.abs(m.x - m.to) < 0.0015 && Math.abs(m.v) < 0.01) Object.assign(m, { x: m.to, v: 0 });
			else live = true;
		}
		return live;
	}
}
