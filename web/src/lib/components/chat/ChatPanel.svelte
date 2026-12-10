<script lang="ts">
	// The chat (MA-199, MA-357): its head, the offline and back-online line, the conversation, the suggestions and the
	// composer. From 1024 px it is the sheet over the page (Web v4 · Chat sheet, MA-355 a 1a): a grabber and "Chat" at its
	// top, Close and New conversation at the right. Under 1024 px it is the Chat tab, whose head the tab bar stands in
	// for. The shell decides which, by the window's width, and keeps one panel for both, so a half-typed message, the
	// scroll position and the conversation stay as they were.
	import { createQuery } from '@tanstack/svelte-query';
	import { tick, untrack } from 'svelte';
	import CirclePause from '@lucide/svelte/icons/circle-pause';
	import CirclePlay from '@lucide/svelte/icons/circle-play';
	import CloudCheck from '@lucide/svelte/icons/cloud-check';
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import SquarePen from '@lucide/svelte/icons/square-pen';
	import X from '@lucide/svelte/icons/x';
	import { chatTimelineQuery } from '#lib/api/queries.ts';
	import { suggestionsFor } from '#lib/chat/chips.ts';
	import { useChat } from '#lib/chat/session.svelte.ts';
	import { NOT_SENT_OFFLINE } from '#lib/chat/file-chat.ts';
	import { activeTurn, secretAsked, type ChatMessage } from '#lib/chat/timeline.ts';
	import { openPrompt } from '#lib/cards/draft.ts';
	import type { CardAction } from '#lib/chat/transport.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import Composer from './Composer.svelte';
	import type { ChatDraft } from './draft.svelte.ts';
	import Timeline from './Timeline.svelte';
	import {
		chipAction,
		focusAfterAnswer,
		holdsOffline,
		openQuestion,
		retryGone,
		spokenChange,
		typedOffline,
		waitingFor,
		type Spoken
	} from './thread.ts';
	import { isConfirmCard } from '#lib/cards/kinds.ts';
	import { RESUME } from '#lib/chat/basics.ts';
	import { chatLine, usePause } from '#lib/components/shell/pause.svelte.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { hideSaid } from '#lib/privacy/mask.ts';
	import Glyph from './Glyph.svelte';
	import '#lib/styles/basics.css';

	let {
		place,
		context,
		admin = true,
		askAbout,
		titleId,
		onClose,
		onNew,
		onPull,
		onLetGo,
		onGo,
		draft,
		back,
		onBack,
		field = $bindable(),
		picker = $bindable()
	}: {
		/** The sheet over the page (from 1024 px), or the Chat tab under it. */
		place: 'sheet' | 'tab';
		/** The page the chat sits over, for the composer's prompt: "Ask about Home". */
		context: string | undefined;
		/** A member who is not an admin is offered no Add and no statement (board: a member who is not an admin). */
		admin?: boolean;
		/** MA-35: a member's everyday chip, "Ask about" one of the household's holdings. */
		askAbout?: { label: string; run: string } | undefined;
		/** The id the sheet's dialog is labelled by. */
		titleId: string;
		onClose: () => void;
		/** New conversation: an empty thread. */
		onNew: () => void;
		/** The grabber is pulled `dy` px down. */
		onPull: (dy: number) => void;
		/** The grabber is let go after a pull of `dy` px that took `ms`. */
		onLetGo: (dy: number, ms: number) => void;
		/** A card's button that opens a page (MA-263: "See November's budget"): the shell goes there. */
		onGo?: (page: string) => void;
		/** What waits in the composer, held by the shell so a page's Ask can put a question there (MA-80). */
		draft: ChatDraft;
		/** MA-80: under 600 px, the page a page's Ask came from, as a pill back to it at the top of the Chat tab. */
		back?: { label: string } | undefined;
		/** The pill's tap: the page it names, as it was left. */
		onBack?: () => void;
		field?: HTMLTextAreaElement | undefined;
		/** The composer's file input, so the palette's Send a statement can open it. */
		picker?: HTMLInputElement | undefined;
	} = $props();

	const chat = useChat();
	const timeline = createQuery(() => chatTimelineQuery());
	const messages: readonly ChatMessage[] = $derived(timeline.data?.messages ?? []);
	const streaming = $derived(timeline.data ? activeTurn(timeline.data) !== undefined : false);
	const busy = $derived(messages.some((m) => m.role === 'agent' && m.phase !== 'done'));
	const empty = $derived(timeline.isSuccess && messages.length === 0);
	/** MA-37: the PDF whose password the chat asks for: the composer is a password field for that one ask until it is
	 * answered. It goes to the composer whole, the turn with the file, so Show is never for the file (R2-a2). */
	const secret = $derived(secretAsked(messages));
	/** A Confirm tapped offline: held, nothing saved, until the connection is back. */
	let held = $state(false);

	$effect(() => {
		if (chat.online) held = false;
	});

	// MA-197: while a draft card's question is open, the composer says what typing answers ("Or type whose").
	const asked = $derived(openPrompt(messages));
	/** MA-39: the guided flow question waiting for an answer, if any: the composer says what it waits for, and the
	 * suggestions step aside while it waits (Web v4 · Guided flows 1a). MA-35 (b1): an answer saving waits too ("Saving
	 * your answer…"), and so does the setup's holding beside its open Confirm ("Or say what to change"). */
	const waits = $derived(waitingFor(messages));
	const placeholder = $derived(
		!chat.online
			? 'Offline · what you type waits here'
			: streaming
				? 'MyPaisa is writing…'
				: (asked ??
					waits ??
					(!admin
						? 'Ask MyPaisa anything' // MA-35 (b1): a member who is not an admin only asks
						: context
							? `Ask about ${context}, or tell MyPaisa something new`
							: 'Ask MyPaisa, or tell it something new'))
	);
	const suggest = $derived(
		chat.online && !busy && !chat.attachment && !chat.back && draft.text.trim() === '' && waits === undefined
	);

	/** MA-35: an answer tapped folds, and its button goes; the next question's first answer takes the focus when it
	 * arrives, unless the member has moved it somewhere of their own (the composer, another control). */
	const nextQuestion = $derived(openQuestion(messages));
	let focusedFor: string | undefined;
	$effect(() => {
		const id = nextQuestion;
		if (id === focusedFor) return;
		focusedFor = id;
		if (!id) return;
		untrack(() => {
			const lost = (el: Element | null) => !el || el === document.body || el.classList.contains('gf-fold');
			if (!lost(document.activeElement)) return;
			void tick().then(() => {
				if (!lost(document.activeElement)) return;
				const card = [...document.querySelectorAll<HTMLElement>('[data-question]')].find(
					(el) => el.dataset.question === id
				);
				card?.querySelector<HTMLButtonElement>('.gf-ans')?.focus({ preventScroll: true });
			});
		});
	});

	/** MA-35 (R2-f50): a setup answer tapped: its fold takes the focus while it saves (the tapped answer has gone), and
	 * the composer once it is saved with no question to come; the next question's own effect above takes the rest. */
	let answered = $state<{ turn: string; card: string } | undefined>();
	const afterAnswer = $derived(answered ? focusAfterAnswer(messages, answered.turn, answered.card) : undefined);
	$effect(() => {
		const plan = afterAnswer;
		if (!plan) return;
		untrack(() => {
			if (plan.kind !== 'fold') answered = undefined;
			if (plan.kind === 'next') return;
			void tick().then(() => {
				const el = document.activeElement;
				if (el && el !== document.body && !el.classList.contains('gf-fold')) return;
				if (plan.kind === 'composer') field?.focus({ preventScroll: true });
				else document.querySelector<HTMLElement>(`[data-fold="${plan.id}"]`)?.focus({ preventScroll: true });
			});
		});
	});

	const privacy = usePrivacy();
	/** MA-35: the household's pause, a line at the top of the chat until it is resumed. */
	const pause = usePause();
	const paused = $derived(pause?.flag);
	const line = $derived(paused ? chatLine(paused, admin, undefined, pause?.clock) : undefined);
	/** MA-35 (b1): four chips at most, following the conversation, Help last. */
	const chips = $derived(suggestionsFor(messages, { admin, paused: paused !== undefined, askAbout }));
	/** MA-35: what waits offline says what it waits for: a typed pause, or a setup answer. */
	const offlineWords = $derived.by(() => {
		const waiting = (re: RegExp) =>
			messages.some((m) => m.role === 'member' && m.delivery === 'waiting' && re.test(m.text.trim()));
		if (waiting(RESUME))
			return 'You’re offline. “resume” waits here and goes once you’re back; nothing is resumed until then.';
		if (waiting(/^\/?pause\.?$/i))
			return 'You’re offline. “pause” waits here and goes once you’re back; nothing is paused until then.';
		const setupWaits = messages.some((m) => Object.keys(m.waiting ?? {}).some((card) => card.startsWith('setup.')));
		if (setupWaits) return 'You’re offline. Your answer waits here and is saved once you’re back.';
		return "You're offline. What you type waits here and sends by itself when you're back.";
	});

	/** A chip's or a Help row's command: sent as if typed, or the door's own (`chat.file`, `chat.add`); a Resume (the chip,
	 * Help's row) resumes as the line's Resume does (MA-35, R2-f54): once, through the pause, the focus kept in the chat. */
	function run(what: string) {
		const how = chipAction(what);
		if (how === 'file') {
			picker?.click();
		} else if (how === 'add') {
			void chat.send('Add anything');
			field?.focus();
		} else if (how === 'resume' && pause) {
			pause.resume('chat');
		} else {
			void chat.send(what);
		}
	}

	// The newest finished reply, for screen readers: the streaming words are not read one by one, and a reply sent again
	// says only what changed in it (MA-35, R2-f51: a setup turn whose line folds does not read its welcome again).
	const reply = $derived.by((): Spoken | undefined => {
		const last = messages.findLast((m) => m.role === 'agent' && m.phase === 'done');
		if (!last) return undefined;
		// MA-39: with privacy on, a card's own words without amounts (1b·4b) when it has them; MA-372: a bare amount or a
		// count of units is "hidden" too
		const plain = (c: NonNullable<typeof last.cards>[number]) =>
			privacy.on && isConfirmCard(c) && c.body.masked?.fallback ? c.body.masked.fallback : c.fallback;
		return { id: last.id, parts: [last.text, ...(last.cards ?? []).map(plain)].map((p) => hideSaid(p, privacy.on)) };
	});
	let said = $state('');
	let spoken: Spoken | undefined;
	$effect(() => {
		const now = reply;
		untrack(() => {
			said = now ? spokenChange(spoken, now) : '';
			spoken = now;
		});
	});

	/** MA-37 (R1-f53): Try again under a file not sent. Its button goes once the file sends, so the focus returns to the
	 * composer; still offline, the button stays and keeps the focus (R2-f6), and the failure is said again, as the line
	 * under the file reads the same as before. */
	async function retry(id: string) {
		await chat.retry(id);
		if (retryGone(chat.timeline.messages, id)) field?.focus({ preventScroll: true });
		if (chat.online) return;
		said = '';
		await tick();
		said = NOT_SENT_OFFLINE;
	}

	// The grabber: pulled down, the sheet follows; let go far or fast enough, it closes; a click closes it too.
	let pull: { id: number; y: number; t: number; dy: number } | undefined;

	function grab(event: PointerEvent) {
		if (event.button !== 0) return;
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		pull = { id: event.pointerId, y: event.clientY, t: event.timeStamp, dy: 0 };
	}

	function drag(event: PointerEvent) {
		if (pull?.id !== event.pointerId) return;
		pull.dy = event.clientY - pull.y;
		onPull(pull.dy);
	}

	function letGo(event: PointerEvent) {
		if (pull?.id !== event.pointerId) return;
		const { dy, t } = pull;
		pull = undefined;
		if (Math.abs(dy) < 4) onClose();
		else onLetGo(dy, event.timeStamp - t);
	}

	function cancelPull(event: PointerEvent) {
		if (pull?.id !== event.pointerId) return;
		pull = undefined;
		onLetGo(0, 0);
	}
