<script lang="ts">
	// The delete card (MA-309; board Web v4 · Delete and restore, g1, gclose and gs, picked Tue 1 Dec 2026): a delete, a
	// restore or a close drafted in the chat, editing in place. A debt asks first, paid off or added by mistake, with
	// nothing drafted. Then what goes with the record, every figure that moves as before → after, what is kept, and a line
	// for a change of mind. A delete's Confirm is the one red button, with the bin, and asks for the second check; a
	// restore's is coral and asks for it too; a close's is coral with Edit and needs none. After Confirm the card says
	// Deleted · not erased with Restore, Restored, or Closed · paid off with Undo. A member who is not an admin is refused
	// before anything is drawn. Hide amounts masks every amount, with Show amounts on this card.
	import { page } from '$app/state';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import History from '@lucide/svelte/icons/history';
	import Info from '@lucide/svelte/icons/info';
	import PauseCircle from '@lucide/svelte/icons/circle-pause';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Trash from '@lucide/svelte/icons/trash-2';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import { isRed, needsCheck, type DeleteCard } from '#lib/cards/delete.ts';
	import { SECOND_CHECK_MS, stepCheck, type CheckEvent, type CheckState } from '#lib/cards/kind-approval.ts';
	import { timeOf } from '#lib/chat/days.ts';
	import type { CardAction } from '#lib/chat/transport.ts';
	import { maskAmounts } from '#lib/privacy/mask.ts';
	import { secondCheckFails } from '#lib/stub/register.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import '#lib/styles/register.css';
	import '#lib/styles/delete.css';
	import SecondCheckDialog from './SecondCheckDialog.svelte';

	let {
		card,
		privacy = false,
		onTap
	}: { card: DeleteCard; privacy?: boolean; onTap: (action: CardAction) => void } = $props();

	const body = $derived(card.body);
	let shown = $state(false);
	const hidden = $derived(privacy && !shown);
	const m = (text: string) => maskAmounts(text, hidden);
	const at = $derived(body.at ? timeOf(new Date(body.at)) : '');
	const red = $derived(isRed(body));
	const verb = $derived({ delete: 'delete', restore: 'restore', close: 'close' }[body.mode]);
	const thing = $derived(body.check?.thing ?? body.title);
	const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

	/** The second check, on this door only: whether its dialog is up, and where it stands. */
	let checking = $state(false);
	let check = $state<CheckState>({ step: 'ask', tries: 0 });
	let spend: ReturnType<typeof setTimeout> | undefined;

	function bind() {
		clearTimeout(spend);
		spend = setTimeout(() => {
			step('timeout');
		}, SECOND_CHECK_MS);
	}

	function confirm() {
		if (!needsCheck(body)) {
			onTap('confirm');
			return;
		}
		check = { step: 'ask', tries: 0 };
		checking = true;
		bind();
	}

	function step(event: CheckEvent) {
		check = stepCheck(check, event, secondCheckFails(page.url.search));
		if (event === 'again') bind();
		if (check.step === 'passed' && check.way) onTap(`delete.check.${check.way}`);
		if (check.step === 'passed' || check.step === 'closed') {
			clearTimeout(spend);
			checking = false;
		}
	}

	$effect(() => () => {
		clearTimeout(spend);
	});

	const done = $derived(verb === 'close' ? 'closed' : `${verb}d`);
	const words = $derived({
		ask: {
			text:
				body.mode === 'restore'
					? 'Restoring brings a record back into every view and total, so MyPaisa asks you to sign in again. The check is bound to this one restore and lasts five minutes.'
					: 'Deleting takes a record out of every view and total, so MyPaisa asks you to sign in again. The check is bound to this one delete and lasts five minutes.',
			foot: `Nothing is ${done} until the check passes. A member who signs in with Google sees Google here.`
		},
		failed: {
			alert: `The passkey check didn’t pass, so nothing was ${done}.`,
			text: `Try it again, or sign in with Apple instead. ${upper(thing)} ${body.mode === 'restore' ? 'stays deleted' : 'stays on every page'}.`,
			foot: `The server checks the answer against this one ${verb}; a check for anything else is refused.`
		},
		timedout: {
			alert: `Five minutes passed, so nothing was ${done}.`,
			text: `Start it again to ${verb}; the card waits, still not done.`,
			foot: `A new check is bound to this ${verb} for another five minutes.`
		}
	});
	const rows = $derived([
		{ label: 'Change', value: body.check?.change ?? body.title },
		...(body.check?.goes ? [{ label: 'Goes with it', value: m(body.check.goes) }] : []),
		{ label: 'Asked by', value: body.check?.asked ?? '' }
	]);
