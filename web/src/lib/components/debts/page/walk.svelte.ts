/** The one hand of Debts (MA-496, 1d): which month is walked to, which loan is in front, and whether the page has come
 * near to it. The paper, the islands, the total and the sheet all read it here, and each hands back only what the
 * reader's own hand did, so nothing is told what it has just said. */
import type { DebtsDrawn } from '#lib/wealth/debt-drawn.ts';
import type { DebtsPage } from '#lib/wealth/records.ts';
import { looksOf } from '../isle/look.ts';
import type { MonthNo } from '../parts.ts';
import { Reading } from '../reading.svelte.ts';
import { isCard, loansOf, marksOf, nearYears, sheetsOf, stopsOf, walkOf, type Loan, type Stop } from './months.ts';

export type RangePage = DebtsPage & { drawn: DebtsDrawn };

/** Some of the debts brought to the front together, as the search found them (MA-502): a kind's loans, and with them its
 * cards and what is paid off, which have no island. */
export interface Together {
	/** The kind: "car_loan", its name, and what one of it is called. */
	what: string;
	name: string;
	each: string;
	ids: readonly string[];
}

/** How long a loan that has just ended stays in front of a hand that walks on. */
const LINGER = 2;

export class Walk {
	/** The page as it is drawn: in its hidden form while amounts are hidden. */
	readonly #page: () => RangePage;
	readonly #hidden: () => boolean;
	readonly reading = new Reading();
	near = $state(false);
	together = $state.raw<Together | undefined>();

	constructor(page: () => RangePage, hidden: () => boolean = () => false) {
		this.#page = page;
		this.#hidden = hidden;
	}

