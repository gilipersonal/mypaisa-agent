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

/** MA-35 (R2-f50): where the focus goes after a setup answer is tapped, as the conversation moves. While the answer
 * saves, its folded line in the turn it was asked in (the tapped answer has gone); once saved, the next question (the
 * first answer takes it, `openQuestion`) or, with none to come, the composer. Undefined while the tapped question is
 * still the one open (its frame has not come yet, or it was not saved and is asked again). */
export function focusAfterAnswer(
	messages: readonly ChatMessage[],
	turn: string,
	tapped: string
): { kind: 'fold'; id: string } | { kind: 'next' } | { kind: 'composer' } | undefined {
	const open = openQuestion(messages);
	if (open === tapped) return undefined;
	const fold = messages
		.find((m) => m.role === 'agent' && m.id === turn)
		?.cards?.findLast((c) => isQuestionCard(c) && c.body.state === 'folded');
	if (fold && isQuestionCard(fold) && fold.body.fold?.saving) return { kind: 'fold', id: fold.id };
	return open ? { kind: 'next' } : { kind: 'composer' };
}

/** What a reply says to a screen reader: its words and each card's own. */
export interface Spoken {
	id: string;
	parts: readonly string[];
}

/** MA-35 (R2-f51): the polite region speaks only what changed. The same reply sent again (a setup turn whose line folds,
 * its welcome unchanged) says only its new parts; another reply says all of its own. */
export function spokenChange(before: Spoken | undefined, now: Spoken): string {
	const parts = now.parts.filter(Boolean);
	if (before?.id !== now.id) return parts.join(' ');
	return parts.filter((p) => !before.parts.includes(p)).join(' ');
}

/** What a chip's or a Help row's command does: the door's file picker, Add anything, the household's Resume (MA-35,
 * R2-f54: through the pause, as the line's Resume, not as words), or words sent as if typed. */
export function chipAction(what: string): 'file' | 'add' | 'resume' | 'send' {
	if (what === 'chat.file') return 'file';
	if (what === 'chat.add') return 'add';
	return RESUME.test(what.trim()) ? 'resume' : 'send';
}

/** MA-37 (R2-f6): whether Try again under a file not sent has gone, the file sending or sent; offline, or stopped again,
 * it stays, and so does the focus on it. */
export function retryGone(messages: readonly ChatMessage[], id: string): boolean {
	return !messages.some((m) => m.role === 'member' && m.id === id && m.delivery === 'failed');
}
