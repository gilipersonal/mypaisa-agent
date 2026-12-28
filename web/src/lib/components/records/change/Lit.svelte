<script lang="ts">
	// A figure that rose or fell, lit (MA-492, 3a): a solid badge with a bold arrow as tall as its figure. The arrow is
	// which way it went, the colour what that means for the household, so a debt that came down is a green arrow down, and
	// the words say it. Its size is the api's `size`, and where it stands scales it (lit.css). A press says what it is
	// measured against; in a row that is one link it is `plain`, for a link holds no button. When its month or its record
	// changes, the figure rolls, and the one arrow turns over if the way did. With amounts hidden it is the per cent, or
	// the words alone where the api sent none. Tab closes an open note and goes on from its badge.
	import { Popover } from 'bits-ui';
	import { rolled } from '#lib/components/home/month/rolled.svelte.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Change } from '#lib/wealth/change.ts';
	import Bits from '../Bits.svelte';
	import { TabOut, litSaid, type LitLead } from './lit.ts';

	let {
		change,
		lead = 'fig',
		plain = false,
		still = false
	}: {
		change: Change;
		lead?: LitLead;
		plain?: boolean;
		/** It follows a finger, so its figure is simply the new one. */
		still?: boolean;
	} = $props();

	const privacy = usePrivacy();
	const figure = rolled(
		() => ({ currency: change.fig.currency, figures: [change.fig.amount] }),
		() => still || privacy.on || lead !== 'fig'
	);
	const said = $derived(litSaid(change, lead, privacy.on));
	/** What is drawn: the same, part way while it rolls. A screen reader hears only where it lands. */
	const drawn = $derived(
		litSaid({ ...change, fig: { ...change.fig, amount: figure.figures[0] ?? change.fig.amount } }, lead, privacy.on)
	);

	let badge: HTMLElement | undefined = $state();
	let button = $state<HTMLElement | null>(null);
	let open = $state(false);
	/** The note is drawn over the page, so it is told the navy its badge stands on, and the side it has room on. */
	const navy = $derived(open && badge?.closest('.mp-hero') != null);
	const at = $derived(open ? badge?.getBoundingClientRect() : undefined);
	const align = $derived(at && at.left + at.right > window.innerWidth ? 'end' : 'start');

	const tabbed = new TabOut(() => {
		button?.focus({ preventScroll: true });
		open = false;
	});
</script>

{#snippet face()}
	<span
		class="lit"
		class:down={change.way === 'down'}
		class:bad={!change.good}
		class:bare={said.figure === undefined}
		class:long={(said.figure?.length ?? 0) > 9}
		data-size={change.size ?? 'small'}
		style:--lit-len={privacy.on ? undefined : drawn.figure?.length}
		bind:this={badge}
	>
		<span class="sr-only">{said.heard}</span>
		<svg class="lit-ar" viewBox="4 2.6 16 18.8" aria-hidden="true"><path d="M12 19.8V4.6M5.6 11 12 4.6 18.4 11" /></svg>
		{#if drawn.figure !== undefined}<span class="lit-f" aria-hidden="true">{drawn.figure}</span>{/if}
		{#if drawn.words !== undefined}<span class="lit-t" aria-hidden="true">{drawn.words}</span>{/if}
	</span>
{/snippet}

{#if plain || change.note.length === 0}
	{@render face()}
{:else}
	<Popover.Root bind:open>
		<Popover.Trigger class="lit-b" data-testid={TestIDs.change} bind:ref={button}>{@render face()}</Popover.Trigger>
		<Popover.Portal>
			<Popover.Content
				class="mp lit-n{change.good ? '' : ' bad'}{navy ? ' navy' : ''}"
				role="dialog"
				aria-label="What it is measured against"
				data-testid={TestIDs.changeNote}
				trapFocus={false}
				onkeydown={tabbed.key}
				onCloseAutoFocus={tabbed.closed}
				customAnchor={badge ?? null}
				side="bottom"
				{align}
				sideOffset={5}
				collisionPadding={12}
			>
				<Bits bits={change.note} />
			</Popover.Content>
		</Popover.Portal>
	</Popover.Root>
{/if}
