<script lang="ts">
	// What an option looks like (MA-502): in a line its small picture on a plate; on a card of its kind's own colour the
	// thing large on its island, drawn flat on Assets and as Debts draws it there. It fills the box it is given, and it says
	// nothing by itself: the words beside it do.
	import '#lib/styles/isles.css';
	import '#lib/styles/debts-tint.css';
	import Pic from '#lib/pictures/Pic.svelte';
	import Isle from '../debts/isle/Isle.svelte';
	import { GROUND } from '../isles/mini.ts';
	import type { FindPic } from './types.ts';

	let { pic, large = false }: { pic: FindPic; large?: boolean } = $props();
</script>

{#if !large}
	<Pic what={pic.what} look={pic.look} size={48} />
{:else if pic.debt}
	<Isle {...pic.debt} size={220} pale />
{:else}
	<span class="fnd-isle">
		<svg class="isl-mini" viewBox="-51 -74 102 122" aria-hidden="true">
			{#each GROUND as [paint, d] (paint)}<path class="isl-{paint}" {d} />{/each}
		</svg>
		<Pic what={pic.what} look={pic.look} />
	</span>
{/if}
