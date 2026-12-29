<script lang="ts">
	// A debt's own page in the look Tickets out (1c) (MA-496). Its lane draws it here.
	import type { DebtLookProps } from '../../props.ts';

	let { drawn }: DebtLookProps = $props();
</script>

<p>{drawn.title}</p>
