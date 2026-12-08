/** The scripted chat's Portfolio card (MA-36; board Web v4 · Portfolio and Confirm cards, e1): "Portfolio", or "How are
 * our investments doing?", brings the card. The agent names the holdings to show and writes no figure; the door reads
 * them in the head's view and currency. Its plain line is the household's, worked out by the stub's engine stand-in. */
import type { PortfolioCard } from '#lib/cards/portfolio.ts';
import { CARD_SCHEMA_VERSION } from '#lib/cards/types.ts';
import type { StubHousehold } from '#lib/stub/household.ts';
import { buildPortfolio } from '#lib/stub/portfolio.ts';
import { HOUSEHOLD } from '#lib/stub/sums.ts';

/** What asks for the card: the chip's word, or a question about the investments or holdings. */
export const PORTFOLIO_ASK = /\bportfolio\b|\b(?:investments|holdings)\b.*\b(?:doing|now|today)\b/i;

export function portfolioCard(turn: string, household: StubHousehold | undefined): PortfolioCard {
	return {
		type: 'portfolio',
		version: CARD_SCHEMA_VERSION,
		id: `${turn}.portfolio`,
		fallback: household
			? buildPortfolio(household, HOUSEHOLD, 'GBP').plain
			: 'Portfolio: the holdings, valued at the day’s close.',
		body: { holdings: 'investments' }
	};
}
