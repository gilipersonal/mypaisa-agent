<script lang="ts">
	// What we own, taken apart three ways (MA-497, 3a): by kind, by member and by country, each line with its figure, its
	// part of the whole and its strip of the five kinds. A kind goes to its island; a member or a country keeps every
	// island to their part of it, and the picture shrinks to it.
	import MiniIsle from '#lib/components/isles/MiniIsle.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Isles, IslesOf } from '#lib/wealth/isles.ts';
	import type { KindId } from '#lib/wealth/records.ts';
	import Money from '../Money.svelte';

	let {
		isles,
		who,
		where,
		onkind,
		onwho,
		onwhere
	}: {
		isles: Isles;
		who: string | undefined;
		where: string | undefined;
		onkind: (id: KindId) => void;
		onwho: (id: string) => void;
		onwhere: (id: string) => void;
	} = $props();
	const privacy = usePrivacy();
	const even = $derived(isles.even === true || privacy.on);
	const toneOf = (id: KindId) => isles.kinds.find((k) => k.id === id)?.tone ?? 'c1';
</script>

{#snippet part(p: IslesOf, chosen: string | undefined, onpick: (id: string) => void)}
	<button
		type="button"
		class="isl-row asl-of"
		aria-pressed={chosen === p.id}
		data-testid={TestIDs.isleKeep}
		data-keep={p.id}
		onclick={() => {
			onpick(p.id);
		}}
	>
		<span class="isl-nm">{p.label}</span>
		<span class="isl-am"><Money fig={p.fig} /></span>
		<span class="isl-no">{p.pct}&nbsp;· {p.count}</span>
		{#if p.alt}<span class="isl-al"><Money fig={p.alt} /></span>{/if}
		{#if !even}
			<span class="asl-strip" aria-hidden="true">
				{#each p.kinds as k (k.id)}
					<i class="isl-{toneOf(k.id)}" style:flex={Math.max(0.004, k.share).toFixed(4)}></i>
				{/each}
			</span>
		{/if}
	</button>
{/snippet}

<h3 class="asl-gh">By kind</h3>
{#each isles.kinds as k (k.id)}
	<button
		type="button"
		class="isl-row pic"
		data-testid={TestIDs.isleKeep}
		data-keep={k.id}
		onclick={() => {
			onkind(k.id);
		}}
	>
		<span class="isl-mk">
			<MiniIsle kind={k.id} tone={k.tone} size={even ? 32 : Math.max(9, 38 * Math.sqrt(k.part))} />
		</span>
		<span class="isl-nm">{k.label}</span>
		<span class="isl-am"><Money fig={k.fig} /></span>
		<!-- the sheet's own title says of what -->
		<span class="isl-no">{k.count}&nbsp;· {k.pct.split(' ')[0]}</span>
		{#if k.alt}<span class="isl-al"><Money fig={k.alt} /></span>{/if}
	</button>
{/each}
{#if isles.members.length > 0}
	<h3 class="asl-gh">Whose</h3>
	{#each isles.members as m (m.id)}{@render part(m, who, onwho)}{/each}
{/if}
{#if isles.places.length > 0}
	<h3 class="asl-gh">Where</h3>
	{#each isles.places as p (p.id)}{@render part(p, where, onwhere)}{/each}
{/if}
