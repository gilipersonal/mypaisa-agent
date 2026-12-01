<script lang="ts">
	// Dated rows (MA-217, MA-214): a record's events, what matures next, the payments coming up. Each names its day and
	// what happened or will, with its amount, or words in its place ("open", "to come").
	import type { DatedRow } from '#lib/wealth/records.ts';
	import Money from './Money.svelte';
	import RecIcon from './RecIcon.svelte';
	import Words from './Words.svelte';

	let { rows }: { rows: readonly DatedRow[] } = $props();
</script>

<ul class="m-0 flex list-none flex-col p-0">
	{#each rows as r (r.id)}
		<li class="li4">
			<span class="mp-icontile tl"><RecIcon name={r.icon} small /></span>
			<div class="rt">
				<span class="mp-sub">{r.title}</span>
				<span class="mp-foot mp-ink2"><Words text={r.note} /></span>
			</div>
			<div class="rv">
				{#if r.chip}<span class="tinychip {r.chip.tone}">{r.chip.text}</span>{/if}
				{#if r.fig}<span class="mp-sub mp-w6 nowrap"><Money fig={r.fig} /></span>{/if}
				{#if r.text}<span class="mp-sub mp-w6">{r.text}</span>{/if}
				{#if r.sub}<span class="mp-foot mp-ink2 nowrap"><Money fig={r.sub} /></span>{/if}
				{#if r.subText}<span class="mp-foot mp-ink2">{r.subText}</span>{/if}
			</div>
		</li>
	{/each}
</ul>
