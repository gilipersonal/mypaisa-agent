<script lang="ts">
	// A pension that pays an income and holds no pot (MA-471; board Web v5 · A pension 1a, Pays an income): nothing now,
	// then so much a month from an age, for life, so its end fades.
	import type { IncomeSection } from '#lib/wealth/pension.ts';
	import Money from './Money.svelte';

	let { section, id }: { section: IncomeSection; id: string } = $props();
</script>

<section class="sec" aria-labelledby={id}>
	<h3 {id} class="mp-hl m-0">{section.title}</h3>
	<div class="pay">
		<i class="wait" aria-hidden="true"></i>
		<i class="flow" aria-hidden="true"></i>
		<span class="now">{section.now}</span>
		<span class="begins">{section.begins}</span>
		<span class="fig"><Money fig={section.fig} /></span>
	</div>
	<p class="mp-foot mp-ink2 pp">{section.note}</p>
</section>

<style>
	.pay {
		position: relative;
		height: 92px;
	}
	.pay > * {
		position: absolute;
		font: 600 13px/18px var(--mp-font);
	}
	.wait,
	.flow {
		bottom: 22px;
	}
	.wait {
		left: 0;
		width: 46%;
		height: 6px;
		border-radius: 4px;
		background: var(--mp-track);
	}
	.flow {
		left: 46%;
		right: 0;
		height: 56px;
		border-radius: 6px 0 0 4px;
		background: var(--mp-up);
		mask: linear-gradient(90deg, var(--mp-ink) 82%, transparent);
	}
	.pay .now {
		left: 0;
		bottom: 0;
		font-weight: 400;
		color: var(--mp-ink-2);
	}
	.begins {
		left: 46%;
		bottom: 0;
	}
	.fig {
		left: calc(46% + 12px);
		bottom: 41px;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
		color: var(--mp-surface);
	}
	@media (prefers-reduced-motion: no-preference) {
		.flow {
			animation: mo-wipe var(--mo-draw) var(--mo-smooth) backwards;
		}
	}
</style>
