<script lang="ts">
	// By kind (MA-381, board Web v5 · Lists 1a, 1 and 3): the page opens on its kinds, never its rows. Each kind is one
	// line, its count, its total, its share in words and as a bar, and one plain line of what needs a look first; with
	// amounts hidden the shares and bars stay. One kind open at a time, in the page's own flow: its first rows, then the
	// rest over the page (MA-465, KindRows.svelte). Nothing here scrolls on its own. Keys: the arrows move between the
	// kinds and the records, Escape goes back to the summary.
	// MA-469 (option 1c): on Assets a kind's line is its count, its bar of what went in, what it rose and fell by and what
	// has no gain on record, all kinds on one scale, and its total with the rise and the fall under it.
	// MA-484 (2a, Follow the money): a pressed kind's bar goes off in pieces, each to the record it stands for, and they go
	// home when it closes; everything below slides (`KindsShow`). Escape closes an open kind first.
	// MA-491 (2a): over the kinds, the key to the words the records are tagged with. Kept to one, a kind holds only its
	// records with it, says how many of its own they are and what they come to, and its bar, which is the whole kind's,
	// stands down; a kind with none is a quiet line. The open kind stays open, or the first with the word opens.
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { keptCount } from '#lib/components/lists/paging.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Change } from '#lib/wealth/change.ts';
	import type { ListGroup } from '#lib/wealth/records.ts';
	import { KEY_STOPS, bringIn, stepTo } from './keys.ts';
	import { piecesOf } from './kind-pieces.ts';
	import KindRows from './KindRows.svelte';
	import { kindCount, kindName } from './kinds.ts';
	import { KindsShow } from './kinds-show.svelte.ts';
	import Lit from './change/Lit.svelte';
	import Money from './Money.svelte';
	import ShortMoney from './ShortMoney.svelte';
	import { keptIn, type Kept } from './tags/keep.ts';
	import { moveTags } from './tags/move.ts';
	import TagKey from './tags/TagKey.svelte';
	import { tagsIfAny, type From } from './tags/view.svelte.ts';
	import Words from './Words.svelte';
	import '#lib/styles/trail.css';
	import '#lib/styles/kind-pieces.css';

	let {
		groups,
		base,
		label,
		asked,
		view,
		of = 'of all'
	}: {
		groups: readonly ListGroup[];
		base: '/assets' | '/debts';
		label: string;
		/** The kind the page's address names: it opens. */
		asked?: string | undefined;
		/** The kind open, kept for the visit. */
		view: { open: string | undefined; toggle: (kind: string) => void };
		/** After a share: "of all". */
		of?: string;
	} = $props();

	const privacy = usePrivacy();
	const show = new KindsShow();
	$effect(() => () => {
		show.rest();
	});

	const tags = tagsIfAny();
	const chosen = $derived(tags?.chosen);
	const keptOf = (g: ListGroup) => (chosen ? keptIn(g, chosen) : undefined);
	const isIn = (g: ListGroup) => keptOf(g)?.rows.length !== 0;

	/** How tall a kind's rise and fall stand: as the larger of the two. */
	const roomOf = (lit: readonly Change[]) =>
		(['large', 'medium'] as const).find((size) => lit.some((c) => c.size === size)) ?? 'small';

	let card: HTMLElement | undefined = $state();
	let pane: HTMLElement | undefined = $state();
	let said = $state('');

	$effect(() =>
		tags?.taken((choice, turn, from) => {
			show.keep(pane, () => {
				turn();
				if (!choice) return;
				const having = groups.filter((g) => keptIn(g, choice).rows.length > 0);
				const [first] = having;
				if (first && !having.some((g) => g.id === view.open)) view.toggle(first.id);
			});
			said = '';
			const body = pane?.querySelector('.l5-kbody');
			if (choice && body) moveTags(body, { after: 200, step: 30 });
			arrive(from, choice);
		})
	);

	/** On a screen the list is out of sight of, a press elsewhere brings it into view; a tag's press goes to its word. */
	function arrive(from: From | undefined, choice: string | undefined) {
		if (!from || !card) return;
		const { top } = card.getBoundingClientRect();
		const away = top < 0 || top > window.innerHeight * 0.45;
		if (away && (choice || from === 'record')) {
			const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			card.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
		}
		if (from === 'record') {
			const key = choice ? `[data-word="${choice}"]` : '[data-word]:not(:disabled)';
			card.querySelector<HTMLElement>(key)?.focus({ preventScroll: true });
		} else if (away && choice) card.querySelector<HTMLElement>('#kinds-h')?.focus({ preventScroll: true });
	}

	// A kind opened from elsewhere, by the chat or a link beside the list, is shown whole whatever word was kept to.
	let shown = untrack(() => view.open);
	$effect(() => {
		if (view.open === shown) return;
		shown = view.open;
		const g = groups.find((x) => x.id === shown);
		if (g && !isIn(g)) untrack(() => tags?.pick(undefined));
	});

	function press(g: ListGroup) {
		const was = groups.find((x) => x.id === view.open);
		const opening = was?.id === g.id ? undefined : g.id;
		show.press(pane, {
			opening,
			closing: was?.id,
			turn: () => {
				view.toggle(g.id);
			}
		});
		said = `${kindName(g)} ${opening ? 'opened into its records' : 'closed'}`;
	}

	let named: string | undefined;
	$effect(() => {
		const g = groups.find((x) => x.id === asked);
		if (asked === named || (asked !== undefined && !g)) return;
		named = asked;
		if (!g) return;
		untrack(() => {
			tags?.pick(undefined);
			if (view.open !== g.id) view.toggle(g.id);
		});
		if (!g.all) bringIn(() => pane?.querySelector(`[data-kind="${g.id}"]`));
	});

	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			event.preventDefault();
			const g = groups.find((x) => x.id === view.open);
			if (g) {
				pane?.querySelector<HTMLElement>(`[data-kind="${g.id}"]`)?.focus({ preventScroll: true });
				press(g);
			} else if (chosen) {
				card?.querySelector<HTMLElement>('.lt-cell[aria-pressed="true"]')?.focus({ preventScroll: true });
				tags?.pick(undefined);
			} else void goto(resolve(base));
			return;
		}
		const stops = [...(pane?.querySelectorAll<HTMLElement>(KEY_STOPS) ?? [])];
		const at = stops.indexOf(document.activeElement as HTMLElement);
		const to = at === -1 ? undefined : stepTo(event.key, at, stops.length);
		if (to === undefined) return;
		event.preventDefault();
		stops[to]?.focus();
	}
