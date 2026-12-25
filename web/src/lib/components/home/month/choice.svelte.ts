/** What a member has picked on Home (MA-477): a month, a part of what is owned, and the currency of the headline. One
 * object, made by the page and read by every card, so a month picked on the line, on a loan or on a deposit is the same
 * month everywhere. It is never sent and never kept: leaving Home puts it back to today. */
import type { HomeMonthRead, HomeMonths, HomePick } from '#lib/wealth/home.ts';

export const ALL = 'all';

export class HomeChoice {
	readonly #page: () => HomeMonths;
	/** The month kept, and the one under the pointer or the finger. */
	picked = $state(0);
	reading = $state<number | undefined>(undefined);
	#part = $state(ALL);

	constructor(page: () => HomeMonths) {
		this.#page = page;
	}

	get page(): HomeMonths {
		return this.#page();
	}

	get last(): number {
		return this.page.months.length - 1;
	}

	/** The month the page shows: the one being read, else the one kept. */
	get at(): number {
		return this.#held(this.reading ?? this.picked);
	}

	get month(): HomeMonthRead {
		const month = this.page.months[this.at];
		if (month === undefined) throw new Error('Home answers at least one month, today.');
		return month;
	}

	/** Whether a month ahead is shown. */
	get ahead(): boolean {
		return this.at > 0;
	}

	/** Whether a month ahead is kept, so there is a way back to today. */
	get kept(): boolean {
		return this.#held(this.picked) > 0;
	}

	/** Shows a month without keeping it; `undefined` goes back to the one kept. */
	read(month: number | undefined): void {
		this.reading = month === undefined ? undefined : this.#held(month);
	}

	/** Keeps a month. */
	pick(month: number): void {
		this.reading = undefined;
		this.picked = this.#held(month);
	}

	/** Keeps the month so many from the one kept. */
	step(months: number): void {
		this.pick(this.#held(this.picked) + months);
	}

	today(): void {
		this.pick(0);
	}

	/** The part of what is owned that is picked, or the whole when the page no longer has it. */
	get part(): HomePick | undefined {
		return this.page.picks.find((p) => p.id === this.#part) ?? this.page.picks[0];
	}

	/** Whether the page has a part of its own for this row, so it can be picked. */
	has(id: string): boolean {
		return this.page.picks.some((p) => p.id === id);
	}

	/** Picks a part, or the whole when it is the one picked. */
	choose(id: string): void {
		this.#part = this.part?.id === id ? ALL : id;
	}

	whole(): void {
		this.#part = ALL;
	}

	#held(month: number): number {
		return Math.max(0, Math.min(this.last, Math.round(month)));
	}
}
