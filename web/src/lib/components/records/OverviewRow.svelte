<script lang="ts">
	// "All investments", first under its kind in the list (MA-459; board Investments 1a, all accounts): the curve and every
	// account together, a page of its own beside the list, marked while it is the one open.
	import { resolve } from '$app/paths';
	import ChartLine from '@lucide/svelte/icons/chart-line';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { GroupOverview } from '#lib/wealth/records.ts';

	let { row, on }: { row: GroupOverview; on: boolean } = $props();
</script>

<a
	class="rr"
	class:on
	href={resolve(row.href)}
	aria-current={on ? 'page' : undefined}
	data-testid={TestIDs.investmentsAll}
	style="--i: 0"
>
	<span class="mp-row-lead mp-neutral" aria-hidden="true"><ChartLine class="lc" /></span>
	<div class="rt">
		<span class="mp-sub mp-w6">{row.label}</span>
		<span class="mp-foot mp-ink2">{row.note}</span>
	</div>
</a>
