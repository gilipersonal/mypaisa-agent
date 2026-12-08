/** The shortcut chips above the composer (MA-35, picked b1; board Web v4 · Chat basics): four at most, the first
 * following the conversation, then the everyday asks, and Help, always last. Resume leads while the household is paused,
 * for an admin; after the setup, a holding named, or Hide amounts, the reply's own chips lead (the agent sends them with
 * the reply, `follow`). A member who is not an admin gets only chips that ask. They step aside while a question waits,
 * as `ChatPanel` already does. */
import { HOLDINGS } from '#lib/stub/flows.ts';
import type { StubHousehold } from '#lib/stub/household.ts';
import { nameOf } from '#lib/stub/record-parts.ts';
import type { ChatMessage, FollowChip } from './timeline.ts';

export interface Suggestion {
	label: string;
	/** What it sends, as if typed, or the door's own `chat.<what>`: `chat.file` opens the file picker, `chat.add` asks
	 * for the sentence with the caret in the composer. */
	run: string;
	icon: string;
	lead?: boolean;
}

export interface ChipContext {
	admin: boolean;
	/** The household is paused (the shell's flag, from the stream). */
	paused: boolean;
	/** A member's everyday ask about one of the household's holdings: "Ask about NASDAQ 100 ETF". */
	askAbout?: { label: string; run: string } | undefined;
}

export const MAX_CHIPS = 4;
export const HELP_CHIP: Suggestion = { label: 'Help', run: 'Help', icon: 'help' };
const NET_WORTH: Suggestion = { label: 'Net worth', run: 'What’s our net worth?', icon: 'chart' };
const WHATS_DUE: Suggestion = { label: 'What’s due', run: 'What’s due this week?', icon: 'calendar' };
const ADD: Suggestion = { label: 'Add anything', run: 'chat.add', icon: 'plus' };
const RESUME: Suggestion = { label: 'Resume', run: 'Resume', icon: 'play', lead: true };

const chip = (f: FollowChip): Suggestion => ({
	label: f.label,
	run: f.run,
	icon: f.icon ?? 'message',
	...(f.lead ? { lead: true } : {})
});

/** The chips for the conversation as it stands. */
export function suggestionsFor(messages: readonly ChatMessage[], ctx: ChipContext): Suggestion[] {
	const last = messages.findLast((m) => m.role === 'agent');
	let lead: Suggestion[];
	if (ctx.paused) {
		lead = ctx.admin ? [RESUME, NET_WORTH, WHATS_DUE] : [NET_WORTH, WHATS_DUE];
	} else if (last?.follow) {
		lead = last.follow.map(chip);
	} else if (ctx.admin) {
		lead = [NET_WORTH, WHATS_DUE, ADD];
	} else {
		lead = [NET_WORTH, WHATS_DUE, ...(ctx.askAbout ? [{ ...ctx.askAbout, icon: 'message' }] : [])];
	}
	// A member who is not an admin gets only chips that ask: nothing that adds, changes or pauses.
	const allowed = ctx.admin ? lead : lead.filter((s) => !WRITES.test(s.run));
	return [...allowed.filter((s) => s.run !== HELP_CHIP.run).slice(0, MAX_CHIPS - 1), HELP_CHIP];
}

/** What a member who is not an admin may not send from a chip. */
const WRITES = /^(?:chat\.(?:add|file)|\/?(?:add|update|pause|resume|invite|members)\b|add |log |update |resume$)/i;

/** A member's everyday ask (b1: "Ask about NASDAQ 100 ETF"): one of the household's holdings the guided flows know,
 * her own first, read from the records so no name is written here. */
export function askAboutOf(h: StubHousehold): { label: string; run: string } | undefined {
	const held = h.assets.filter((a) => HOLDINGS.some((x) => x.id === a.id));
	const a = held.find((r) => r.owners.some(([id]) => id === h.me)) ?? held[0];
	if (!a) return undefined;
	const name = nameOf(a);
	return { label: `Ask about ${name}`, run: `How is ${name} doing?` };
}
