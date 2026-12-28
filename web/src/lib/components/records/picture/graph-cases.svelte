<script lang="ts">
	// For the tests only (MA-489): a holding, a monthly fund or a graph with its strip inside the shell's privacy and
	// actions, so a test can draw one with a part lit or a figure tried, and read what a member sees and hears.
	import { provideShell } from '#lib/components/shell/actions.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { LedgerTab } from '../accounts.ts';
	import type { HeldSheet } from './graph-samples.ts';
	import Graph from './Graph.svelte';
	import GraphStrip from './GraphStrip.svelte';
	import Holding from './Holding.svelte';
	import { PicState } from './pic.svelte.ts';
	import Plan from './Plan.svelte';

	let {
		sheet,
		lit,
		tried,
		masked = false
	}: { sheet: HeldSheet; lit?: string; tried?: number; masked?: boolean } = $props();
	const pic = new PicState(() => sheet.picture);
	// svelte-ignore state_referenced_locally (a case is drawn once, as it was asked for)
	{
		const hidden = masked ? '1' : null;
		providePrivacy(new PrivacyMode({ getItem: () => hidden, setItem: () => undefined, removeItem: () => undefined }));
		if (lit !== undefined) pic.lit = lit;
		if (tried !== undefined) {
			pic.trying = true;
			pic.stop = sheet.trail?.whatIf?.stops[tried];
		}
	}
	provideShell({ openChat: () => undefined, compose: () => undefined, attachFile: () => undefined });
	const draw = $derived(sheet.picture.draw);
</script>

{#if draw.kind === 'holding'}
	<Holding {draw} {sheet} {pic} {masked} />
{:else if draw.kind === 'plan'}
	<Plan {draw} {sheet} {pic} {masked} />
{:else}
	<Graph {draw} {sheet} {pic} {masked} />
	<GraphStrip {draw} {sheet} {pic} {masked}>
		{#snippet ledger(tab: LedgerTab, opens: string)}<button data-tab={tab}>{opens}</button>{/snippet}
	</GraphStrip>
{/if}
