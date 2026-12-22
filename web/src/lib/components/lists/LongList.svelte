<script lang="ts" generics="T">
	// A long list over the page (MA-465, the pick 1a; board Web v4 · Long lists): a dozen rows, and a dozen more each time
	// the reader nears the end, counted at the foot, with no page numbers. Its month, year or owner holds at the top while
	// its rows pass, with a jump to each. The caller draws the rows, so a list reads here as it does on the page.
	import { tick, type Snippet } from 'svelte';
	import X from '@lucide/svelte/icons/x';
	import { TestIDs } from '#lib/test-ids.ts';
	import { SCROLL_STEP, footOf, reaching, upTo, type LongGroup } from './paging.ts';

	let {
		title,
		sub,
		groups,
		rows,
		said,
		tools,
		none,
		fresh = '',
		onClose,
		onFollow
	}: {
		title: string;
		sub: Snippet;
		groups: readonly LongGroup<T>[];
		/** Draws some of a group's rows, as the page draws them. */
		rows: Snippet<[readonly T[]]>;
		/** What a heading says at its right; how many it holds, when absent. */
		said?: Snippet<[LongGroup<T>]> | undefined;
		/** A search or an order, over the list. */
		tools?: Snippet | undefined;
		/** In the list's place when it holds no row. */
		none?: Snippet | undefined;
		/** Changes when the list is searched or put in another order: it starts again at its top. */
		fresh?: string;
		onClose: () => void;
		/** A link in the list was followed: what holds it closes. */
		onFollow?: (() => void) | undefined;
	} = $props();

	const total = $derived(groups.reduce((n, g) => n + g.rows.length, 0));
	let asked = $state({ fresh: '', n: SCROLL_STEP });
	const count = $derived(Math.min(total, asked.fresh === fresh ? asked.n : SCROLL_STEP));
	const drawn = $derived(upTo(groups, count));
	const jumps = $derived(groups.filter((g) => g.label !== undefined && g.rows.length > 0));

	let list: HTMLDivElement | undefined = $state();
	let seen = $state<string | undefined>();
	const now = $derived(jumps.some((g) => g.id === seen) ? seen : jumps[0]?.id);

	const ask = (n: number) => {
		if (n > count) asked = { fresh, n };
	};
	/** Within a few rows of the end, or a list shorter than its window: the next dozen join. */
	function fill() {
		if (!list || list.clientHeight === 0 || count >= total) return;
		if (list.scrollTop + list.clientHeight > list.scrollHeight - 240) ask(count + SCROLL_STEP);
	}
	$effect(() => {
		// Read here, so more rows are asked for whenever the drawn ones change.
		if (drawn.length > 0) fill();
	});
	let last: string | undefined;
	$effect(() => {
		if (fresh === last) return;
		last = fresh;
		if (list) list.scrollTop = 0;
	});

	const heads = () => [...(list?.querySelectorAll<HTMLElement>('[data-group]') ?? [])];
	function scrolled() {
		if (!list) return;
		const top = list.scrollTop + 20;
		const end = count >= total && list.scrollTop > 0 && list.scrollTop + list.clientHeight >= list.scrollHeight - 2;
		const all = heads();
		seen = (end ? all.at(-1) : all.filter((h) => h.offsetTop <= top).at(-1))?.dataset.group;
		fill();
	}
	async function jump(id: string) {
		ask(reaching(groups, id));
		await tick();
		const at = heads().find((h) => h.dataset.group === id);
		if (list && at) list.scrollTop = at.offsetTop;
	}
	function followed(e: MouseEvent) {
		if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		if (e.target instanceof Element && e.target.closest('a[href]')) onFollow?.();
	}
</script>

<div class="hx adp" data-testid={TestIDs.longList}>
	<div class="hl">
		<div class="hh">
			<div class="hh-t">
				<h2 class="m-0">{title}</h2>
				<p class="mp-foot mp-ink2 m-0">{@render sub()}</p>
			</div>
			<button
				type="button"
				class="iconbtn rnd"
				aria-label="Close"
				data-testid={TestIDs.longListClose}
				onclick={onClose}
			>
				<X class="lc" aria-hidden="true" />
			</button>
			{#if tools}<div class="htools">{@render tools()}</div>{/if}
			{#if jumps.length > 1}
				<div class="hyrs" role="group" aria-label="Jump to">
					{#each jumps as g (g.id)}
						<button
							type="button"
							aria-pressed={now === g.id}
							data-testid={TestIDs.longListJump}
							onclick={() => void jump(g.id)}
						>
							{g.short ?? g.label}
						</button>
					{/each}
				</div>
			{/if}
		</div>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (a list that scrolls is reached and scrolled by the keyboard; the click is a link's own, by Enter too) -->
		<div
			class="hs"
			bind:this={list}
			tabindex="0"
			role="region"
			aria-label={title}
			onscroll={scrolled}
			onclick={followed}
		>
			{#if total === 0 && none}<div class="hnone">{@render none()}</div>{/if}
			{#each drawn as g (g.id)}
				{@const whole = groups.find((x) => x.id === g.id) ?? g}
				<section data-group={g.id} aria-label={g.label}>
					{#if g.label !== undefined}
						<h3 class="hy">
							<span>{g.label}</span>
							<span class="mp-ink2">
								{#if said}{@render said(whole)}{:else}{String(whole.rows.length)}{/if}
							</span>
						</h3>
					{/if}
					<div class="hrows">{@render rows(g.rows)}</div>
				</section>
			{/each}
		</div>
		{#if total > 0}<p class="hf mp-foot mp-ink2" data-testid={TestIDs.longListFoot}>{footOf(count, total)}</p>{/if}
	</div>
</div>
