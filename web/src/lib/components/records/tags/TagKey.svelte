<script lang="ts">
	// The key over the kinds (MA-491, 2a): both questions and their seven words, each with its drawing and how many records
	// carry it. A press keeps the page to a word and says what it means, how many of the page's records have it and what
	// they come to; the same press, Escape or Show all lets it go. A word nothing carries is there, and is not pressed.
	import { TestIDs } from '#lib/test-ids.ts';
	import { TAG_WORDS, type TagId } from '#lib/wealth/tags.ts';
	import Money from '../Money.svelte';
	import { KEY, isLiquid, meaningOf, nameOf, partOf, recordsText, wordsOf } from './keep.ts';
	import { moveTags, settles } from './move.ts';
	import TagArt from './TagArt.svelte';
	import type { TagView } from './view.svelte.ts';

	let { view }: { view: TagView } = $props();

	const chosen = $derived(view.chosen);
	const fig = $derived(chosen && view.fig(chosen));
	/** The dark card's figure it is a part of, unless it is all of it. */
	const whole = $derived.by(() => {
		const two = chosen && partOf(chosen);
		if (!chosen || !two || view.count(two) === view.count(chosen)) return undefined;
		const of = view.fig(two);
		return of && { fig: of, word: two === 'now' ? 'liquid now' : 'locked' };
	});
	const pressed = (id: TagId) => chosen !== undefined && wordsOf(chosen).includes(id);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions (Escape lets go of the word from any of its buttons) -->
<div
	class="lt-top"
	data-testid={TestIDs.tagKey}
	onkeydown={(e) => {
		if (e.key !== 'Escape' || !chosen) return;
		e.preventDefault();
		e.stopPropagation();
		view.pick(undefined);
	}}
>
	<div class="lt-key" {@attach settles(160)}>
		{#each KEY as g (g.id)}
			<div class="lt-g lt-g-{g.id}" role="group" aria-label={g.label}>
				<span class="mp-foot mp-ink2 lt-gc" aria-hidden="true">{g.label}</span>
				<div class="lt-r">
					{#each g.words as id (id)}
						{@const n = view.count(id)}
						<button
							type="button"
							class="lt-cell"
							class:is-liquid={isLiquid(id)}
							aria-pressed={pressed(id)}
							aria-label="{TAG_WORDS[id].word}, {recordsText(n)}. Show only these"
							disabled={n === 0}
							data-word={id}
							data-testid={TestIDs.tagFilter}
							onclick={(e) => {
								moveTags(e.currentTarget, { hard: true });
								view.pick(id);
							}}
						>
							<span class="lt-cp"><TagArt {id} /><span class="lt-n">{String(n)}</span></span>
							<span class="lt-cw">{TAG_WORDS[id].word}</span>
						</button>
					{/each}
				</div>
			</div>
		{/each}
	</div>
	{#if chosen}
		<div class="lt-say">
			<p class="mp-sub"><strong class="mp-w6">{nameOf(chosen)}.</strong> {meaningOf(chosen)}</p>
			<p class="mp-sub">
				{String(view.count(chosen))} of {recordsText(view.records)}{#if fig}&nbsp;·
					<span class="mp-w6"><Money {fig} /></span>{/if}{#if whole}&nbsp;of the <Money fig={whole.fig} />
					{whole.word}{/if}
			</p>
		</div>
	{/if}
	<p class="sr-only" role="status">
		{chosen
			? `${nameOf(chosen)}: ${String(view.count(chosen))} of ${recordsText(view.records)} shown.`
			: `All ${recordsText(view.records)} shown.`}
	</p>
</div>
