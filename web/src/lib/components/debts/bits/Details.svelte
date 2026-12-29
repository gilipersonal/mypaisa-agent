<script lang="ts">
	// A debt's key details (MA-452, in MA-496's page): a line for each one on record, corrected over the page or opening the
	// file it was read from; those that are not on record are one line that says how many, and opens them.
	import Check from '@lucide/svelte/icons/check';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Copy from '@lucide/svelte/icons/copy';
	import Pencil from '@lucide/svelte/icons/pencil';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import {
		copies,
		copyLabel,
		hiddenRow,
		opensFrom,
		pencilOf,
		type CopyState
	} from '#lib/components/records/key-details.svelte.ts';
	import Money from '#lib/components/records/Money.svelte';
	import SourceMark from '#lib/components/records/SourceMark.svelte';
	import { MASK } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { KeyDetail } from '#lib/wealth/records.ts';

	let {
		rows,
		title,
		uid,
		copy,
		claimed = [],
		onedit,
		onOpenFile,
		onmissing
	}: {
		rows: readonly KeyDetail[];
		title: string;
		uid: string;
		copy: CopyState;
		/** Fields whose pencil stands elsewhere on the page, under the id the focus goes back to. */
		claimed?: readonly string[];
		onedit: (field: string, from: HTMLElement) => void;
		onOpenFile: (documentId: string, row: KeyDetail, trigger: HTMLElement) => void;
		/** Those not on record were asked for. */
		onmissing: (from: HTMLElement) => void;
	} = $props();

	const privacy = usePrivacy();
	const on = $derived(rows.filter((r) => r.blank !== true));
	const off = $derived(rows.length - on.length);
</script>

{#each on as r (r.id)}
	{@const edit = pencilOf(r, privacy.on)}
	<div class="dl-d" data-detail={r.id} data-testid={TestIDs.keyDetails}>
		<span class="dl-lab">{r.label}</span>
		<b>
			{#if hiddenRow(r, privacy.on)}<span role="img" aria-label="hidden">{MASK}</span>{:else if r.fig}<Money
					fig={r.fig}
				/>{:else}{r.value}{/if}
			{#if r.source}<SourceMark source={r.source} day={r.label} small />{/if}
		</b>
		{#if r.note}<span class="dl-lab">{r.note}</span>{/if}
		<span class="dl-d-a">
			{#if copies(r, privacy.on)}
				<button
					type="button"
					class="dl-pen"
					aria-label={copyLabel(copy.phase, r.label)}
					data-testid={TestIDs.keyDetailCopy}
					onclick={() => void copy.copy(r.value)}
				>
					{#if copy.phase === 'copied'}<Check class="lc" aria-hidden="true" />{:else}<Copy
							class="lc"
							aria-hidden="true"
						/>{/if}
				</button>
			{/if}
			{#if edit}
				<button
					id={claimed.includes(edit.field) ? undefined : `${uid}-e-${edit.field}`}
					type="button"
					class="dl-pen"
					aria-label="Correct {r.label}"
					aria-haspopup="dialog"
					data-testid={TestIDs.keyDetailEdit}
					onclick={(e) => {
						onedit(edit.field, e.currentTarget);
					}}
				>
					<Pencil class="lc" aria-hidden="true" />
				</button>
			{:else if opensFrom(r)}
				{@const id = r.documentId}
				<button
					type="button"
					class="dl-pen"
					aria-label="Open {r.value}"
					aria-haspopup="dialog"
					data-testid={TestIDs.keyDetailReadFrom}
					onclick={(e) => {
						onOpenFile(id, r, e.currentTarget);
					}}
				>
					<ChevronRight class="lc" aria-hidden="true" />
				</button>
			{/if}
		</span>
	</div>
{/each}
{#if off > 0}
	<button
		type="button"
		class="dl-d go"
		aria-haspopup="dialog"
		data-testid={TestIDs.debtDetails}
		onclick={(e) => {
			onmissing(e.currentTarget);
		}}
	>
		<span class="dl-lab">{on.length > 0 ? 'Other details' : title}</span>
		<b>{off} not on record</b>
		<span class="dl-d-a"><ChevronRight class="lc" aria-hidden="true" /></span>
	</button>
{/if}
<span class="sr-only" aria-live="polite">{copy.said}</span>
