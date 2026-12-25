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
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { keptCount } from '#lib/components/lists/paging.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { ListGroup } from '#lib/wealth/records.ts';
	import { KEY_STOPS, bringIn, stepTo } from './keys.ts';
	import { piecesOf } from './kind-pieces.ts';
	import KindRows from './KindRows.svelte';
	import { kindName } from './kinds.ts';
	import { KindsShow } from './kinds-show.svelte.ts';
	import Money from './Money.svelte';
	import ShortMoney from './ShortMoney.svelte';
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

	let pane: HTMLElement | undefined = $state();
	let said = $state('');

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

<section class="l5-card l5-kinds" aria-labelledby="kinds-h" data-testid={TestIDs.listKinds}>
	<div class="l5-ch">
		<h2 id="kinds-h" class="mp-hl m-0">By kind</h2>
		<span class="mp-foot mp-ink2">one open at a time</span>
	</div>
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<nav aria-label={label} bind:this={pane} {onkeydown}>
		{#each groups as g (g.id)}
			{@const open = view.open === g.id}
			{@const gone = !open && show.leaving === g.id}
			{@const pieces = open || gone ? piecesOf(g, keptCount(g.rows.length), privacy.on) : undefined}
			<div class="l5-kt" class:open class:kp-out={pieces !== undefined}>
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
								<span class="mp-sub mp-w6">{g.label}</span>
								<span class="kb" aria-hidden="true">
									{#each [['in', g.bar.kept], ['up', g.bar.up], ['down', g.bar.down], ['rest', g.bar.rest]] as const as [way, share] (way)}
										{#if share > 0}<i class="b-{way}" style:width="{share * 100}%"></i>{/if}
									{/each}
								</span>
							</span>
							<span class="l5-ktv">
								<span class="mp-hl nowrap"><Money fig={g.total} /></span>
								<span class="trl-pct">
									{#if g.bar.rose}<span class="mp-up">▲ <ShortMoney fig={g.bar.rose} /></span>{/if}
									{#if g.bar.fell}<span class="mp-dq">▼ <ShortMoney fig={g.bar.fell} /></span>{/if}
								</span>
							</span>
						{:else}
							<span class="sw tone-{g.tone}" aria-hidden="true"></span>
							<span class="l5-ktn">
								<span class="mp-sub mp-w6">{g.label}</span>
								{#if g.line}<span class="mp-foot mp-ink2"><Words text={g.line} /></span>{/if}
							</span>
							<span class="l5-ktv">
								<span class="mp-hl nowrap"><Money fig={g.total} /></span>
								{#if g.shareText}<span class="mp-foot mp-ink2 nowrap">{g.shareText} {of}</span>{/if}
							</span>
						{/if}
						<ChevronDown class="lc chv" aria-hidden="true" />
					</button>
				</h3>
				{#if g.share !== undefined && !g.bar}
					<span class="mp-track l5-bar thin" aria-hidden="true">
						<span class="tone-{g.tone}" style:width="{Math.max(g.share * 100, 1)}%"></span>
					</span>
				{/if}
			</div>
			{#if open || gone}
				<div class="l5-kbody" class:kp-on={pieces !== undefined} class:kp-gone={gone} id="kb-{g.id}" inert={gone}>
					<KindRows group={g} {base} asked={asked === g.id} {pieces} />
				</div>
			{/if}
		{/each}
	</nav>
	<p class="sr-only" role="status">{said}</p>
</section>
