<script lang="ts">
	// The first line of the card, which a phone's sheet always shows (MA-497, 3a): what is in front in words. An island: its
	// name, its figure, how many records and its part of what we own, and what it rose and fell by (MA-492). A record: the
	// way back to its island, its name, its figure in the page's currency and its own.
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { DisplayCurrency } from '#lib/wealth/overview.ts';
	import Lit from '../change/Lit.svelte';
	import Money from '../Money.svelte';
	import Words from '../Words.svelte';
	import { countText, inPage } from './find.ts';
	import type { Front } from './front.svelte.ts';

	let { front, currency, onback }: { front: Front; currency: DisplayCurrency; onback: () => void } = $props();

	const isle = $derived(front.isle);
	const rec = $derived(front.rec);
	const n = $derived(front.things.length);
	const whole = $derived(isle?.things.length === n);
</script>

{#if rec && isle}
	{@const says = inPage(rec.thing, currency)}
	<div class="asl-hd one">
		<button
			type="button"
			class="asl-back"
			aria-label="Back to {isle.label}"
			data-testid={TestIDs.isleBack}
			onclick={onback}
		>
			<ChevronLeft class="lc" aria-hidden="true" />
		</button>
		<h2 class="asl-nm" tabindex="-1">{rec.thing.name}</h2>
		<b class="asl-fg"><Money fig={says.main} /></b>
		<span class="asl-no"><Words text={rec.row?.about ?? rec.thing.note} /></span>
		{#if says.own}<span class="asl-alt"><Money fig={says.own} /></span>{/if}
	</div>
{:else if isle}
	<div class="asl-hd" class:two={whole && isle.changes.length > 1}>
		<h2 class="asl-nm" tabindex="-1">{isle.label}</h2>
		<b class="asl-fg">
			{#if front.fig}<Money fig={front.fig} />{:else}{String(n)}{/if}
		</b>
		<span class="asl-no">
			{front.fig || whole ? countText(isle, n) : `of ${isle.count} fit`}{#if whole}<span class="asl-pct">
					&nbsp;· {isle.pct}
				</span>{/if}
		</span>
		{#if whole && isle.changes.length > 0}
			<span class="asl-lits">
				{#each isle.changes as change (change.way)}<Lit {change} lead="pct" />{/each}
			</span>
		{/if}
	</div>
{/if}

<style>
	/* the keyboard lands on it and goes on from there: it is nothing to press, and a ring would lie over the amount */
	.asl-nm:focus-visible {
		outline: none;
	}
</style>
