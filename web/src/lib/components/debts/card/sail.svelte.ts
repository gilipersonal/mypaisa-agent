/** The card's picture as it is sailed (MA-496, 1d): which statement is in front and which day the boat stands at, kept here
 * for the figures beside it, and the one mover that takes every drawn part there. It draws only while something moves. */
import type { Clock } from '#lib/components/sheets/mover.ts';
import { dayAt, stands, type Swell } from './days.ts';
import type { Parts } from './parts.ts';
import { dayUnder, type Place } from './place.ts';
import { Springs } from './springs.ts';
import { beds } from './water.ts';
import { crest, WATER } from './wave.ts';

const px = (n: number): string => `${n.toFixed(1)}px`;
const move = (x: number, y = 0): string => `translate3d(${px(x)},${px(y)},0)`;
const part = (n: number): number => Math.max(0, Math.min(1, n));

export interface SailWith {
	swells: () => readonly Swell[];
	at: () => Place;
	parts: Parts;
	clock: Clock;
	/** Every move is there at once. */
	calm: () => boolean;
	/** The hand has let go, or a key was pressed: say where it stands. */
	settled?: () => void;
}

/** The boat's own size against the one it was drawn at, and how much of it is over the water. */
export function boatOf(at: Place): { size: number; width: number; over: number } {
	const size = at.big ? 1.12 : at.low ? 0.62 : at.tall < 90 ? 0.7 : 0.86;
	return { size, width: 100 * size, over: (92 * size * 78) / 88 };
}

export class Sail {
	/** The statement in front, and the place the boat is seen at. */
	front = $state(0);
	day = $state(0);
	turned = $state(false);
	/** How many times a wave has come down, and where the last one did: two rings go out over the water. */
	landed = $state(0);
	landedAt = $state(0);
	/** The hand has the boat, or the view. */
	dragging = $state(false);

	readonly springs: Springs;
	readonly #with: SailWith;
	#frame = 0;
	#then = 0;
	/** The day the boat left the other statement at: it sails from there. */
	#left = 0;

	constructor(w: SailWith) {
		this.#with = w;
		const first = w.swells()[0];
		this.day = first?.rest ?? 0;
		this.#left = w.swells()[1]?.rest ?? 0;
		this.springs = new Springs({ day: this.day, up: first && stands(first, first.rest) ? 1 : 0 });
	}

	get swell(): Swell | undefined {
		return this.#with.swells()[this.front];
	}

	/** Goes to a statement, at the day it rests on or a day of it. Answers false when it is there already. */
	go(to: number, day?: number): boolean {
		const swells = this.#with.swells();
		const front = Math.max(0, Math.min(swells.length - 1, to));
		const w = swells[front];
		if (!w) return false;
		const same = front === this.front;
		const place = Math.max(0, Math.min(w.last, day ?? (same ? this.springs.goal('day') : w.rest)));
		const there = same && place === this.springs.goal('day') && this.springs.held === undefined;
		if (!same) {
			this.#left = this.springs.at('day');
			this.front = front;
			// the boat sails from the one to the other with the view; on the new line it is at its place at once
			this.springs.put('day', place);
			this.day = place;
		}
		this.springs.send('day', place);
		this.springs.send('pan', front);
		// it is there already: the boat nods
		if (there || !same) this.springs.send('nod', 0, 0.7);
		this.wake();
		return !there;
	}

	/** Turns the card over, and back. */
	turn(): void {
		this.turned = !this.turned;
		this.springs.send('turn', this.turned ? 1 : 0);
		this.wake();
	}

	/** The card leans to the pointer that is on it. */
	lean(to: { x: number; y: number } | undefined): void {
		this.springs.send('tiltY', (to?.x ?? 0) * 13);
		this.springs.send('tiltX', (to?.y ?? 0) * -8);
		this.wake();
	}

	/* ---------- the hand ---------- */
	#from = 0;

