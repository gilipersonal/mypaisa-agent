/** Where an asset's page stands (MA-501, 1b): the date in front, the part it has gone near to, the figure that is tried, and
 * what is said of it. The island is turned from here and answers here, so the words, the ruler and the picture are always
 * on one date. It touches no page: a test turns it by hand. */
import { untrack } from 'svelte';
import type { Bit } from '#lib/wealth/curve.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { PicFact, Picture, Timeline, TimeStop } from '#lib/wealth/picture.ts';
import type { WhatIf, WhatIfStop } from '#lib/wealth/trail.ts';
import type { Through } from '../../through/types.ts';
import type { Island } from '../island/isle.ts';
import { besideAt, dateOf, isLit, litOf, placeAgain, saidAt, saidNear, saidTry, stopAt, type Said } from './press.ts';

/** The record it stands on, read afresh each time. */
export interface Ground {
	time: Timeline;
	/** With amounts hidden, its quiet one. */
	picture: Picture;
	/** The record's own figure. */
	value: Fig;
	hidden: boolean;
	whatIf: WhatIf | undefined;
}
interface Stood {
	/** The dates it stands on: a record that is read again may have others. */
	time: Timeline;
	/** The place on them; between two it is a fraction. */
	place: number;
	/** The date the island is arriving at: the words are its own from the first, and do not count up to it. */
	coming?: number;
	/** The date a turn is on its way to. */
	to?: number;
}

export class Standing {
	readonly #on: () => Ground;
	#stood = $state.raw<Stood>({ time: { shows: 'plain', here: 0, today: 0, stops: [] }, place: 0 });
	#near = $state<string | null>(null);
	/** The figure of the band that was pressed, by its id: two may be about one part of the picture. */
	#pressed = $state<string | undefined>();
	#tried = $state<number | undefined>();
	#rested = $state(true);
	#turned = $state(false);
	#sun = $state<number | undefined>();
	#through = $state.raw<Through | null>(null);
	#island: Pick<Island, 'try'> | undefined;
	/** The part it was last near to, whose label takes the keyboard's place back. */
	#left: string | undefined;

