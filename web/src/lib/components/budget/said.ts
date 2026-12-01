/** Words with amounts in them on the Budget page (MA-96). In privacy mode the board keeps the words and drops the
 * amounts ("Arun · Asha · Pune rent", "Parag Parikh Flexi Cap", "▲ above plan"), so a separator left dangling by a
 * dropped amount goes with it. The web door's own; no framework. */
import { maskedMoney } from '#lib/privacy/mask.ts';
import type { Said } from '#lib/wealth/forecast.ts';
import type { Fig } from '#lib/wealth/overview.ts';

/** The words alone, the amounts dropped, tidied: no doubled or trailing separator, no doubled space. */
export function dropAmounts(parts: readonly Said[]): string {
	// Split on the separator and keep the non-empty pieces: a doubled, leading or trailing "·" goes, with no regex that
	// could backtrack (CodeQL js/redos on the earlier `(?:\s*·\s*)+(?=·)`).
	return parts
		.filter((p) => !p.fig)
		.map((p) => p.text ?? '')
		.join('')
		.replace(/\s+/g, ' ')
		.split('·')
		.map((piece) => piece.trim())
		.filter((piece) => piece !== '')
		.join(' · ')
		.replace(/ ([,;.])/g, '$1')
		.trim();
}

/** An amount as words carry it: "−£2,682". */
export function figText(fig: Fig, privacy: boolean): string {
	return `${fig.pre ?? ''}${maskedMoney(fig.amount, fig.currency, privacy, { whole: true })}${fig.post ?? ''}`;
}

/** The words with their amounts, as one string: for a menu's row or what a screen reader hears. */
export function saidText(parts: readonly Said[], privacy: boolean): string {
	return privacy ? dropAmounts(parts) : parts.map((p) => (p.fig ? figText(p.fig, false) : (p.text ?? ''))).join('');
}

/** The id of a figure's button, so focus can go back to it once its correction is saved or cancelled. */
export function figId(id: string): string {
	return `bud-fig-${id.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
}
