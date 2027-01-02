<script lang="ts">
	// What has happened on a debt and what comes next (MA-496): the first few rows, the rest in the app's own list over the
	// page, and every payment in its own (MA-464), with its years to jump to and its files. A row whose day is on the
	// island's dial is a press that turns it there (MA-505), and the one it is at is marked.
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
		ring = [],
		goto
	}: {
		title: string;
		aside: string;
		rows: readonly DatedRow[];
		history?: Past | undefined;
		foot?: string | undefined;
		uid: string;
		ring?: readonly string[];
		/** What a press on a row does; none for one that is nowhere on the dial. */
		goto?: ((id: string) => (() => void) | undefined) | undefined;
	} = $props();

	/** Five or fewer stay whole (MA-465); and what the walker stands at is always one of those seen. */
	const seen = $derived.by(() => {
		if (rows.length <= 5) return rows;
		const first = rows.slice(0, 3);
		const at = rows.find((r) => ring.includes(r.id));
		return !at || first.includes(at) ? first : [...first.slice(0, -1), at];
	});
</script>

{#snippet said(r: DatedRow)}
	<span class="mp-icontile tl"><RecIcon name={r.icon} small /></span>
	<span class="dl-ev-t">
		<span class="dl-ev-n">{r.title}</span>
		{#if r.note}<span class="dl-lab"><Words text={r.note} /></span>{/if}
	</span>
	<span class="dl-ev-v">
		{#if r.chip}<span class="tinychip {r.chip.tone}">{r.chip.text}</span>{/if}
		<b>
			{#if r.fig}<Money fig={r.fig} />{:else}{r.text ?? ''}{/if}
		</b>
		{#if r.sub}<span class="dl-lab"><Money fig={r.sub} /></span>{:else if r.subText}
			<span class="dl-lab">{r.subText}</span>{/if}
	</span>
{/snippet}

{#snippet list(some: readonly DatedRow[])}
	<ul class="dl-evs">
		{#each some as r (r.id)}
			<li class="dl-ev" data-ev={r.id}>{@render said(r)}</li>
		{/each}
	</ul>
{/snippet}

<section class="dl-events" aria-labelledby="{uid}-ev">
	<header class="dl-h">
		<h3 id="{uid}-ev">{title}</h3>
		{#if history}<History {history} uid="{uid}-hy" />{:else}<span class="dl-lab">{aside}</span>{/if}
	</header>
	<ul class="dl-evs">
		{#each seen as r (r.id)}
			{@const press = goto?.(r.id)}
			<li class:on={ring.includes(r.id)} data-ev={r.id}>
				{#if press}
					<button type="button" class="dl-ev" onclick={press}>
						{@render said(r)}<span class="sr-only">. Turn the island to it</span>
					</button>
				{:else}<div class="dl-ev">{@render said(r)}</div>{/if}
			</li>
		{/each}
	</ul>
	{#if seen.length < rows.length}
		<ShowAll {title} noun="events" groups={headed(rows, (r) => r.under)} rows={list} />
	{/if}
	{#if foot}<p class="dl-note"><RecIcon name="calendar-clock" small /><span>{foot}</span></p>{/if}
</section>
