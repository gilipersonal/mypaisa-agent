<script lang="ts">
	// For the tests only (MA-491): the list of kinds with its key, the dark card, a row and a tag, inside the shell's
	// privacy and the page's own word, so a test can render one and read what a member sees and hears.
	import { provideShell } from '#lib/components/shell/actions.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import KindsPane from '../KindsPane.svelte';
	import RecordRow from '../RecordRow.svelte';
	import SummaryHero from '../SummaryHero.svelte';
	import type { TagCase } from './tag-cases.ts';
	import TagChip from './TagChip.svelte';
	import TagKey from './TagKey.svelte';
	import TagMeanings from './TagMeanings.svelte';
	import { provideTags } from './view.svelte.ts';

	let { c, on = false }: { c: TagCase; on?: boolean } = $props();
	providePrivacy(
		new PrivacyMode({ getItem: () => (on ? '1' : null), setItem: () => undefined, removeItem: () => undefined })
	);
	provideShell({ openChat: () => undefined, compose: () => undefined, attachFile: () => undefined });
	// svelte-ignore state_referenced_locally
	if ('view' in c) provideTags(c.view);
</script>

{#if c.kind === 'list'}
	<KindsPane
		groups={c.groups}
		base={c.base ?? '/assets'}
		label="The records, by kind"
		view={{ open: c.open, toggle: () => undefined }}
	/>
{:else if c.kind === 'hero'}
	<SummaryHero hero={c.hero} change={c.change} />
{:else if c.kind === 'key'}
	<TagKey view={c.view} />
{:else if c.kind === 'row'}
	<RecordRow row={c.row} base="/assets" {...c.part ? { part: c.part } : {}} />
{:else if c.kind === 'chip'}
	<TagChip tags={c.tags} which={c.which} />
{:else}
	<TagMeanings
		meanings={c.meanings}
		go={(act: () => void) => {
			act();
		}}
	/>
{/if}
