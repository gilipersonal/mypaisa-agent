<script lang="ts">
	// The head of an asset's page (MA-489, 1a): what it is and whose, its value with its pencil and the file it came from,
	// its two tags, then whatever else it is, and Update. A member who is not an admin reads who can change it instead.
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import Lock from '@lucide/svelte/icons/lock';
	import SquarePen from '@lucide/svelte/icons/square-pen';
	import EditFigure from '#lib/components/correct/EditFigure.svelte';
	import { moved } from '#lib/components/loading/moved.ts';
	import { useShell } from '#lib/components/shell/actions.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { RecordSheet } from '#lib/wealth/records.ts';
	import Money from '../Money.svelte';
	import RecChip from '../RecChip.svelte';
	import SourceMark from '../SourceMark.svelte';
	import TagChip from '../tags/TagChip.svelte';
	import XirrChip from '../XirrChip.svelte';
	import { headChips, xirrOf } from './page.ts';

	let {
		sheet,
		uid,
		back,
		editing,
		onEdit,
		value,
		keeps
	}: {
		sheet: RecordSheet;
		uid: string;
		back: { href: '/assets' | '/debts'; label: string };
		editing: string | undefined;
		onEdit: (field: string) => void;
		/** The value, counted up once as the page arrives. */
		value: Snippet;
		/** What the value keeps once it is corrected. */
		keeps: Snippet;
	} = $props();

	const shell = useShell();
	const chips = $derived(headChips(sheet));
	const xirr = $derived(xirrOf(sheet));
</script>

<header class="pg-head">
	<a class="pg-back" href={resolve(back.href)}><ChevronLeft class="lc" aria-hidden="true" />{back.label}</a>
	<div class="pg-name">
		<span class="mp-over mp-ink2">{sheet.over}</span>
		<h2 id="{uid}-t" class="mp-t2 pg-ttl">{sheet.title}</h2>
	</div>
	<div class="pg-val">
		<span class="mp-num-l">
			{#if sheet.valueEdit}
				{@const field = sheet.valueEdit.field}
				<EditFigure
					id="{uid}-e-{field}"
					label="Correct the value of {sheet.title}"
					open={editing === field}
					big
					onclick={() => {
						onEdit(field);
					}}
				>
					<span use:moved={sheet.value.amount}>{@render value()}</span>
				</EditFigure>
			{:else}
				<span use:moved={sheet.value.amount}>{@render value()}</span>
			{/if}
		</span>
		{#if sheet.valueSource}<SourceMark source={sheet.valueSource} day="The amount" />{/if}
		{#if sheet.alt !== undefined || sheet.valueNote !== undefined}
			<span class="mp-sub mp-ink2 pg-alt">
				{#if sheet.alt}<Money
						fig={sheet.alt}
					/>{/if}{#if sheet.alt && sheet.valueNote}&nbsp;·&nbsp;{/if}{sheet.valueNote ?? ''}
			</span>
		{/if}
	</div>
	<div class="pg-keep">{@render keeps()}</div>
	{#if sheet.tags !== undefined || chips.length > 0 || xirr !== undefined}
		<div class="pg-chips">
			{#if sheet.tags}
				<TagChip tags={sheet.tags} which="nature" />
				<TagChip tags={sheet.tags} which="liquidity" />
			{/if}
			{#each chips as chip (chip.text)}<RecChip {chip} />{/each}
			{#if xirr}<XirrChip chip={xirr} />{/if}
		</div>
	{/if}
	{#if sheet.lock}
		<p class="cx-lockn mp-foot pp" data-testid={TestIDs.correctLock}>
			<Lock class="lc lc-s" aria-hidden="true" /><span>{sheet.lock}</span>
		</p>
	{/if}
	{#if sheet.admin}
		<button
			type="button"
			class="mp-btn mp-btn-tinted pg-upd"
			onclick={() => {
				shell.openChat(sheet.update);
			}}
		>
			<SquarePen class="lc lc-s" aria-hidden="true" />Update<span class="sr-only"> {sheet.title}</span>
		</button>
	{/if}
</header>
