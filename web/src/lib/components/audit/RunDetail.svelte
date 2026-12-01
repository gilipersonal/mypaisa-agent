<script lang="ts">
	// One run (MA-184, 1a; MA-196): its trigger, its steps with each tool's time, its model calls with tokens and cost,
	// what it proposed, the lines it read, and what it changed, which opens its row in Audit. A run that failed says
	// what went wrong in plain words, then its error class, and links to the try that finished.
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import CircleX from '@lucide/svelte/icons/circle-x';
	import { resolve } from '$app/paths';
	import type { RunDetail, RunStep } from '#lib/api/audit.ts';
	import Fig from './Fig.svelte';
	import Outcome from './Outcome.svelte';
	import Said from './Said.svelte';

	let { run, solo = false }: { run: RunDetail; solo?: boolean } = $props();
	let all = $state(false);
	const lines = $derived(run.lines ? (all ? run.lines.items : run.lines.items.slice(0, 5)) : []);
	const rest = $derived(run.lines ? run.lines.items.length - 5 : 0);
</script>

{#snippet steps(items: readonly RunStep[])}
	<div class="au-steps">
		{#each items as s, i (i)}
			<div class="au-step">
				<span class="mp-foot mp-w6">{s.at}</span>
				<span class="au-mn">
					<span>
						{#if s.code}<span class="au-tl au-tl-ink">{s.name}</span>{:else}<span class="mp-sub mp-w6">
								{s.name}
							</span>{/if}{#if s.took}<span class="mp-foot mp-ink2 au-sp">· {s.took}</span>{/if}
					</span>
					<span class="mp-foot mp-ink2">{s.text}</span>
				</span>
			</div>
		{/each}
	</div>
{/snippet}

<aside class="mp-card au-insp" class:solo aria-label="The chosen run">
	{#if !solo}
		<section>
			<div class="au-shd">
				<h2 class="mp-t3 au-ttl">{run.heading}</h2>
				<Outcome out={run.out} />
			</div>
			<p class="mp-foot mp-ink2 pp au-about">{run.about}</p>
		</section>
	{/if}
	<section>
		<div class="au-kvs">
			{#each run.summary as k (k.label)}
				<div class="au-kvr"><span>{k.label}</span><span><Said words={k.value} /></span></div>
			{/each}
		</div>
	</section>
	{#if run.error}
		<section>
			<div class="au-errbox" role="note">
				<span class="au-eh"><CircleX class="lc" aria-hidden="true" />{run.error.title}</span>
				<span class="mp-sub">{run.error.text}</span>
				<span class="au-tl">{run.error.code}</span>
			</div>
		</section>
	{/if}
	{#if run.steps}
		<section>
			<div class="au-shd">
				<span class="mp-sub mp-w6">{run.steps.head}</span><span class="mp-foot mp-ink2">
					UK time · every tool is code
				</span>
			</div>
			{@render steps(run.steps.items)}
		</section>
	{/if}
	{#if run.next}
		<section>
			<div class="au-shd">
				<span class="mp-sub mp-w6">What happened next</span>
				{#if run.next.link}
					<a class="au-lnk" href={resolve(`/activity?run=${run.next.link.run}`)}>
						{run.next.link.label}<ChevronRight class="lc" aria-hidden="true" />
					</a>
				{/if}
			</div>
			{@render steps(run.next.items)}
		</section>
	{/if}
	{#if run.calls}
		<section>
			<div class="au-shd">
				<span class="mp-sub mp-w6">Model calls · {run.calls.items.length}</span>
				<span class="mp-foot mp-ink2"><Fig m={run.calls.total} /> in all</span>
			</div>
			<div class="au-calls">
				{#each run.calls.items as c (c.title)}
					<div class="au-call">
						<span class="au-shd">
							<span class="mp-sub mp-w6">{c.title}</span><span class="mp-sub mp-w6"><Fig m={c.cost} /></span>
						</span>
						<span class="mp-foot mp-ink2">{c.line}</span>
					</div>
				{/each}
			</div>
		</section>
	{/if}
	{#if run.proposed !== undefined || run.lines !== undefined}
		<section>
			{#if run.proposed}
				<div class="au-shd">
					<span class="mp-sub mp-w6">What it proposed</span><span class="mp-foot mp-ink2">{run.proposed.head}</span>
				</div>
				<div class="au-kvs">
					{#each run.proposed.rows as k (k.label)}
						<div class="au-kvr"><span>{k.label}</span><span><Said words={k.value} /></span></div>
					{/each}
				</div>
			{/if}
			{#if run.lines}
				<div class="au-shd au-gap">
					<span class="mp-sub mp-w6">The {run.lines.items.length} lines</span><span class="mp-foot mp-ink2">
						{run.lines.head}
					</span>
				</div>
				<div class="au-xrows" id="au-run-lines">
					{#each lines as l (l.label)}
						<div class="au-xrow"><span>{l.label}</span><span><Fig m={l.value} /></span></div>
					{/each}
					{#if !all && run.lines.items[5]}
						<div class="au-xrow more">
							<span>and {rest} more, to {run.lines.items.at(-1)?.label.replace(/ · .*/, '')}</span><span>
								<Fig m={run.lines.items[5].value} /> each
							</span>
						</div>
					{/if}
					<div class="au-xrow tot">
						<span>{run.lines.items.length} instalments</span><span><Fig m={run.lines.total} /></span>
					</div>
				</div>
				<button
					type="button"
					class="au-lnk au-lnk-b au-more"
					aria-expanded={all}
					aria-controls="au-run-lines"
					onclick={() => (all = !all)}
				>
					{#if all}Show the first 5<ChevronUp class="lc" aria-hidden="true" />{:else}Show all {run.lines.items.length} lines<ChevronDown
							class="lc"
							aria-hidden="true"
						/>{/if}
				</button>
			{/if}
		</section>
	{/if}
	<section>
		<div class="au-shd">
			<span class="mp-sub mp-w6">What it changed</span>
			{#if run.changed.rows[0]}
				<a class="au-lnk" href={resolve(`/audit?row=${String(run.changed.rows[0].row)}`)}>
					Open in Audit<ChevronRight class="lc" aria-hidden="true" />
				</a>
			{/if}
		</div>
		{#each run.changed.rows as c (c.row)}
			<span class="mp-foot mp-ink2"><Said words={c.text} /></span>
		{:else}
			<span class="mp-foot mp-ink2">{run.changed.none}</span>
		{/each}
	</section>
</aside>
