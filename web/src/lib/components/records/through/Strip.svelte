<script lang="ts">
	// The record's figures in one band of its kind's colour, under the picture (MA-501, 1b): its rows always full. A press
	// goes near to the part a figure is about, or to its date, and both light. A figure an admin may correct has its
	// pencil, one read from a file its mark, and one with a page of its own the way there.
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Pencil from '@lucide/svelte/icons/pencil';
	import { resolve } from '$app/paths';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { MASK } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { PicFact } from '#lib/wealth/picture.ts';
	import Bits from '../Bits.svelte';
	import Money from '../Money.svelte';
	import { pageOf } from '../picture/page.ts';
	import SourceMark from '../SourceMark.svelte';
	import Words from '../Words.svelte';
	import { spans } from './press.ts';
	import type { Standing } from './standing.svelte.ts';

	let {
		facts,
		stand,
		title,
		uid,
		editing,
		claimed,
		onPress,
		onEdit
	}: {
		facts: readonly PicFact[];
		/** What a press on a figure does, and which are about what stands in front. */
		stand: Pick<Standing, 'leads' | 'isLit' | 'isPressed'>;
		title: string;
		uid: string;
		editing: string | undefined;
		/** Fields whose pencil already stands above, which has the id the focus goes back to. */
		claimed: readonly string[];
		onPress: (fact: PicFact) => void;
		onEdit: (field: string, from: HTMLElement) => void;
	} = $props();

	const privacy = usePrivacy();
</script>

{#snippet face(f: PicFact)}
	<span class="l">{f.label}</span>
	<b class:long={(f.text?.length ?? 0) > 26}>
		{#if f.change}
			<!-- the band is one colour, so an arrow in its own ink says which way, and the words do -->
			<i aria-hidden="true">{f.change.way === 'up' ? '▲' : '▼'}</i><span class="sr-only">{f.change.way}</span>
			<Money fig={f.change.fig} />{#if f.change.words}&nbsp;{f.change.words}{/if}
		{:else if f.fig}<Money fig={f.fig} />{:else if f.counts && privacy.on}
			<span role="img" aria-label="hidden">{MASK}</span>
		{:else}<Words text={f.text ?? ''} />{/if}
	</b>
	{#if f.sub}<span class="s"><Bits bits={f.sub} /></span>{/if}
{/snippet}

{#if facts.length > 0}
	<div class="ap-strip" role="group" aria-label="The figures of {title}">
		{#each facts as f, i (f.id)}
			{@const leads = stand.leads(f)}
			{@const to = pageOf(f.href)}
			<div
				class="ap-cell"
				class:on={stand.isLit(f)}
				class:has={f.edit ?? to}
				class:sourced={f.source}
				style={spans(i, facts.length)}
			>
				{#if leads}
					<!-- pressed is what a press did: a date lights figures too, and one that turns to a date holds nothing down -->
					<button
						type="button"
						class="ap-f"
						aria-pressed={leads === 'part' ? stand.isPressed(f) : undefined}
						data-testid={TestIDs.pictureFact}
						onclick={() => {
							onPress(f);
						}}
					>
						{@render face(f)}
					</button>
				{:else}
					<div class="ap-f">{@render face(f)}</div>
				{/if}
				{#if f.edit}
					{@const field = f.edit.field}
					<button
						id={claimed.includes(field) ? undefined : `${uid}-e-${field}`}
						type="button"
						class="ap-pen"
						aria-label="Correct {f.edit.label}"
						aria-expanded={editing === field}
						data-testid={TestIDs.correctFigure}
						onclick={(e) => {
							onEdit(field, e.currentTarget);
						}}
					>
						<Pencil class="lc" aria-hidden="true" />
					</button>
				{:else if to}
					<a class="ap-pen" href={resolve(`${to.base}/[id]`, { id: to.id })} aria-label="Open {f.label}">
						<ChevronRight class="lc" aria-hidden="true" />
					</a>
				{/if}
				{#if f.source}<span class="ap-src"><SourceMark source={f.source} day={f.label} small /></span>{/if}
			</div>
		{/each}
	</div>
{/if}
