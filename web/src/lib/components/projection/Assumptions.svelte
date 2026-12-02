<script lang="ts">
	// The assumptions (boards 1a, P2 and P5): every rate the Projection rests on, in three groups, each with its source
	// and the reason for it. An admin taps a figure to correct it in place, the one way every page does (MA-201, f1): the
	// row opens into the editor, and once saved keeps the audit line under it; saved offline, it waits in this browser.
	// A member who is not an admin sees a lock, a line saying who can, and no pencil. A rate is not money, so Hide
	// amounts leaves it.
	import Lock from '@lucide/svelte/icons/lock';
	import Pencil from '@lucide/svelte/icons/pencil';
	import EditFigure from '#lib/components/correct/EditFigure.svelte';
	import Editor from '#lib/components/correct/Editor.svelte';
	import { useCorrections } from '#lib/components/correct/queue.svelte.ts';
	import SavedLine from '#lib/components/correct/SavedLine.svelte';
	import Waiting from '#lib/components/correct/Waiting.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import { fromSpec } from '#lib/wealth/edit.ts';
	import type { Projection } from '#lib/wealth/projection.ts';
	import Icon from './Icon.svelte';
	import type { Correcting } from './correcting.ts';

	let { assumptions, c }: { assumptions: Projection['assumptions']; c: Correcting } = $props();
	const corrections = useCorrections();
</script>

<div class="pstack tight">
	<section class="mp-card cpad" aria-labelledby="pj-assumptions" data-testid={TestIDs.projectionAssumptions}>
		<div class="ch">
			<h2 id="pj-assumptions" class="mp-hl">Assumptions</h2>
			<span class="mp-foot mp-ink2">each with its source</span>
		</div>
		<div class="note" data-testid={assumptions.locked ? TestIDs.correctLock : undefined}>
			{#if assumptions.locked}
				<Lock class="lc" aria-hidden="true" />
			{:else}
				<Pencil class="lc" aria-hidden="true" />
			{/if}
			<span class="mp-foot mp-ink2">{assumptions.note}</span>
		</div>
		{#each assumptions.groups as group (group.title)}
			<div class="grp">
				<h3 class="mp-over mp-ink2">{group.title}</h3>
				<ul>
					{#each group.rows as row (row.id)}
						{@const open = row.edit !== undefined && c.editing('assumption', row.id)}
						<li>
							<div class="as-row">
								<span class="as-n mp-sub mp-w6">{row.name}</span>
								{#if row.edit}
									<span class="as-f fig">
										<EditFigure
											id="pj-fig-assumption-{row.id}"
											label="Correct {row.name}: {row.value}"
											{open}
											onclick={() => {
												c.open('assumption', row.id);
											}}
										>
											{row.value}
										</EditFigure>
									</span>
								{:else}
									<span class="as-f fig">{row.value}</span>
								{/if}
								{#if !open}
									<span class="as-s">
										<span class="src"><Icon name={row.source.kind} />{row.source.label}</span>
										<span class="mp-foot mp-ink2">{row.why}</span>
									</span>
								{/if}
							</div>
							{#if open && row.edit}
								{@const spec = row.edit}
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
							<Waiting key="assumption:{row.id}" />
							{#if assumptions.saved?.id === row.id && !open}
								<SavedLine saved={assumptions.saved} head={corrections.head(`assumption:${row.id}`)} />
							{/if}
						</li>
					{/each}
				</ul>
			</div>
		{/each}
	</section>
</div>
