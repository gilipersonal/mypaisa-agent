<script lang="ts">
	// Assets (MA-217): the list and the record beside it are one screen across `/assets` and `/assets/<id>`, held by
	// this layout so the list keeps its place and its opened kind while a record is chosen; each record still has its
	// own address, so Back works. Every investment together, `/assets/investments`, sits beside the list as a record does
	// (MA-459). A kind's page of its own, `/assets/kind/<kind>`, is its own screen (MA-381). The pages
	// under it only name the window.
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import AssetsScreen from '#lib/components/records/AssetsScreen.svelte';
	import KindScreen from '#lib/components/records/KindScreen.svelte';

	let { children }: { children: Snippet } = $props();
</script>

{#if page.params.kind !== undefined}
	<KindScreen which="assets" kind={page.params.kind} />
{:else}
	<AssetsScreen id={page.params.id} investments={page.route.id === '/assets/investments'} />
{/if}
{@render children()}
