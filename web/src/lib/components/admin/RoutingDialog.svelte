<script lang="ts">
	// Where alerts go, being changed (MA-137; Web v4 · Admin center 1a section 7). One check covers the whole change.
	// "Include holding values in email" is off by default; on, it says why: an email leaves MyPaisa's Face ID and Hide
	// amounts behind. The alert address stays read-only (MA-137's open question, the owner's to settle).
	import { untrack } from 'svelte';
	import Bell from '@lucide/svelte/icons/bell';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import type { Alerts, Outcome, Route } from '#lib/api/admin.ts';
	import AdminDialog from './AdminDialog.svelte';
	import BeforeAfter from './BeforeAfter.svelte';
	import RoutingMatrix from './RoutingMatrix.svelte';
	import { nextReach, routingPreview, type Channel } from './routing.ts';
	import SecondCheck from './SecondCheck.svelte';

	let { alerts, onclose, ondone }: { alerts: Alerts; onclose: () => void; ondone: (o: Outcome) => void } = $props();

	let routes = $state<Route[]>(untrack(() => alerts.routes.map((r) => ({ ...r }))));
	let values = $state(untrack(() => alerts.holdingValues));
	const p = $derived(routingPreview(routes, alerts.routes, values, alerts.holdingValues));

	function press(id: string, ch: Channel) {
		routes = routes.map((r) => (r.id === id ? { ...r, [ch]: nextReach(r, ch) } : r));
	}
</script>

<AdminDialog title="Where alerts go" icon={Bell} {onclose}>
	<RoutingMatrix {routes} changed={p.changed} onpress={press} />
	{#each p.ba as b, i (i)}<BeforeAfter was={[b.was]} now={[b.now]} />{/each}
	<div class="ad-swrow">
		<div class="rtx">
			<div class="mp-sub mp-w6">Include holding values in email</div>
			<div class="mp-foot mp-ink2">
				{values
					? 'On: a holding alert’s email says the holding’s value.'
					: 'Off: an email says what happened and links to MyPaisa, never a holding’s value.'}
			</div>
		</div>
		<button
			type="button"
			class="mp-switch"
			class:on={values}
			role="switch"
			aria-checked={values}
			aria-label="Include holding values in email"
			onclick={() => (values = !values)}
		>
			<span class="mp-switch-k"></span>
		</button>
	</div>
	{#if values}
		<div class="ad-warn">
			<span class="wt"><TriangleAlert class="lc" aria-hidden="true" />Values leave MyPaisa by email</span>
			<span>
				An email stays in the inbox and opens on any device the address does, with no Face ID and no Hide amounts. Push
				and the app still show no amount on a lock screen.
			</span>
		</div>
	{/if}
	<p class="mp-foot mp-ink2 pp">
		Each member gets only their own holdings’ alerts. “Always” in the app cannot be turned off.
	</p>
	<SecondCheck
		what={p.what}
		action={p.off
			? undefined
			: {
					kind: 'routing',
					routes: routes.map((r) => ({ id: r.id, push: r.push, email: r.email })),
					holdingValues: values
				}}
		off={p.off}
		{ondone}
	/>
</AdminDialog>
