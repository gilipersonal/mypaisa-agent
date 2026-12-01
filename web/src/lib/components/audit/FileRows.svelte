<script lang="ts">
	// Files (MA-184, 1a): every file a member sent, newest first, in days, each with the change it fed. The same keys as
	// Audit's list: one Tab stop, the arrows move the choice, Return on the chosen file opens it.
	import Eye from '@lucide/svelte/icons/eye';
	import type { DayGroup, FileItem } from '#lib/api/audit.ts';
	import FileTile from './FileTile.svelte';
	import { nextIndex } from './view.ts';

	let {
		days,
		chosen,
		split,
		onChoose,
		onEnter
	}: {
		days: readonly DayGroup<FileItem>[];
		chosen: string | null;
		split: boolean;
		onChoose: (id: string) => void;
		onEnter: (id: string) => void;
	} = $props();

	let box: HTMLElement | undefined = $state();
	const order = $derived(days.flatMap((d) => d.items.map((f) => f.id)));
	const stop = $derived(split && chosen !== null && order.includes(chosen) ? chosen : order[0]);

	// The chosen row is brought into the list's view when the page opens on it, or a link chooses it.
	$effect(() => {
		if (chosen === null || !split) return;
		box?.querySelector<HTMLElement>(`[data-file="${chosen}"]`)?.scrollIntoView({ block: 'nearest' });
	});

	function onkeydown(event: KeyboardEvent) {
		const at = order.indexOf((document.activeElement as HTMLElement | null)?.dataset.file ?? '');
		if (event.key === 'Enter' && at >= 0) {
			const id = order[at];
			if (id === undefined) return;
			event.preventDefault();
			if (split && id === chosen) onEnter(id);
			else onChoose(id);
			return;
		}
		const to = nextIndex(event.key, at < 0 ? 0 : at, order.length);
		if (to === null) return;
		event.preventDefault();
		const id = order[to];
		if (id === undefined) return;
		box?.querySelector<HTMLElement>(`[data-file="${id}"]`)?.focus();
		if (split) onChoose(id);
	}
</script>

<div class="mp-card au-lcard">
	<div bind:this={box} class="au-lbox" role="listbox" aria-label="Files" tabindex="-1" {onkeydown}>
		{#each days as day (day.label)}
			<div role="group" aria-label={`${day.label}, ${day.count}`}>
				<div class="au-aday" aria-hidden="true"><span>{day.label}</span><span>{day.count}</span></div>
				{#each day.items as f (f.id)}
					{@const on = split && f.id === chosen}
					<button
						type="button"
						class="au-arow au-frow"
						class:on
						role="option"
						aria-selected={on}
						data-file={f.id}
						tabindex={f.id === stop ? 0 : -1}
						onclick={() => {
							onChoose(f.id);
						}}
					>
						<FileTile tile={f.tile} picture={f.picture} />
						<span class="au-mn">
							<span class="mp-sub mp-w6 au-nm">{f.name}</span>
							<span class="mp-foot mp-ink2">{f.line}</span>
							<span class="mp-foot mp-ink2">{f.fed}</span>
						</span>
						<span class="au-rt">
							{#if f.opened}
								<span class="mp-chip chip-s mp-neutral au-how"><Eye class="lc" aria-hidden="true" />{f.opened}</span>
							{/if}
						</span>
					</button>
				{/each}
			</div>
		{/each}
	</div>
</div>
