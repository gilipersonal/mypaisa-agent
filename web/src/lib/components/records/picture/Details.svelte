<script lang="ts">
	// The key details an asset has on record (MA-489; MA-501, 1b), its label over its value, two across where there is room.
	// One an admin may correct is its own button; the number has its Copy beside it, and a detail read from a file its
	// mark. What is not on record yet is a row under them. The rules of what hides with the amounts are every record's
	// (key-details.svelte.ts).
	import Check from '@lucide/svelte/icons/check';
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
	import type { Details } from './page.ts';

	let {
		details,
		uid,
		claimed,
		copy,
		onEdit,
		onOpenFile
	}: {
		details: Details;
		uid: string;
		/** Fields whose pencil already stands above, which has the id the focus goes back to. */
		claimed: readonly string[];
		copy: CopyState;
		onEdit: (field: string, from: HTMLElement) => void;
		onOpenFile: (documentId: string, row: KeyDetail, trigger: HTMLElement) => void;
	} = $props();

	const privacy = usePrivacy();
	const rows = $derived(details.on);
</script>

{#snippet face(r: KeyDetail)}
	<span class="l">{r.label}</span>
	<b>
		{#if hiddenRow(r, privacy.on)}<span role="img" aria-label="hidden">{MASK}</span>{:else if r.fig}<Money
				fig={r.fig}
			/>{:else}{r.value}{/if}
	</b>
	{#if r.note}<span class="s">{r.note}</span>{/if}
{/snippet}

<section class="ap-det" aria-labelledby="{uid}-d" data-testid={TestIDs.keyDetails}>
	<h3 id="{uid}-d">{details.title}</h3>
	<div class="ap-kvs" class:one={rows.length === 1}>
		{#each rows as r (r.id)}
			{@const edit = pencilOf(r, privacy.on)}
			{@const copied = copies(r, privacy.on)}
			<div class="ap-kv">
				{#if edit}
					<button
						id={claimed.includes(edit.field) ? undefined : `${uid}-e-${edit.field}`}
						type="button"
						class="ap-kf"
						aria-haspopup="dialog"
						data-testid={TestIDs.keyDetailEdit}
						onclick={(e) => {
							onEdit(edit.field, e.currentTarget);
						}}
					>
						<span class="sr-only">Correct </span>{@render face(r)}<Pencil class="lc" aria-hidden="true" />
					</button>
				{:else if opensFrom(r)}
					{@const id = r.documentId}
					<button
						type="button"
						class="ap-kf"
						aria-haspopup="dialog"
						data-testid={TestIDs.keyDetailReadFrom}
						onclick={(e) => {
							onOpenFile(id, r, e.currentTarget);
						}}
					>
						{@render face(r)}<ChevronRight class="lc" aria-hidden="true" />
					</button>
				{:else}
					<div class="ap-kf">{@render face(r)}</div>
				{/if}
				{#if r.source}<SourceMark source={r.source} day={r.label} small />{/if}
				{#if copied}
					<button
						type="button"
						class="ap-copy"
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
</section>
