<script lang="ts">
	// One payment put through the XIRR's formula, line by line (MA-467, option 1a; board Web v5 · XIRR formula): what was
	// paid, the years it was in, what one unit grew to and what it is worth, with a bar of how much of that is the payment
	// and how much the rate added or took. The reader picks which: the first, one withdrawn, the newest. Every word and
	// figure is the document's; with amounts hidden the amounts and the bar go, and the days, years and rate stay.
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { WorkingExample } from '#lib/wealth/records.ts';
	import Money from './Money.svelte';
	import WayMark from './WayMark.svelte';

	let { examples, worth }: { examples: readonly WorkingExample[]; worth: string } = $props();
	const privacy = usePrivacy();
	let at = $state(0);
	const e = $derived(examples[at] ?? examples[0]);
</script>

{#if e}
	{#if examples.length > 1}
		<div class="mp-seg" role="group" aria-label="Which payment">
			{#each examples as x, i (x.name)}
				<button
					type="button"
					class="mp-seg-i"
					class:on={i === at}
					aria-pressed={i === at}
					onclick={() => {
						at = i;
					}}
				>
					{x.name}
				</button>
			{/each}
		</div>
	{/if}
	<dl class="ex">
		<div>
			<dt><WayMark way={e.way} small />{e.label}</dt>
			<dd>
				<b class="way way-{e.way}"><Money fig={e.paid} /></b>
				<span>
					on {e.on}{#if e.whose}<br />{e.whose}{/if}
				</span>
			</dd>
		</div>
		<div>
			<dt>Years in</dt>
			<dd><b>{e.years}</b><span>{e.counted}</span></dd>
		</div>
		<div>
			<dt>Growth</dt>
			<dd>
				<b>× {e.growth}</b>
				<span>(1 {e.sign} <b class={e.sign === '+' ? 'mp-up' : 'mp-dq'}>{e.rate}</b>)<sup>{e.years}</sup></span>
			</dd>
		</div>
		<div class="ans">
			<dt>{worth}</dt>
			<dd>
				<b><Money fig={e.worth} /></b>
				<span><Money fig={e.paid} /> × {e.growth}</span>
			</dd>
		</div>
	</dl>
	{#if e.change && !privacy.on}
		<div class="ex-bar" aria-hidden="true">
			<i class="way way-{e.way}" style:width={e.kept}></i><i class="rest {e.up ? 'mp-up' : 'mp-dq'}"></i>
		</div>
		<p class="ex-key">
			<span class="way way-{e.way}">{e.label} <Money fig={e.paid} /></span>
			<span class={e.up ? 'mp-up' : 'mp-dq'}>
				<span aria-hidden="true">{e.up ? '▲' : '▼'}</span>
				<Money fig={e.change} />
				{e.up ? 'of growth' : 'lost'}
			</span>
		</p>
	{/if}
	{#if e.note}<p class="ex-note">{e.note}</p>{/if}
{/if}
