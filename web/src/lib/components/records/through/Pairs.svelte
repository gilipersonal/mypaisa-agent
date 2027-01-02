<script lang="ts">
	// The two or three figures under an asset's large one (MA-501, 1b): a swatch in the picture's own colour where the thing
	// has that part (what is owed is hatched), an arrow where it rose or fell. What a What if comes to stands here too.
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { maskSaid } from '#lib/privacy/mask.ts';
	import type { TimePair, Timeline } from '#lib/wealth/picture.ts';
	import { skyPaint } from '../../through/sky.ts';
	import Money from '../Money.svelte';
	import { swatchOf } from './press.ts';

	let { pairs, time }: { pairs: readonly TimePair[]; time: Timeline } = $props();
	const privacy = usePrivacy();
	/** The coins' gold is the same by day and by night. */
	const paint = skyPaint();
</script>

{#if pairs.length > 0}
	<dl class="ap-pairs" style={paint}>
		{#each pairs as p (p.key)}
			{@const swatch = swatchOf(p, time)}
			<div class:marked={swatch !== undefined}>
				{#if swatch}<i class={swatch} aria-hidden="true"></i>{/if}
				<dt>{p.label}</dt>
				<dd class:mp-up={p.tone === 'up'} class:mp-dq={p.tone === 'down'}>
					{#if p.tone === 'up' || p.tone === 'down'}<span class="ar" aria-hidden="true">
							{p.tone === 'up' ? '▲' : '▼'}
						</span><span class="sr-only">{p.tone === 'up' ? 'up' : 'down'}</span>{/if}
					{#if p.fig}<Money fig={p.fig} />{:else}{maskSaid(p.text ?? '', privacy.on)}{/if}
				</dd>
			</div>
		{/each}
	</dl>
{/if}
