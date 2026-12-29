<script lang="ts">
	// Needs a look (MA-381), beside the islands (MA-497): a record's line goes near to it on the picture, a kind's to its
	// island. Five or fewer whole, else three and all of them over the page (MA-465).
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import { keptCount } from '#lib/components/lists/paging.ts';
	import type { LookRow } from '#lib/wealth/records.ts';
	import RecIcon from '../RecIcon.svelte';
	import Words from '../Words.svelte';

	let { rows, onlook }: { rows: readonly LookRow[]; onlook: (to: LookRow['to']) => void } = $props();
	const kept = $derived(keptCount(rows.length));
	let open = $state(false);
</script>

{#snippet lines(some: readonly LookRow[])}
	{#each some as r (r.id)}
		<button
			type="button"
			class="l5-att asl-look"
			onclick={() => {
				open = false;
				onlook(r.to);
			}}
		>
			<span class="mp-icontile mp-pause"><RecIcon name={r.icon} /></span>
			<span class="rt">
				<span class="mp-sub mp-w6">{r.title}</span>
				<span class="mp-foot mp-ink2"><Words text={r.note} /></span>
			</span>
			<ChevronRight class="lc chv2" aria-hidden="true" />
		</button>
	{/each}
{/snippet}

{@render lines(rows.slice(0, kept))}
{#if rows.length > kept}
	<div class="l5-more">
		<ShowAll title="Needs a look" noun="things" groups={[{ id: 'all', rows }]} rows={lines} bind:open />
	</div>
{/if}
