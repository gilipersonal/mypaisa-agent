<script lang="ts">
	// Debts (MA-214): the list and the record beside it are one screen across `/debts` and `/debts/<id>`, held by
	// this layout so the list keeps its place, its scroll and its filters while a record is chosen; each record still
	// has its own address, so Back works. The pages under it only name the window.
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import DebtsScreen from '#lib/components/records/DebtsScreen.svelte';

	let { children }: { children: Snippet } = $props();
</script>

<DebtsScreen id={page.params.id} />
{@render children()}
