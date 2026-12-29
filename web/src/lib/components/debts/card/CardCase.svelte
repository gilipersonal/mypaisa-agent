<script lang="ts">
	// For the tests only (MA-496): the card's picture inside a stand-in for the page's frame, with the shell's privacy.
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { CardDraw } from '#lib/wealth/debt-drawn.ts';
	import type { DrawnSheet, Frame, StandAs } from '../loan/picture.ts';
	import { lookOf } from '../isle/look.ts';
	import { Reading } from '../reading.svelte.ts';
	import Card from './Card.svelte';

	let {
		sheet,
		hidden = false,
		wide = true,
		width = 1116,
		height = 624
	}: { sheet: DrawnSheet; hidden?: boolean; wide?: boolean; width?: number; height?: number } = $props();
	providePrivacy(
		new PrivacyMode({ getItem: () => (hidden ? '1' : null), setItem: () => undefined, removeItem: () => undefined })
	);
	const drawn = $derived(sheet.drawn as DrawnSheet['drawn'] & { draw: CardDraw });
	const frame: Frame = {
		uid: 'c',
		stand,
		stats,
		events: none,
		details: none,
		files: none,
		notes: none,
		value: none,
		chips,
		update,
		edit: () => undefined,
		say: () => undefined
	};
</script>

{#snippet stand(as: StandAs)}<section aria-label={as.label}>
		{@render as.head?.()}{@render as.body?.()}
	</section>{/snippet}
{#snippet none()}{/snippet}
{#snippet stats()}<i data-frame="stats"></i>{/snippet}
{#snippet chips()}<i data-frame="chips"></i>{/snippet}
{#snippet update()}<i data-frame="update"></i>{/snippet}

<Card
	{sheet}
	{drawn}
	look={lookOf(sheet.drawn)}
	reading={new Reading()}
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
