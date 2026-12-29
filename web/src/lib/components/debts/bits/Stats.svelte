<script lang="ts">
	// A debt's figures (MA-496), each with its name, its note and, where an admin may correct it, a pencil: a strip in the
	// debt's own colour across the page, or cells in a card. The one the walker stands at is ringed.
	import type { Snippet } from 'svelte';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Money from '#lib/components/records/Money.svelte';
	import SourceMark from '#lib/components/records/SourceMark.svelte';
	import Words from '#lib/components/records/Words.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Stat } from '#lib/wealth/records.ts';

	let {
		stats,
		uid,
		ring = [],
		cells = false,
		more,
		onedit
	}: {
		stats: readonly Stat[];
		uid: string;
		/** Ids of what is being stood at. */
		ring?: readonly string[];
		cells?: boolean;
		/** Cells of a picture's own, after these. */
		more?: Snippet | undefined;
		onedit: (field: string, from: HTMLElement) => void;
	} = $props();
</script>

<div class="dl-sts" class:cells style:--n={stats.length}>
	{#each stats as s (s.id)}
		<div class="dl-st" class:on={ring.includes(s.id)} class:ed={s.edit} data-stat={s.id}>
			<span class="dl-lab">{s.label}</span>
			<b>
				{#if s.fig}<Money fig={s.fig} />{:else}{s.text}{/if}
				{#if s.source}<SourceMark source={s.source} day={s.label} small />{/if}
			</b>
			{#if s.note}<span class="dl-lab"><Words text={s.note} /></span>{/if}
			{#if s.edit}
				{@const { field } = s.edit}
				<button
					id="{uid}-e-{field}"
					type="button"
					class="dl-pen"
					aria-label="Correct {s.label}"
					aria-haspopup="dialog"
					data-testid={TestIDs.correctFigure}
					onclick={(e) => {
						onedit(field, e.currentTarget);
					}}
				>
					<Pencil class="lc" aria-hidden="true" />
				</button>
			{/if}
		</div>
	{/each}
	{@render more?.()}
</div>
