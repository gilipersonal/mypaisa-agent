<script lang="ts">
	// Each of what the search brought to the front together (MA-502), the largest first, or by when it ends while amounts are
	// hidden: a loan, a card and one that is paid off alike, and every one a press from its own page.
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { inOrder } from '../facts.ts';
	import DebtRow from './DebtRow.svelte';
	import type { Together, Walk } from './walk.svelte.ts';

	let { walk, some }: { walk: Walk; some: Together } = $props();
	const privacy = usePrivacy();
	const debts = $derived(
		inOrder(
			walk.page.drawn.debts.filter((d) => some.ids.includes(d.id)),
			privacy.on
		)
	);
</script>

<ul class="dr-rows">
	{#each debts as d (d.id)}<li><DebtRow {walk} debt={d} look={walk.looks.get(d.id)} /></li>{/each}
</ul>
