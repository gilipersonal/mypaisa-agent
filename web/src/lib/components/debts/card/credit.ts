/** What a card's balance is, as it is said (MA-496). The api sends a card in credit under nothing, "-35": the household owes
 * nothing on it, so it is £35 "in credit", never "-£35 owed today". Only the sign is read here; no amount is worked out. */
import type { Fig } from '#lib/wealth/overview.ts';

export interface Said {
	fig: Fig;
	/** What the figure is. */
	note: string;
	credit: boolean;
}

export const inCredit = (fig: Fig): boolean => /^-.*[1-9]/.test(fig.amount);

/** `credit`: the record says so itself, when its amount no longer can (amounts hidden). */
export function saidOf(fig: Fig, note = 'owed today', credit = inCredit(fig)): Said {
	return credit
		? { fig: { ...fig, amount: fig.amount.replace(/^-/, '') }, note: 'in credit', credit }
		: { fig, note, credit };
}
