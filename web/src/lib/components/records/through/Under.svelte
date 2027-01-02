<script lang="ts">
	// What stands under an asset's large figure (MA-501, 1b): at rest the record's value in the other currency, what day it
	// is of and the file it came from; at another date what that date's money comes to, where the record says so. Each is of
	// the figure over it alone. What a correction of the value left (waiting, refused, saved) stays in sight at every date.
	import type { Snippet } from 'svelte';
	import type { Bit } from '#lib/wealth/curve.ts';
	import type { TimeStop } from '#lib/wealth/picture.ts';
	import type { RecordSheet } from '#lib/wealth/records.ts';
	import Bits from '../Bits.svelte';
	import Money from '../Money.svelte';
	import SourceMark from '../SourceMark.svelte';
	import { repeats } from './press.ts';

	let {
		sheet,
		stop,
		resting,
		beside,
		kept
	}: {
		sheet: Pick<RecordSheet, 'alt' | 'valueNote' | 'valueSource'>;
		stop: TimeStop | undefined;
		/** The record's own figure is the one over this. */
		resting: boolean;
		beside: readonly Bit[];
		kept: Snippet;
	} = $props();

	const note = $derived(repeats(sheet.valueNote, stop) ? undefined : sheet.valueNote);
</script>

{#if resting && (sheet.alt ?? note ?? sheet.valueSource)}
	<p class="ap-under">
		{#if sheet.alt}<Money fig={sheet.alt} />{/if}{#if sheet.alt && note}&nbsp;·&nbsp;{/if}{note ?? ''}
		{#if sheet.valueSource}<SourceMark source={sheet.valueSource} day="The amount" />{/if}
	</p>
{:else if !resting && beside.length > 0}
	<p class="ap-under"><span><Bits bits={beside} /></span></p>
{/if}
<div class="ap-keep">{@render kept()}</div>
