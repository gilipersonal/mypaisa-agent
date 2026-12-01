<script lang="ts">
	// How a run ended, in words and with a sign, never by colour alone: Failed is a cross and the word.
	import Bell from '@lucide/svelte/icons/bell';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CircleX from '@lucide/svelte/icons/circle-x';
	import Clock from '@lucide/svelte/icons/clock';
	import type { Outcome } from '#lib/api/audit.ts';

	let { out }: { out: Outcome | 'Closed' } = $props();
	const Icon = $derived(out === 'Failed' ? CircleX : out === 'Due' ? Clock : out === 'Alarm' ? Bell : CircleCheck);
</script>

<span class="au-out" class:bad={out === 'Failed'}><Icon class="lc" aria-hidden="true" />{out}</span>
