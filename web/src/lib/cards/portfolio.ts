/** The Portfolio card (MA-36; board Web v4 · Portfolio and Confirm cards, e1): the agent says which holdings to show, and
 * the door reads them through the wealth source in the view and currency of the head's pills, so the card's tabs and
 * the page behind it never disagree and a Confirm elsewhere moves its figures. The agent writes no figure: every one is
 * the engine's (ARCHITECTURE §8.2). MA-174 owns the schema and may rename a field; MA-352 carries any such change over.
 * Shared by both doors: no framework, no Intl. */
import type { CardEnvelope } from './types.ts';

export interface PortfolioBody {
	/** Which kind of holding the card lists: the Investments kind (funds, shares, ETFs and the silver ETC). Pensions and
	 * the SIPP are Assets' records, not holdings, and are never on it. */
	holdings: 'investments';
}

export type PortfolioCard = CardEnvelope<'portfolio', PortfolioBody>;

export function isPortfolioCard(card: CardEnvelope): card is PortfolioCard {
	const b = card.body;
	return (
		card.type === 'portfolio' &&
		typeof b === 'object' &&
		b !== null &&
		(b as Record<string, unknown>).holdings === 'investments'
	);
}
