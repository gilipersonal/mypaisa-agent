<script lang="ts">
	// An asset's page while it is read (MA-501; MA-390 1c, t4: "what the app already knows shows at once"): the frame it
	// lands in, its sky and its ground, with the way back and the name from the row that was tapped, so nothing moves when
	// the figures come. Hidden from a screen reader, which hears the page's one "Reading" line.
	import { resolve } from '$app/paths';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import { CARD_FROM } from '#lib/components/sheets/drag.ts';
	import { PageWidth } from '#lib/components/shell/page-width.svelte.ts';
	import '#lib/styles/pic-through.css';

	let {
		back,
		name
	}: {
		back: { href: '/assets' | '/debts'; label: string };
		/** The asset's name, from the list row that opened it; unknown on a link opened cold. */
		name?: string | undefined;
	} = $props();

	const page = new PageWidth();
	$effect(() => page.follow(document.getElementById('main')));
	const phone = $derived(page.width < CARD_FROM);
</script>

<div
	class="ap shape {phone ? 'phone' : 'beside'}"
	aria-busy="true"
	aria-label={name ? `Reading ${name}` : 'Reading the record'}
>
	<div class="ap-stage">
		<div class="ap-frame">
			<i class="ap-isle" aria-hidden="true"></i>
			<i class="ap-soil" aria-hidden="true"></i>
			{#if !phone}
				<a class="ap-pill ap-back" href={resolve(back.href)}>
					<ChevronLeft class="lc" aria-hidden="true" />{back.label}
				</a>
			{/if}
			<div class="ap-tell">
				{#if !phone}
					<header>
						<i class="mp-skel skl skl-foot w-36" aria-hidden="true"></i>
						{#if name}<span class="ap-ttl">{name}</span>{:else}<i class="mp-skel skl skl-t2 w-40" aria-hidden="true"
							></i>{/if}
					</header>
				{/if}
				<i class="mp-skel ap-shown" aria-hidden="true"></i>
				<i class="mp-skel skl skl-sub w-40" aria-hidden="true"></i>
				<i class="mp-skel skl skl-sub w-3/5" aria-hidden="true"></i>
			</div>
		</div>
	</div>
	{#if !phone}
		<div class="ap-strip" aria-hidden="true">
			{#each { length: 5 }, i (i)}
				<div class="ap-cell" style="--w:12;--d:12;--s:30">
					<div class="ap-f"><i class="mp-skel skl skl-foot w-16"></i><i class="mp-skel skl skl-hl w-24"></i></div>
				</div>
			{/each}
		</div>
	{/if}
</div>
