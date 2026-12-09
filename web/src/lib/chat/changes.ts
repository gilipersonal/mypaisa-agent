/** The scripted chat's What changed (MA-40; board Web v4 · What changed this week, d1 and "offered as a chip"): "What
 * changed this week?", typed or from its chip, is one call to get_audit. The reply reads the audit log first (the chat's
 * own reading line), then brings one card; the door reads the rows, so the agent adds no figure of its own. The reply
 * after a change the member confirmed offers the question as its leading chip. */
import { CARD_SCHEMA_VERSION } from '#lib/cards/types.ts';
import type { ChangesCard } from '#lib/cards/changes.ts';
import { NET_WORTH, WHATS_DUE, type Follow } from './basics.ts';

/** What asks for the card: "What changed this week?", "what changed?", "what's changed", "changes this week". */
export const CHANGES_ASK = /^\s*(?:what(?:’s|'s| has)? changed\b.*|(?:the )?changes this week\b.*)$/i;

/** The question the chip sends, as d1 draws it. */
export const CHANGES_QUESTION = 'What changed this week?';

/** The reading line while get_audit answers (board: a quiet week, reading, could not read). */
export const READING_AUDIT = 'Reading the audit log…';

/** The chip (doffer): What changed, with the history glyph, leading, tinted. */
export const WHAT_CHANGED: Follow = { label: 'What changed', run: CHANGES_QUESTION, icon: 'history', lead: true };

/** The chips that follow a change the member confirmed: What changed, then Net worth and What's due; `chips.ts` adds
 * Help and keeps four. A change cancelled or not saved writes nothing, so its reply never carries these. */
export const CHANGED_FOLLOW: readonly Follow[] = [WHAT_CHANGED, NET_WORTH, WHATS_DUE];

export function changesCard(turn: string, at: string): ChangesCard {
	return {
		type: 'changes',
		version: CARD_SCHEMA_VERSION,
		id: `${turn}.changes`,
		fallback: 'What changed in the last 7 days, from the audit log: Audit lists every row.',
		body: { range: 'last_7_days', at }
	};
}
