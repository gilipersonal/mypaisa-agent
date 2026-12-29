<script lang="ts">
	// The first line of a debt's sheet (MA-496): whose and what, its name, the figure being read and what it is. Beside the
	// picture it is a small stack with the figure large; at the foot of a phone the name and the figure share a line, and
	// what each is stands under it: each phrase of that whole, on a line of its own where they do not all fit.
	import type { Snippet } from 'svelte';
	import type { Bit } from '#lib/wealth/curve.ts';
	import type { Fig } from '#lib/wealth/overview.ts';
	import Bits from '#lib/components/records/Bits.svelte';
	import Money from '#lib/components/records/Money.svelte';
	import { dotted, phrasesOf } from './phrases.ts';

	let {
		over,
		name,
		fig,
		figure,
		alt,
		note,
		sub,
		wide,
		chips,
		act
	}: {
		/** "UK · Akash and Mashu, half each"; a wide page's alone. */
		over?: string | undefined;
		name: string;
		fig?: Fig | undefined;
		/** In place of `fig`: a figure that counts up, or words. */
		figure?: Snippet | undefined;
		/** The same in the other currency. */
		alt?: Fig | undefined;
		/** What the figure is: "left to pay". */
		note?: string | undefined;
		/** On a phone, under the name. */
		sub?: readonly Bit[] | undefined;
		wide: boolean;
		chips?: Snippet | undefined;
		/** At the head's right, on a wide page: Update. */
		act?: Snippet | undefined;
	} = $props();
</script>

<div class="dl-hd" class:low={!wide}>
	{#if wide && (over !== undefined || act)}
		<div class="dl-hd-over"><span>{over}</span>{@render act?.()}</div>
	{/if}
	<h2 class="dl-nm">{dotted(name)}</h2>
	<p class="dl-fg">
		{#if figure}{@render figure()}{:else if fig}<Money {fig} />{/if}
	</p>
	{#if !wide && sub}
		<p class="dl-sb">
			<span>
				{#each phrasesOf(sub) as phrase, i (i)}<span class="dl-ph"><Bits bits={phrase} /></span>{/each}
			</span>
		</p>
	{/if}
	<p class="dl-nt">
		{#if alt}<b><Money fig={alt} /></b>&nbsp;{/if}{note ?? ''}
	</p>
	{#if wide && chips}<div class="dl-chips">{@render chips()}</div>{/if}
</div>
