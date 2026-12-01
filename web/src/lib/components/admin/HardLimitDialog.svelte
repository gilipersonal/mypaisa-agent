<script lang="ts">
	// Type the hard limit (MA-116; Web v4 · Admin center 1a section 3): MyPaisa holds no Console admin key, so prod's
	// spend limit in the Claude Console is typed here, never read. The ceiling can then go up to it.
	import { untrack } from 'svelte';
	import Gauge from '@lucide/svelte/icons/gauge';
	import Keyboard from '@lucide/svelte/icons/keyboard';
	import OctagonX from '@lucide/svelte/icons/octagon-x';
	import Server from '@lucide/svelte/icons/server';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import type { ClaudeSpend, Outcome } from '#lib/api/admin.ts';
	import AdminDialog from './AdminDialog.svelte';
	import BeforeAfter from './BeforeAfter.svelte';
	import Cons from './Cons.svelte';
	import { usd } from './rich.ts';
	import SecondCheck from './SecondCheck.svelte';
	import { hardLimitPreview } from './spend.ts';
	import Stepper from './Stepper.svelte';
	import Words from './Words.svelte';

	let { spend, onclose, ondone }: { spend: ClaudeSpend; onclose: () => void; ondone: (o: Outcome) => void } = $props();

	const current = untrack(() => Number(spend.hard));
	let value = $state(current);
	const p = $derived(hardLimitPreview(value, spend));
	const icons = $derived(p.pastCredit ? [Keyboard, Gauge, TriangleAlert, Server] : [Keyboard, Gauge, Server]);
</script>

<AdminDialog title="Type the hard limit" icon={Keyboard} {onclose}>
	<Stepper
		bind:value
		sign="$"
		label="Prod’s hard limit, in dollars"
		sub="typed · what the Console says now"
		state={p.state}
	/>
	{#if p.refusal}
		<div class="ad-errl" role="alert">
			<OctagonX class="lc" aria-hidden="true" /><span><Words words={p.refusal} /></span>
		</div>
	{/if}
	{#if p.state === 'ok'}
		<BeforeAfter was={[usd(current), ' hard limit']} now={[usd(value), ' hard limit']} />
		<Cons items={p.cons.map((w, i) => ({ icon: icons[i] ?? Keyboard, words: w }))} />
	{/if}
	<SecondCheck what={p.what} action={p.off ? undefined : { kind: 'hard-limit', usd: value }} off={p.off} {ondone} />
</AdminDialog>
