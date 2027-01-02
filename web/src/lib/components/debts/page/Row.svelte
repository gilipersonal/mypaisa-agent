<script lang="ts">
	// The loans side by side on their islands, in the order they end (MA-496, 1d): the tabs of the range. Each is the same
	// size, since an island never says how much; its figure under it does, as of the month walked to. Arrows, Home and End
	// move along them; the one in front stands in a frame of its own colour, and a press on it goes nearer.
	import { untrack } from 'svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Money from '#lib/components/records/Money.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import { owedAt } from '../facts.ts';
	import Isle from '../isle/Isle.svelte';
	import { fullName, untilWord, type Loan } from './months.ts';
	import { spoken } from './say.ts';
	import { tint } from '../bits/tint.ts';
	import type { Walk } from './walk.svelte.ts';

	let {
		walk,
		size,
		panel,
		onpick
	}: {
		walk: Walk;
		/** Of an island, in px. */
		size: number;
		/** The id of what the picked one fills. */
		panel: string;
		onpick: (id: string) => void;
	} = $props();
	/** Said on in a sentence, with its month as it is written. */
	const lower = (words: string) => words.charAt(0).toLowerCase() + words.slice(1);
	const privacy = usePrivacy();
	const front = $derived(walk.front?.id);
	let list: HTMLElement | undefined = $state();
	/** Whether there is more of the row to its left and to its right. */
	let before = $state(false);
	let after = $state(false);
	function sides() {
		if (!list) return;
		before = list.scrollLeft > 2;
		after = list.scrollLeft + list.clientWidth < list.scrollWidth - 2;
	}

	const tab = (id: string) => list?.querySelector<HTMLElement>(`[data-debt="${CSS.escape(id)}"]`);
	const said = (loan: Loan) =>
		`${fullName(loan)}, ${spoken(loan.now, privacy.on)}, ${lower(untilWord(loan, walk.month))}`;

	/** The one in front is brought to the middle of the row; the page itself never moves for it. */
	let settled = false;
	$effect(() => {
		const id = front;
		if (!list || id === undefined) return;
		const to = tab(id);
		if (!to || list.clientWidth === 0) return;
		const calm = !settled || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		settled = true;
		list.scrollTo({
			left: to.offsetLeft - (list.clientWidth - to.offsetWidth) / 2,
			behavior: calm ? 'instant' : 'smooth'
		});
	});
	$effect(() => {
		const row = list;
		if (!row) return;
		const seen = new ResizeObserver(() => {
			const to = tab(untrack(() => front) ?? '');
			if (to) row.scrollLeft = to.offsetLeft - (row.clientWidth - to.offsetWidth) / 2;
			sides();
		});
		seen.observe(row);
		return () => {
			seen.disconnect();
		};
	});

	function key(e: KeyboardEvent) {
		const { shown: loans } = walk;
		const now = loans.findIndex((l) => l.id === front);
		const steps: Record<string, number> = { ArrowRight: now + 1, ArrowLeft: now - 1, Home: 0, End: loans.length - 1 };
		const to = steps[e.key];
		if (to === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
		e.preventDefault();
		const next = loans[Math.min(loans.length - 1, Math.max(0, to))];
		if (!next || next.id === front) return;
		onpick(next.id);
		tab(next.id)?.focus({ preventScroll: true });
	}
</script>

<div
	class="dr-pick"
	class:before
	class:after
	role="tablist"
	tabindex="-1"
	aria-label="The loans, in the order they end"
	bind:this={list}
	onkeydown={key}
	onscroll={sides}
>
	{#each walk.shown as loan (loan.id)}
		{@const free = walk.free(loan)}
		<button
			type="button"
			role="tab"
			class="dr-tab {tint(loan.look)}"
			class:gone={free}
			aria-selected={loan.id === front}
			aria-controls={panel}
			aria-label={said(loan)}
			tabindex={loan.id === front ? 0 : -1}
			data-debt={loan.id}
			data-testid={TestIDs.debtsThing}
			onclick={() => {
				onpick(loan.id);
			}}
		>
			<Isle {...loan.look} {size} still={free} />
			<span class="nm">{loan.short}</span>
			<b>
				{#if free}Free{:else}<Money fig={owedAt(walk.page, loan.id, walk.n) ?? loan.now} />{/if}
			</b>
		</button>
	{/each}
</div>
