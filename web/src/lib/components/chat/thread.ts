/** The small rules the chat sheet keeps (MA-357): what New conversation leaves, and a Confirm tapped offline; and
 * (MA-35) what the composer says while the conversation waits, and a notice's button tapped offline. */
import { isQuestionCard } from '#lib/cards/flow.ts';
import { isConfirmCard } from '#lib/cards/kinds.ts';
import { PAUSE, RESUME } from '#lib/chat/basics.ts';
import { SAVING } from '#lib/chat/setup.ts';
import type { ChatMessage, Timeline } from '#lib/chat/timeline.ts';
import type { CardAction } from '#lib/chat/transport.ts';

/** New conversation: an empty thread, keeping only what the member wrote that has not gone yet (it still sends by
 * itself) and the stream's place, so nothing already applied comes back. Until the chat api keeps threads (MA-352),
 * the earlier messages leave this view only; nothing is deleted. */
export function freshThread(timeline: Timeline): Timeline {
	return {
		lastEventId: timeline.lastEventId,
		messages: timeline.messages.filter(
			(m) => m.role === 'member' && (m.delivery === 'waiting' || m.delivery === 'sending')
		)
	};
}

/** A Confirm writes, and a write needs the connection: offline it is held, nothing is saved, and the card stays open
 * so it can be tapped again once the connection is back. A way's Confirm and an Undo write too (MA-263). */
export function holdsOffline(action: CardAction, online: boolean): boolean {
	return (
		!online &&
		(action === 'confirm' || action === 'confirm.undo' || action.startsWith('way.') || action.startsWith('undo.'))
	);
}

/** MA-35: a notice's button that is the member's typed words (the pause card's Resume, a pause's Try again). Offline it
 * goes through the outbox as those words, once, as the chat's line and the banner's Resume do: nothing is resumed or
 * paused until the connection is back. */
export function typedOffline(action: CardAction, online: boolean): { text: string; same: RegExp } | undefined {
	if (online) return undefined;
	if (action === 'basics.resume') return { text: 'resume', same: RESUME };
	if (action === 'basics.again') return { text: 'pause', same: PAUSE };
	return undefined;
}

/** MA-35 (b1): what the conversation waits on, as the composer says it, while the suggestions step aside: an open
 * question (its own words), an answer saving ("Saving your answer…"), or an open Confirm that names its own words (the
 * setup's holding: "Or say what to change"). The newest such card decides. */
export function waitingFor(messages: readonly ChatMessage[]): string | undefined {
	for (const card of messages.flatMap((m) => m.cards ?? []).reverse()) {
		if (isQuestionCard(card)) {
			if (card.body.state === 'open' && card.body.placeholder !== undefined) return card.body.placeholder;
			if (card.body.state === 'folded' && card.body.fold?.saving) return SAVING;
		} else if (isConfirmCard(card) && card.body.state === 'open' && card.body.placeholder !== undefined) {
			return card.body.placeholder;
		}
	}
	return undefined;
}

/** MA-35: the newest open question's card, whose first answer takes the focus when it arrives. */
export function openQuestion(messages: readonly ChatMessage[]): string | undefined {
	return messages
		.flatMap((m) => m.cards ?? [])
		.findLast((c) => isQuestionCard(c) && c.body.state === 'open' && c.body.answers.length > 0)?.id;
}
