<script lang="ts">
	// Assets (MA-217): the list and the record beside it are one screen across `/assets` and `/assets/<id>`, held by
	// this layout so the list keeps its place, its scroll and its filters while a record is chosen; each record still
	// has its own address, so Back works. The pages under it only name the window.
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import AssetsScreen from '#lib/components/records/AssetsScreen.svelte';

	let { children }: { children: Snippet } = $props();
</script>

<AssetsScreen id={page.params.id} />
{@render children()}
