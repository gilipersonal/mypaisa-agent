<script lang="ts">
	// Debts (MA-214): the list and a loan are one screen across `/debts` and `/debts/<id>`, held by this layout so the
	// list keeps its place and its opened kind while a loan has the page (MA-473); each has its own address, so Back
	// works. `/debts/kind/<kind>` is the same page with that kind's list open over it
	// (MA-465). The pages under it only name the window.
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import DebtsScreen from '#lib/components/records/DebtsScreen.svelte';

	let { children }: { children: Snippet } = $props();
</script>

<DebtsScreen id={page.params.id} kind={page.params.kind} />
{@render children()}
