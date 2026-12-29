<script lang="ts">
	// The credit card, drawn as a card of paper hills in the page's navy (MA-496, 1d). It carries only what is on record: its
	// name and whose it is. On a line of a list it is small and bare, since the line says both.
	let {
		name = '',
		who = '',
		small = false,
		nth = 0
	}: {
		name?: string;
		who?: string;
		small?: boolean;
		/** Which of the list's it is: its sun stands in another place with each. */
		nth?: number;
	} = $props();
	const RINGS = [4, 3, 2, 1];
	const cx = $derived(236 - (nth % 3) * 74);
</script>

<div class="dr-cc" class:small aria-hidden={small ? 'true' : undefined}>
	<svg viewBox="0 0 300 189" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
		<rect class="cc-0" width="300" height="189" />
		{#each RINGS as i (i)}<circle class="cc-r" {cx} cy="150" r={26 + i * 30} style:--p="{34 - i * 6}%" />{/each}
		<circle class="cc-sun" {cx} cy="150" r="25" />
		<path class="cc-1" d="M0 150 L46 108 L78 134 L120 88 L176 146 L206 128 L300 170 V189 H0 Z" />
		<path class="cc-1l" d="M120 88 L128 108 L120 118 L132 146 H176 Z M46 108 L52 124 L48 150 H78 V134 Z" />
		<path class="cc-2" d="M0 172 L60 150 L130 171 L200 158 L300 176 V189 H0 Z" />
	</svg>
	{#if !small}<b>{name}</b>{/if}
	<svg class="cc-chip" viewBox="0 0 34 26" aria-hidden="true">
		<rect x="0.75" y="0.75" width="32.5" height="24.5" rx="5" />
		<path d="M0 9 H11 M0 17 H11 M34 9 H23 M34 17 H23 M11 1 V25 M23 1 V25 M11 13 H23" />
	</svg>
	{#if !small}<span>{who}</span>{/if}
</div>
