<script lang="ts">
	// The foot of an asset's page (MA-489, 1a): one tile each for what there is to know, its events, what is not on record
	// yet and its files. A tile opens what it holds over the page; a lone event lights its part of the picture instead.
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { TestIDs } from '#lib/test-ids.ts';
	import Money from '../Money.svelte';
	import { footSpans, type FootTile, type Over } from './page.ts';
	import type { PicState } from './pic.svelte.ts';
	import Said from './Said.svelte';

	let {
		tiles,
		pic,
		onOpen
	}: {
		tiles: readonly FootTile[];
		pic: PicState;
		onOpen: (over: Over, from: HTMLElement) => void;
	} = $props();

	const sized = $derived(footSpans(tiles));
	const IDS: Partial<Record<string, string>> = {
		events: TestIDs.pictureEvents,
		asks: TestIDs.pictureAsks,
		missing: TestIDs.pictureMissing,
		files: TestIDs.pictureFiles
	};
</script>

{#if tiles.length > 0}
	<div class="pg-mos pg-foot">
		{#each tiles as t, i (t.id)}
			{@const key = t.lights}
			<div
				class="pg-t"
				class:brief={t.brief}
				class:whole={t.fig !== undefined}
				class:is-lit={key !== undefined && pic.is(key)}
				style={sized[i]}
			>
				<button
					type="button"
					class="pg-f"
					aria-haspopup={key === undefined ? 'dialog' : undefined}
					aria-pressed={key === undefined ? undefined : pic.is(key)}
					data-testid={IDS[t.id]}
					onclick={(e) => {
						if (key === undefined) onOpen(t.over, e.currentTarget);
						else pic.press(key, e.currentTarget);
					}}
				>
					<span class="mp-foot mp-ink2 pg-tag">{t.label}</span>
					<span class="pg-row">
						<span class="pg-v small"><Said text={t.title} /></span>
						{#if t.fig}<span class="pg-v small nowrap"><Money fig={t.fig} /></span>{/if}
					</span>
					{#if t.sub.length > 0}
						<span class="mp-foot mp-ink2 pg-sub">
							{#each t.sub as b, k (k)}{#if b.fig}<Money fig={b.fig} />{:else}<Said text={b.text ?? ''} />{/if}{/each}
						</span>
					{/if}
				</button>
				{#if key === undefined}<span class="pg-go" aria-hidden="true"><ChevronRight class="lc lc-s" /></span>{/if}
			</div>
		{/each}
	</div>
{/if}
