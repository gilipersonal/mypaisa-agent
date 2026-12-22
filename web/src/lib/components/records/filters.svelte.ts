/** What Assets and Debts keep for the visit (MA-217, MA-381): the kind opened, one at a time, so Back from a record
 * returns to Assets with Deposits still open. It changes the view only, never a record. */
class ListView {
	open = $state<string | undefined>(undefined);

	/** Opens a kind, closing the one open, or closes it when it is the one open. */
	toggle(kind: string): void {
		this.open = this.open === kind ? undefined : kind;
	}
}

export const assetsView = new ListView();
export const debtsView = new ListView();
