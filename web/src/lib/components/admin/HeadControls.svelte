<script lang="ts">
	// The Admin center's head carries the appearance and Hide amounts only (decision-admin.md): whose view and the
	// currency do not apply, since Claude is billed in dollars and AWS's cap is set in pounds. The same pills as every
	// page's head (MA-358), from the header's own parts; under 600 px they are icons.
	import { MediaQuery } from 'svelte/reactivity';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import MonitorSmartphone from '@lucide/svelte/icons/monitor-smartphone';
	import Moon from '@lucide/svelte/icons/moon';
	import Sun from '@lucide/svelte/icons/sun';
	import { APPEARANCES, appearanceIcon, appearanceLabel, appearanceOf } from '#lib/components/header/options.ts';
	import PillChoice, { type PillRow } from '#lib/components/header/PillChoice.svelte';
	import '#lib/components/header/header.css';
	import { useAppearance } from '#lib/components/shell/appearance.svelte.ts';
	import type { Appearance } from '#lib/components/shell/palette.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';

	const appearance = useAppearance();
	const privacy = usePrivacy();
	const phone = new MediaQuery('(max-width: 599px)', false);
	const deviceDark = new MediaQuery('(prefers-color-scheme: dark)', false);
	const compact = $derived(phone.current);

	const lookRows: PillRow[] = APPEARANCES.map((a) => ({
		id: a.id,
		title: a.label,
		sub: a.note,
		icon: a.id === 'system' ? MonitorSmartphone : a.id === 'dark' ? Moon : Sun
	}));
	const look = $derived(appearanceOf(appearance.value));
	const LookIcon = $derived(appearanceIcon(appearance.value, deviceDark.current) === 'moon' ? Moon : Sun);
</script>

<div class="vbar" class:vrow={compact} role="toolbar" aria-label="How the money is shown">
	<PillChoice
		value={appearance.value}
		rows={lookRows}
		heading="Appearance"
		label={appearanceLabel(appearance.value)}
		pillClass={compact ? 'vpill sm io' : 'vpill'}
		align="end"
		narrow
		{compact}
		chevron={!compact}
		onChoose={(id: string) => {
			appearance.set(id as Appearance);
		}}
	>
		{#snippet pill()}<LookIcon class="lc" aria-hidden="true" />{#if !compact}<span>{look.label}</span>{/if}{/snippet}
	</PillChoice>
	<button
		type="button"
		class={compact ? 'vpill tog sm io' : 'vpill tog'}
		aria-pressed={privacy.on}
		aria-label="Hide amounts"
		onclick={() => {
			privacy.toggle();
		}}
	>
		{#if privacy.on}<EyeOff class="lc" aria-hidden="true" />{:else}<Eye class="lc" aria-hidden="true" />{/if}
		{#if !compact}<span>Hide amounts</span>{/if}
	</button>
</div>
