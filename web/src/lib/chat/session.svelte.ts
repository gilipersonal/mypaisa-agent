/** The web door's chat (MA-199): the transport's frames land in TanStack Query's cache through the timeline reducer,
 * what the member types while offline waits in the outbox and in the conversation as Waiting, and it goes by itself,
 * once, when the browser is back online (board Browser · Chat, offline). Components read the timeline through
 * `chatTimelineQuery` and act through this session, which the shell provides by context. */
import type { QueryClient } from '@tanstack/query-core';
import { getContext, setContext } from 'svelte';
import { auditKeys } from '#lib/api/audit.ts';
import { chatKeys, wealthKeys } from '#lib/api/queries.ts';
import { privacyOf } from './basics.ts';
import { timeOf } from './days.ts';
import type { Outbox } from './outbox.ts';
import {
	activeTurn,
	addOwn,
	applyFrame,
	clearWaiting,
	emptyTimeline,
	finishTurn,
	markOwn,
	markWaiting,
	type FileRef,
	type Timeline
} from './timeline.ts';
import type { CardAction, ChatTransport } from './transport.ts';

export interface Back {
	at: string;
	sent: number;
}

/** What the session needs from the window; a test passes its own. */
export interface Connectivity {
	online(): boolean;
	addEventListener(type: 'online' | 'offline', fn: () => void): void;
	removeEventListener(type: 'online' | 'offline', fn: () => void): void;
}

export interface SessionOptions {
	now?: () => Date;
	newId?: () => string;
	/** How long the "Back online" line stays. */
	backMs?: number;
	later?: (fn: () => void, ms: number) => () => void;
	/** MA-35: what the door acts on beside the conversation: `privacy` (Hide amounts at once), `household.paused`,
	 * `settings.currency` (the setup's base currency) and `open` (the owner's /invite and /members). */
	signal?: (event: string, data: Record<string, unknown>) => void;
}

/** The frames the door acts on beside the conversation (MA-35). */
const SIGNALS = new Set(['privacy', 'household.paused', 'settings.currency', 'open']);

export class ChatSession {
	online = $state(true);
	back = $state<Back | undefined>();
	/** The file waiting in the composer, until Send or ×. */
	attachment = $state<FileRef | undefined>();

	readonly #now: () => Date;
	readonly #newId: () => string;
	readonly #backMs: number;
	readonly #later: (fn: () => void, ms: number) => () => void;
	readonly #signal: ((event: string, data: Record<string, unknown>) => void) | undefined;
	#stops: (() => void)[] = [];
	#clearBack: (() => void) | undefined;

	constructor(
		private readonly queries: QueryClient,
		private readonly transport: ChatTransport,
		private readonly outbox: Outbox,
		private readonly net: Connectivity,
		options: SessionOptions = {}
	) {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a timestamp read once, never mutated or rendered
		this.#now = options.now ?? (() => new Date());
		this.#newId = options.newId ?? (() => crypto.randomUUID());
		this.#backMs = options.backMs ?? 12_000;
		this.#signal = options.signal;
		this.#later =
			options.later ??
			((fn, ms) => {
				const t = setTimeout(fn, ms);
				return () => {
					clearTimeout(t);
				};
			});
	}

	get timeline(): Timeline {
		return this.queries.getQueryData<Timeline>(chatKeys.timeline) ?? emptyTimeline();
	}

