<script lang="ts">
	// Change the steps (MA-116; Web v4 · Admin center 1a section 3): where on the ladder each step starts, by five
	// points; each stays above the one below it, five points apart at least, and Templates only stays at the ceiling.
	import { untrack } from 'svelte';
	import Gauge from '@lucide/svelte/icons/gauge';
	import Layers from '@lucide/svelte/icons/layers';
	import type { ClaudeSpend, Outcome } from '#lib/api/admin.ts';
	import AdminDialog from './AdminDialog.svelte';
	import BeforeAfter from './BeforeAfter.svelte';
	import Cons from './Cons.svelte';
	import MiniStep from './MiniStep.svelte';
	import Money from './Money.svelte';
	import { usd } from './rich.ts';
	import SecondCheck from './SecondCheck.svelte';
	import { stepsPreview } from './spend.ts';

	let { spend, onclose, ondone }: { spend: ClaudeSpend; onclose: () => void; ondone: (o: Outcome) => void } = $props();

	const ceiling = untrack(() => Number(spend.ceiling));
	let heads = $state(untrack(() => spend.steps.heads));
	let savers = $state(untrack(() => spend.steps.savers));
	let essentials = $state(untrack(() => spend.steps.essentials));
	const p = $derived(stepsPreview({ heads, savers, essentials }, spend));
	const at = (q: number) => Math.round((ceiling * q) / 100);
	const subOf = (now: number, was: number) =>
		`at $${String(at(now))} of $${String(ceiling)}${now === was ? '' : ` · was ${String(was)}%, $${String(at(was))}`}`;
</script>

<AdminDialog title="Change the steps" icon={Layers} {onclose}>
	<div>
		<MiniStep
			bind:value={heads}
			title="A heads-up"
			sub={subOf(heads, spend.steps.heads)}
			shown="{heads}%"
			step={5}
			min={5}
			max={85}
			changed={heads !== spend.steps.heads}
		/>
		<MiniStep
			bind:value={savers}
			title="Savers"
			sub={subOf(savers, spend.steps.savers)}
			shown="{savers}%"
			step={5}
			min={10}
			max={90}
			changed={savers !== spend.steps.savers}
		/>
		<MiniStep
			bind:value={essentials}
			title="Essentials only"
			sub={subOf(essentials, spend.steps.essentials)}
			shown="{essentials}%"
			step={5}
			min={15}
			max={95}
			changed={essentials !== spend.steps.essentials}
		/>
		<div class="ad-srow">
			<div class="rtx">
				<div class="mp-sub mp-w6">Templates only</div>
				<div class="mp-foot mp-ink2">at the ceiling, <Money amt={usd(ceiling)} /> · fixed</div>
			</div>
			<span class="ad-mini"><span class="v">100%</span></span>
		</div>
	</div>
	{#each p.ba as b, i (i)}<BeforeAfter was={b.was} now={b.now} />{/each}
	<Cons items={p.cons.map((w, i) => ({ icon: i === 0 ? Gauge : Layers, words: w }))} />
	<SecondCheck
		what={p.what}
		action={p.off ? undefined : { kind: 'steps', heads, savers, essentials }}
		off={p.off}
		{ondone}
	/>
</AdminDialog>
