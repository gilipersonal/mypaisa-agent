<script lang="ts">
	// One loan while it is read (an asset's is picture/PageShape.svelte, MA-489; MA-390 1c, t4: "what the app already knows shows at once"): the way back and the
	// record's name from the row that was tapped are there from the start; its value, the line it draws, its events
	// and its files are their own shapes until the sheet is read, at their own heights, so the sheet does not jump when
	// it lands, on two sides where the page has room (MA-473). The shapes are hidden from a screen reader, which hears the
	// page's one "Reading" line.
	import { resolve } from '$app/paths';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChartShape from './ChartShape.svelte';
	import TwoSides from '#lib/components/shell/TwoSides.svelte';
	import RowsShape from './RowsShape.svelte';

	let {
		back,
		name,
		wide = false
	}: {
		back: { href: '/debts'; label: string };
		/** The record's name, from the list row that opened it; unknown on a link opened cold. */
		name?: string | undefined;
		/** The page has room for two sides. */
		wide?: boolean;
	} = $props();
</script>

{#snippet line()}
	<section class="sec" aria-hidden="true"><ChartShape large /></section>
{/snippet}
{#snippet rows()}
	<section class="sec" aria-hidden="true">
		<div class="ctl">
			<i class="mp-skel skl skl-hl w-24"></i>
			<i class="mp-skel skl skl-foot w-28"></i>
		</div>
		<div class="-mx-4"><RowsShape n={3} lead={false} /></div>
	</section>
{/snippet}
{#snippet files()}
	<section class="sec" aria-hidden="true">
		<div class="ctl">
			<span class="mp-hl">Files</span>
			<i class="mp-skel skl skl-foot w-16"></i>
		</div>
		<div class="-mx-4"><RowsShape n={2} lead={false} /></div>
	</section>
{/snippet}

<div class="rec" aria-busy="true" aria-label={name ? `Reading ${name}` : 'Reading the record'}>
	<section class="sec">
		<a class="backl" href={resolve(back.href)}><ChevronLeft class="lc" aria-hidden="true" />{back.label}</a>
		<div class="rech">
			<div class="flex min-w-0 flex-col gap-0.5">
				<i class="mp-skel skl skl-over w-36" aria-hidden="true"></i>
				{#if name}
					<span class="mp-t2 ttl">{name}</span>
				{:else}
					<i class="mp-skel skl skl-t2 w-56" aria-hidden="true"></i>
				{/if}
			</div>
		</div>
		<div class="bigr" aria-hidden="true">
			<i class="mp-skel skl skl-big w-48"></i>
			<i class="mp-skel skl skl-sub w-32"></i>
		</div>
		<i class="mp-skel skl skl-sub w-11/12" aria-hidden="true"></i>
	</section>
	{#if wide}
		<TwoSides>
			{#snippet left()}
				{@render line()}
				{@render rows()}
			{/snippet}
			{#snippet right()}{@render files()}{/snippet}
		</TwoSides>
	{:else}
		{@render line()}
		{@render rows()}
		{@render files()}
	{/if}
</div>