	/** Connects, shows what waited from an earlier visit, and sends it if the browser is online. Returns a stop. */
	start(): () => void {
		this.online = this.net.online();
		for (const pending of this.outbox.list()) {
			if (pending.answer) continue; // a flow's answer makes no bubble; it goes with the rest
			this.#update((t) => addOwn(t, pending, 'waiting'));
		}
		this.#stops.push(
			this.transport.connect((frame) => {
				this.#update((t) => applyFrame(t, frame, this.#now));
				// A confirmed change reaches every open door on this stream (ARCHITECTURE §19.5): the wealth pages read
				// again, and their figures move with no reload (MA-208).
				if (frame.event === 'records.changed') {
					void this.queries.invalidateQueries({ queryKey: wealthKeys.all });
					void this.queries.invalidateQueries({ queryKey: auditKeys.all });
				}
				if (SIGNALS.has(frame.event) && typeof frame.data === 'object' && frame.data !== null) {
					this.#signal?.(frame.event, frame.data as Record<string, unknown>);
				}
			})
		);
		const goOnline = () => {
			this.online = true;
			void this.flush();
		};
		const goOffline = () => {
			this.online = false;
			this.#clearBack?.();
			this.back = undefined;
		};
		this.net.addEventListener('online', goOnline);
		this.net.addEventListener('offline', goOffline);
		this.#stops.push(() => {
			this.net.removeEventListener('online', goOnline);
			this.net.removeEventListener('offline', goOffline);
		});
		if (this.online) void this.flush();
		return () => {
			for (const stop of this.#stops.splice(0)) stop();
			this.#clearBack?.();
		};
	}

	/** Sends the member's words; `from` names the page they were sent from (MA-80: a page's Update value). */
	async send(text: string, from?: string): Promise<void> {
		const body = text.trim();
		const file = this.attachment;
		if (!body && !file) return;
		this.attachment = undefined;
		// MA-35: Hide amounts is this browser's own setting: it acts here at once, online or offline, and the words still
		// go to the chat, which answers them once it has them.
		const hide = file ? undefined : privacyOf(body);
		if (hide !== undefined) this.#signal?.('privacy', { on: hide });
		const message = {
			id: this.#newId(),
			text: body,
			at: this.#now().toISOString(),
			...(file ? { file } : {}),
			...(from ? { from } : {})
		};
		if (!this.online) {
			this.outbox.add(message);
			this.#update((t) => addOwn(t, message, 'waiting'));
			return;
		}
		this.#update((t) => addOwn(t, message, 'sending'));
		try {
			await this.transport.send(message);
		} catch {
			this.outbox.add(message);
			this.#update((t) => markOwn(t, message.id, 'waiting'));
		}
	}

	/** MA-35: a command a button sends as typed words (the pause's Resume, a pause's Try again). It goes once: while one
	 * like it waits offline, is sending, or was just sent and has no answer yet, another tap sends nothing, online too
	 * (R2-f53: a double-click on Resume sends one "resume"); the button stays enabled. Returns whether it was sent or
	 * queued. */
	async command(text: string, same: RegExp): Promise<boolean> {
		const messages = this.timeline.messages;
		const now = this.#now().getTime();
		const pending = messages.some((m, i) => {
			if (m.role !== 'member' || !same.test(m.text.trim())) return false;
			if (m.delivery === 'waiting' || m.delivery === 'sending') return true;
			const answered = messages.slice(i + 1).some((a) => a.role === 'agent');
			return !answered && now - Date.parse(m.at) < UNANSWERED_MS;
		});
		if (pending) return false;
		await this.send(text);
		return true;
	}

	/** Sends what waited, once each, and says so in the "Back online" line. */
	async flush(): Promise<void> {
		const sent = await this.outbox.flush(async (pending) => {
			this.#update((t) => markOwn(t, pending.id, 'sending'));
			await this.transport.send(pending);
			const answer = pending.answer;
			if (answer) {
				this.#update((t) => clearWaiting(t, answer.card));
				return;
			}
			const at = timeOf(this.#now());
			this.#update((t) => markOwn(t, pending.id, 'sent', `Sent at ${at}, when the connection came back`));
		});
		if (sent.length === 0) return;
		this.back = { at: timeOf(this.#now()), sent: sent.length };
		this.#clearBack?.();
		this.#clearBack = this.#later(() => {
			this.back = undefined;
		}, this.#backMs);
	}

	choose(messageId: string, chipId: string): Promise<void> {
		return this.transport.choose(messageId, chipId);
	}

	tap(cardId: string, action: CardAction): Promise<void> {
		return this.transport.tap(cardId, action);
	}

	/** A guided flow's answer (MA-39). It is a message to the server, so offline it waits like one: in the outbox, in
	 * order, sent once when the connection is back; it makes no bubble, so the wait shows on the card it answers. */
	async answer(cardId: string, action: CardAction): Promise<void> {
		// Cancel, a folded line, Start again, Tell and Add are the card's own controls, not an answer to wait with.
		if (this.online || /^flow\.(?:cancel|reopen|again|tell|add)$/.test(action)) {
			await this.transport.tap(cardId, action);
			return;
		}
		this.outbox.add({ id: this.#newId(), text: '', at: this.#now().toISOString(), answer: { card: cardId, action } });
		this.#update((t) => markWaiting(t, cardId, action));
	}

	/** Stop: the turn ends where it is, and what was written stays. */
	async stop(): Promise<void> {
		const turn = activeTurn(this.timeline);
		if (!turn) return;
		this.#update((t) => finishTurn(t, turn.id));
		await this.transport.stop(turn.id);
	}

	#update(fn: (t: Timeline) => Timeline): void {
		this.queries.setQueryData<Timeline>(chatKeys.timeline, (t) => fn(t ?? emptyTimeline()));
	}
}

/** How long a command just sent, with no answer yet, holds back the same command (R2-f53). */
const UNANSWERED_MS = 10_000;

const KEY = Symbol('mp.chat');

export function provideChat(session: ChatSession): void {
	setContext(KEY, session);
}

export function useChat(): ChatSession {
	const session = getContext<ChatSession | undefined>(KEY);
	if (!session) throw new Error('the chat is used outside the shell that provides it');
	return session;
}
