/** The chat's What changed card (MA-40; board Web v4 · What changed this week, d1): "What changed this week?" answered
 * with one card. The agent says which range to read and when it was asked, and writes no figure and no row: the door
 * reads the audit rows through the audit source, as the member signed in may see them (ARCHITECTURE §4.6), so the card
 * and Audit never disagree. MA-174 owns the schema and may rename a field; MA-352 carries any such change over. Shared
 * by both doors: no framework, no Intl. */
import type { CardEnvelope } from './types.ts';

export interface ChangesBody {
	/** "This week" is the last seven days, as Audit's range (the owner, 1 Dec 2026). */
	range: 'last_7_days';
	/** When it was asked, on the household's clock ("10:05"), for the line under a read that failed. */
	at: string;
}

export type ChangesCard = CardEnvelope<'changes', ChangesBody>;

export function isChangesCard(card: CardEnvelope): card is ChangesCard {
	const b = card.body;
	if (card.type !== 'changes' || typeof b !== 'object' || b === null) return false;
	const body = b as Record<string, unknown>;
	return body.range === 'last_7_days' && typeof body.at === 'string';
}