	/** The hand takes the boat along its days, or the view along the statements. */
	take(what: 'day' | 'pan'): void {
		this.#from = this.springs.at(what);
		this.springs.put(what, this.#from);
		this.springs.held = what;
		this.dragging = true;
	}

	/** It has gone `dx` px since. */
	drag(dx: number): void {
		const { step, span } = this.#with.at();
		const what = this.springs.held;
		const swells = this.#with.swells();
		if (what === 'day') this.springs.put('day', Math.max(0, Math.min(this.swell?.last ?? 0, this.#from + dx / step)));
		else if (what === 'pan') {
			const most = swells.length - 1;
			const to = this.#from - dx / Math.max(1, span * step);
			// past either end it gives a little, and comes back
			this.springs.put('pan', to < 0 ? to * 0.35 : to > most ? most + (to - most) * 0.35 : to);
		}
		this.wake();
	}

	/** It lets go at `speed` px a millisecond: the boat goes on to a whole day, the view to a whole statement. */
	drop(speed: number): void {
		const { step, span } = this.#with.at();
		const what = this.springs.held;
		this.springs.held = undefined;
		this.dragging = false;
		if (what === 'day') {
			const to = Math.round(this.springs.at('day') + (speed * 90) / step);
			this.go(this.front, to);
		} else if (what === 'pan') {
			const by = this.springs.at('pan') - speed * 0.42 - this.front;
			this.go(this.front + (by > 0.14 ? 1 : by < -0.14 ? -1 : 0));
			this.springs.send('pan', this.front, (-speed * 1000) / Math.max(1, span * step));
		}
		this.wake();
		this.#with.settled?.();
	}

	/** The water was pressed there: the boat goes to that day, when it is one. */
	press(x: number): boolean {
		const w = this.swell;
		if (!w) return false;
		const day = dayUnder(this.#with.at(), w, this.springs.at('pan'), x);
		if (day < -1 || day > w.last + 1) return false;
		this.go(this.front, day);
		this.#with.settled?.();
		return true;
	}

	/* ---------- the mover ---------- */
	/** The arrival: the statement comes in and its wave stands; if it is paid the boat sails on to that day, and the wave
	 * goes down. Answers the way to stop it. */
	arrive(): () => void {
		const w = this.swell;
		if (!w || w.id === 'next' || this.front !== 0 || this.#with.calm()) return () => undefined;
		const paid = !stands(w, w.rest);
		if (paid) {
			const from = (w.falls ?? w.rest) * 0.42;
			this.springs.put('day', from);
			this.day = Math.round(from);
		}
		this.springs.put('up', 0.2);
		this.springs.send('up', 1, 4);
		this.wake();
		const later = setTimeout(() => {
			if (this.front === 0 && this.springs.held === undefined) this.go(0, w.rest);
		}, 420);
		return () => {
			clearTimeout(later);
		};
	}

	wake(): void {
		if (this.#with.calm()) {
			this.stop();
			this.springs.settle();
			this.paint();
			this.springs.settle();
			this.paint();
		} else if (!this.#frame) {
			this.#then = 0;
			this.#frame = this.#with.clock.frame(this.#step);
		}
	}

	stop(): void {
		if (this.#frame) this.#with.clock.stop(this.#frame);
		this.#frame = 0;
	}

	readonly #step = (t: number): void => {
		const live = this.springs.step(this.#then ? (t - this.#then) / 1000 : 0.016);
		this.#then = t;
		const sent = this.paint();
		this.#frame = live || sent ? this.#with.clock.frame(this.#step) : 0;
	};

	/** Puts every part where it is now. Answers whether that sent the wave up or down. */
	paint(): boolean {
		const { swells, at: placed, parts } = this.#with;
		const all = swells();
		const at = placed();
		const s = this.springs;
		const w = all[this.front];
		const first = all[0];
		const pan = s.at('pan');
		const nod = s.at('nod');
		if (w) {
			const seen = Math.max(0, Math.min(w.last, Math.round(s.at('day'))));
			if (seen !== this.day) this.day = seen;
		}

		// the wave stands while it asks to be paid, and goes down when it has been
		let sent = false;
		const up = first && stands(first, this.front === 0 ? this.day : first.rest) ? 1 : 0;
		const boat = this.#boat(at, all, pan);
		if (s.goal('up') !== up) {
			sent = true;
			s.send('up', up);
			if (!up && !this.#with.calm()) {
				s.send('nod', 0, 1.5);
				this.landedAt = boat;
				this.landed++;
			}
		}
		const stood = part(s.at('up'));

		const view = -pan * at.span * at.step;
		for (const name of ['strip', 'tags', 'rail'] as const) parts.style(name, { transform: move(view) });
		parts.style('ridge', { transform: move(-pan * 16) });
		parts.style('cool', { opacity: stood.toFixed(3) });
		for (const [i, each] of all.entries()) {
			if (each.id === 'next') {
				const seen = all.length === 1 ? 1 : part(i === 0 ? 1 - pan : pan);
				parts.style('wave-next', { opacity: (0.3 + 0.7 * seen).toFixed(3) });
				continue;
			}
			const tall = at.tall * each.high * 1.16;
			parts.style('wave-up', {
				transform: move((1 - s.at('up')) * 26, (1 - stood) * (tall + 6)),
				visibility: stood < 0.004 ? 'hidden' : 'visible'
			});
			if (!each.part) parts.style('wave-was', { opacity: part(1 - stood * 1.6).toFixed(3) });
		}
		this.#float(at, first, boat, stood, nod);

		for (const [i, b] of beds(at).entries()) {
			const on = pan * at.span * at.step * b.goes + ((boat - at.x0) / at.step) * 3 * b.goes;
			parts.style(`bed${String(i) as `${number}`}`, {
				transform: move(-(((on % b.wave) + b.wave) % b.wave), nod * 3 * b.goes)
			});
		}
		this.#card(nod);
		return sent;
	}

	/** Where the boat is across the picture: at its day, or on its way between two statements with the view. */
	#boat(at: Place, all: readonly Swell[], pan: number): number {
		const w = all[this.front];
		if (!w) return at.x0 + at.step * 6;
		const placeIn = (each: Swell, day: number) => each.from + (each.id === 'balance' ? each.long * 0.3 : day);
		const other = all[this.front === 0 ? 1 : 0];
		const here = placeIn(w, this.springs.at('day'));
		const gone = this.front === 0 ? pan : 1 - pan;
		const there = other && other !== w ? placeIn(other, this.#left) : here;
		return at.x0 + (here + (there - here) * part(gone) - pan * at.span) * at.step;
	}

	/** On the crest it rides as the wave slopes, on the water level. */
	#float(at: Place, first: Swell | undefined, x: number, stood: number, nod: number): void {
		const { parts } = this.#with;
		const { width, over } = boatOf(at);
		const pan = this.springs.at('pan');
		const along = (x - at.x0) / at.step + pan * at.span;
		let high = 0;
		let lean = 0;
		if (first && first.id !== 'next' && along >= -2 && along <= first.long * 1.05) {
			const c = crest((1000 * along) / first.long);
			const tall = at.tall * first.high;
			high = ((WATER - c.y) / WATER) * tall * stood;
			const slope = (c.slope * tall * 1000) / (WATER * first.long * at.step);
			lean = Math.max(-0.35, Math.min(0.42, Math.atan(slope))) * stood * 0.8;
		}
		parts.style('boat', {
			transform: `${move(x - width / 2, at.water - high - over + 5 * (1 - stood))} rotate(${(lean * 57.3 + nod * 7).toFixed(2)}deg)`
		});
		// its plate is on the line of days, which goes with the view
		parts.style('pill', { transform: `${move(x + pan * at.span * at.step)} translateX(-50%)` });
	}

	#card(nod: number): void {
		const { parts } = this.#with;
		const s = this.springs;
		const [x, y, flip] = [s.at('tiltX'), s.at('tiltY'), s.at('turn') * Math.PI];
		parts.style('raft', { transform: `${move(0, nod * 5)} rotate(${(nod * 0.9).toFixed(2)}deg)` });
		parts.style('bank', {
			transform: `rotateX(${(3 + x).toFixed(2)}deg) rotateY(${(-9 * Math.cos(flip) + y + (flip * 180) / Math.PI).toFixed(2)}deg)`
		});
		parts.style('shine', { transform: `translate3d(${(46 + y * 7.5 - x * 2).toFixed(1)}%,0,0)` });
		parts.style('foil', { transform: `translate(${px(y * 1.6)},${px(x * -1.2)})` });
	}

	/** The day it stands at, when it is one. */
	get date(): string | undefined {
		return this.swell && dayAt(this.swell, this.day);
	}
}
