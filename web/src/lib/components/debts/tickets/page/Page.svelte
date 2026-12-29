<script lang="ts">
	// The Debts page in the look Tickets out (1c) (MA-496). Its lane draws it here.
	import type { DebtsLookProps } from '../../props.ts';

	let { page }: DebtsLookProps = $props();
</script>

<p>{page.drawn.debts.length}</p>