</script>

{#if place === 'tab' && back}
	<!-- MA-80: the Chat tab opened by a page's Ask has a pill back to that page (board: Ask opens the chat, phone). -->
	<div class="ctop">
		<button
			type="button"
			class="backp"
			data-testid={TestIDs.chatBack}
			aria-label="Back to {back.label}"
			onclick={onBack}
		>
			<ChevronLeft class="lc lc-s" aria-hidden="true" /><span class="backp-t">{back.label}</span>
		</button>
	</div>
{/if}

{#if place === 'sheet'}
	<!-- The grabber is for the pointer only (the board's note): the keyboard has Close and Esc. -->
	<span
		class="grabb"
		aria-hidden="true"
		title="Pull down to close"
		onpointerdown={grab}
		onpointermove={drag}
		onpointerup={letGo}
		onpointercancel={cancelPull}
	>
		<i class="grab"></i>
	</span>
	<div class="csh">
		<h2 id={titleId} class="mp-hl">Chat</h2>
		<!-- Close is first in the markup, the trap's first stop, and drawn last, at the right. -->
		<span class="csh-a">
			<button type="button" class="iconbtn rnd" aria-label="Close the chat" onclick={onClose}>
				<X class="lc" aria-hidden="true" />
			</button>
			<button type="button" class="iconbtn rnd" aria-label="New conversation" onclick={onNew}>
				<SquarePen class="lc" aria-hidden="true" />
			</button>
		</span>
	</div>
{/if}

{#if pause}
	<!-- MA-35: one status region stays in place, so the pause and its resume are heard although the line leaves -->
	<p class="sr-only" role="status">{pause.status(line ? `${line.head} ${line.rest}` : undefined)}</p>
{/if}
{#if line}
	<!-- MA-35 (b1): the household is paused; the line stays at the top of the chat until it is resumed -->
	<div class="pzb" class:pz-m={!pause?.admin} data-testid={TestIDs.chatPauseLine}>
		<CirclePause class="pz-i" aria-hidden="true" />
		<span class="pz-t"><b>{line.head}</b> <span class="pz-s">{line.rest}</span></span>
		{#if pause?.admin}
			<button
				type="button"
				class="mp-btn mp-btn-tinted mp-btn-small"
				data-testid={TestIDs.chatPauseResume}
				onclick={() => {
					pause.resume('chat');
				}}
			>
				<CirclePlay class="lc" aria-hidden="true" />Resume
			</button>
		{/if}
	</div>
{/if}

<div aria-live="polite">
	{#if !chat.online}
		<div class="ban ban-off">
			<CloudOff class="lc lc-s" aria-hidden="true" /><span>
				{#if held}
					Confirm needs the connection, so nothing was saved. The card stays open: tap Confirm again when you're back.
				{:else}
					{offlineWords}
				{/if}
			</span>
		</div>
	{:else if chat.back}
		<div class="ban ban-back">
			<CloudCheck class="lc lc-s" aria-hidden="true" /><span>
				Back online at {chat.back.at} · {chat.back.sent} message{chat.back.sent === 1 ? '' : 's'} sent
			</span>
		</div>
	{/if}
</div>

{#if timeline.isPending}
	<!-- MA-390 1c (t5): the history's own shapes while it is read, never a blank -->
	<div class="ch-skel" aria-hidden="true">
		<span class="mp-skel ch-skb me" style:width="58%"></span>
		<span class="ch-ska">
			<span class="mp-skel"></span><span>
				<i class="mp-skel ch-skl" style:width="92%"></i><i class="mp-skel ch-skl" style:width="64%"></i>
			</span>
		</span>
		<span class="mp-skel ch-skb me" style:width="44%"></span>
		<span class="ch-ska">
			<span class="mp-skel"></span><span>
				<i class="mp-skel ch-skl" style:width="96%"></i><i class="mp-skel ch-skl" style:width="88%"></i><i
					class="mp-skel ch-skl"
					style:width="52%"
				></i>
			</span>
		</span>
	</div>
	<p class="sr-only" aria-live="polite">Reading the conversation…</p>
{:else if empty && place === 'sheet'}
	<div class="cempty">
		<span class="mp-hl">New conversation</span>
		<p class="mp-foot mp-ink2">
			{context ? `Ask about ${context}, or` : 'Ask about the household’s money, or'} tell MyPaisa something new. Anything
			you add is shown as a card to confirm.
		</p>
	</div>
{:else}
	<Timeline
		{messages}
		onRetry={(id: string) => void retry(id)}
		onChoose={(id: string, chip: string) => {
			// MA-37: a file reply's chip the door acts on itself: Files at the file, the picker, or the composer
			if (chip.startsWith('go.')) onGo?.(chip.slice(3));
			else if (chip === 'chat.file') picker?.click();
			else if (chip === 'chat.type') field?.focus();
			void chat.choose(id, chip);
		}}
		onTap={(card: string, action: CardAction) => {
			// MA-205: "Type HDFC's figure" puts the caret in the composer, where the amount is typed.
			if (action === 'checkin.type') field?.focus();
			// MA-39: a guided flow's answer is a message: offline it waits in the outbox. Type the name is the composer.
			if (action === 'flow.type') {
				field?.focus();
				return;
			}
			// MA-35: the setup's Send a file, and Help's rows, which run their command as if typed
			if (action === 'flow.file') {
				picker?.click();
				return;
			}
			if (action.startsWith('chat.run:')) {
				run(action.slice(9));
				return;
			}
			if (action.startsWith('flow.')) {
				// an answer (not Cancel, a folded line or the flow's own controls): its fold takes the focus as it saves
				const turn = messages.find((m) => m.role === 'agent' && m.cards?.some((c) => c.id === card))?.id;
				if (chat.online && turn && !/^flow\.(?:cancel|reopen|again|tell|add)$/.test(action)) answered = { turn, card };
				void chat.answer(card, action);
				return;
			}
			// MA-36: the empty Portfolio card's Add anything is the suggestion's, the caret in the composer.
			if (action === 'chat.add') {
				void chat.send('Add anything');
				field?.focus();
				return;
			}
			if (holdsOffline(action, chat.online)) {
				held = true;
				return;
			}
			// MA-35: offline, the pause card's Resume and Try again wait in the outbox as their words, once
			const typed = typedOffline(action, chat.online);
			if (typed) {
				void chat.command(typed.text, typed.same);
				return;
			}
			void chat.tap(card, action);
			// MA-263: the conversation says it; the shell opens the page.
			if (action.startsWith('go.')) onGo?.(action.slice(3));
		}}
	/>
{/if}
<p class="sr-only" aria-live="polite">{said}</p>

{#if suggest}
	<!-- MA-35 (b1): four chips at most, the first following the conversation, Help always last -->
	<div class="sugg" role="group" aria-label="Suggestions">
		{#each chips as c (c.label)}
			<button
				type="button"
				class="sg"
				class:sg-lead={c.lead}
				data-testid={c.run === 'Portfolio'
					? TestIDs.chatSuggestPortfolio
					: c.label === 'Help'
						? TestIDs.chatSuggestHelp
						: c.label === 'Resume'
							? TestIDs.chatSuggestResume
							: TestIDs.chatSuggest}
				onclick={() => {
					run(c.run);
				}}
			>
				<Glyph name={c.icon} />{c.label}
			</button>
		{/each}
	</div>
{/if}

<Composer
	{placeholder}
	{streaming}
	{secret}
	onSecret={(password: string) => chat.unlock(password)}
	bind:attachment={chat.attachment}
	bind:text={draft.text}
	bind:field
	bind:picker
	onSend={(t: string) => {
		// MA-80: words a page's Ask put here say which page they came from once sent
		void chat.send(t, draft.sent(t));
	}}
	onStop={() => void chat.stop()}
/>
