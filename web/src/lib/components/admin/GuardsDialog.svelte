<script lang="ts">
	// Change the guards (MA-116; Web v4 · Admin center 1a section 3): a member's share of the ceiling, the day's
	// multiple of the daily average and a run's model calls, so one bad hour cannot spend a month.
	import { untrack } from 'svelte';
	import Gauge from '@lucide/svelte/icons/gauge';
	import Shield from '@lucide/svelte/icons/shield';
	import Users from '@lucide/svelte/icons/users';
	import type { ClaudeSpend, Outcome } from '#lib/api/admin.ts';
	import AdminDialog from './AdminDialog.svelte';
	import BeforeAfter from './BeforeAfter.svelte';
	import Cons from './Cons.svelte';
	import MiniStep from './MiniStep.svelte';
	import Money from './Money.svelte';
	import { usd } from './rich.ts';
	import SecondCheck from './SecondCheck.svelte';
	import { guardsPreview } from './spend.ts';

	let { spend, onclose, ondone }: { spend: ClaudeSpend; onclose: () => void; ondone: (o: Outcome) => void } = $props();

	let share = $state(untrack(() => spend.memberShare));
	let dayTimes = $state(untrack(() => spend.dayTimes));
	let calls = $state(untrack(() => spend.calls));
	const p = $derived(guardsPreview({ share, dayTimes, calls }, spend));
	const ceiling = untrack(() => Number(spend.ceiling));
	const wasEach = untrack(() => Math.round((ceiling * spend.memberShare) / 100));
</script>

<AdminDialog title="Change the guards" icon={Shield} {onclose}>
	<div>
		<MiniStep
			bind:value={share}
			title="A member"
			sub={share === spend.memberShare
				? 'a share of the ceiling, each'
				: `a share of the ceiling, each · was ${String(spend.memberShare)}%, $${String(wasEach)}`}
			shown="{share}%"
			step={5}
			min={10}
			max={100}
			changed={share !== spend.memberShare}
		/>
		<MiniStep
			bind:value={dayTimes}
			title="A day"
			sub={`${String(dayTimes)} × the daily average, about $${String(p.day)}`}
			shown="{dayTimes} ×"
			min={1}
			max={10}
			changed={dayTimes !== spend.dayTimes}
		/>
		<MiniStep
			bind:value={calls}
			title="A run"
			sub="model calls before a loop stops"
			shown={String(calls)}
			min={1}
			max={30}
			changed={calls !== spend.calls}
		/>
	</div>
	{#each p.ba as b, i (i)}<BeforeAfter was={b.was} now={b.now} />{/each}
	{#if !p.off}
		<Cons items={p.cons.map((w, i) => ({ icon: i === 0 ? Users : Gauge, words: w }))} />
	{:else}
		<p class="mp-foot mp-ink2 pp">Each member’s share is <Money amt={usd(p.each)} /> now.</p>
	{/if}
	<SecondCheck
		what={p.what}
		action={p.off ? undefined : { kind: 'guards', share, dayTimes, calls }}
		off={p.off}
		{ondone}
	/>
</AdminDialog>
