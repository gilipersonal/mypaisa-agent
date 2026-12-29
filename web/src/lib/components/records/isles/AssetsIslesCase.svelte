<script lang="ts">
	// For the tests only (MA-497): Assets' islands inside what the shell gives them, with one near, a word kept to, or
	// amounts hidden; or one of the parts over the page by itself.
	import { QueryClient, setQueryClientContext } from '@tanstack/svelte-query';
	import { untrack } from 'svelte';
	import type { WealthSource } from '#lib/api/wealth.ts';
	import { provideShell } from '#lib/components/shell/actions.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { provideWealth } from '#lib/components/wealth/context.ts';
	import type { Choice } from '../tags/keep.ts';
	import { provideTags, TagView } from '../tags/view.svelte.ts';
	import AssetsIsles from './AssetsIsles.svelte';
	import type { IslesPage } from './front.svelte.ts';
	import Looks from './Looks.svelte';
	import MadeOf from './MadeOf.svelte';
	import TrailIsles from './TrailIsles.svelte';

	let {
		page,
		kind,
		id,
		word,
		hidden = false,
		show = 'page',
		who
	}: {
		page: IslesPage;
		kind?: string;
		id?: string;
		word?: Choice;
		hidden?: boolean;
		show?: 'page' | 'made' | 'trail' | 'look';
		who?: string;
	} = $props();
	const nothing = () => undefined;
	providePrivacy(
		new PrivacyMode({
			getItem: () => (untrack(() => hidden) ? '1' : null),
			setItem: nothing,
			removeItem: nothing
		})
	);
	provideShell({ openChat: nothing, compose: nothing, attachFile: nothing });
	setQueryClientContext(new QueryClient());
	provideWealth({ asset: () => new Promise(nothing) } as Partial<WealthSource> as WealthSource);
	const tags = new TagView(() => page);
	provideTags(tags);
	untrack(() => {
		tags.pick(word);
	});
</script>

{#if show === 'made'}
	<MadeOf isles={page.isles} {who} where={undefined} onkind={nothing} onwho={nothing} onwhere={nothing} />
{:else if show === 'trail'}
	<TrailIsles {page} onstep={nothing} />
{:else if show === 'look'}
	<Looks rows={page.summary.look ?? []} onlook={nothing} />
{:else}
	<AssetsIsles {page} {tags} {id} {kind} />
{/if}
