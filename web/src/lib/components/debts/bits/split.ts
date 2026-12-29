import type { Fig } from '#lib/wealth/overview.ts';

/** What a payment is made of, in the colours of the cut (MA-496): the loan's own and coral for interest; hatched is paid,
 * whole is still to pay. */
export type Bed = 'off' | 'interest' | 'left' | 'to-come';

export interface SplitPart {
	bed: Bed;
	fig: Fig;
	say: string;
	/** Its length on the bar, 0 to 1. */
	y?: number | undefined;
}
