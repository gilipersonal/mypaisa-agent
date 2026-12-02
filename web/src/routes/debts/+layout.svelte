<script lang="ts">
	// Debts (MA-214): the list and the record beside it are one screen across `/debts` and `/debts/<id>`, held by
	// this layout so the list keeps its place and its opened kind while a record is chosen; each record still has its
	// own address, so Back works. A kind's page of its own, `/debts/kind/<kind>`, is its own screen (MA-381). The pages
	// under it only name the window.
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import DebtsScreen from '#lib/components/records/DebtsScreen.svelte';
	import KindScreen from '#lib/components/records/KindScreen.svelte';

	let { children }: { children: Snippet } = $props();
</script>

{#if page.params.kind !== undefined}
	<KindScreen which="debts" kind={page.params.kind} />
{:else}
	<DebtsScreen id={page.params.id} />
{/if}
{@render children()}
