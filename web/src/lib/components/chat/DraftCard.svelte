<script lang="ts">
	// The draft card (MA-197; board Web v4 · Register in the chat 1a): one card from the first reply to Saved. Every
	// line says where it came from (unmarked: the message; worked out; looked up; your answer; your estimate; needed or
	// optional), each mark with its icon and its word, never colour alone. The one question sits on its own amber line
	// under the line it asks for, with the chat's chips; an answer fills the card in place, and focus moves to the next
	// question or to Confirm. Confirm saves exactly these lines; tapped offline, nothing is written and the draft is
	// kept (Try again). Edit makes the lines that can change buttons with a pencil; a worked-out line has none. Every
	// amount is masked in privacy mode. MA-37 (c2): a card read from a file marks each line "from the file", asks a line it
	// is not sure of with the file's own words on the amber question, and keeps every line's words and page one tap away
	// in "What the file says", with Open the file; once saved, Source opens the file sent.
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CircleQuestionMark from '@lucide/svelte/icons/circle-question-mark';
	import Clock from '@lucide/svelte/icons/clock';
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import FileText from '@lucide/svelte/icons/file-text';
	import Globe from '@lucide/svelte/icons/globe';
	import History from '@lucide/svelte/icons/history';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Sigma from '@lucide/svelte/icons/sigma';
	import {
		badge,
		canConfirm,
		editable,
		footLine,
		legendOf,
		MARK_WORDS,
		overLine,
		questionAt,
		type DraftBody,
		type DraftCard,
		type DraftLine,
		type Mark
	} from '#lib/cards/draft.ts';
	import { timeOf } from '#lib/chat/days.ts';
	import { useChat } from '#lib/chat/session.svelte.ts';
	import type { CardAction } from '#lib/chat/transport.ts';
	import { maskAmounts } from '#lib/privacy/mask.ts';
	import Said from './Said.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import BeforeAfter from '#lib/components/audit/BeforeAfter.svelte';
	import { filesPage } from '#lib/chat/file-chat.ts';
	import '#lib/styles/flows.css';
	import '#lib/styles/register.css';
	import '#lib/styles/files.css';

	let {
		card,
		privacy = false,
		onChoose,
		onTap
	}: {
		card: DraftCard;
		privacy?: boolean;
		onChoose: (chipId: string) => void;
		onTap: (action: CardAction) => void;
	} = $props();

	const chat = useChat();
	const uid = $props.id();
	const body = $derived(card.body);
	const mask = (t: string) => maskAmounts(t, privacy);
	const count = $derived(badge(body));
	const askAt = $derived(questionAt(body));
	const confirmable = $derived(canConfirm(body));
	const time = $derived(body.at ? timeOf(new Date(body.at)) : '');
	const SRC: Readonly<Record<Mark, string>> = {
		said: '',
		file: 'src-f',
		unsure: 'src-n',
		worked: 'src-d',
		looked: 'src-l',
		answer: 'src-c',
		estimate: 'src-c',
		needed: 'src-n',
		optional: 'src-n'
	};

	/** Confirm tapped while offline: nothing was written and the draft is kept, until Try again (board: not saved). */
	let unsent = $state(false);
	const failed = $derived(unsent && confirmable);

	let root: HTMLElement | undefined = $state();
	/** Set by an answer, so the card's next state takes the focus: the next question's first chip, else Confirm. */
	let follow = false;
	function focusNext(next: DraftBody) {
		if (!follow || !root) return;
		follow = false;
		const target =
			root.querySelector<HTMLElement>('.needq .chipb') ??
			root.querySelector<HTMLElement>(canConfirm(next) ? '[data-confirm]' : '.needl');
		target?.focus();
	}
	$effect(() => {
		focusNext(body);
	});

	function answer(chip: string) {
		follow = true;
		onChoose(chip);
	}

	/** The chips are one group: an arrow key moves between them. */
	function arrows(event: KeyboardEvent) {
		const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
		if (!step) return;
		const chips = [
			...((event.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLElement>('.chipb') ?? [])
		];
		const at = chips.indexOf(event.currentTarget as HTMLElement);
		event.preventDefault();
		chips[(at + step + chips.length) % chips.length]?.focus();
	}

	function confirm() {
		unsent = !chat.online;
		onTap('confirm');
	}
</script>

{#snippet tag(m: Mark)}
	<span class="src {SRC[m]}">
		{#if m === 'file'}<FileText class="lc" aria-hidden="true" />
		{:else if m === 'worked'}<Sigma class="lc" aria-hidden="true" />
		{:else if m === 'looked'}<Globe class="lc" aria-hidden="true" />
		{:else if m === 'answer'}<Check class="lc" aria-hidden="true" />
		{:else if m === 'estimate'}<Pencil class="lc" aria-hidden="true" />
		{:else}<CircleQuestionMark class="lc" aria-hidden="true" />{/if}{MARK_WORDS[m].tag}
	</span>
{/snippet}

{#snippet shown(line: DraftLine)}
	{#if line.change}<BeforeAfter before={line.change.before} after={line.change.after} />{:else}{mask(line.value)}{/if}
{/snippet}

{#snippet value(line: DraftLine)}
	{#if line.mark === 'said' && !line.note}
		<span class="kvv">{@render shown(line)}</span>
	{:else}
		<span class="kvr-r">
			<span class="kvln">
				<span class="kvv">{@render shown(line)}</span>
				{#if line.mark !== 'said'}{@render tag(line.mark)}{/if}
			</span>
			{#if line.note}<span class="kvn">{mask(line.note)}</span>{/if}
		</span>
	{/if}
{/snippet}

{#snippet question()}
	{#if body.question}
		{@const q = body.question}
		{#key q.key + q.q}
			<div class="needq" role="group" aria-labelledby="{uid}-q">
				<span class="needl" id="{uid}-q" tabindex="-1">
					<CircleQuestionMark class="lc" aria-hidden="true" />{q.q}
				</span>
				{#if q.words}<span class="nq">{q.words.where} <q><Said text={q.words.text} {privacy} /></q></span>{/if}
				{#if q.chips.length > 0}
					<div class="chips" role="group" aria-label="Answers">
						{#each q.chips as chip (chip.id)}
							<button
								type="button"
								class="chipb"
								class:sel={q.chosen === chip.id}
								aria-pressed={q.chosen === chip.id}
								onclick={() => {
									answer(chip.id);
								}}
								onkeydown={arrows}
							>
								{chip.label}
							</button>
						{/each}
					</div>
				{/if}
				{#if q.hint}<span class="mp-foot">{mask(q.hint)}</span>{/if}
			</div>
		{/key}
	{/if}
{/snippet}

{#snippet fileFold()}
	{#if body.source}
		{@const src = body.source}
		<details class="cc-fold rg-fold ffold">
			<summary data-testid={TestIDs.chatFileSays}>
				<span class="ffl">
					<FileText class="lc" aria-hidden="true" /><span class="fcol">
						<span>What the file says</span><span class="ffn">{src.count}</span>
					</span>
				</span><ChevronDown class="lc" aria-hidden="true" />
			</summary>
			{#each src.lines as l (l.label)}
				<div class="fq" class:u={l.unsure}>
					<span class="fl">{l.label}</span>
					<span class="fqv"><q><Said text={l.words} {privacy} /></q><span class="pgw">{l.where}</span></span>
				</div>
			{/each}
			<div class="fq-a">
				<button
					type="button"
					class="mp-btn mp-btn-tinted mp-btn-small"
					data-testid={TestIDs.chatFileOpen}
					onclick={() => {
						onTap(filesPage(src.id, true));
					}}
				>
					<ExternalLink class="lc" aria-hidden="true" />Open the file
				</button>
				<span class="mp-foot mp-ink2">{src.name} · kept in Files</span>
			</div>
		</details>
	{/if}
{/snippet}

{#if body.state === 'reading'}
	<div class="reading" aria-hidden="true"><span class="typing"><i></i><i></i><i></i></span><span>Reading it</span></div>
{/if}
<div
	class="cc rg"
	class:rg-done={body.state === 'saved'}
	role="group"
	aria-label={body.state === 'reading' && body.source ? 'Reading your file' : body.title}
	bind:this={root}
>
	<div class="cc-h">
		<span class="ovr">
			<span class="mp-over mp-ink2">{overLine(body)}</span>
			{#if count}
				<span class="src" class:src-c={count.tone === 'ready'} class:src-n={count.tone === 'needed'}>
					{#if count.tone === 'ready'}<Check class="lc" aria-hidden="true" />{:else}<CircleQuestionMark
							class="lc"
							aria-hidden="true"
						/>{/if}{count.text}
				</span>
			{/if}
		</span>
		{#if body.state === 'reading'}
			<span class="skl skl-t"></span>
		{:else}
			<span class="mp-hl ttl">
				{#if body.state === 'saved'}<CircleCheck class="lc okk" aria-hidden="true" />{/if}{body.title}
			</span>
		{/if}
	</div>
	<div class="cc-b">
		{#if body.state === 'reading'}
			{#each [32, 40, 22, 40] as w, i (i)}
				<div class="kvr"><span class="skl" style:width="30%"></span><span class="skl" style:width="{w}%"></span></div>
			{/each}
		{/if}
		{#if askAt === -1 && body.state !== 'reading'}{@render question()}{/if}
		{#each body.lines as line, i (line.key)}
			{#if body.state === 'editing' && editable(line)}
				<button
					type="button"
					class="kvr edl"
					onclick={() => {
						onTap(`draft.line.${line.key}`);
					}}
				>
					<span class="kvl">{line.label}</span>
					<span class="kvv">
						<span class="sr-only">Change it: </span>{mask(line.value)}<span class="edp">
							<Pencil class="lc" aria-hidden="true" />
						</span>
					</span>
				</button>
			{:else}
				<div class="kvr">
					<span class="kvl">{line.label}</span>
					{@render value(line)}
				</div>
			{/if}
			{#if i === askAt}{@render question()}{/if}
		{/each}
		{#if body.state === 'asking' || body.state === 'ready'}
			<div class="legend">
				{#each legendOf(body) as m (m)}
					{#if m !== 'said'}{@render tag(m)}{/if}<span>{MARK_WORDS[m].key}</span>
				{/each}
			</div>
		{/if}
		{#if body.state === 'editing'}
			<span class="mp-foot mp-ink2 cc-hint">
				Tap a line to change it. A line the engine worked out follows the line it came from, so it has no pencil.
			</span>
		{:else if confirmable && body.hint && !failed}
			<span class="mp-foot mp-ink2 cc-hint">{mask(body.hint)}</span>
		{:else if body.state === 'saved' && body.note}
			<span class="mp-foot mp-ink2 cc-hint">{mask(body.note)}</span>
		{:else if body.state === 'expired' && body.note}
			<p class="info"><Clock class="lc" aria-hidden="true" /><span>{body.note}</span></p>
		{/if}
		{#if failed}
			<p class="err" role="alert">
				<CloudOff class="lc" aria-hidden="true" /><span>
					Not saved: MyPaisa couldn’t reach the server, so nothing was written. Your draft is kept until tomorrow.
				</span>
			</p>
		{/if}
	</div>
	{#if confirmable}
		<div class="cc-a">
			<button type="button" class="mp-btn mp-btn-primary mp-btn-small" data-confirm onclick={confirm}>
				{failed ? 'Try again' : 'Confirm'}
			</button>
			<button
				type="button"
				class="mp-btn mp-btn-tinted mp-btn-small"
				onclick={() => {
					onTap('edit');
				}}
			>
				Edit
			</button>
			<button
				type="button"
				class="mp-btn mp-btn-plain"
				onclick={() => {
					onTap('cancel');
				}}
			>
				Cancel
			</button>
		</div>
		{@render fileFold()}
		<details class="cc-fold rg-fold">
			<summary>Details and technical<ChevronDown class="lc" aria-hidden="true" /></summary>
			<div class="tech">
				{#each body.tech as row (row.label)}
					<!-- MA-372: the member's quoted words and the parsed values hide their figures with the rest -->
					<div class="kvr">
						<span class="kvl"><Said text={row.label} {privacy} /></span>
						<span class="kvr-r">
							<code><Said text={row.value} {privacy} /></code>
							{#if row.note}<span class="kvn">{row.note}</span>{/if}
						</span>
					</div>
				{/each}
			</div>
		</details>
	{:else if body.state === 'asking'}
		<div class="cc-a">
			<button
				type="button"
				class="mp-btn mp-btn-plain"
				onclick={() => {
					onTap('cancel');
				}}
			>
				Cancel
			</button>
			<span class="mp-foot mp-ink2">{footLine(body)}</span>
		</div>
		{@render fileFold()}
	{:else if body.state === 'editing'}
		<div class="cc-a">
			<button
				type="button"
				class="mp-btn mp-btn-tinted mp-btn-small"
				onclick={() => {
					onTap('draft.done');
				}}
			>
				Done
			</button>
			<button
				type="button"
				class="mp-btn mp-btn-plain"
				onclick={() => {
					onTap('cancel');
				}}
			>
				Cancel
			</button>
		</div>
	{:else if body.state === 'expired'}
		<div class="cc-a">
			<button
				type="button"
				class="mp-btn mp-btn-tinted mp-btn-small"
				onclick={() => {
					onTap('draft.again');
				}}
			>
				Start again
			</button>
		</div>
		<div class="cc-f"><span>Expired · nothing was saved</span><span>{body.day}, {time}</span></div>
	{:else if body.state === 'saved'}
		{#if body.source}
			{@const src = body.source}
			<!-- MA-37 (c2): Source opens the file sent, in Files -->
			<div class="cc-a">
				<button
					type="button"
					class="mp-btn mp-btn-tinted mp-btn-small"
					data-testid={TestIDs.chatFileOpen}
					onclick={() => {
						onTap(filesPage(src.id, true));
					}}
				>
					<FileText class="lc" aria-hidden="true" />Source
				</button>
				<span class="mp-foot mp-ink2 src-foot">opens the file you sent</span>
			</div>
		{:else if body.link}
			{@const link = body.link}
			<!-- MA-80 a1: the saved Confirm card's foot row, the same on the draft card once it is saved -->
			<button
				type="button"
				class="gf-link"
				data-testid={TestIDs.chatCardLink}
				onclick={() => {
					onTap(`go.${link.page}`);
				}}
			>
				{link.label}<ChevronRight class="lc" aria-hidden="true" />
			</button>
		{/if}
		<div class="cc-f">
			<span class="flex items-center gap-2"><History class="lc" aria-hidden="true" />Saved · in the audit log</span>
			<span>{time}</span>
		</div>
	{:else if body.state === 'cancelled'}
		<div class="cc-f"><span>Cancelled · nothing was saved</span><span>{time}</span></div>
	{/if}
</div>
