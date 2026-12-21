<script lang="ts">
	// Every investment together while it is read (MA-459, as MA-390 1c): the way back and the name are there from the
	// start; the total, the curve, the returns and the accounts are their own shapes until the figures land.
	import { resolve } from '$app/paths';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChartShape from './ChartShape.svelte';
	import RowsShape from './RowsShape.svelte';
</script>

<div class="rec" aria-busy="true" aria-label="Reading the investments">
	<section class="sec">
		<a class="backl" href={resolve('/assets')}><ChevronLeft class="lc" aria-hidden="true" />All assets</a>
		<div class="rech">
			<div class="flex min-w-0 flex-col gap-0.5">
				<i class="mp-skel skl skl-over w-48" aria-hidden="true"></i>
				<span class="mp-t2 ttl">Investments</span>
			</div>
		</div>
		<div class="bigr" aria-hidden="true">
			<i class="mp-skel skl skl-big w-48"></i>
			<i class="mp-skel skl skl-sub w-32"></i>
		</div>
	</section>
	<section class="sec" aria-hidden="true"><ChartShape large /></section>
	<section class="sec" aria-hidden="true">
		<div class="kvg c4">
			{#each ['w-12', 'w-16', 'w-12', 'w-12'] as w, i (i)}
				<div>
					<i class="mp-skel skl skl-foot {w}"></i>
					<i class="mp-skel skl skl-hl w-20"></i>
				</div>
			{/each}
		</div>
	</section>
	<section class="sec" aria-hidden="true">
		<span class="mp-hl">The accounts</span>
		<div class="-mx-4"><RowsShape n={4} lead={false} /></div>
	</section>
</div>
