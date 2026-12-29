/** What is being read on Debts (MA-496): the month and the debt pressed. Each picture is handed one and holds no copy, so
 * the figures, the sheet and the picture always speak of the same month. */
export class Reading {
	/** 0 is today; n is the run-off's month n - 1. */
	at = $state(0);
	picked = $state<string>();

	/** After new data: keeps what is still there to be read, and lets the rest go. */
	settle(months: number, ids: readonly string[]): void {
		this.at = Math.min(Math.max(0, this.at), months);
		if (this.picked !== undefined && !ids.includes(this.picked)) this.picked = undefined;
	}
}