	constructor(on: () => Ground) {
		this.#on = on;
		this.#stand(on().time.here);
		// with amounts hidden there is no What if, so nothing stays tried
		$effect(() => {
			if (!on().whatIf)
				untrack(() => {
					this.attempt(undefined);
				});
		});
		// the picture is as large for every record while amounts are hidden, and as its figures are once they are seen again:
		// it is looked at anew from where it stands
		const hidden = $derived(on().hidden);
		let was: boolean | undefined;
		$effect(() => {
			const before = was;
			was = hidden;
			if (before !== undefined && before !== hidden)
				untrack(() => {
					this.#show();
				});
		});
		// nor does it stay near to a part that the date now in front says nothing of
		$effect(() => {
			if (this.#near !== null && !this.#about)
				untrack(() => {
					this.leave();
				});
		});
	}

	/* ---------- where it is ---------- */

	readonly #now = $derived.by<Stood>(() => {
		const { time } = this.#on();
		const was = this.#stood;
		return was.time === time ? was : { time, place: placeAgain(was.time, was.place, time) };
	});
	/** The place on the dial; between two dates it is a fraction. */
	get place(): number {
		return this.#now.place;
	}
	/** The date in front. */
	readonly i = $derived.by(() => this.#now.coming ?? stopAt(this.#now.time, this.#now.place));
	readonly stop = $derived.by<TimeStop | undefined>(() => this.#on().time.stops[this.i]);
	readonly #latest = $derived.by(() => this.i === this.#on().time.here);
	readonly resting = $derived.by(() => this.#near === null && this.#tried === undefined && this.#latest);
	readonly trying = $derived.by<WhatIfStop | undefined>(() =>
		this.#tried === undefined ? undefined : this.#on().whatIf?.stops[this.#tried]
	);
	get through(): Through | null {
		return this.#through;
	}
	get tried(): number | undefined {
		return this.#tried;
	}
	get rested(): boolean {
		return this.#rested;
	}
	/** Where the picture's own sun is, which the sky's goes by; a finger moves it where there is one date alone. */
	get sun(): number | undefined {
		return this.#sun;
	}
	get left(): string | undefined {
		return this.#left;
	}
	/** What the picture is near to. The scene puts it back to null itself, at Escape. */
	get near(): string | null {
		return this.#near;
	}
	set near(key: string | null) {
		if (key === null) this.leave();
		else this.look(key);
	}

	/* ---------- what is said ---------- */

	readonly #about = $derived.by(() => (this.#near === null ? undefined : this.#saidOf(this.#near, this.#pressed)));
	readonly said = $derived.by<Said>(() => {
		const { time, picture, value, hidden, whatIf } = this.#on();
		if (this.#about) return this.#about;
		if (whatIf && this.trying) return saidTry(whatIf.label, this.trying);
		return saidAt({ time, picture, i: this.i, value, hidden });
	});
	/** What the date's money comes to in the other currency, under its figure. */
	readonly beside = $derived.by<readonly Bit[]>(() => {
		if (this.#near !== null || this.#tried !== undefined) return [];
		const { time, picture } = this.#on();
		return besideAt({ time, picture, i: this.i });
	});
	/** What came to stand there is read out once something was pressed or turned, and not at each step of a slider, which
	 * says it itself. */
	readonly aloud = $derived.by(() => this.#turned && this.#rested && this.#tried === undefined);
	/** The way back from where it is; there as soon as the picture begins to turn from today's, for who pressed what turned
	 * it goes on from it. */
	readonly home = $derived.by(() => {
		if (this.#near !== null) return { text: 'All of it', label: 'Back to all of it' };
		if (this.#tried !== undefined) return { text: 'The record', label: 'Back to the record' };
		const { here } = this.#on().time;
		const to = (this.#through && this.#now.to) ?? here;
		return this.#latest && to === here ? undefined : { text: 'Latest', label: 'Back to the latest figure on record' };
	});
	#saidOf(key: string, fact?: string): Said | undefined {
		const { time, picture, hidden } = this.#on();
		return saidNear({ picture, time, i: this.i, key, fact, hidden });
	}

	/** What a press on a figure of the band does: turns to the date it is about, or goes near to its part. */
	leads(fact: PicFact): 'date' | 'part' | undefined {
		if (!fact.lights?.length) return undefined;
		return dateOf(fact, this.#on().time) === undefined ? 'part' : 'date';
	}
	/** Whether a figure of the band is the one that was pressed. */
	isPressed(fact: Pick<PicFact, 'id'>): boolean {
		return this.#near !== null && this.#pressed === fact.id;
	}
	/** Whether it is about what stands in front: of two about one part, only the one that was pressed. */
	isLit(fact: Pick<PicFact, 'id' | 'lights'>): boolean {
		if (this.#tried !== undefined) return false;
		return this.#pressed === undefined ? isLit(fact, litOf(this.stop, this.#near)) : this.isPressed(fact);
	}

	/* ---------- what moves it ---------- */

	/** The island is there, or has gone. It opens where the page stands: a date may have been chosen before it came, and a
	 * record that was put right may have one more. */
	ready(made: Through | null, island?: Pick<Island, 'try'>): void {
		this.#through = made;
		this.#island = island;
		this.#sun = made?.hour;
		this.#rested = true;
		if (!made) return;
		const { time } = this.#on();
		const at = stopAt(time, this.place);
		if (stopAt(time, made.to) !== at) void made.go(at, 0);
		if (this.trying) this.#show();
		this.#stood = { time, place: at, coming: at };
		made.on('frame', () => {
			this.#sun = made.hour;
		});
		made.on('move', (place) => {
			const { place: was, coming } = this.#stood;
			const to = stopAt(time, made.to);
			const arrives = coming === to;
			if (!arrives && stopAt(time, place) !== stopAt(time, was)) this.#turned = true;
			this.#stood = arrives ? { time, place, coming } : { time, place, to };
			this.#rested = false;
			if (to === time.here) return;
			// what is tried, and a figure of the band, are of today's
			this.attempt(undefined);
			if (this.#pressed !== undefined) this.leave();
		});
		made.on('stop', (place) => {
			this.#stood = { time, place };
			this.#rested = true;
		});
		made.on('part', (key) => {
			if (key === null || key === this.#near) this.leave();
			else this.look(key);
		});
		made.on('grab', () => {
			this.#turned = true;
			this.#stood = { time, place: made.here };
		});
	}
	#stand(place: number): void {
		this.#stood = { time: this.#on().time, place };
	}
	#turn(to: number, ms: number): void {
		if (!this.#through) {
			this.#stand(to);
			return;
		}
		this.#stood = { ...this.#now, to };
		void this.#through.go(to, ms);
	}

	/** To a date. */
	go(to: number, ms = 560): void {
		const at = stopAt(this.#on().time, to);
		this.#turned = true;
		this.leave();
		this.#left = undefined;
		this.attempt(undefined);
		this.#turn(at, ms);
	}
	/** Under a finger on the ruler, which ends it with `go`. */
	track(to: number): void {
		if (!this.#through) {
			this.go(to, 0);
			return;
		}
		this.#turned = true;
		this.leave();
		this.#through.track(to);
	}
	/** Near to a part, where the record says something of it. */
	look(key: string, fact?: string): boolean {
		if (!this.#saidOf(key, fact)) return false;
		this.#turned = true;
		this.attempt(undefined);
		this.#pressed = fact;
		this.#near = key;
		return true;
	}
	leave(): void {
		if (this.#near === null) return;
		this.#left = this.#near;
		this.#near = null;
		this.#pressed = undefined;
	}
	/** A figure of the band: to the date it is about, or near to its part. It is the record's today, so the picture turns
	 * back to today's with it. Pressed again, it lets go. */
	press(fact: PicFact): void {
		const { time } = this.#on();
		const key = fact.lights?.[0];
		const date = dateOf(fact, time);
		if (date !== undefined) this.go(date, 480);
		else if (this.isPressed(fact)) this.leave();
		else if (key !== undefined && this.look(key, fact.id) && !this.#latest) this.#turn(time.here, 480);
	}
	/** A figure of the What if, by its place on the slider; none is the record's own. */
	attempt(to: number | undefined): void {
		if (to === this.#tried) return;
		this.#tried = to;
		this.#show();
		if (to === undefined) return;
		this.#turned = true;
		this.leave();
		this.#left = undefined;
		if (!this.#latest) this.#turn(this.#on().time.here, 420);
	}
	#show(): void {
		const at = this.trying;
		this.#island?.try(at ? { ...at.time, ...(at.steps ? { steps: at.steps.map((s) => s.y) } : {}) } : null);
		this.#through?.redraw(260);
	}
	/** One step back: from a part, from a figure tried, or from another date. */
	back(): void {
		if (this.#near !== null) this.leave();
		else if (this.#tried !== undefined) this.attempt(undefined);
		else this.go(this.#on().time.here);
	}
}
