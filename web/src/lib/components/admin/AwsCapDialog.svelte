<script lang="ts">
	// Change the AWS cap (MA-137; Web v4 · Admin center 1a section 4): the cap in pounds, and whether its 80% and 100%
	// steps pause what they name. The 50% step always tells the admins, so its switch is fixed on. The cap stays under
	// AWS Budgets' backstop, which Terraform makes.
	import { untrack } from 'svelte';
	import OctagonX from '@lucide/svelte/icons/octagon-x';
	import Server from '@lucide/svelte/icons/server';
	import Shield from '@lucide/svelte/icons/shield';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import type { AwsSpend, Outcome } from '#lib/api/admin.ts';
	import AdminDialog from './AdminDialog.svelte';
	import BeforeAfter from './BeforeAfter.svelte';
	import Cons from './Cons.svelte';
	import { gbp } from './rich.ts';
	import SecondCheck from './SecondCheck.svelte';
	import { awsPreview } from './spend.ts';
	import Stepper from './Stepper.svelte';
	import Words from './Words.svelte';

	let { aws, onclose, ondone }: { aws: AwsSpend; onclose: () => void; ondone: (o: Outcome) => void } = $props();

	const current = untrack(() => Number(aws.cap));
	let cap = $state(current);
	let pauseAt80 = $state(untrack(() => aws.pauseAt80));
	let pauseAt100 = $state(untrack(() => aws.pauseAt100));
	const p = $derived(awsPreview(cap, pauseAt80, pauseAt100, aws));

	function flip(percent: number) {
		if (percent === 80) pauseAt80 = !pauseAt80;
		if (percent === 100) pauseAt100 = !pauseAt100;
	}
</script>

<AdminDialog title="Change the AWS cap" icon={Server} {onclose}>
	<Stepper
		bind:value={cap}
		sign="£"
		step={5}
		label="The AWS cap, in pounds"
		sub={cap === current ? 'the cap · unchanged' : `typed · from £${String(current)}`}
		state={p.state}
	/>
	{#if p.refusal}
		<div class="ad-errl" role="alert">
			<OctagonX class="lc" aria-hidden="true" /><span><Words words={p.refusal} /></span>
		</div>
	{/if}
	{#if p.capChanged && p.state === 'ok'}<BeforeAfter was={[gbp(current), ' cap']} now={[gbp(cap), ' cap']} />{/if}
	<div>
		{#each p.steps as s (s.percent)}
			<div class="ad-srow">
				<span class="p">{s.percent}%</span>
				<div class="rtx">
					<div class="mp-sub mp-w6">{s.title}</div>
					<div class="mp-foot mp-ink2"><Words words={s.at} /></div>
				</div>
				<button
					type="button"
					class="mp-switch"
					class:on={s.on}
					role="switch"
					aria-checked={s.on}
					aria-label={s.title}
					aria-disabled={s.fixed ? true : undefined}
					onclick={() => {
						flip(s.percent);
					}}
				>
					<span class="mp-switch-k"></span>
				</button>
			</div>
		{/each}
		<div class="ad-srow">
			<span class="p">Never</span>
			<div class="rtx"><div class="mp-sub">The alerts, the check-ins and the chat.</div></div>
		</div>
	</div>
	{#if p.switchBa}<BeforeAfter was={p.switchBa.was} now={p.switchBa.now} />{/if}
	{#if p.warn}
		<div class="ad-warn">
			<span class="wt"><TriangleAlert class="lc" aria-hidden="true" /><span><Words words={p.warn.title} /></span></span>
			<span><Words words={p.warn.words} /></span>
		</div>
	{/if}
	{#if p.cons.length}
		<Cons items={p.cons.map((w, i) => ({ icon: i === 0 ? Server : Shield, words: w }))} />
	{/if}
	<SecondCheck
		what={p.what}
		action={p.off ? undefined : { kind: 'aws-cap', gbp: cap, pauseAt80, pauseAt100 }}
		off={p.off}
		{ondone}
	/>
</AdminDialog>
