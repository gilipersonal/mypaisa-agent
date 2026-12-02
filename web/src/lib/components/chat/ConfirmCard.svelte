<script lang="ts">
	// The Confirm card (board 2b): exactly what will be written, then Confirm, Edit or Cancel. Confirm is the one filled
	// content button; Edit reopens the question it changes; Cancel leaves nothing saved. Once saved, the card edits in
	// place to "Saved · in the audit log" with the time. A guided flow's Confirm (MA-39, Web v4 · Guided flows 1a) adds
	// the Technical fold, Open at the foot of the saved card (MA-80), Show amounts with privacy on (1b·4b), the place it
	// holds while the engine works it out, dimmed while an answer changes, and closed after a day with Start again.
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import History from '@lucide/svelte/icons/history';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import type { ConfirmCard } from '#lib/cards/kinds.ts';
	import { timeOf } from '#lib/chat/days.ts';
	import type { CardAction } from '#lib/chat/transport.ts';
	import { maskAmounts } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import '#lib/styles/flows.css';

	let {
		card,
		privacy = false,
		onTap
	}: { card: ConfirmCard; privacy?: boolean; onTap: (action: CardAction) => void } = $props();
	const body = $derived(card.body);
	const savedAt = $derived(body.saved_at ? timeOf(new Date(body.saved_at)) : '');
	let shown = $state(false);
	let techOpen = $state<boolean | undefined>(undefined);
	const tech = $derived(techOpen ?? body.tech?.open ?? false);
	/** Privacy on, not shown: the card's own words without amounts, when it has them (1b·4b), else every amount masked. */
	const hidden = $derived(privacy && !shown);
	const variant = $derived(hidden && body.masked ? body.masked : undefined);
	const title = $derived(variant?.title ?? maskAmounts(body.title, hidden));
	const rows = $derived(variant?.rows ?? body.rows);
	const hint = $derived(variant ? variant.hint : body.hint);
	const skeleton = [
		[64, 180],
		[52, 90],
		[40, 120],
		[48, 210]
	];
</script>

<div
	class="cc"
	class:gf-shut={body.state === 'closed'}
	class:gf-dimmed={body.dimmed}
	aria-label={body.state === 'closed' ? `${title}, closed` : title}
	role="group"
>
	<div class="cc-h">
		{#if body.guided}
			<div class="gf-top">
				<span class="mp-over mp-ink2">
					{#if body.state === 'saved'}<CircleCheck class="lc" aria-hidden="true" />{/if}{body.over}
				</span>
			</div>
			{#if body.state === 'working'}
				<span class="gf-skl gf-skl-t" aria-hidden="true"></span>
			{:else}
				<span class="mp-hl">{title}</span>
			{/if}
			{#if body.state === 'closed' && body.closed}<p class="gf-qtext">{body.closed.text}</p>{/if}
		{:else}
			<span class="mp-over mp-ink2">{body.over}</span>
			<span class="flex items-center gap-2">
				{#if body.state === 'saved'}<CircleCheck class="lc okk" aria-hidden="true" />{/if}
				<span class="mp-hl">{body.title}</span>
			</span>
		{/if}
	</div>
	{#if body.state === 'working'}
		<div class="cc-b" aria-hidden="true">
			{#each skeleton as [a, b], i (i)}
				<div class="kvr">
					<span class="gf-skl" style:width="{a}px"></span><span class="gf-skl" style:width="{b}px"></span>
				</div>
			{/each}
		</div>
	{:else if rows.length > 0 || (body.state === 'open' && hint)}
		<div class="cc-b">
			{#each rows as row (row.label)}
				<div class="kvr">
					<span>{row.label}</span><span class:up={row.tone === 'up'}>{maskAmounts(row.value, hidden && !variant)}</span>
				</div>
			{/each}
			{#if body.state === 'open' && hint}<span class="mp-foot mp-ink2 cc-hint">{hint}</span>{/if}
		</div>
	{/if}
	{#if body.state === 'open'}
		<div class="cc-a">
			<button
				type="button"
				class="mp-btn mp-btn-primary mp-btn-small"
				onclick={() => {
					onTap('confirm');
				}}
			>
				Confirm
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
			{#if body.guided && privacy}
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
		{#if body.tech}
			<button
				type="button"
				class="gf-techb"
				aria-expanded={tech}
				onclick={() => {
					techOpen = !tech;
				}}
			>
				Technical{#if tech}<ChevronUp class="lc" aria-hidden="true" />{:else}<ChevronDown
						class="lc"
						aria-hidden="true"
					/>{/if}
			</button>
			{#if tech}
				<div class="gf-tech">
					{#each body.tech.rows as row (row.label)}
						<div class="kvr"><span>{row.label}</span><span>{maskAmounts(row.value, hidden)}</span></div>
					{/each}
				</div>
			{/if}
		{/if}
	{:else if body.state === 'working'}
		<div class="cc-f">
			<span class="flex items-center gap-2">
				<span class="typing" aria-hidden="true"><i></i><i></i><i></i></span>Working it out with the engine…
			</span>
		</div>
	{:else if body.state === 'saved'}
		{#if body.link}
			<button
				type="button"
				class="gf-link"
				data-testid={TestIDs.chatCardLink}
				onclick={() => {
					onTap(`go.${body.link?.page ?? ''}`);
				}}
			>
				{body.link.label}<ChevronRight class="lc" aria-hidden="true" />
			</button>
		{/if}
		<div class="cc-f">
			<span class="flex items-center gap-2"><History class="lc" aria-hidden="true" />Saved · in the audit log</span>
			<span>{savedAt}</span>
		</div>
	{:else if body.state === 'closed'}
		<div class="cc-a">
			<button
				type="button"
				class="mp-btn mp-btn-tinted mp-btn-small"
				onclick={() => {
					onTap('flow.again');
				}}
			>
				<RotateCcw class="lc" aria-hidden="true" />Start again
			</button>
		</div>
		<div class="cc-f"><span>{body.closed?.foot ?? 'Closed · nothing was saved'}</span></div>
	{:else}
		<div class="cc-f"><span>Cancelled · nothing was saved</span></div>
	{/if}
</div>
