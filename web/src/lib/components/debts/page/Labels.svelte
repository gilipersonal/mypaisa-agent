<script lang="ts">
	// The few words over the picture (MA-496, 1d): the month the walker stands at, the day the last loan ends, two years on the
	// ground, and near to one loan how much larger it is drawn. For the eye alone: the slider and the total say the same.
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { RidgeView } from '../parts.ts';
	import { scaleWord, spotsOf, yearsOf, type Box } from './labels.ts';
	import { sayMonth } from './months.ts';
	import type { Walk } from './walk.svelte.ts';

	let {
		walk,
		view,
		times,
		phone,
		side,
		bend,
		avoid,
		hung
	}: {
		walk: Walk;
		view: RidgeView;
		/** How many times larger the lifted one is drawn. */
		times: number;
		phone: boolean;
		/** What the card covers of the picture's right. */
		side: number;
		bend: number | undefined;
		/** What else stands on the picture now. */
		avoid: () => Box[];
		/** The islands and the chain in front. */
		hung: () => Box[];
	} = $props();
	const privacy = usePrivacy();
	const man = $derived(phone ? 50 : 58);
	let now = $state({ w: 0, h: 0 });
	let sun = $state({ w: 0, h: 0 });

	const last = $derived(walk.loans.every((l) => l.ends !== null) ? walk.last : undefined);
	const far = $derived(last && !walk.near && walk.month < last.t - 8 ? last : undefined);
	/** Near to one loan the others' flags lie down with their paper. */
	const flags = $derived.by(() => {
		const some = walk.near ? walk.stops.filter((s) => s.who.some((l) => l.id === walk.front?.id)) : walk.stops;
		return some.flatMap(({ who }) => {
			const foot = view.foot(who[0]?.id ?? '');
			return foot ? [foot] : [];
		});
	});
	/** The islands and their plate come to rest after the walker does: the places are looked for again then. */
	let rested = $state(0);
	let box: HTMLElement | undefined = $state();
	$effect(() => {
		const picture = box?.parentElement;
		if (!picture) return;
		let wait: ReturnType<typeof setTimeout> | undefined;
		const seen = new MutationObserver(() => {
			clearTimeout(wait);
			wait = setTimeout(() => {
				rested += 1;
			}, 120);
		});
		seen.observe(picture, { subtree: true, attributes: true, attributeFilter: ['style'] });
		return () => {
			clearTimeout(wait);
			seen.disconnect();
		};
	});
	/** A box that is measured tells no one when it changes, so they are read again at each step and at each rest. */
	const stand = $derived({ step: walk.at + rested, taken: avoid(), hung: far ? hung() : [] });
	const spots = $derived(
		spotsOf({
			at: { x: view.x(walk.at), y: view.y(walk.at) },
			man,
			last: far && view.foot(far.who[0]?.id ?? ''),
			far: view.width - side + 40,
			now,
			sun,
			flags,
			phone,
			room: view,
			taken: stand.taken,
			hung: stand.hung
		})
	);
	const scale = $derived(walk.lifted !== null && !privacy.on ? scaleWord(times, phone) : '');
	let said = $state(0);
	const years = $derived.by(() => {
		const end = (walk.near ? walk.front?.ends : undefined) ?? walk.t.at(-1) ?? walk.today;
		const two = yearsOf(walk.today, end, walk.near ? undefined : bend);
		let was = scale ? (phone ? 62 : 24) + said - 20 : phone && walk.n > 0 ? 148 : -99;
		return (two ?? []).flatMap((year) => {
			let x = view.x(year * 12);
			// the line the paper folds at never runs through a year: the figure stands on the other side of its tick
			const fold = bend === undefined || walk.near ? NaN : view.x(bend);
			if (fold > x && fold < x + 40) x -= 42;
			if (!(x - was > 46 && x > 20 && year * 12 < end)) return [];
			was = x;
			return [{ year, x }];
		});
	});
</script>

{#snippet plate(id: string, words: string, sub?: string)}
	{@const at = spots.get(id)}
	{#if id === 'now'}
		<span
			class="dr-plate"
			class:off={!at}
			data-side={at?.side}
			style:translate="{(at?.x ?? 0).toFixed(1)}px {(at?.y ?? 0).toFixed(1)}px"
			style:--tip="{(at?.tip ?? 0).toFixed(1)}px"
			bind:offsetWidth={now.w}
			bind:offsetHeight={now.h}
		>
			<b>{words}</b>
		</span>
	{:else}
		<span
			class="dr-plate"
			class:off={!at}
			data-side={at?.side}
			style:translate="{(at?.x ?? 0).toFixed(1)}px {(at?.y ?? 0).toFixed(1)}px"
			style:--tip="{(at?.tip ?? 0).toFixed(1)}px"
			bind:offsetWidth={sun.w}
			bind:offsetHeight={sun.h}
		>
			<b>{words}</b>{#if sub}<span>{sub}</span>{/if}
		</span>
	{/if}
{/snippet}

<div class="dr-labels" aria-hidden="true" bind:this={box}>
	{@render plate('now', walk.n > 0 ? sayMonth(walk.month) : 'Today')}
	{#if far}{@render plate('sun', 'Debt-free', sayMonth(far.t))}{/if}
	{#each years as y (y.year)}
		<span class="dr-yr" style:translate="{y.x.toFixed(0)}px {(view.ground + 8).toFixed(0)}px">{y.year}</span>
	{/each}
	{#if scale}<span class="dr-yr scale" style:top="{(view.ground + 8).toFixed(0)}px" bind:offsetWidth={said}>
			{scale}
		</span>{/if}
</div>
