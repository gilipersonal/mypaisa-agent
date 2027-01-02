<script lang="ts">
	// What happened on a record, newest first, a calendar's leaf each (MA-501, 1b): a few on the page and the rest in the
	// pop-up that scrolls. One that the picture has a date for takes it there, and the date in front is ringed here.
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import { headed } from '#lib/components/lists/paging.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Timeline } from '#lib/wealth/picture.ts';
	import type { DatedRow } from '#lib/wealth/records.ts';
	import DatedRows from '../DatedRows.svelte';
	import History from '../History.svelte';
	import Money from '../Money.svelte';
	import { eventWords, hush, type At } from '../picture/page.ts';
	import RecIcon from '../RecIcon.svelte';
	import Words from '../Words.svelte';
	import { IDS } from './ids.ts';
	import { isAhead, leafOf, stopOf } from './press.ts';

	let {
		section,
		uid,
		time,
		here,
		today,
		onGo
	}: {
		section: At<'events'>['section'];
		uid: string;
		time: Timeline;
		/** The date in front; none while something else is. */
		here: number | undefined;
		today: string;
		onGo: (place: number) => void;
	} = $props();

	const privacy = usePrivacy();
	const FEW = 4;
	const rows = $derived(privacy.on ? hush(section.rows) : section.rows);
	const few = $derived(rows.length > FEW + 1 ? rows.slice(0, FEW) : rows);
</script>

{#snippet face(r: DatedRow)}
	{@const [what, day] = eventWords(r.title)}
	{@const leaf = leafOf(`${r.title} ${r.note}`)}
	{#if leaf}
		<span class="ap-leaf" class:next={isAhead(leaf, today)} aria-hidden="true">
			<i>{leaf.month}</i><b>{leaf.day}</b>
		</span>
	{:else}
		<span class="mp-icontile"><RecIcon name={r.icon} small /></span>
	{/if}
	<span class="t">
		<span class="n">
			{what}
			{#if r.fig}<b><Money fig={r.fig} /></b>{:else if r.text}<b>{r.text}</b>{/if}
			{#if r.chip}<span class="tinychip {r.chip.tone}">{r.chip.text}</span>{/if}
		</span>
		<span class="s">
			<Words text={[day, r.note].filter(Boolean).join(' · ')} />
			{#if r.sub}· <Money fig={r.sub} />{/if}{#if r.subText}&nbsp;{r.subText}{/if}
		</span>
	</span>
{/snippet}
{#snippet every(some: readonly DatedRow[])}<DatedRows rows={some} />{/snippet}

<section class="ap-sec" aria-labelledby="{uid}-ev" data-testid={TestIDs.pictureEvents}>
	<header>
		<h3 id="{uid}-ev">{section.title}</h3>
		{#if section.history}
			<History history={section.history} uid="{uid}-h" />
		{:else if few.length < rows.length}
			<ShowAll
				label="All {String(rows.length)}"
				title={section.title}
				noun="events"
				groups={headed(rows, (r) => r.under ?? '')}
				rows={every}
			/>
		{/if}
	</header>
	<ul class="ap-evs">
		{#each few as r (r.id)}
			{@const stop = stopOf(r, time)}
			<li>
				{#if stop !== undefined && time.stops.length > 1}
					<button
						type="button"
						class="ap-ev"
						class:on={stop === here}
						aria-current={stop === here ? 'date' : undefined}
						data-testid={IDS.event}
						onclick={() => {
							onGo(stop);
						}}
					>
						{@render face(r)}
					</button>
				{:else}
					<div class="ap-ev">{@render face(r)}</div>
				{/if}
			</li>
		{/each}
	</ul>
	{#if section.foot}<p class="ap-note">{section.foot}</p>{/if}
</section>
