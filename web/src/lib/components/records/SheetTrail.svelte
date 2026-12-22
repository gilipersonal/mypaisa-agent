<script lang="ts">
	// An investment's or a deposit's money trail on its sheet (MA-469, option 1c; board Web v5 · Visual assets 1c): the picture, what the step
	// picked is made of, each row with the file it came from (MA-463), and a what-if to try a price, a value or a rate:
	// only to look at, nothing is saved. An asset that does not say what went in shows the figure it has and what is
	// missing; each thing that would fill it in opens the chat, and nothing is added here. A home, a pension
	// or cash has only its what-if.
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import { keptCount } from '#lib/components/lists/paging.ts';
	import { useShell } from '#lib/components/shell/actions.ts';
	import type { SheetTrail, TrailRow, TrailStep } from '#lib/wealth/trail.ts';
	import Money from './Money.svelte';
	import SourceMark from './SourceMark.svelte';
	import TrailChart from './TrailChart.svelte';
	import WayMark from './WayMark.svelte';
	import WhatIfBox from './WhatIfBox.svelte';
	import { nounOf, preOf, supposed, toneOf } from './trail.ts';

	let { trail, id, place = $bindable() }: { trail: SheetTrail; id: string; place?: number | undefined } = $props();
	const shell = useShell();

	const wi = $derived(trail.whatIf);
	const stop = $derived(wi && place !== undefined && place !== wi.at ? wi.stops[place] : undefined);
	const steps = $derived(
		trail.steps && stop?.now ? supposed(trail.steps, stop, 'what if, not on the record') : trail.steps
	);
</script>

{#snippet rows(some: readonly TrailRow[])}
	{#each some as r (r.id)}
		<div class="trl-row">
			{#if r.way && r.way !== 'rest' && r.way !== 'now'}<WayMark way={r.way} />{/if}
			<span class="trl-t">
				<span class="mp-sub mp-w6">{r.title}</span>
				<span class="mp-foot mp-ink2">{r.note}</span>
			</span>
			{#if r.source}<SourceMark source={r.source} day={r.note} figure={r.id} />{/if}
			<span class="trl-v">
				<b class="mp-sub mp-w6 {toneOf(r.way)}">
					{preOf(r.way)}<Money fig={r.fig} />
				</b>
				{#if r.sub}<span class="mp-foot mp-ink2">to <Money fig={r.sub} /></span>{/if}
			</span>
		</div>
	{/each}
{/snippet}

{#snippet behind(step: TrailStep)}
	{@const kept = keptCount(step.rows.length)}
	{#if step.rows.length > 0}
		<h4 class="trl-h">{step.name}, from the records</h4>
		<div>{@render rows(step.rows.slice(0, kept))}</div>
		{#if step.rows.length > kept}
			<ShowAll title={step.name} noun={nounOf(step)} groups={[{ id: 'all', rows: step.rows }]} {rows} />
		{/if}
	{/if}
{/snippet}

<section class="sec" aria-labelledby={id}>
	<h3 {id} class="mp-hl m-0">{trail.title}</h3>
	{#if steps}
		<TrailChart {steps} label="{trail.title}, step by step" supposing={stop !== undefined} {behind} />
	{:else if trail.gap}
		{@const g = trail.gap}
		<div class="trl-gap" aria-hidden="true">
			<span class="tg g-in"><b>?</b><small>Put in</small></span>
			<span class="tg g-now"><b class="mp-sub"><Money fig={g.fig} /></b><i></i><small>{g.day}</small></span>
			<span class="tg"><b>?</b><small>Next one</small></span>
		</div>
		<p class="mp-sub mp-ink2 pp">{g.text}</p>
	{/if}
	{#if wi}<WhatIfBox whatIf={wi} bind:place />{/if}
	{#if trail.gap}
		{@const g = trail.gap}
		{#if g.asks.length > 0}
			<div>
				<h4 class="trl-h">What would fill this in</h4>
				{#each g.asks as a (a.title)}
					<button
						type="button"
						class="trl-ask"
						title="Opens the chat"
						onclick={() => {
							shell.openChat(a.ask);
						}}
					>
						<MessageCircle class="lc" aria-hidden="true" />
						<span class="trl-t">
							<span class="mp-sub mp-w6">{a.title}</span>
							<span class="mp-foot mp-ink2">{a.note}</span>
						</span>
						<ChevronRight class="lc" aria-hidden="true" />
					</button>
				{/each}
				<p class="mp-foot mp-ink2 pp">Each opens the chat. Nothing is added on this page.</p>
			</div>
		{:else if g.lock}
			<p class="mp-foot mp-ink2 pp">{g.lock}</p>
		{/if}
	{/if}
</section>
