<script lang="ts">
	// What a pressed payout came from (MA-483, the pick 1a "Turn the leaf over"): what it is and its rate, put in and
	// earned to what it pays, its time from the day it opened with Today marked, and two ways on: its record, and Home in
	// its month. The payouts of a day have one sum when the api sends it, else a line each: none is made here (leaves-story.ts).
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { PayDay } from './leaves.ts';
	import type { PaidTogether } from '#lib/wealth/home.ts';
	import { nameOf, storyOf, type Time } from './leaves-story.ts';

	let {
		id,
		day,
		only,
		together,
		paid,
		month,
		onMonth,
		leavingAt
	}: {
		id: string;
		day: PayDay;
		/** The one payout of the day it is about, or all of them. */
		only: string | undefined;
		/** All of them added up, when the api sends that. */
		together: PaidTogether | undefined;
		paid: boolean;
		/** The month it takes the page to; none when that is off the line, or shown already. */
		month: string | undefined;
		onMonth: () => void;
		/** It is folding away, from so far down its row. */
		leavingAt: number | undefined;
	} = $props();

	const story = $derived(storyOf(day, only, paid, together));
	const one = $derived(day.rows.find((p) => p.id === only));
	const href = $derived(one?.href ?? '/assets/kind/deposits');
	const gone = $derived(leavingAt !== undefined);
	/** A policy's sum assured is no deposit. */
	const noun = $derived(one?.note === undefined ? 'deposit' : 'record');
</script>

{#snippet line(time: Time)}
	<div class="hm-time" style:--gone={time.gone}>
		{#if time.gone !== undefined}
			<div class="hm-today" aria-hidden="true"><b>Today</b><i></i></div>
			<div class="hm-span" aria-hidden="true"><i class="hm-went"></i></div>
		{/if}
		<p class="hm-dates">
			<span><b>{time.opened}</b> opened</span> <span><b>{time.to}</b> {time.label}</span>
		</p>
	</div>
{/snippet}

<div
	id={gone ? undefined : id}
	class="hm-story"
	class:hm-folding={gone}
	style:top={leavingAt === undefined ? undefined : `${String(leavingAt)}px`}
	role="group"
	aria-label={one ? `About ${nameOf(one)}` : `About the ${String(day.rows.length)} payouts`}
	aria-hidden={gone || undefined}
	inert={gone}
>
	{#if story.lead}<p class="hm-what">{story.lead}</p>{/if}
	{#each story.parts as part (part.id)}
		{#if part.name}<p class="hm-which">{part.name}</p>{/if}
		{#if part.about}<p class="hm-what">{part.about}</p>{/if}
		{#if part.says}<p class="hm-what">{part.says}</p>{/if}
		{#if part.terms.length > 0}
			<p class="hm-terms" class:hm-less={part.name !== undefined}>
				{#each part.terms as term (term.label)}
					<span class="hm-term">
						{#if term.sign}<span class="hm-sign">{term.sign}</span>{/if}
						<span><b><Amount fig={term.fig} /></b> {term.label}</span>
					</span>
				{/each}
			</p>
		{/if}
		{#if part.time}{@render line(part.time)}{/if}
	{/each}
	{#if story.time}{@render line(story.time)}{/if}
	<div class="hm-acts">
		<a class="hm-act" href={resolve(href)} title={one?.name} data-testid={one ? TestIDs.homeRecord : undefined}>
			{one ? `Open this ${noun}` : 'Open Deposits'}<ChevronRight class="lc" aria-hidden="true" />
		</a>
		{#if month !== undefined}
			<button type="button" class="hm-act" onclick={onMonth}>See Home in {month}</button>
		{/if}
	</div>
</div>
