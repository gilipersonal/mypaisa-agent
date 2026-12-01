<script lang="ts">
	// The list of records (MA-217, MA-214; boards Assets and Debts, 1a): grouped, each group with its count and total,
	// each record a link to its own address with the chosen one marked. A kind with more than its eight largest folds
	// the rest under one row. Keys: Tab reaches the list, the arrows move between records, Enter opens one, Escape goes
	// back to the summary. The list keeps its place while the record beside it scrolls.
	import type { Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import type { ListGroup } from '#lib/wealth/records.ts';
	import Money from './Money.svelte';
	import RecChip from './RecChip.svelte';
	import Words from './Words.svelte';
	import { listWords } from './words.ts';

	let {
		groups,
		chosen,
		base,
		label,
		opened,
		onToggle,
		head,
		foot
	}: {
		groups: readonly ListGroup[];
		chosen: string | undefined;
		base: '/assets' | '/debts';
		label: string;
		/** The kinds whose folded rows are shown. */
		opened?: ReadonlySet<string>;
		onToggle?: (kind: string) => void;
		head?: Snippet;
		foot?: Snippet;
	} = $props();

	let pane: HTMLElement | undefined = $state();

	/** A group's rows as shown: all of them while it is open, or holds the chosen record; else its largest. */
	function shown(g: ListGroup) {
		const open =
			g.fold === undefined || (opened?.has(g.id) ?? false) || g.rows.slice(g.fold).some((r) => r.id === chosen);
		return { rows: open ? g.rows : g.rows.slice(0, g.fold), open };
	}

	function onkeydown(event: KeyboardEvent) {
		const links = [...(pane?.querySelectorAll<HTMLElement>('a.rr, button.rr') ?? [])];
		const at = links.indexOf(document.activeElement as HTMLElement);
		if (event.key === 'Escape') {
			event.preventDefault();
			void goto(resolve(base));
			return;
		}
		if (at === -1) return;
		let to: number;
		if (event.key === 'ArrowDown') to = Math.min(links.length - 1, at + 1);
		else if (event.key === 'ArrowUp') to = Math.max(0, at - 1);
		else if (event.key === 'Home') to = 0;
		else if (event.key === 'End') to = links.length - 1;
		else return;
		event.preventDefault();
		links[to]?.focus();
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<nav class="lp" aria-label={label} bind:this={pane} {onkeydown}>
	{@render head?.()}
	{#each groups as g (g.id)}
		{@const view = shown(g)}
		<div class="kh">
			<span class="sw tone-{g.tone}" aria-hidden="true"></span>
			<h3 class="mp-over mp-ink2 m-0">{g.label}</h3>
			<span class="mp-foot mp-w6 mp-ink2"><Money fig={g.total} /></span>
		</div>
		{#each view.rows as r (r.id)}
			<a
				class="rr"
				class:on={r.id === chosen}
				href={resolve(`${base}/[id]`, { id: r.id })}
				aria-current={r.id === chosen ? 'page' : undefined}
				title={r.name}
			>
				<span class="mp-row-lead mp-neutral" aria-hidden="true">{r.lead}</span>
				<div class="rt">
					<span class="mp-sub mp-w6">{r.name}</span>
					<span class="mp-foot mp-ink2"><Words text={r.note} /></span>
					{#if r.repaid}
						<span class="prog">
							<span class="mp-track pt" aria-hidden="true">
								<span style:width="{r.repaid.share * 100}%"></span>
							</span><span class="mp-cap mp-ink2">{r.repaid.text}</span>
						</span>
					{/if}
					{#if r.chip}<span class="tags"><RecChip chip={r.chip} small /></span>{/if}
				</div>
				<div class="rv">
					<span class="mp-sub mp-w6 nowrap"><Money fig={r.fig} /></span>
					{#if r.alt}<span class="mp-foot mp-ink2 nowrap"><Money fig={r.alt} /></span>{/if}
				</div>
			</a>
		{/each}
		{#if g.fold !== undefined && g.more && !g.rows.slice(g.fold).some((r) => r.id === chosen)}
			{@const rest = g.rows.slice(g.fold)}
			<button type="button" class="rr more" aria-expanded={view.open} onclick={() => onToggle?.(g.id)}>
				<span class="mp-row-lead mp-neutral" aria-hidden="true">{view.open ? '−' : `+${String(rest.length)}`}</span>
				<span class="rt">
					<span class="mp-sub mp-w6">{view.open ? 'Show fewer' : g.more.label}</span>
					<span class="mp-foot mp-ink2">
						{view.open ? `only the ${String(g.fold)} largest` : listWords(rest.map((r) => r.name))}
					</span>
				</span>
				<span class="rv">
					{#if !view.open}<span class="mp-sub mp-w6 nowrap"><Money fig={g.more.total} /></span>{/if}
					<ChevronDown class="lc" aria-hidden="true" />
				</span>
			</button>
		{/if}
	{/each}
	{@render foot?.()}
</nav>
