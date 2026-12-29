/** What is being read on Debts, whichever look draws it (MA-496): the month, the debt pressed, the member and the year of a
 * debt's own page. The screen owns one, so turning to the other look keeps all four, and neither look holds a copy. */
export class Reading {
	/** 0 is today; n is the run-off's month n - 1. */
	at = $state(0);
	picked = $state<string>();
	/** A member; undefined is everyone. */
	who = $state<string>();
	/** A year, on a debt's own page. */
	year = $state<number>();

	/** After new data: keeps what is still there to be read, and lets the rest go. */
	settle(months: number, ids: readonly string[]): void {
		this.at = Math.min(Math.max(0, this.at), months);
		if (this.picked !== undefined && !ids.includes(this.picked)) this.picked = undefined;
	}
}
