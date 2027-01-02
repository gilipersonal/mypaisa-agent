<script lang="ts">
	// For the tests only (MA-496): the range inside what the shell gives it, with its amounts shown or hidden; or one of the
	// parts that are open over it, by itself.
	import { QueryClient, setQueryClientContext } from '@tanstack/svelte-query';
	import { untrack } from 'svelte';
	import type { WealthSource } from '#lib/api/wealth.ts';
	import { provideShell } from '#lib/components/shell/actions.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { provideWealth } from '#lib/components/wealth/context.ts';
	import { hidePage } from '../hide.ts';
	import Cards from './Cards.svelte';
	import Coming from './Coming.svelte';
	import DebtsList from './DebtsList.svelte';
	import DebtsRange from './DebtsRange.svelte';
	import FrontBody from './FrontBody.svelte';
	import FrontHead from './FrontHead.svelte';
	import HowTo from './HowTo.svelte';
	import { membersOf } from './members.ts';
	import Person from './Person.svelte';
	import Shares from './Shares.svelte';
	import TogetherBody from './TogetherBody.svelte';
	import TogetherHead from './TogetherHead.svelte';
	import { Walk, type RangePage, type Together } from './walk.svelte.ts';

	let {
		page,
		id,
		kind,
		hidden = false,
		show = 'page',
		front,
		month = 0,
		who,
		some,
		phone = false
	}: {
		page: RangePage;
		id?: string;
		kind?: string;
		hidden?: boolean;
		show?: 'page' | 'list' | 'cards' | 'front' | 'together' | 'read' | 'shares' | 'person' | 'coming';
		/** The loan in front, and how many months are walked. */
		front?: string;
		month?: number;
		who?: string;
		/** What the search brought to the front together. */
		some?: Together;
		phone?: boolean;
	} = $props();
	const nothing = () => undefined;
	providePrivacy(
		new PrivacyMode({ getItem: () => (untrack(() => hidden) ? '1' : null), setItem: nothing, removeItem: nothing })
	);
	provideShell({ openChat: nothing, compose: nothing, attachFile: nothing });
	setQueryClientContext(new QueryClient());
	provideWealth({} as Partial<WealthSource> as WealthSource);

	const walk = new Walk(
		() => (hidden ? { ...page, drawn: hidePage(page.drawn) } : page),
		() => hidden
	);
	untrack(() => {
		if (front) walk.take(front);
		walk.reading.at = month;
		if (some) walk.gather(some);
	});
	const member = $derived(membersOf(walk.page, walk).find((m) => m.row.label === who));
</script>

{#if show === 'page'}
	<DebtsRange {page} {id} {kind} onview={nothing} />
{:else if show === 'list'}
	<DebtsList {walk} {kind} />
{:else if show === 'cards'}
	<Cards cards={walk.cards} as="all" />
{:else if show === 'front' && walk.front}
	<FrontHead {walk} loan={walk.front} phone={false} head="UK" />
	<FrontBody {walk} loan={walk.front} />
{:else if show === 'together' && walk.together}
	<TogetherHead {walk} some={walk.together} {phone} />
	<TogetherBody {walk} some={walk.together} />
{:else if show === 'read'}
	<HowTo {walk} bend={undefined} />
{:else if show === 'shares'}
	<Shares summary={page.summary} />
{:else if show === 'person' && member}
	<Person {walk} {member} onview={nothing} />
{:else if show === 'coming'}
	<Coming {walk} phone={false} />
{/if}
