<script lang="ts">
	// What a tag's word is like (MA-491, 2a "States of matter"): still water, water from a tap, a sealed jar with its date,
	// ice behind a clasp, a stone; a building with its feet in the ground, and a box that slides. One colour, on a 24 grid;
	// each part's name is what `move.ts` moves. The word is always beside it, so a screen reader skips it.
	import type { TagId } from '#lib/wealth/tags.ts';

	let { id, large = false }: { id: TagId; large?: boolean } = $props();

	const clip = $props.id();
	const JAR = 'M4.5 7.5V18a3 3 0 0 0 3 3h9a3 3 0 0 0 3-3V7.5';
	const HOLLOW = 'M4.5 10.5V18a3 3 0 0 0 3 3h9a3 3 0 0 0 3-3V10.5';
</script>

<svg class="tgv" class:tgv-l={large} viewBox="0 0 24 24" aria-hidden="true" data-art={id}>
	{#if id === 'liquid'}
		<clipPath id={clip}><path d="M4.5 0V18a3 3 0 0 0 3 3h9a3 3 0 0 0 3-3V0z" /></clipPath>
		<g clip-path="url(#{clip})"><rect class="tgv-f tgv-water" x="-8" y="12.5" width="40" height="24" /></g>
		<path class="tgv-s" d={JAR} />
	{:else if id === 'marketable'}
		<clipPath id={clip}><path d="M2 0V18a3 3 0 0 0 3 3h5a3 3 0 0 0 3-3V0z" /></clipPath>
		<g clip-path="url(#{clip})"><rect class="tgv-f tgv-water" x="-8" y="10.5" width="32" height="24" /></g>
		<path class="tgv-s" d="M2 4.5V18a3 3 0 0 0 3 3h5a3 3 0 0 0 3-3V4.5" />
		<path class="tgv-s" d="M13 12h7v2.2M16.8 12V8.6M14.8 8.6h4" />
		<path class="tgv-f tgv-drop" d="M20 16.8c1.3 1.5 2 2.4 2 3.3a2 2 0 0 1-4 0c0-.9.7-1.8 2-3.3z" />
	{:else if id === 'fixed_term'}
		<path class="tgv-s" d={JAR} />
		<rect class="tgv-f tgv-leaf" x="8.4" y="11" width="7.2" height="6.4" rx="1" />
		<rect class="tgv-f tgv-lid" x="2.4" y="3.6" width="19.2" height="4.4" rx="1.3" />
	{:else if id === 'locked_in'}
		<path class="tgv-s tgv-clasp" d="M8 10V6.6a4 4 0 0 1 8 0V10" />
		<path class="tgv-s" d="M4.5 10h15v8a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3z" />
		<path class="tgv-s tgv-ice" d="M12 12.6v5.8M9.5 14.05l5 2.9M14.5 14.05l-5 2.9" />
	{:else if id === 'illiquid'}
		<g class="tgv-stone">
			<path class="tgv-f" d="M5.4 20 5 11.4 8.2 5.6l5.2-2.4 5 4.6.6 12.2z" />
			<path class="tgv-cut" d="M8.2 5.6l3.2 5.2 7-3M11.4 10.8 10.6 20" />
		</g>
		<path class="tgv-s" d={HOLLOW} />
	{:else if id === 'immovable'}
		<g class="tgv-house">
			<path class="tgv-s" d="M5.5 16V4a1 1 0 0 1 1-1h11a1 1 0 0 1 1 1v12" />
			<path class="tgv-s" d="M10 7.2h.01M14 7.2h.01M10 11.4h.01M14 11.4h.01" />
		</g>
		<path class="tgv-s" d="M1.8 16h20.4" />
		<path class="tgv-s" d="M7 19l-2 2.6M13 19l-2 2.6M19 19l-2 2.6" />
	{:else}
		<path class="tgv-s" d="M2 20.4h20" />
		<path class="tgv-s tgv-dash1" d="M1.8 9.5h3.6" />
		<path class="tgv-s tgv-dash2" d="M3 14.4h2.4" />
		<g class="tgv-box">
			<rect class="tgv-s" x="9" y="6.4" width="11.5" height="14" rx="1.5" />
			<path class="tgv-s" d="M14.75 6.4v4" />
		</g>
	{/if}
</svg>
