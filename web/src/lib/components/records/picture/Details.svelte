<script lang="ts">
	// The key details an asset has on record (MA-489, 1a), a cell each and its rows always full. A cell an admin may correct
	// is its own button; the number has its Copy beside it, and a detail read from a file its mark. On a phone the first
	// one shows and the rest wait behind one press. What is not on record yet is a tile at the foot of the page. The rules
	// of what hides with the amounts are every record's (key-details.svelte.ts).
	import type { Snippet } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Copy from '@lucide/svelte/icons/copy';
	import Pencil from '@lucide/svelte/icons/pencil';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { MASK } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { KeyDetail } from '#lib/wealth/records.ts';
	import { copies, copyLabel, hiddenRow, opensFrom, pencilOf, type CopyState } from '../key-details.svelte.ts';
	import Money from '../Money.svelte';
	import SourceMark from '../SourceMark.svelte';
	import { detailSpans, type Details } from './page.ts';

	let {
		details,
		uid,
		claimed,
		copy,
		onEdit,
		onOpenFile,
		keeps
	}: {
		details: Details;
		uid: string;
		/** Fields whose pencil already stands above, which has the id the focus goes back to. */
		claimed: readonly string[];
		copy: CopyState;
		onEdit: (field: string, from: HTMLElement) => void;
		onOpenFile: (documentId: string, row: KeyDetail, trigger: HTMLElement) => void;
		/** What the cells keep once one is corrected. */
		keeps: Snippet;
	} = $props();

	const privacy = usePrivacy();
	const rows = $derived(details.on);
	const sized = $derived(detailSpans(rows));
	/** On a phone, every cell shows. */
	let all = $state(false);
</script>

{#snippet face(r: KeyDetail)}
	<span class="pg-l mp-foot mp-ink2">
		<span>{r.label}</span>
		{#if pencilOf(r, privacy.on)}<Pencil class="lc" aria-hidden="true" />{:else if opensFrom(r)}<ChevronRight
				class="lc"
				aria-hidden="true"
			/>{/if}
	</span>
	<span class="pg-v small">
		{#if hiddenRow(r, privacy.on)}<span role="img" aria-label="hidden">{MASK}</span>{:else if r.fig}<Money
				fig={r.fig}
			/>{:else}{r.value}{/if}
	</span>
	{#if r.note}<span class="mp-foot mp-ink2">{r.note}</span>{/if}
{/snippet}

<section
	class="pg-det"
	class:all
	class:lone={rows.length === 1}
	aria-labelledby="{uid}-d"
	data-testid={TestIDs.keyDetails}
>
	<div class="pg-det-h">
		<h3 id="{uid}-d" class="mp-hl m-0">{details.title}</h3>
		{#if rows.length > 2}
			<button type="button" class="pg-act pg-more" aria-expanded={all} onclick={() => (all = !all)}>
				{all ? 'Fewer' : `${String(rows.length - 1)} more`}<ChevronDown class="lc lc-s" aria-hidden="true" />
			</button>
		{/if}
	</div>
	<div class="pg-cells">
		{#each rows as r, i (r.id)}
			{@const edit = pencilOf(r, privacy.on)}
			{@const copied = copies(r, privacy.on)}
			<div class="pg-t" class:late={i > 0 && rows.length > 2} class:copies={copied} style={sized[i]}>
				{#if edit}
					<button
						id={claimed.includes(edit.field) ? undefined : `${uid}-e-${edit.field}`}
						type="button"
						class="pg-f"
						aria-haspopup="dialog"
						data-testid={TestIDs.keyDetailEdit}
						onclick={(e) => {
							onEdit(edit.field, e.currentTarget);
						}}
					>
						<span class="sr-only">Correct </span>{@render face(r)}
					</button>
				{:else if opensFrom(r)}
					{@const id = r.documentId}
					<button
						type="button"
						class="pg-f"
						aria-haspopup="dialog"
						data-testid={TestIDs.keyDetailReadFrom}
						onclick={(e) => {
							onOpenFile(id, r, e.currentTarget);
						}}
					>
						{@render face(r)}
					</button>
				{:else}
					<div class="pg-f">{@render face(r)}</div>
				{/if}
				{#if r.source}<span class="pg-src"><SourceMark source={r.source} day={r.label} small /></span>{/if}
				{#if copied}
					<button
						type="button"
						class="pg-act pg-copy"
						class:done={copy.phase === 'copied'}
						aria-label={copyLabel(copy.phase, r.label)}
						data-testid={TestIDs.keyDetailCopy}
						onclick={() => void copy.copy(r.value)}
					>
						{#if copy.phase === 'copied'}<Check class="lc" aria-hidden="true" />{:else}{copy.phase === 'failed'
								? 'Not copied'
								: ''}<Copy class="lc" aria-hidden="true" />{/if}
					</button>
				{/if}
			</div>
		{/each}
	</div>
	<div class="pg-keep">{@render keeps()}</div>
</section>
