<script lang="ts">
	// The milestones (board 1a): what the records say will happen within the horizon, each with the shape it has on the
	// line above (a dot, a tick or a square), its day, and the amount it pays or the payment it frees. A long list folds
	// as every list does (MA-381, option a): more than twelve show the first eight (five on a phone), then the rest as
	// one line and "Show all", in the page's own flow.
	import { MediaQuery } from 'svelte/reactivity';
	import MoreLine from '#lib/components/audit/MoreLine.svelte';
	import { FOLD_OVER, OPEN_ROWS, OPEN_ROWS_PHONE, capped, moreWords } from '#lib/components/audit/fold.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Milestone } from '#lib/wealth/projection.ts';
	import Icon from './Icon.svelte';

	let { milestones }: { milestones: Milestone[] } = $props();

	const phone = new MediaQuery('(max-width: 599px)', false);
	let all = $state(false);
	const folds = $derived(milestones.length > FOLD_OVER);
	const part = $derived(
		folds ? capped(milestones, phone.current ? OPEN_ROWS_PHONE : OPEN_ROWS, all) : { shown: milestones, rest: 0 }
	);
	const count = (n: number) => `${String(n)} ${n === 1 ? 'milestone' : 'milestones'}`;
</script>

<section class="mp-card cpad" aria-labelledby="pj-milestones" data-testid={TestIDs.projectionMilestones}>
	<div class="ch">
		<h2 id="pj-milestones" class="mp-hl">Milestones</h2>
		<span class="mp-foot mp-ink2">from the records, on the line above</span>
	</div>
	<ul>
		{#each part.shown as m (m.id)}
			<li class="lrow">
				<span class="mp-icontile mp-neutral"><Icon name={m.icon} small /></span>
				<div class="rtx flex flex-col">
					<span class="mp-sub mp-w6">{m.title}</span>
					<span class="lsub mp-foot mp-ink2">
						<span class="mk" aria-hidden="true"><i class="mk-{m.shape}"></i></span>
						<span class="nowrap">{m.when}</span>
						{#if m.note ?? m.noteFig}
							<span aria-hidden="true">·</span>
							<span>
								{m.note ?? ''}{#if m.noteFig}<Amount fig={m.noteFig} />{/if}
							</span>
						{/if}
					</span>
				</div>
				<span class="mp-foot mp-ink2 lrv">
					{#if m.fig}<Amount fig={m.fig} />{/if}
				</span>
			</li>
		{/each}
	</ul>
	{#if folds && (part.rest > 0 || all)}
		<MoreLine
			cls="plv-more"
			words={moreWords(part.rest, count(milestones.length))}
			all={`Show all ${count(milestones.length)}`}
			expanded={all}
			of="Milestones"
			onToggle={() => (all = !all)}
		/>
	{/if}
</section>