</script>

<div class="cc rg dl" role="group" aria-label="{body.title}, {body.over}" data-testid={TestIDs.chatDelete}>
	<div class="cc-h">
		<span class="ovr">
			<span class="mp-over mp-ink2">{body.over}</span>
			{#if body.tag && (body.state === 'open' || body.state === 'working' || body.state === 'failed')}
				<span class="src src-n">
					{#if body.tag === 'restore'}<RotateCcw class="lc" aria-hidden="true" />{:else}<Trash
							class="lc"
							aria-hidden="true"
						/>{/if}{body.tag}
				</span>
			{/if}
		</span>
		<span class="mp-hl ttl">
			{#if body.state === 'done' && body.mode !== 'delete'}<CircleCheck class="lc" aria-hidden="true" />{/if}{m(
				body.title
			)}
		</span>
		{#if body.sub}<span class="mp-foot mp-ink2">{m(body.sub)}</span>{/if}
	</div>

	{#if body.state === 'asking' || body.state === 'refused'}
		<div class="cc-b">
			{#if body.lead}<p class="mp-foot mp-ink2 pp dl-keep">{m(body.lead)}</p>{/if}
			{#if body.info}<p class="info"><Info class="lc" aria-hidden="true" /><span>{body.info}</span></p>{/if}
		</div>
		<div class="cc-a">
			{#if body.state === 'asking'}
				<button
					type="button"
					class="mp-btn mp-btn-tinted mp-btn-small"
					onclick={() => {
						onTap('delete.paid');
					}}
				>
					Paid off: close it
				</button>
				<button
					type="button"
					class="mp-btn mp-btn-tinted mp-btn-small"
					onclick={() => {
						onTap('delete.mistake');
					}}
				>
					Added by mistake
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
			{:else if body.refusal}
				<button
					type="button"
					class="mp-btn mp-btn-primary mp-btn-small"
					onclick={() => {
						onTap('ask.tell');
					}}
				>
					Tell {body.refusal.admin}
				</button>
				{#if body.refusal.show}
					{@const show = body.refusal.show}
					<button
						type="button"
						class="mp-btn mp-btn-tinted mp-btn-small"
						onclick={() => {
							onTap(`go.${show.page}`);
						}}
					>
						{show.label}
					</button>
				{/if}
			{/if}
		</div>
	{:else if body.state === 'working'}
		<div class="cc-b">
			<div class="dl-work" aria-live="polite">
				<span class="mp-foot mp-ink2">{body.lead}</span>
				<span class="dl-skl" style:width="70%" aria-hidden="true"></span>
				<span class="dl-skl" style:width="55%" aria-hidden="true"></span>
			</div>
		</div>
	{:else if body.state === 'failed'}
		<div class="cc-b">
			<p class="info" role="alert">
				<TriangleAlert class="lc dl-bad" aria-hidden="true" /><span>{body.lead}</span>
			</p>
		</div>
		<div class="cc-a">
			<button
				type="button"
				class="mp-btn mp-btn-tinted mp-btn-small"
				onclick={() => {
					onTap('delete.again');
				}}
			>
				<RotateCcw class="lc" aria-hidden="true" />Try again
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
	{:else if body.state === 'open'}
		<div class="cc-b">
			{#if body.goes.length > 0}
				<div class="dl-sec">{body.goesTitle ?? 'What goes'}</div>
				{#each body.goes as line (line.label)}
					<div class="kvr dl-kv">
						<span class="kvl">{line.label}</span><span class="kvr-r"><span class="kvv">{m(line.value)}</span></span>
					</div>
				{/each}
			{/if}
			{#if body.depends}
				<p class="dl-dep"><PauseCircle class="lc" aria-hidden="true" /><span>{m(body.depends)}</span></p>
			{/if}
			{#if body.stays}<p class="mp-foot mp-ink2 pp dl-keep">{body.stays}</p>{/if}
			{#if body.moves.length > 0}
				<div class="dl-sec">What moves</div>
				{#each body.moves as move (move.label)}
					<div class="kvr dl-kv">
						<span class="kvl">{move.label}</span>
						<span class="kvr-r">
							<span class="kvv">
								<span class="dl-ba">
									{#if move.before}
										<span class="dl-b">{m(move.before)}</span><ArrowRight class="lc dl-ar" aria-hidden="true" /><span
											class="sr-only"
										>
											becomes
										</span>
									{/if}<b>{m(move.after)}</b>
								</span>
							</span>
							{#if move.sub}<span class="mp-foot mp-ink2 dl-sub">{m(move.sub)}</span>{/if}
						</span>
					</div>
				{/each}
			{/if}
			{#if body.kept}
				<div class="dl-sec">Kept</div>
				<p class="mp-foot mp-ink2 pp dl-keep">{m(body.kept)}</p>
			{/if}
			{#if body.info}<p class="info"><Info class="lc" aria-hidden="true" /><span>{body.info}</span></p>{/if}
		</div>
		<div class="cc-a">
			<button
				type="button"
				class="mp-btn mp-btn-small {red ? 'dl-alert' : 'mp-btn-primary'}"
				data-testid={TestIDs.chatDeleteConfirm}
				aria-describedby="{card.id}-asks"
				onclick={confirm}
			>
				{#if red}<Trash class="lc" aria-hidden="true" />{/if}Confirm
			</button>
			{#if body.mode === 'close'}
				<button
					type="button"
					class="mp-btn mp-btn-tinted mp-btn-small"
					onclick={() => {
						onTap('edit');
					}}
				>
					Edit
				</button>
			{/if}
			{#if body.pause}
				<button
					type="button"
					class="mp-btn mp-btn-tinted mp-btn-small"
					onclick={() => {
						onTap('delete.pause');
					}}
				>
					Pause it instead
				</button>
			{/if}
			<button
				type="button"
				class="mp-btn mp-btn-plain"
				onclick={() => {
					onTap('cancel');
				}}
			>
				Cancel
			</button>
			{#if privacy}
				<button
					type="button"
					class="mp-btn mp-btn-plain"
					aria-pressed={shown}
					onclick={() => {
						shown = !shown;
					}}
				>
					{#if shown}<EyeOff class="lc" aria-hidden="true" />Hide amounts{:else}<Eye
							class="lc"
							aria-hidden="true"
						/>Show amounts{/if}
				</button>
			{/if}
		</div>
		{#if body.asks}
			<div class="dl-asksrow"><span class="mp-foot mp-ink2" id="{card.id}-asks">{body.asks}</span></div>
		{/if}
		{#if body.tech.length > 0}
			<details class="cc-fold rg-fold">
				<summary>Technical<ChevronDown class="lc" aria-hidden="true" /></summary>
				<div class="tech">
					{#each body.tech as row (row.label)}
						<div class="kvr"><span class="kvl">{row.label}</span><code>{row.value}</code></div>
					{/each}
				</div>
			</details>
		{/if}
	{:else if body.state === 'done' && body.done}
		{#if body.done.rows.length > 0 || body.done.note}
			<div class="cc-b">
				{#each body.done.rows as row (row.label)}
					<div class="kvr dl-kv"><span class="kvl">{row.label}</span><span class="kvv">{m(row.value)}</span></div>
				{/each}
				{#if body.done.note}<p class="mp-foot mp-ink2 pp dl-keep">{m(body.done.note)}</p>{/if}
			</div>
		{/if}
		{#if body.done.restore}
			<div class="cc-a">
				<button
					type="button"
					class="mp-btn mp-btn-tinted mp-btn-small"
					data-testid={TestIDs.chatDeleteRestore}
					onclick={() => {
						onTap('delete.restore');
					}}
				>
					<RotateCcw class="lc" aria-hidden="true" />Restore
				</button>
				<span class="mp-foot mp-ink2">{body.done.restore}</span>
			</div>
		{:else if body.done.undo}
			<div class="cc-a">
				<button
					type="button"
					class="mp-btn mp-btn-tinted mp-btn-small"
					data-testid={TestIDs.chatDeleteUndo}
					onclick={() => {
						onTap('delete.undo');
					}}
				>
					<Undo2 class="lc" aria-hidden="true" />Undo
				</button>
				<span class="mp-foot mp-ink2">{body.done.undo}</span>
			</div>
		{/if}
		<div class="cc-f">
			<span class="flex items-center gap-2"><History class="lc" aria-hidden="true" />{body.done.foot}</span>
			<span>{at}</span>
		</div>
	{:else if body.state === 'undone'}
		<div class="cc-f">
			<span class="flex items-center gap-2"><Undo2 class="lc" aria-hidden="true" />Undone · it counts again</span>
			<span>{at}</span>
		</div>
	{:else}
		<div class="cc-f">
			<span>{body.done?.foot ?? `Cancelled · nothing was ${done}`}</span><span>{at}</span>
		</div>
	{/if}
</div>

{#if needsCheck(body)}
	<SecondCheckDialog bind:open={checking} {check} onStep={step} {words} {rows} />
{/if}