</script>

{#snippet headed(g: ListGroup, kept: Kept | undefined)}
	{#if kept && !kept.whole}{kindName(g)} · {String(kept.rows.length)} of {String(kindCount(g))}{:else}{g.label}{/if}
{/snippet}

{#snippet comesTo(g: ListGroup, kept: Kept | undefined)}
	{#each kept?.figs ?? [g.total] as fig, i (i)}{i > 0 ? ' + ' : ''}<Money {fig} />{/each}
{/snippet}

<section class="l5-card l5-kinds" aria-labelledby="kinds-h" data-testid={TestIDs.listKinds} bind:this={card}>
	<div class="l5-ch">
		<h2 id="kinds-h" class="mp-hl m-0" tabindex="-1">By kind</h2>
		{#if tags && chosen}
			<button
				type="button"
				class="mp-btn mp-btn-plain mp-btn-small lt-all"
				onclick={() => {
					tags.pick(undefined, 'record');
				}}
			>
				Show all {String(tags.records)}
			</button>
		{:else}
			<span class="mp-foot mp-ink2">one open at a time</span>
		{/if}
	</div>
	{#if tags && tags.totals.length > 0}<TagKey view={tags} />{/if}
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<nav aria-label={label} class:lt-lits={groups.some((g) => g.changes?.length)} bind:this={pane} {onkeydown}>
		{#each groups as g (g.id)}
			{@const kept = keptOf(g)}
			{@const some = kept !== undefined && !kept.whole}
			{@const none = kept?.rows.length === 0}
			{@const open = view.open === g.id && !none}
			{@const gone = !open && !none && show.leaving === g.id}
			{@const pieces = (open || gone) && !some ? piecesOf(g, keptCount(g.rows.length), privacy.on) : undefined}
			{@const lit = (!some || kept.moved) && g.changes?.length ? g.changes : undefined}
			<div
				class="l5-kt"
				class:open
				class:kp-out={pieces !== undefined}
				class:lt-none={none}
				class:lt-some={some}
				class:lt-has={lit !== undefined}
				data-line={g.id}
			>
				{#if none}
					<h3 class="mp-foot mp-ink2 m-0">{kindName(g)} · none of {String(kindCount(g))}</h3>
				{:else}
					<h3 class="m-0">
						<button
							type="button"
							class="l5-kth"
							class:kbar={g.bar !== undefined}
							aria-expanded={open}
							aria-controls={open ? `kb-${g.id}` : undefined}
							data-kind={g.id}
							data-testid={TestIDs.listKind}
							onclick={() => {
								press(g);
							}}
						>
							{#if g.bar}
								<span class="l5-ktn">
									<span class="mp-sub mp-w6">{@render headed(g, kept)}</span>
									{#if !some}
										<span class="kb" aria-hidden="true">
											{#each [['in', g.bar.kept], ['up', g.bar.up], ['down', g.bar.down], ['rest', g.bar.rest]] as const as [way, share] (way)}
												{#if share > 0}<i class="b-{way}" style:width="{share * 100}%"></i>{/if}
											{/each}
										</span>
									{/if}
								</span>
								<span class="l5-ktv">
									<span class="mp-hl nowrap">{@render comesTo(g, kept)}</span>
									{#if lit}<span class="lt-lit-room" data-size={roomOf(lit)} aria-hidden="true"></span>
									{:else if !some || kept.moved}
										<span class="trl-pct">
											{#if g.bar.rose}<span class="mp-up">▲ <ShortMoney fig={g.bar.rose} /></span>{/if}
											{#if g.bar.fell}<span class="mp-dq">▼ <ShortMoney fig={g.bar.fell} /></span>{/if}
										</span>
									{/if}
								</span>
							{:else}
								<span class="sw tone-{g.tone}" aria-hidden="true"></span>
								<span class="l5-ktn">
									<span class="mp-sub mp-w6">{@render headed(g, kept)}</span>
									{#if g.line && !some}<span class="mp-foot mp-ink2"><Words text={g.line} /></span>{/if}
								</span>
								<span class="l5-ktv">
									<span class="mp-hl nowrap">{@render comesTo(g, kept)}</span>
									{#if g.shareText && !some}<span class="mp-foot mp-ink2 nowrap">{g.shareText} {of}</span>{/if}
								</span>
							{/if}
							<ChevronDown class="lc chv" aria-hidden="true" />
						</button>
					</h3>
					{#if lit}
						<span class="lt-lit">
							{#each lit as change (change.way)}<Lit {change} lead="short" />{/each}
						</span>
					{/if}
					{#if g.share !== undefined && !g.bar && !some}
						<span class="mp-track l5-bar thin" aria-hidden="true">
							<span class="tone-{g.tone}" style:width="{Math.max(g.share * 100, 1)}%"></span>
						</span>
					{/if}
				{/if}
			</div>
			{#if open || gone}
				<div
					class="l5-kbody"
					class:kp-on={pieces !== undefined}
					class:kp-gone={gone}
					class:lt-still={tags !== undefined && tags.totals.length > 0}
					id="kb-{g.id}"
					inert={gone}
				>
					<KindRows group={g} {base} asked={asked === g.id} {pieces} {kept} />
				</div>
			{/if}
		{/each}
	</nav>
	<p class="sr-only" role="status">{said}</p>
</section>
