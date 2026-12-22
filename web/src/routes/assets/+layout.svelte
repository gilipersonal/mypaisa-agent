<script lang="ts">
	// Assets (MA-217): the list and the record beside it are one screen across `/assets` and `/assets/<id>`, held by
	// this layout so the list keeps its place and its opened kind while a record is chosen; each record still has its
	// own address, so Back works. Every investment together, `/assets/investments`, sits beside the list as a record does
	// (MA-459). `/assets/kind/<kind>` is the same page with that kind's list open over it
	// (MA-465). The pages under it only name the window.
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import AssetsScreen from '#lib/components/records/AssetsScreen.svelte';

	let { children }: { children: Snippet } = $props();
</script>

<AssetsScreen id={page.params.id} kind={page.params.kind} investments={page.route.id === '/assets/investments'} />
{@render children()}