	readonly page = $derived.by(() => this.#page());
	readonly t = $derived.by(() => walkOf(this.page.drawn, this.page.summary.runoff.months));
	readonly today = $derived.by(() => this.t[0] ?? 0);
	/** Every debt's look, for the sky, the cards and the lists alike. The page's rows say how much of a loan is repaid, and
	 * their hidden form still does: with amounts hidden they are not asked. */
	readonly looks = $derived.by(() =>
		looksOf(this.page.drawn.debts, this.#hidden() ? undefined : this.page.groups.flatMap((g) => g.rows))
	);
	readonly loans: Loan[] = $derived.by(() => loansOf(this.page.drawn, this.today, this.looks));
	readonly cards = $derived.by(() => this.page.drawn.debts.filter(isCard));
	readonly stops: Stop[] = $derived.by(() => stopsOf(this.loans));
	/** The islands there are to see and to step along: those brought together, or every one. The paper under them is all
	 * that is owed whatever is asked. */
	readonly shown: Loan[] = $derived.by(() => {
		const some = this.loans.filter((l) => this.together?.ids.includes(l.id));
		return some.length > 0 ? some : this.loans;
	});
	readonly #ends = $derived.by(() => stopsOf(this.shown));
	readonly sheets = $derived.by(() => sheetsOf(this.loans, this.t));
	readonly marks = $derived.by(() => marksOf(this.stops));
	/** The day the last one ends; none while one of them has no end. */
	readonly last = $derived.by(() => this.stops.at(-1));

	/** Where the walker is: between two months while a hand has him. */
	get at(): MonthNo {
		return this.today + this.reading.at;
	}
	/** The whole month every word is said of. */
	readonly month = $derived.by(() => Math.round(this.at));
	/** Its place in the run-off: 0 is today, n is `runoff.months[n - 1]`. */
	readonly n = $derived.by(() => this.month - this.today);
	readonly folded = $derived.by(() => this.loans.filter((l) => this.free(l)).map((l) => l.id));
	readonly next = $derived.by(() => this.stops.find((s) => s.t > this.month));
	readonly front: Loan | undefined = $derived.by(
		() => this.shown.find((l) => l.id === this.reading.picked) ?? this.shown[0]
	);
	/** The one that stands as its own mountain. A loan with no end has none to stand as. */
	readonly lifted = $derived.by(() => (this.near && this.front && this.front.ends !== null ? this.front.id : null));

	years = (share: number) => nearYears(this.stops, this.today, share);
	free = (loan: Loan): boolean => loan.ends !== null && this.month >= loan.ends;
	find = (id: string | undefined): Loan | undefined => this.loans.find((l) => l.id === id);

	/* ---------- the hand on the ridge ---------- */

	/** It is at a month, or between two. The one that has just ended stays in front a little, then the next to end comes. */
	walked(to: MonthNo): void {
		this.reading.at = Math.min(Math.max(0, to - this.today), Math.max(0, this.t.length - 1));
		if (this.near) return;
		const at = this.month;
		const past = this.#ends.findLast((s) => at >= s.t && at - s.t <= LINGER);
		const stop = past ?? this.#ends.find((s) => s.t > at) ?? this.#ends.at(-1);
		if (!stop || stop.who.some((l) => l.id === this.front?.id)) return;
		this.reading.picked = (past ? stop.who.at(-1) : stop.who[0])?.id;
	}

	/* ---------- the hand on the islands, the picker and the buttons ---------- */

	/** A loan comes to the front, and the walker goes to the month it ends; near to one, it is the one that stands. */
	take(id: string): void {
		const loan = this.find(id);
		if (!loan) return;
		this.#among(id);
		this.reading.picked = id;
		if (this.near) this.#stand(loan);
		else if (loan.ends !== null) this.reading.at = loan.ends - this.today;
	}

	/** A mountain that has been paid off is no mountain: it is drawn as it is today. */
	#stand(loan: Loan): void {
		if (this.free(loan)) this.reading.at = 0;
	}

	/** The loan `step(by)` goes to, `'today'` for the way home, and none at either end. */
	beside(by: 1 | -1): Loan | 'today' | undefined {
		const { front, shown: loans } = this;
		if (!front) return undefined;
		const i = loans.findIndex((l) => l.id === front.id);
		if (this.near) return loans[i + by];
		// its own end is still to come: that is the next place
		if (by > 0 && front.ends !== null && this.month < front.ends) return front;
		if (by < 0 && !this.#ends.some((s) => s.t < Math.min(this.month, front.ends ?? Infinity)))
			return this.month === this.today && i === 0 ? undefined : 'today';
		// two that end together are one step
		let j = i + by;
		while (loans[j] && loans[j]?.ends === front.ends) j += by;
		return loans[j];
	}
	step(by: 1 | -1): void {
		const to = this.beside(by);
		if (to === 'today') this.home();
		else if (to) this.take(to.id);
	}
	/** Back to today, with the first to end in front. */
	home(): void {
		this.reading.at = 0;
		this.reading.picked = this.shown[0]?.id;
	}

	comeNear(id: string): void {
		const loan = this.find(id);
		if (!loan) return;
		this.#among(id);
		this.reading.picked = id;
		this.near = true;
		this.#stand(loan);
	}
	away(): void {
		this.near = false;
	}

	/* ---------- some of them together ---------- */

	/** They come to the front as they are today. */
	gather(some: Together): void {
		this.near = false;
		this.together = some;
		this.home();
	}
	/** Every one again, with the same loan in front. */
	apart(): void {
		this.reading.picked = this.front?.id;
		this.together = undefined;
	}
	/** One that is not among them lets them go. */
	#among(id: string): void {
		if (this.together && !this.together.ids.includes(id)) this.together = undefined;
	}

	/** New figures, or another view of the household: what is still there is kept. */
	settle(): void {
		if (this.together) {
			const ids = this.together.ids.filter((id) => this.page.drawn.debts.some((d) => d.id === id));
			this.together = ids.length > 0 ? { ...this.together, ids } : undefined;
		}
		this.reading.settle(
			this.t.length - 1,
			this.loans.map((l) => l.id)
		);
		if (this.loans.length === 0) this.near = false;
	}
}
