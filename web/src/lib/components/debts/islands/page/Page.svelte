<script lang="ts">
	// The Debts page in the look Floating islands (1b) (MA-496). Its lane draws it here.
	import type { DebtsLookProps } from '../../props.ts';

	let { page }: DebtsLookProps = $props();
</script>

<p>{page.drawn.debts.length}</p>
