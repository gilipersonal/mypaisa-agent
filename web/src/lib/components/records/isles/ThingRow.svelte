<script lang="ts">
	// A record of the island in front, as the card lists it (MA-497, 3a): a press goes near to it on the picture. Its small
	// picture is its type's (MA-503), or the list's own (MA-469) where the type was not sent. In the page's currency first, so one card reads in one, its own under it.
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Fig } from '#lib/wealth/overview.ts';
	import type { IsleThing } from '#lib/wealth/isles.ts';
	import type { DisplayCurrency } from '#lib/wealth/overview.ts';
	import type { ListRow } from '#lib/wealth/records.ts';
	import Lit from '../change/Lit.svelte';
	import MiniPic from '../MiniPic.svelte';
	import Money from '../Money.svelte';
	import { ofThing } from '../rec-pic.ts';
	import RecPic from '../RecPic.svelte';
	import Words from '../Words.svelte';
	import { inPage } from './find.ts';

	let {
		thing,
		row,
		currency,
		part,
		onpick
	}: {
		thing: IsleThing;
		row: ListRow | undefined;
		currency: DisplayCurrency;
		/** Its part of the step it is listed under. */
		part?: Fig | undefined;
		onpick: (id: string) => void;
	} = $props();
	const privacy = usePrivacy();
	const picture = $derived(ofThing(thing, privacy.on));
	const says = $derived(inPage(thing, currency));
	const change = $derived(thing.change ?? row?.change);
</script>

<button
	type="button"
	class="asl-row"
	data-testid={TestIDs.isleRecord}
	data-record={thing.id}
	onclick={() => {
		onpick(thing.id);
	}}
>
	{#if picture}<RecPic {picture} />{:else if row?.pic}<MiniPic pic={row.pic} />{:else}
		<span class="mp-row-lead mp-neutral" aria-hidden="true">{row?.lead ?? thing.name.slice(0, 2)}</span>
	{/if}
	<span class="asl-nm">{thing.name}</span>
	<span class="asl-am"><Money fig={part ?? says.main} /></span>
	<span class="asl-no"><Words text={thing.note} /></span>
	<span class="asl-al">
		{#if part}now <Money fig={says.main} />{:else if says.own}<Money fig={says.own} />{:else if change}
			<Lit {change} lead="pct" plain />{/if}
	</span>
</button>
