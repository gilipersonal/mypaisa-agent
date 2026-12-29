<script lang="ts">
	// What the card's sheet says first (MA-496, 1d): the day the boat stands at in a sentence, the statements as tabs with
	// their own small waves, and three leaves: the least it asks, the day it is due, and the days there are left.
	import Bits from '#lib/components/records/Bits.svelte';
	import Money from '#lib/components/records/Money.svelte';
	import type { Bit } from '#lib/wealth/curve.ts';
	import type { CardDraw } from '#lib/wealth/debt-drawn.ts';
	import type { Fig } from '#lib/wealth/overview.ts';
	import { dayStyle } from './day.ts';
	import { leavesOf, monthName, type Swell } from './days.ts';
	import { BOX, FOAM, SHEETS } from './wave.ts';

	let {
		draw,
		swells,
		front,
		day,
		tell,
		now,
		uid,
		onpick
	}: {
		draw: CardDraw;
		swells: readonly Swell[];
		front: number;
		day: number;
		tell: readonly Bit[];
		/** What is owed today. */
		now: Fig;
		uid: string;
		onpick: (i: number) => void;
	} = $props();

	const w = $derived(swells[front]);
	const leaves = $derived(w && w.id !== 'balance' ? leavesOf(draw, w, day, now) : []);

	let tabs = $state<HTMLElement>();
	function key(e: KeyboardEvent) {
		const to = { ArrowRight: front + 1, ArrowLeft: front - 1, Home: 0, End: swells.length - 1 }[e.key];
		if (to === undefined) return;
		e.preventDefault();
		if (!swells[to]) return;
		onpick(to);
		tabs?.querySelectorAll<HTMLElement>('[role="tab"]')[to]?.focus({ preventScroll: true });
	}
</script>

{#snippet mini(each: Swell)}
	<svg class="cd-mini" viewBox="0 0 40 30" aria-hidden="true">
		{#if each.id === 'next'}
			<path class="mt" d="M4 23C10 22 13 11 20 11S30 22 36 23" />
		{:else}
			<svg y="1" width="40" height="23" viewBox="{BOX.x} {BOX.y} {BOX.width} {BOX.height}" preserveAspectRatio="none">
				<path class="mb" d={SHEETS[0]} />
				<path class="mc" d={SHEETS[4]} />
				<path class="mf" d={FOAM} />
			</svg>
		{/if}
		<path class="ms" d="M0 25q3.3-3 6.7 0t6.7 0 6.7 0 6.7 0 6.7 0 6.7 0V30H0Z" />
	</svg>
{/snippet}

<div class="cd-told" style={dayStyle()}>
	<p class="cd-tell"><Bits bits={tell} /></p>
	{#if swells.length > 1}
		<!-- svelte-ignore a11y_interactive_supports_focus (its tabs do) -->
		<div bind:this={tabs} class="cd-tabs" role="tablist" aria-label="The statements" onkeydown={key}>
			{#each swells as each, i (each.id)}
				<button
					type="button"
					role="tab"
					id="{uid}-cd-{each.id}"
					class="cd-tab"
					aria-selected={i === front}
					aria-controls="{uid}-cd-days"
					tabindex={i === front ? 0 : -1}
					onclick={() => {
						onpick(i);
					}}
				>
					{@render mini(each)}
					<span>
						<span>{each.day ? `${monthName(each.day)} statement` : 'Owed today'}</span>
						<b>
							{#if each.id === 'last' && draw.statement}<Money fig={draw.statement.fig} />{#if each.since}, paid{/if}{:else if each.late}not
								in yet{:else}to come{/if}
						</b>
					</span>
				</button>
			{/each}
		</div>
	{/if}
	{#if leaves.length > 0}
		<div
			id="{uid}-cd-days"
			role={swells.length > 1 ? 'tabpanel' : undefined}
			aria-labelledby={swells.length > 1 && w ? `${uid}-cd-${w.id}` : undefined}
		>
			<dl class="cd-leaves">
				{#each leaves as leaf (leaf.name)}
					<div class="cd-leaf">
						<dt>{leaf.name}</dt>
						<dd>
							{#key leaf.big ?? leaf.fig}<b>
									{#if leaf.fig}<Money fig={leaf.fig} />{:else}{leaf.big}{/if}
								</b>{/key}
							<span>{leaf.foot}</span>
						</dd>
					</div>
				{/each}
			</dl>
		</div>
	{/if}
</div>
