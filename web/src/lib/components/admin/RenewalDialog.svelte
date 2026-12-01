<script lang="ts">
	// Renewal day (MA-116; Web v4 · Admin center 1a section 3): the day of the month the cycle renews on, the day the
	// Claude Console's credit renews. This cycle ends early or late to meet it; its ceiling holds to then.
	import { untrack } from 'svelte';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { ordinal, type ClaudeSpend, type Outcome } from '#lib/api/admin.ts';
	import AdminDialog from './AdminDialog.svelte';
	import BeforeAfter from './BeforeAfter.svelte';
	import Cons from './Cons.svelte';
	import SecondCheck from './SecondCheck.svelte';
	import { renewalPreview } from './spend.ts';

	let {
		spend,
		today,
		onclose,
		ondone
	}: { spend: ClaudeSpend; today: string; onclose: () => void; ondone: (o: Outcome) => void } = $props();

	let day = $state(untrack(() => spend.renewalDay));
	const p = $derived(renewalPreview(day, spend, today));
	const uid = $props.id();
	const DAYS = Array.from({ length: 28 }, (_, i) => i + 1);
	const ICONS = [CalendarIcon, RotateCcw, TriangleAlert];
</script>

<AdminDialog title="Renewal day" icon={CalendarIcon} {onclose}>
	<div class="ad-srow">
		<div class="rtx">
			<label class="mp-sub mp-w6" for="{uid}-d">The cycle renews on</label>
			<div class="mp-foot mp-ink2">the day the Claude Console’s credit renews</div>
		</div>
		<select id="{uid}-d" class="ad-sel" class:ok={day !== spend.renewalDay} bind:value={day}>
			{#each DAYS as d (d)}<option value={d}>the {ordinal(d)}</option>{/each}
		</select>
	</div>
	{#if !p.off}
		<BeforeAfter was={[`the ${ordinal(spend.renewalDay)}`]} now={[`the ${ordinal(day)}`]} />
		<Cons items={p.cons.map((w, i) => ({ icon: ICONS[i] ?? CalendarIcon, words: w }))} />
	{/if}
	<SecondCheck what={p.what} action={p.off ? undefined : { kind: 'renewal', day }} off={p.off} {ondone} />
</AdminDialog>
