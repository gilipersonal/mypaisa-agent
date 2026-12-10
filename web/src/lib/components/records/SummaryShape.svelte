<script lang="ts">
	// The navy total while it is read (MA-390 1c; board Web v5 · Splash and loading 1c, t2): its words and the figure as
	// shapes on the hero's tint, the line under it, its three parts, and on Debts the frame of how it runs off, at the
	// hero's own height. Hidden from a screen reader, which hears the page's one "Reading" line.
	import ChartShape from './ChartShape.svelte';

	let { chart = false }: { chart?: boolean } = $props();
</script>

<section class="mp-hero hero" aria-hidden="true">
	<div class="ctl">
		<i class="mp-skel skl skl-over w-44"></i>
		<i class="mp-skel skl skl-foot w-20"></i>
	</div>
	<div class="bigr"><i class="mp-skel skl skl-hero w-60"></i></div>
	<i class="mp-skel skl skl-foot w-4/5"></i>
	<div class="hsp">
		{#each ['w-20', 'w-20', 'w-16'] as w, k (k)}
			<div>
				<i class="mp-skel skl skl-foot w-14"></i>
				<i class="mp-skel skl skl-hl {w}"></i>
				<i class="mp-skel skl skl-cap w-16"></i>
			</div>
		{/each}
	</div>
	{#if chart}<div class="mt-2"><ChartShape onHero /></div>{/if}
</section>
