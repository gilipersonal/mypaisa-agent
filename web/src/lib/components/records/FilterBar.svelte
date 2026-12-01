<script lang="ts">
	// The Assets filters (MA-217; boards Assets, filtered, the Matures menu open; the Kind and Country menus): three
	// pills of the head's own kind. Set, a pill is tinted and names its value. Each opens the head's menu, a popover on
	// paper from 600 px and a sheet from the bottom under it, one choice per menu, each row with its count. Whose view
	// is the head's pill, so there is no member filter here. Filters change the view only.
	import { MediaQuery } from 'svelte/reactivity';
	import PillChoice from '#lib/components/header/PillChoice.svelte';
	import type { FilterMenu } from '#lib/wealth/records.ts';

	let { menus, onChoose }: { menus: readonly FilterMenu[]; onChoose: (menu: FilterMenu['id'], value: string) => void } =
		$props();
	const phone = new MediaQuery('(max-width: 599px)', false);
</script>

<div class="fbar" role="group" aria-label="Filters">
	{#each menus as m (m.id)}
		{@const set = m.valueLabel !== undefined}
		<PillChoice
			value={m.value}
			rows={m.options.map((o) => ({ id: o.id, title: o.title, sub: o.sub, code: String(o.count) }))}
			heading={m.heading}
			label="{m.label}: {m.valueLabel ?? 'all'}. Change it"
			pillClass="vpill sm fp{set ? ' on' : ''}"
			compact={phone.current}
			footer={m.footer}
			onChoose={(id: string) => {
				onChoose(m.id, id);
			}}
		>
			{#snippet pill()}<span>{m.valueLabel ?? m.label}</span>{/snippet}
		</PillChoice>
	{/each}
</div>
