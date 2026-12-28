<script lang="ts">
	// The money trail's picture (MA-469, option 1c, picked 22 Dec 2026; board Web v5 · Visual assets 1c): what was put in,
	// withdrawn, taken in fees, what it rose and fell by, and what is there now, each bar starting where the last one
	// ended. Side by side where each has room, else a row each. A press, or the arrow keys, picks a step: its name, its
	// amount in full and what it is made of. The mouse over one reads it without moving the page. Rises are green with ▲,
	// falls red and striped with ▼, so colour is never the only sign; one the api sends with its change is lit in its place,
	// and the reading's says what it is measured against (MA-492). With amounts hidden the shape stays.
	import type { Snippet } from 'svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { TrailStep } from '#lib/wealth/trail.ts';
	import Bits from './Bits.svelte';
	import Lit from './change/Lit.svelte';
	import Money from './Money.svelte';
	import ShortMoney from './ShortMoney.svelte';
	import WayMark from './WayMark.svelte';
	import { firstStep, keyStep, layOut, preOf, toneOf } from './trail.ts';
	import '#lib/styles/trail.css';

	let {
		steps,
		label,
		width = 320,
		supposing = false,
		chosen = $bindable(),
		behind
	}: {
		steps: readonly TrailStep[];
		/** The picture, named when it is read aloud. */
		label: string;
		/** The width to lay it out at until the browser measures the box: a phone's. */
		width?: number;
		/** What it shows is a what-if, not the record. */
		supposing?: boolean;
		/** The step picked, by its place. */
		chosen?: number | undefined;
		/** What the picked step is made of. */
		behind?: Snippet<[TrailStep]>;
	} = $props();

	const uid = $props.id();
	let measured = $state(0);
	let over = $state<number | undefined>();
	let row: HTMLElement | undefined = $state();

	const drawn = $derived(layOut(steps, measured || width));
	const at = $derived(Math.min(chosen ?? firstStep(steps), steps.length - 1));
	const step = $derived(steps[at]);
	const read = $derived(steps[over ?? at] ?? step);

	function onkeydown(event: KeyboardEvent) {
		const to = keyStep(event.key, at, steps.length);
		if (to === undefined) return;
		event.preventDefault();
		event.stopPropagation();
		over = undefined;
		chosen = to;
		row?.querySelectorAll<HTMLElement>('[role="tab"]')[to]?.focus();
	}
</script>

{#snippet mark(s: TrailStep, small: boolean)}
	{#if s.way !== 'rest' && s.way !== 'now'}<WayMark way={s.way} {small} />{/if}
{/snippet}

<div class="moneytrail">
	{#if read}
		<div class="trl-read" data-testid={TestIDs.trailReading}>
			{#if !read.change}{@render mark(read, false)}{/if}
			<span class="trl-t" aria-hidden="true">
				<b class="mp-sub mp-w6">{read.name}</b>
				<span class="mp-foot mp-ink2"><Bits bits={read.note} /></span>
			</span>
			{#if read.change}<Lit change={read.change} />{:else}
				<b class="trl-f {toneOf(read.way)}" aria-hidden="true">{preOf(read.way)}<Money fig={read.fig} /></b>
			{/if}
		</div>
	{/if}

	<div bind:clientWidth={measured}>
		<!-- svelte-ignore a11y_interactive_supports_focus (the tabs in it take the focus, one at a time) -->
		<div
			class="trl-pic"
			class:trl-wide={drawn.wide}
			class:trl-if={supposing}
			style:height="{drawn.height}px"
			role="tablist"
			aria-label={label}
			bind:this={row}
			{onkeydown}
			onpointerleave={() => (over = undefined)}
		>
			{#each drawn.bars as b, i (b.step.way)}
				<button
					type="button"
					class="trl-step"
					class:on={i === at}
					role="tab"
					id="{uid}-{b.step.way}"
					aria-selected={i === at}
					aria-controls="{uid}-panel"
					tabindex={i === at ? 0 : -1}
					data-testid={TestIDs.trailStep}
					data-way={b.step.way}
					style:width={drawn.wide ? `${drawn.column.toFixed(1)}px` : undefined}
					style:--i={i}
					onclick={() => {
						over = undefined;
						chosen = i;
					}}
					onpointerenter={(e) => {
						if (e.pointerType === 'mouse') over = i;
					}}
				>
					{#if drawn.wide}
						<span class="trl-a {toneOf(b.step.way)}" style:top="{(b.top - 22).toFixed(1)}px">
							{#if b.step.change}<Lit change={b.step.change} lead="short" plain />{:else}
								{preOf(b.step.way)}<ShortMoney fig={b.step.fig} />
							{/if}
						</span>
						<i
							class="trl-b b-{b.step.way}"
							aria-hidden="true"
							style:left="{b.left.toFixed(1)}px"
							style:top="{b.top.toFixed(1)}px"
							style:width="{b.width.toFixed(1)}px"
							style:height="{b.height.toFixed(1)}px"
						></i>
						{#if b.join !== undefined}
							<i
								class="trl-j"
								aria-hidden="true"
								style:left="{(b.left + b.width).toFixed(1)}px"
								style:top="{b.join.toFixed(1)}px"
								style:width="{(drawn.column - b.width).toFixed(1)}px"
							></i>
						{/if}
						<span class="trl-n">{@render mark(b.step, true)}{b.step.label}</span>
					{:else}
						<span class="trl-n">{@render mark(b.step, true)}{b.step.label}</span>
						<span class="trl-a {toneOf(b.step.way)}">
							{#if b.step.change}<Lit change={b.step.change} plain />{:else}
								{preOf(b.step.way)}<Money fig={b.step.fig} />
							{/if}
						</span>
						<span class="trl-k" aria-hidden="true">
							<i class="trl-b b-{b.step.way}" style:left="{b.left.toFixed(2)}%" style:width="{b.width.toFixed(2)}%"></i>
						</span>
					{/if}
				</button>
			{/each}
		</div>
	</div>

	{#if step}
		<div class="trl-behind" role="tabpanel" id="{uid}-panel" aria-labelledby="{uid}-{step.way}">
			<span class="sr-only">{step.name}: <Bits bits={step.note} /></span>
			{@render behind?.(step)}
		</div>
	{/if}
</div>
