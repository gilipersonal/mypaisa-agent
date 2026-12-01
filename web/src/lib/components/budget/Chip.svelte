<script lang="ts">
	// A small chip on the Budget page (MA-96): Open, Closed, "▲ £436 above plan", "added Thu 5 Nov", "not final".
	import type { BudgetChip } from '#lib/wealth/budget.ts';
	import BudgetSaid from './BudgetSaid.svelte';

	let { chip }: { chip: BudgetChip } = $props();
	const CLASS: Record<BudgetChip['tone'], string> = {
		add: 'mp-add',
		hold: 'mp-hold',
		neutral: 'mp-neutral',
		watch: 'mp-pause',
		plain: 'mp-neutral'
	};
</script>

<span class="mp-chip chip-s {CLASS[chip.tone]}"><BudgetSaid parts={chip.text} /></span>
