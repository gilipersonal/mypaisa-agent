<script lang="ts">
	// An account with one balance and a total put in, but no dates (MA-459; board Investments 1a, put in known, no dates):
	// the two as bars on one scale instead of a curve, since nothing says when, and what to send for the curve. The button
	// opens the chat with the question, never a form.
	import { useShell } from '#lib/components/shell/actions.ts';
	import type { WentInSection } from '#lib/wealth/records.ts';
	import Money from './Money.svelte';

	let { section, id }: { section: WentInSection; id: string } = $props();
	const shell = useShell();
</script>

<section class="sec" aria-labelledby={id}>
	<div class="ctl">
		<h3 {id} class="mp-hl m-0">{section.title}</h3>
		<span class="mp-foot mp-ink2">{section.aside}</span>
	</div>
	<div class="iv-two">
		{#each section.rows as r, i (r.label)}
			<div class="iv-pb">
				<span class="mp-foot mp-ink2">{r.label}</span>
				<span class="iv-bar" aria-hidden="true">
					<i class={i === 0 ? 'in' : 'val'} style:width="{r.share * 100}%"></i>
				</span>
				<span class="mp-sub mp-w6 nowrap"><Money fig={r.fig} /></span>
			</div>
		{/each}
	</div>
	<div class="iv-ask">
		<p class="mp-sub pp">{section.text}</p>
		{#if section.ask}
			{@const ask = section.ask}
			<button
				type="button"
				class="mp-btn mp-btn-tinted min-h-11"
				title="Opens the chat"
				onclick={() => {
					shell.openChat(ask);
				}}
			>
				Send them in the chat
			</button>
		{/if}
	</div>
</section>
