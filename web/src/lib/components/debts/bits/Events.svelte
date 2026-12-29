<script lang="ts">
	// What has happened on a debt and what comes next (MA-496): the first few rows, the rest in the app's own list over the
	// page, and every payment in its own (MA-464), with its years to jump to and its files. The row the walker stands at is
	// marked.
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import { headed } from '#lib/components/lists/paging.ts';
	import History from '#lib/components/records/History.svelte';
	import Money from '#lib/components/records/Money.svelte';
	import RecIcon from '#lib/components/records/RecIcon.svelte';
	import Words from '#lib/components/records/Words.svelte';
	import type { DatedRow, History as Past } from '#lib/wealth/records.ts';

	let {
		title,
		aside,
		rows,
		history,
		foot,
		uid,
		ring = []
	}: {
		title: string;
		aside: string;
		rows: readonly DatedRow[];
		history?: Past | undefined;
		foot?: string | undefined;
		uid: string;
		ring?: readonly string[];
	} = $props();

	/** Five or fewer stay whole (MA-465); and what the walker stands at is always one of those seen. */
	const seen = $derived.by(() => {
		if (rows.length <= 5) return rows;
		const first = rows.slice(0, 3);
		const at = rows.find((r) => ring.includes(r.id));
		return !at || first.includes(at) ? first : [...first.slice(0, -1), at];
	});
</script>

{#snippet list(some: readonly DatedRow[])}
	<ul class="dl-evs">
		{#each some as r (r.id)}
			<li class="dl-ev" class:on={ring.includes(r.id)} data-ev={r.id}>
				<span class="mp-icontile tl"><RecIcon name={r.icon} small /></span>
				<div class="dl-ev-t">
					<span class="dl-ev-n">{r.title}</span>
					{#if r.note}<span class="dl-lab"><Words text={r.note} /></span>{/if}
				</div>
				<div class="dl-ev-v">
					{#if r.chip}<span class="tinychip {r.chip.tone}">{r.chip.text}</span>{/if}
					<b>
						{#if r.fig}<Money fig={r.fig} />{:else}{r.text ?? ''}{/if}
					</b>
					{#if r.sub}<span class="dl-lab"><Money fig={r.sub} /></span>{:else if r.subText}
						<span class="dl-lab">{r.subText}</span>{/if}
				</div>
			</li>
		{/each}
	</ul>
{/snippet}

<section class="dl-events" aria-labelledby="{uid}-ev">
	<header class="dl-h">
		<h3 id="{uid}-ev">{title}</h3>
		{#if history}<History {history} uid="{uid}-hy" />{:else}<span class="dl-lab">{aside}</span>{/if}
	</header>
	{@render list(seen)}
	{#if seen.length < rows.length}
		<ShowAll {title} noun="events" groups={headed(rows, (r) => r.under)} rows={list} />
	{/if}
	{#if foot}<p class="dl-note"><RecIcon name="calendar-clock" small /><span>{foot}</span></p>{/if}
</section>
