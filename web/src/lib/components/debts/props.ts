/** What a look's page is given (MA-496). `drawn` arrives already hidden while amounts are hidden (hide.ts), so a look
 * draws the lengths it is sent and never asks. `fresh` is false when the page came from a turn of the switch: it is
 * already where the reader was, and plays no arrival. */
import type { ComponentProps } from 'svelte';
import type Picture from '#lib/components/records/picture/Page.svelte';
import type { DebtDrawn, DebtsDrawn } from '#lib/wealth/debt-drawn.ts';
import type { DebtsPage } from '#lib/wealth/records.ts';
import type { Reading } from './reading.svelte.ts';

export interface DebtsLookProps {
	page: DebtsPage & { drawn: DebtsDrawn };
	reading: Reading;
	/** One column: under 700 px. */
	narrow: boolean;
	fresh: boolean;
}

/** A debt's own page: what the sheet gives an asset's page, with `drawn` in place of `picture`. */
export type DebtLookProps = Omit<ComponentProps<typeof Picture>, 'picture'> & {
	drawn: DebtDrawn;
	reading: Reading;
	fresh: boolean;
};
