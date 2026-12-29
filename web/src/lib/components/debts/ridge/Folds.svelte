<script lang="ts">
	// The folded paper inside a mountain, back to front (MA-496, 1d): the shade a fold throws, the fold, its lit and dark faces,
	// snow, its cut edge, pines, and the mist in its valley.
	import type { FoldPaths } from './paper.ts';

	interface Props {
		folds: readonly FoldPaths[];
		/** A filter that softens the shades; without one they are a thin hard line, as on a card. */
		blur?: string | undefined;
		mist?: string;
	}
	let { folds, blur, mist }: Props = $props();
</script>

{#each folds as f (f.n)}
	<path
		d={f.body}
		class="rz-fold-shade{blur ? ' soft' : ''}"
		transform={blur ? 'translate(-4 -5)' : 'translate(-1.5 -3)'}
		filter={blur}
	/>
	<path d={f.body} class="rz-f{f.n}" />
	{#if f.lit}<path d={f.lit} class="rz-lit{f.n}" />{/if}
	{#if f.dark}<path d={f.dark} class="rz-f{f.n}" />{/if}
	{#if f.glint}<path d={f.glint} class="rz-glint" />{/if}
	{#if f.beds}<path d={f.beds} class="rz-beds" />{/if}
	{#if f.snowDark}
		<path d={f.snowDark} class="rz-snow-shade" />
		<path d={f.snowLit} class="rz-snow" />
	{/if}
	<path d={f.edge} class="rz-fold-edge" />
	{#if f.pines}<path d={f.pines} class="rz-pines{f.n > 3 ? ' near' : ''}" />{/if}
	{#if mist && f.mist}<path d={f.body} fill={mist} />{/if}
{/each}
