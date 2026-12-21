<script lang="ts">
	// What is inside an account (MA-459; board Investments 1a): each fund, share or its cash with its amount and its part of
	// the balance, the units where a statement gives only those. Eight before the reader asks. The units hide with the
	// amounts, since with the day's price they give one away; the shares stay.
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { InsideSection } from '#lib/wealth/records.ts';
	import { FIRST_ROWS, unitsText } from './accounts.ts';
	import Bits from './Bits.svelte';
	import Money from './Money.svelte';
	import ShowAll from './ShowAll.svelte';

	let { section, id, all = $bindable(false) }: { section: InsideSection; id: string; all?: boolean } = $props();
	const privacy = usePrivacy();
	const rows = $derived(all ? section.rows : section.rows.slice(0, FIRST_ROWS));
</script>

{#snippet units(n: string)}
	{#if privacy.on}<span role="img" aria-label="hidden">{unitsText(n, true)}</span>{:else}{unitsText(n, false)}{/if}
	units
{/snippet}

<section class="sec" aria-labelledby={id}>
	<div class="ctl">
		<h3 {id} class="mp-hl m-0">{section.title}</h3>
		{#if section.aside}<span class="mp-foot mp-ink2">{section.aside}</span>{/if}
	</div>
	{#if section.empty}<p class="mp-sub mp-ink2 pp">{section.empty}</p>{/if}
	{#if rows.length > 0}
		<ul class="m-0 flex list-none flex-col p-0">
			{#each rows as r, i (i)}
				<li class="iv-hold">
					<span class="mp-sub">
						{r.name}
						{#if r.fig && r.units}<span class="mp-foot mp-ink2 nowrap">{@render units(r.units)}</span>{/if}
					</span>
					<span class="mp-sub mp-w6 nowrap iv-r">
						{#if r.fig}<Money fig={r.fig} />{:else if r.units}{@render units(r.units)}{/if}
					</span>
					{#if r.share !== undefined}
						<span class="mp-track" aria-hidden="true"><span style:width="{r.share * 100}%"></span></span>
						<span class="mp-foot mp-ink2 iv-r">{r.shareText ?? ''}</span>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
	{#if section.rows.length > FIRST_ROWS}
		<ShowAll
			label="Show all {String(section.rows.length)} parts"
			open={all}
			onToggle={() => {
				all = !all;
			}}
		/>
	{/if}
	{#if section.foot}<p class="mp-foot mp-ink2 pp"><Bits bits={section.foot} /></p>{/if}
</section>
