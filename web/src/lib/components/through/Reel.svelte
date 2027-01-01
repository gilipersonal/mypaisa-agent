<script lang="ts">
	// The large figure (MA-501, MA-505): each digit is a reel that turns to its next place, and a comma stands still. A screen
	// reader hears none of the turning: what stands there when the picture has come to rest is read out once. With amounts
	// hidden it is the mask, of one length whatever the figure.
	import './through.css';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { formatMoney } from '#lib/formatting/money.ts';
	import { hideAmounts, maskAmounts, maskedMoney } from '#lib/privacy/mask.ts';
	import { cellsOf, isWords } from './reel.ts';
	import type { ReelProps } from './types.ts';

	let { fig, text = '', still = false, rested = true, live = true }: ReelProps = $props();
	const privacy = usePrivacy();

	const written = $derived(
		fig
			? `${fig.pre ?? ''}${formatMoney(fig.amount, fig.currency, { whole: !/\.\d*[1-9]/.test(fig.amount) })}${fig.post ?? ''}`
			: text
	);
	const masked = $derived(
		fig ? `${fig.pre ?? ''}${maskedMoney(fig.amount, fig.currency, true)}${fig.post ?? ''}` : maskAmounts(text, true)
	);
	const shown = $derived(privacy.on ? masked : written);
	/** The mask of a figure is as large as the figure; only words alone are smaller. */
	const mask = $derived(privacy.on && fig !== undefined);
	const words = $derived(!mask && isWords(shown));
	const heard = $derived(
		!privacy.on ? written : fig ? `${fig.pre ?? ''}hidden${fig.post ?? ''}` : hideAmounts(text, true)
	);
	const DIGITS = Array.from({ length: 10 }, (_, i) => i);

	let said = $state('');
	$effect.pre(() => {
		if (rested) said = heard;
	});
</script>

<span class="thr-reel" class:words class:still class:mask aria-hidden="true">
	{#if words || mask}{shown}{:else}
		{#each cellsOf(shown) as cell (cell.id)}
			<i class:c={cell.digit === null}>
				{#if cell.digit === null}{cell.char}{:else}
					<span style:transform="translate3d(0, {cell.digit * -10}%, 0)" style:transition-delay="{cell.wait}ms">
						{#each DIGITS as digit (digit)}<b>{digit}</b>{/each}
					</span>
				{/if}
			</i>
		{/each}
	{/if}
</span><span class="sr-only" aria-live={live ? 'polite' : undefined}>{said}</span>
