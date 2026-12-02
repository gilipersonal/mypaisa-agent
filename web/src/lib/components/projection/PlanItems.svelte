<script lang="ts">
	// The plan items (boards 1a, P2 and P6): the admin's future one-offs and recurring flows, each a square on the line.
	// An admin corrects one in place, the one way every page does (MA-201, f1), and adds one only in the chat; a member
	// who is not an admin sees them plain, with the board's note and no pencil.
	import Lock from '@lucide/svelte/icons/lock';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import EditFigure from '#lib/components/correct/EditFigure.svelte';
	import Editor from '#lib/components/correct/Editor.svelte';
	import { useCorrections } from '#lib/components/correct/queue.svelte.ts';
	import SavedLine from '#lib/components/correct/SavedLine.svelte';
	import Waiting from '#lib/components/correct/Waiting.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { maskedMoney } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import { fromSpec } from '#lib/wealth/edit.ts';
	import type { Projection } from '#lib/wealth/projection.ts';
	import type { Correcting } from './correcting.ts';
	import Icon from './Icon.svelte';

	let { plan, c, onAdd }: { plan: Projection['plan']; c: Correcting; onAdd: () => void } = $props();

	const privacy = usePrivacy();
	const corrections = useCorrections();
</script>

<div class="pstack tight">
	<section class="mp-card cpad" aria-labelledby="pj-plan" data-testid={TestIDs.projectionPlan}>
		<div class="ch">
			<h2 id="pj-plan" class="mp-hl">Plan items</h2>
			<span class="mp-foot mp-ink2">{plan.aside}</span>
		</div>
		<ul>
			{#each plan.items as p (p.id)}
				{@const open = p.edit !== undefined && c.editing('plan', p.id)}
				<li>
					<div class="lrow">
						<span class="mp-icontile mp-neutral"><Icon name={p.icon} small /></span>
						<div class="rtx flex flex-col">
							<span class="mp-sub mp-w6">{p.title}</span>
							<span class="lsub mp-foot mp-ink2">
								<span class="mk" aria-hidden="true"><i class="mk-square"></i></span><span>{p.when}</span>
							</span>
							{#if p.corrected}
								<span class="as-s done">
									<span class="src"><Icon name="member" />{p.corrected.by}</span>
									<span class="mp-foot mp-ink2">
										{p.corrected.was}
										{#if p.corrected.wasFig}<Amount fig={p.corrected.wasFig} />{/if}
									</span>
								</span>
							{/if}
						</div>
						{#if p.edit}
							<span class="fig">
								<EditFigure
									id="pj-fig-plan-{p.id}"
									label="Correct {p.title}: {p.fig.pre ?? ''}{maskedMoney(p.fig.amount, p.fig.currency, privacy.on, {
										whole: true
									})}"
									{open}
									onclick={() => {
										c.open('plan', p.id);
									}}
								>
									<Amount fig={p.fig} />
								</EditFigure>
							</span>
						{:else}
							<span class="fig"><Amount fig={p.fig} /></span>
						{/if}
					</div>
					{#if open && p.edit}
						{@const spec = p.edit}
						<Editor
							edit={fromSpec(spec)}
							error={c.error}
							busy={c.busy}
							onSave={(v: string) => {
								c.save(spec, v);
							}}
							onCancel={() => {
								c.cancel();
							}}
						/>
					{/if}
					<Waiting key="plan:{p.id}" />
					{#if plan.saved?.id === p.id && !open}
						<SavedLine saved={plan.saved} head={corrections.head(`plan:${p.id}`)} />
					{/if}
				</li>
			{/each}
		</ul>
		{#if plan.canAdd}
			<button type="button" class="mp-btn mp-btn-tinted mp-btn-small addp" onclick={onAdd}>
				<MessageCircle class="lc lc-s" aria-hidden="true" />Add a plan item in the chat
			</button>
		{/if}
		{#if plan.note}
			<div class="note below" data-testid={TestIDs.correctLock}>
				<Lock class="lc" aria-hidden="true" /><span class="mp-foot mp-ink2">{plan.note}</span>
			</div>
		{/if}
	</section>
</div>
