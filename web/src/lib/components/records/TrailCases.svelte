<script lang="ts">
	// For the tests only (MA-469): the page's money trail, an asset's, a kind's line, a row and a small picture, inside the
	// shell's privacy and actions, so a test can render one and read what a member sees and hears.
	import { provideShell } from '#lib/components/shell/actions.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import KindsPane from './KindsPane.svelte';
	import MiniPic from './MiniPic.svelte';
	import RecordRow from './RecordRow.svelte';
	import SheetTrail from './SheetTrail.svelte';
	import TrailCard from './TrailCard.svelte';
	import TrailChart from './TrailChart.svelte';
	import type { TrailCase } from './trail-cases.ts';

	let { c, on = false }: { c: TrailCase; on?: boolean } = $props();
	providePrivacy(
		new PrivacyMode({ getItem: () => (on ? '1' : null), setItem: () => undefined, removeItem: () => undefined })
	);
	provideShell({ openChat: () => undefined, compose: () => undefined, attachFile: () => undefined });
</script>

{#if c.kind === 'page'}
	<TrailCard trail={c.trail} rows={c.rows} onAll={c.onAll} />
{:else if c.kind === 'sheet'}
	<SheetTrail trail={c.trail} id="t" place={c.place} />
{:else if c.kind === 'chart'}
	<TrailChart steps={c.trail.steps} label="How it got here" width={c.width} chosen={c.chosen} />
{:else if c.kind === 'kinds'}
	<KindsPane
		groups={c.groups}
		chosen={undefined}
		base="/assets"
		label="The records, by kind"
		view={{ open: c.open, toggle: () => undefined }}
	/>
{:else if c.kind === 'row'}
	<RecordRow row={c.row} base="/assets" chosen={undefined} {...c.part ? { part: c.part } : {}} />
{:else}
	<MiniPic pic={c.pic} />
{/if}
