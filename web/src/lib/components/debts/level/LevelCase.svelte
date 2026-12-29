<script lang="ts">
	// For the tests only (MA-496): a level, open or cleared loan inside a stand-in for the page's frame, with the shell's
	// privacy.
	import { untrack } from 'svelte';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { LoanDraw } from '#lib/wealth/debt-drawn.ts';
	import { hideDebt } from '../hide.ts';
	import type { DrawnSheet, Frame, StandAs } from '../loan/picture.ts';
	import { lookOf } from '../isle/look.ts';
	import { Reading } from '../reading.svelte.ts';
	import Clear from './Clear.svelte';
	import Level from './Level.svelte';
	import Open from './Open.svelte';

	let {
		sheet,
		at = 0,
		hidden = false,
		wide = true,
		width = 1116,
		height = 624
	}: {
		sheet: DrawnSheet;
		/** Months from today. */
		at?: number;
		hidden?: boolean;
		wide?: boolean;
		width?: number;
		height?: number;
	} = $props();
	providePrivacy(
		new PrivacyMode({ getItem: () => (hidden ? '1' : null), setItem: () => undefined, removeItem: () => undefined })
	);
	const drawn = $derived((hidden ? hideDebt(sheet.drawn) : sheet.drawn) as DrawnSheet['drawn'] & { draw: LoanDraw });
	const Picture = $derived(drawn.draw.way === 'clear' ? Clear : drawn.draw.way === 'open' ? Open : Level);
	const frame: Frame = {
		uid: 'l',
		stand,
		stats: none,
		events: none,
		details: none,
		files: none,
		notes: none,
		value,
		chips: none,
		update: none,
		edit: () => undefined,
		say: () => undefined
	};
	const reading = new Reading();
	untrack(() => (reading.at = at));
</script>

{#snippet stand(as: StandAs)}<section aria-label={as.label}>
		{@render as.head?.()}{@render as.body?.()}
	</section>{/snippet}
{#snippet none()}{/snippet}
{#snippet value()}<i data-frame="value"></i>{/snippet}

<Picture
	{sheet}
	{drawn}
	look={lookOf(sheet.drawn)}
	{reading}
	{hidden}
	{wide}
	{width}
	{height}
	side={wide ? 370 : 0}
	foot={wide ? 0 : 84}
	at="low"
	{frame}
	onsheet={() => undefined}
	onstands={() => undefined}
/>
