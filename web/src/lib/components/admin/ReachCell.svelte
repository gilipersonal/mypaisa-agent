<script lang="ts">
	// One cell of Where alerts go: Always (the app; it cannot be turned off), All, Off or Their own. Being changed, a push
	// or email cell is a button that steps to its next value, and a changed cell carries the focus ring until confirmed.
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Lock from '@lucide/svelte/icons/lock';
	import Minus from '@lucide/svelte/icons/minus';
	import User from '@lucide/svelte/icons/user';
	import type { Reach } from '#lib/api/admin.ts';
	import { cellWord } from './routing.ts';

	let {
		reach,
		label,
		changed = false,
		onpress
	}: { reach: Reach; label?: string; changed?: boolean; onpress?: (() => void) | undefined } = $props();
	const cls = $derived(reach === 'Always' ? 'fix' : reach === 'Off' ? 'off' : '');
</script>

{#snippet inner()}
	{#if reach === 'Always'}<Lock class="lc" aria-hidden="true" />{:else if reach === 'All'}<Check
			class="lc"
			aria-hidden="true"
		/>{:else if reach === 'Off'}<Minus class="lc" aria-hidden="true" />{:else}<User
			class="lc"
			aria-hidden="true"
		/>{/if}{cellWord(reach)}
{/snippet}

{#if onpress}
	<button
		type="button"
		class="ad-mc {cls}"
		class:chgd={changed}
		aria-label="{label}: {cellWord(reach)}. Change it"
		onclick={onpress}
	>
		{@render inner()}<ChevronDown class="lc chv" aria-hidden="true" />
	</button>
{:else}
	<span class="ad-mc {cls}">{@render inner()}</span>
{/if}
