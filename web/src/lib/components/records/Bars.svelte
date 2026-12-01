<script lang="ts">
	// Interest against principal, by year (MA-214; board A loan): a column for each calendar year, interest on top of
	// principal, the years ahead faded and this year in bold. A screen reader hears the two figures under it.
	import type { BarYear } from '#lib/wealth/records.ts';

	let { years, label }: { years: readonly BarYear[]; label: string } = $props();
</script>

<div class="cols4" role="img" aria-label={label}>
	{#each years as y (y.label)}
		<div class="colw" class:now={y.now}>
			<div class="colb" class:cplan={y.ahead}>
				<span class="c-prin" style:height="{y.principal * 100}%"></span>
				<span class="c-int" style:height="{y.interest * 100}%"></span>
			</div>
			<span class="mp-cap">{y.tick ? y.label : ''}</span>
		</div>
	{/each}
</div>
<div class="lgd4" aria-hidden="true">
	<span class="lgk"><i class="sw c-int"></i>Interest</span>
	<span class="lgk"><i class="sw c-prin"></i>Principal</span>
</div>
