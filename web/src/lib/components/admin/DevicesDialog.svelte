<script lang="ts">
	// Devices and sign-ins… (MA-102; Web v4 · Admin center 1a section 6): one member's devices, each with Sign out, and
	// their ways in, each with Unlink. Unlinking their last way in is refused here, before any check, with the way round:
	// pause or remove them. Every other sign-out or unlink opens its own dialog and check.
	import { createQuery } from '@tanstack/svelte-query';
	import Laptop from '@lucide/svelte/icons/laptop';
	import LogOut from '@lucide/svelte/icons/log-out';
	import MonitorSmartphone from '@lucide/svelte/icons/monitor-smartphone';
	import OctagonX from '@lucide/svelte/icons/octagon-x';
	import Smartphone from '@lucide/svelte/icons/smartphone';
	import Tablet from '@lucide/svelte/icons/tablet';
	import { devicesQuery, type AdminMember, type WayIn } from '#lib/api/admin.ts';
	import AdminDialog from './AdminDialog.svelte';
	import { useAdmin } from './context.ts';
	import { lastWayIn } from './people.ts';
	import WayMark from './WayMark.svelte';

	let {
		member,
		onclose,
		onsignout,
		onunlink,
		oneverywhere
	}: {
		member: AdminMember;
		onclose: () => void;
		onsignout: (device: string) => void;
		onunlink: (way: WayIn) => void;
		oneverywhere: () => void;
	} = $props();

	const kit = useAdmin();
	const devices = createQuery(() => devicesQuery(kit.source, member.id));
	let refused = $state<string | undefined>();
	const first = $derived(member.name.split(' ')[0] ?? member.name);

	function unlink(way: WayIn) {
		const d = devices.data;
		if (!d) return;
		refused = lastWayIn(d, way);
		if (!refused) onunlink(way);
	}
</script>

<AdminDialog title="{first}’s devices and sign-ins" icon={MonitorSmartphone} safe="Close" {onclose}>
	{#if devices.data}
		{@const d = devices.data}
		<h3 class="ad-sechead">Signed in · {d.devices.length}</h3>
		<div>
			{#each d.devices as dev (dev.id)}
				<div class="ad-drow">
					<span class="ad-dicon">
						{#if dev.kind === 'phone'}<Smartphone
								class="lc"
								aria-hidden="true"
							/>{:else if dev.kind === 'tablet'}<Tablet class="lc" aria-hidden="true" />{:else}<Laptop
								class="lc"
								aria-hidden="true"
							/>{/if}
					</span>
					<div class="rtx">
						<div class="mp-sub mp-w6 ad-wrap">{dev.name}</div>
						<div class="mp-foot mp-ink2">{dev.line}</div>
					</div>
					<button
						type="button"
						class="ad-tbtn"
						aria-label="Sign out {dev.name}"
						onclick={() => {
							onsignout(dev.id);
						}}
					>
						Sign out
					</button>
				</div>
			{:else}
				<p class="ad-note">Signed in nowhere now.</p>
			{/each}
		</div>
		<h3 class="ad-sechead">Ways in</h3>
		<div>
			{#each d.ways as w (w.way)}
				<div class="ad-wayrow">
					<span class="ad-wm"><WayMark way={w.way} /></span>
					<div class="rtx">
						<div class="mp-sub mp-w6">{w.title}</div>
						<div class="mp-foot mp-ink2">{w.line}</div>
					</div>
					{#if w.linked && w.way !== 'passkey'}
						<button
							type="button"
							class="ad-tbtn al"
							aria-label="Unlink {w.title}"
							onclick={() => {
								unlink(w.way);
							}}
						>
							Unlink
						</button>
					{/if}
				</div>
			{/each}
		</div>
		{#if refused}
			<div class="ad-errl" role="alert"><OctagonX class="lc" aria-hidden="true" /><span>{refused}</span></div>
		{/if}
		<p class="ad-fine">
			Signing out a device or unlinking a way in asks you to sign in again, made for that change, and writes a security
			log row.
		</p>
	{:else if devices.isError}
		<p class="ad-errl" role="alert">{first}’s devices couldn’t be read. Nothing has changed. Try again in a moment.</p>
	{:else}
		<div class="ad-skc" aria-busy="true">
			<span class="mp-skel ad-sk w90"></span><span class="mp-skel ad-sk w70"></span>
		</div>
	{/if}
	{#snippet foot()}
		<button type="button" class="mp-btn mp-btn-small ad-alertbtn ad-btn" onclick={oneverywhere}>
			<LogOut class="lc" aria-hidden="true" />Sign out everywhere
		</button>
	{/snippet}
</AdminDialog>
