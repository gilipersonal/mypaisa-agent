<script lang="ts">
	// The figures round an asset's picture (MA-489, 1a): a tile each, its rows always full. A press lights the part of the
	// picture it is about; its pencil, the file it came from and the way to its own page stand beside it, never inside.
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Pencil from '@lucide/svelte/icons/pencil';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { MASK } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { PicFact } from '#lib/wealth/picture.ts';
	import Bits from '../Bits.svelte';
	import Lit from '../change/Lit.svelte';
	import Money from '../Money.svelte';
	import SourceMark from '../SourceMark.svelte';
	import Words from '../Words.svelte';
	import { factSpans, leftOut, pageOf } from './page.ts';
	import type { PicState } from './pic.svelte.ts';

	let {
		facts,
		pic,
		uid,
		editing,
		claimed,
		onEdit
	}: {
		facts: readonly PicFact[];
		pic: PicState;
		uid: string;
		editing: string | undefined;
		/** Fields whose pencil already stands in the head, which has the id the focus goes back to. */
		claimed: readonly string[];
		onEdit: (field: string, from: HTMLElement) => void;
	} = $props();

	const privacy = usePrivacy();
	const sized = $derived(factSpans(facts));
	const lit = (f: PicFact) => pic.lit !== undefined && f.lights?.includes(pic.lit) === true;
	/** A press on a figure whose part is lit puts it out, whichever of its parts that is. */
	const keyOf = (f: PicFact) => (lit(f) ? pic.lit : f.lights?.[0]);
</script>

{#snippet face(f: PicFact)}
	<span class="mp-foot mp-ink2">{f.label}</span>
	<span class="pg-v" class:small={f.text !== undefined && f.text.length > 12}>
		{#if f.change}<Lit change={f.change} plain />{:else if f.fig}<span class="nowrap">
				<Money fig={f.fig} />
			</span>{:else if f.counts && privacy.on}<span role="img" aria-label="hidden">{MASK}</span>{:else}<Words
				text={f.text ?? ''}
			/>{/if}
	</span>
	{#if f.sub}<span class="mp-foot mp-ink2"><Bits bits={f.sub} /></span>{/if}
{/snippet}

{#if facts.length > 0}
	<div class="pg-mos pg-facts" class:roomy={facts.length <= 4}>
		{#each facts as f, i (f.id)}
			{@const key = keyOf(f)}
			{@const page = pageOf(f.href)}
			<div class="pg-t" class:is-lit={lit(f)} class:out={leftOut(f)} style={sized[i]} data-testid={TestIDs.pictureFact}>
				{#if key !== undefined}
					<button
						type="button"
						class="pg-f"
						aria-pressed={lit(f)}
						onclick={(e) => {
							pic.press(key, e.currentTarget);
						}}
					>
						{@render face(f)}
					</button>
				{:else}
					<div class="pg-f">{@render face(f)}</div>
				{/if}
				{#if f.source}<span class="pg-src"><SourceMark source={f.source} day={f.label} small /></span>{/if}
				{#if f.edit}
					{@const field = f.edit.field}
					<button
						id={claimed.includes(field) ? undefined : `${uid}-e-${field}`}
						type="button"
						class="pg-act"
						aria-label="Correct {f.edit.label}"
						aria-haspopup="dialog"
						aria-expanded={editing === field}
						data-testid={TestIDs.correctFigure}
						onclick={(e) => {
							onEdit(field, e.currentTarget);
						}}
					>
						<span class="pg-wide">Correct</span><Pencil class="lc lc-s" aria-hidden="true" />
					</button>
				{/if}
				{#if page}
					<a class="pg-act" href={resolve(`${page.base}/[id]`, { id: page.id })}>
						Open<span class="sr-only"> {f.label}</span><ChevronRight class="lc lc-s" aria-hidden="true" />
					</a>
				{/if}
			</div>
		{/each}
	</div>
{/if}
