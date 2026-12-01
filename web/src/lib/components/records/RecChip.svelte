<script lang="ts">
	// A record's chip (MA-217, MA-214): what it is (Liquid, Locked) or what is due on it, in the tone of its state. With
	// amounts hidden a chip that names an amount says what it says without it ("SIP on the 10th").
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { RecChip } from '#lib/wealth/records.ts';
	import RecIcon from './RecIcon.svelte';
	import Words from './Words.svelte';

	let { chip, small = false }: { chip: RecChip; small?: boolean } = $props();
	const privacy = usePrivacy();
	const tone = $derived(
		chip.tone === 'liquid' || chip.tone === 'hold'
			? 'mp-hold'
			: chip.tone === 'add'
				? 'mp-add'
				: chip.tone === 'pause'
					? 'mp-pause'
					: 'mp-neutral'
	);
</script>

<span class="mp-chip {tone}" class:chip-s={small}>
	{#if chip.icon}<RecIcon name={chip.icon} small />{/if}{#if privacy.on && chip.hidden}{chip.hidden}{:else}<Words
			text={chip.text}
		/>{/if}
</span>
