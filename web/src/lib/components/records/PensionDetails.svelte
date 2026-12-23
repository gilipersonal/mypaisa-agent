<script lang="ts">
	// A pension's details (MA-471; board Web v5 · A pension 1a): each label over its value, two across, the pension's
	// number first and across, with Copy and the picture it was read from beside it. The api sends only what the record
	// has, so no line is ever empty. The rules are every record's key details' (key-details.svelte.ts): Hide amounts
	// covers the number and takes its Copy and pencil with it, and an admin's pencil opens the one editor in its place.
	import type { Snippet } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import Pencil from '@lucide/svelte/icons/pencil';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { MASK } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { KeyDetail, RecordEdit } from '#lib/wealth/records.ts';
	import {
		copies,
		copyLabel,
		copySaid,
		detailsAside,
		detailsFoot,
		hiddenRow,
		pencilOf,
		type CopyState
	} from './key-details.svelte.ts';
	import Money from './Money.svelte';
	import SourceMark from './SourceMark.svelte';

	let {
		uid,
		index,
		title,
		aside,
		rows,
		foot,
		editing,
		copy,
		onEdit,
		editor,
		after
	}: {
		/** The sheet's id prefix: a pencil is `<uid>-e-<field>`, so the sheet puts the focus back on it. */
		uid: string;
		index: number;
		title: string;
		aside: string;
		rows: readonly KeyDetail[];
		foot?: string | undefined;
		editing: string | undefined;
		copy: CopyState;
		onEdit: (field: string) => void;
		editor: Snippet<[RecordEdit, KeyDetail]>;
		after?: Snippet;
	} = $props();

	const privacy = usePrivacy();
	const said = $derived(detailsAside(aside, rows, editing, privacy.on));
	const under = $derived(detailsFoot(foot, rows, privacy.on));
	const number = $derived(rows.find((r) => r.private === true)?.label ?? '');

	/** A value and its last word, which its pencil stays beside when the value takes a second line. */
	function lastWord(value: string): [head: string, last: string] {
		const at = value.lastIndexOf(' ') + 1;
		return [value.slice(0, at), value.slice(at)];
	}
	/** A long word breaks instead, and a detail with a Copy or a picture keeps its marks together after it. */
	const glued = (r: KeyDetail): boolean =>
		!r.fig && !r.source && r.private !== true && lastWord(r.value)[1].length <= 9;
</script>

{#snippet pencil(edit: RecordEdit, r: KeyDetail)}
	<button
		id="{uid}-e-{edit.field}"
		type="button"
		class="kd-pen"
		aria-label="Correct {r.label}"
		aria-expanded={false}
		data-testid={TestIDs.keyDetailEdit}
		onclick={() => {
			onEdit(edit.field);
		}}
	>
		<Pencil class="lc lc-s" aria-hidden="true" />
	</button>
{/snippet}

<section class="sec" aria-labelledby="{uid}-s{index}" data-testid={TestIDs.keyDetails}>
	<div class="ctl">
		<h3 id="{uid}-s{index}" class="mp-hl m-0">{title}</h3>
		<span class="mp-foot mp-ink2">{said}</span>
	</div>
	<dl class="facts">
		{#each rows as r (r.id)}
			{@const edit = pencilOf(r, privacy.on)}
			<div class:wide={r.private === true || (edit && editing === edit.field)}>
				<dt class="mp-foot mp-ink2">{r.label}</dt>
				{#if edit && editing === edit.field}
					<dd class="ed">{@render editor(edit, r)}</dd>
				{:else}
					<dd>
						{#if hiddenRow(r, privacy.on)}
							<span class="val"><span role="img" aria-label="hidden">{MASK}</span></span>
						{:else}
							{@const [head, last] = lastWord(r.value)}
							<span class="val">
								{#if r.fig}<Money fig={r.fig} />{:else if edit && glued(r)}{head}<span class="keep">
										{last}{@render pencil(edit, r)}
									</span>{:else}{r.value}{/if}
							</span>
						{/if}
						{#if copies(r, privacy.on)}
							<button
								type="button"
								class="kd-copy"
								class:done={copy.phase === 'copied'}
								aria-label={copyLabel(copy.phase, r.label)}
								data-testid={TestIDs.keyDetailCopy}
								onclick={() => void copy.copy(r.value)}
							>
								{#if copy.phase === 'copied'}
									<Check class="lc" aria-hidden="true" />Copied
								{:else if copy.phase === 'failed'}
									<Copy class="lc" aria-hidden="true" />Not copied
								{:else}
									<Copy class="lc" aria-hidden="true" />Copy
								{/if}
							</button>
						{/if}
						{#if r.source !== undefined || (edit && !glued(r))}
							<span class="keep">
								{#if r.source}<SourceMark source={r.source} day={r.label} small />{/if}
								{#if edit}{@render pencil(edit, r)}{/if}
							</span>
						{/if}
						{#if r.note}<small class="mp-foot mp-ink2">{r.note}</small>{/if}
					</dd>
				{/if}
			</div>
		{/each}
	</dl>
	<span class="sr-only" aria-live="polite">{copySaid(copy.phase, number)}</span>
	{@render after?.()}
	{#if under}<p class="mp-foot mp-ink2 pp">{under.text}</p>{/if}
</section>

<style>
	.facts {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 18px 24px;
		margin: 0;
	}
	.facts > div {
		min-width: 0;
	}
	.facts > .wide {
		grid-column: 1 / -1;
	}
	.facts dd {
		margin: 2px 0 0;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 8px;
		font: 600 17px/24px var(--mp-font);
		font-variant-numeric: tabular-nums;
		overflow-wrap: anywhere;
	}
	.facts dd.ed {
		display: block;
		font: inherit;
	}
	.val {
		min-width: 0;
	}
	.keep {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		vertical-align: bottom;
		white-space: nowrap;
	}
	.facts small {
		flex-basis: 100%;
	}
	/* the targets are 44 px and take no height of the line */
	.facts :global(.kd-copy),
	.facts :global(.kd-pen) {
		margin-block: -10px;
	}
	.facts :global(.kd-copy) {
		padding: 0 4px;
	}
	.facts :global(.kd-pen) {
		margin-inline: -10px;
	}
	@container rec (max-width: 559px) {
		.facts {
			gap: 14px 16px;
		}
	}
</style>
