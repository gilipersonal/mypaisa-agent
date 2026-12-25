/** Sliding along Home's line of what is owed (MA-477, docs/backend/home-month-design.md §4), one step a month. A mouse
 * reads as it moves, and a click or a drag let go keeps the month; leaving goes back to the one kept. A finger sliding sideways reads and
 * keeps the month it is lifted at; one moving up or down scrolls the page (`touch-action: pan-y`), and nothing answers
 * until it has gone 8 px sideways or rested 140 ms, so the line never flickers as the page scrolls past. A touch the
 * browser takes to scroll goes back to the month kept. A key keeps the month it lands on. No framework: the component
 * hands its events here, and a test hands made-up ones. */
import { indexAt, stepIndex } from '#lib/components/home/charts/line.ts';

/** How far a finger goes sideways before the line answers, and how long one rests on it instead. */
export const SIDEWAYS_PX = 8;
export const REST_MS = 140;

/** The months it moves through: `HomeChoice`. */
export interface Months {
	readonly last: number;
	readonly at: number;
	read(month: number | undefined): void;
	pick(month: number): void;
	today(): void;
}

/** What moved the month. */
export type Hand = 'mouse' | 'touch' | 'key';

/** The part of a `PointerEvent` it reads. */
export interface Press {
	readonly pointerType: string;
	readonly pointerId: number;
	readonly isPrimary: boolean;
	readonly button: number;
	readonly clientX: number;
	readonly clientY: number;
	readonly currentTarget: EventTarget | null;
}

/** The part of a `KeyboardEvent` it reads. */
export interface Key {
	readonly key: string;
	readonly shiftKey: boolean;
	readonly altKey: boolean;
	readonly ctrlKey: boolean;
	readonly metaKey: boolean;
	preventDefault(): void;
}

/** The line's own box. */
type Plot = Pick<HTMLElement, 'getBoundingClientRect' | 'setPointerCapture'>;

interface Held {
	id: number;
	x: number;
	y: number;
	plot: Plot;
	/** Whether a finger has begun to slide. */
	sliding: boolean;
	/** The month it last read. */
	month?: number;
}

export class Slide {
	readonly #months: () => Months;
	readonly #moved: (hand: Hand) => void;
	/** The mouse button or the finger that is down. */
	#held: Held | undefined;
	#rest: ReturnType<typeof setTimeout> | undefined;

	/** `moved` is called after each change it makes. */
	constructor(months: () => Months, moved: (hand: Hand) => void = () => undefined) {
		this.#months = months;
		this.#moved = moved;
	}

	readonly down = (event: Press): void => {
		if (!event.isPrimary || event.button !== 0) return;
		const plot = event.currentTarget as unknown as Plot;
		const held: Held = { id: event.pointerId, x: event.clientX, y: event.clientY, plot, sliding: false };
		this.#held = held;
		if (event.pointerType === 'mouse') {
			this.#capture(held);
			held.month = this.#read(plot, event.clientX, 'mouse');
			return;
		}
		clearTimeout(this.#rest);
		this.#rest = setTimeout(() => {
			if (held.sliding) return;
			held.sliding = true;
			this.#capture(held);
			held.month = this.#read(plot, held.x, 'touch');
		}, REST_MS);
	};

	readonly move = (event: Press): void => {
		const held = this.#held;
		if (held && held.id !== event.pointerId) return;
		if (event.pointerType === 'mouse') {
			const month = this.#read(event.currentTarget as unknown as Plot, event.clientX, 'mouse');
			if (held) held.month = month;
			return;
		}
		if (!held) return;
		if (!held.sliding) {
			const [across, along] = [Math.abs(event.clientX - held.x), Math.abs(event.clientY - held.y)];
			if (across < SIDEWAYS_PX || across <= along) return;
			held.sliding = true;
			clearTimeout(this.#rest);
			this.#capture(held);
		}
		held.month = this.#read(held.plot, event.clientX, 'touch');
	};

	readonly up = (event: Press): void => {
		const held = this.#held;
		if (held?.id !== event.pointerId) return;
		this.#let();
		const still = Math.abs(event.clientX - held.x) < SIDEWAYS_PX && Math.abs(event.clientY - held.y) < SIDEWAYS_PX;
		const month = still ? this.#under(held.plot, event.clientX) : held.month;
		if (month === undefined) return;
		this.#months().pick(month);
		this.#moved(event.pointerType === 'mouse' ? 'mouse' : 'touch');
	};

	/** The browser took the touch, to scroll or for a call: back to the month kept. */
	readonly cancel = (event: Press): void => {
		const held = this.#held;
		if (held?.id !== event.pointerId) return;
		this.#let();
		if (!held.sliding) return;
		this.#months().read(undefined);
		this.#moved('touch');
	};

	readonly leave = (event: Press): void => {
		if (event.pointerType !== 'mouse' || (this.#held && this.#held.id !== event.pointerId)) return;
		this.#let();
		this.#months().read(undefined);
		this.#moved('mouse');
	};

	readonly key = (event: Key): void => {
		if (event.altKey || event.ctrlKey || event.metaKey) return;
		const months = this.#months();
		if (event.key === 'Escape') {
			if (months.at === 0) return;
			months.today();
		} else {
			const to = stepIndex(months.at, event.key, event.shiftKey, months.last + 1);
			if (to === undefined) return;
			months.pick(to);
		}
		event.preventDefault();
		this.#moved('key');
	};

	/** The line has gone from the page. */
	stop(): void {
		this.#let();
	}

	/** Keeps the slide the line's own when the hand strays above or below it. */
	#capture(held: Held): void {
		try {
			held.plot.setPointerCapture(held.id);
		} catch {
			// a press that has already gone: it slides for as long as it is over the line
		}
	}

	#let(): void {
		clearTimeout(this.#rest);
		this.#held = undefined;
	}

	#under(plot: Plot, x: number): number {
		const box = plot.getBoundingClientRect();
		return indexAt(box.width === 0 ? 0 : (x - box.left) / box.width, this.#months().last + 1);
	}

	#read(plot: Plot, x: number, hand: Hand): number {
		const month = this.#under(plot, x);
		this.#months().read(month);
		this.#moved(hand);
		return month;
	}
}
