<script lang="ts">
	// An asset's page while it is read (MA-489; MA-390 1c, t4: "what the app already knows shows at once"): the frame it
	// lands in, with the way back and the name from the row that was tapped, so nothing moves to the other side when the
	// figures come. Hidden from a screen reader, which hears the page's one "Reading" line.
	import { resolve } from '$app/paths';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';

	let {
		back,
		name
	}: {
		back: { href: '/assets' | '/debts'; label: string };
		/** The asset's name, from the list row that opened it; unknown on a link opened cold. */
		name?: string | undefined;
	} = $props();
</script>

{#snippet tiles(n: number)}
	{#each { length: n }, i (i)}
		<div class="pg-t" style="--s:2;--m:2;--d:{n};--w:{n}">
			<div class="pg-f">
				<i class="mp-skel skl skl-foot w-16"></i>
				<i class="mp-skel skl skl-hl w-24"></i>
				<i class="mp-skel skl skl-foot w-20"></i>
			</div>
		</div>
	{/each}
{/snippet}

<div class="rec" aria-busy="true" aria-label={name ? `Reading ${name}` : 'Reading the record'}>
	<div class="pg">
		<div class="pg-top">
			<div class="pg-head">
				<a class="pg-back" href={resolve(back.href)}><ChevronLeft class="lc" aria-hidden="true" />{back.label}</a>
				<div class="pg-name">
					<i class="mp-skel skl skl-over w-36" aria-hidden="true"></i>
					{#if name}<span class="mp-t2 pg-ttl">{name}</span>{:else}<i class="mp-skel skl skl-t2 w-40" aria-hidden="true"
						></i>{/if}
				</div>
				<div class="pg-val" aria-hidden="true">
					<i class="mp-skel skl skl-big w-40"></i>
					<span class="pg-alt"><i class="mp-skel skl skl-sub w-28"></i></span>
				</div>
				<div class="pg-chips" aria-hidden="true">
					<i class="mp-skel pg-tagged"></i>
					<i class="mp-skel pg-tagged"></i>
				</div>
			</div>
			<div class="pg-pic" aria-hidden="true">
				<p class="pg-say"><i class="mp-skel skl skl-sub w-3/5"></i></p>
				<div class="mp-skel pg-shape"></div>
			</div>
		</div>
		<div class="pg-mos" aria-hidden="true">{@render tiles(4)}</div>
		<div class="pg-mos" aria-hidden="true">{@render tiles(3)}</div>
	</div>
</div>
