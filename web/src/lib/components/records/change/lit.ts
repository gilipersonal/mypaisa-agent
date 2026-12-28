/** What a lit figure says (MA-492, 3a): in print, and to a screen reader, for whom the arrow is a word. No amount is worked
 * out here. */
import { formatMoney } from '#lib/formatting/money.ts';
import type { Change } from '#lib/wealth/change.ts';

/** The figure it leads with: the amount, the amount in short where a bar has room for no more, or the per cent. */
export type LitLead = 'fig' | 'short' | 'pct';

export interface LitSaid {
	/** Beside the arrow; none with amounts hidden and no per cent sent. */
	figure?: string;
	/** After the figure. */
	words?: string;
	heard: string;
}

/** With amounts hidden the per cent stands in for the amount, and where the api sent none the words stand alone. */
export function litSaid(change: Change, lead: LitLead, hidden: boolean): LitSaid {
	const { way, fig, pct, words } = change;
	const amount = (compact: boolean) =>
		`${fig.pre ?? ''}${formatMoney(fig.amount, fig.currency, compact ? { compact } : { whole: !/\.\d*[1-9]/.test(fig.amount) })}${fig.post ?? ''}`;
	const byPct = pct !== undefined && (hidden || lead === 'pct');
	const figure = byPct ? pct : hidden ? undefined : amount(lead === 'short');
	const full = byPct ? pct : hidden ? undefined : amount(false);
	return {
		...(figure === undefined ? {} : { figure }),
		...(words === undefined ? (figure === undefined ? { words: way } : {}) : { words }),
		heard: [full === undefined ? way : `${way} ${full}`, ...(words === undefined ? [] : [words])].join(', ')
	};
}
