<script lang="ts">
	// Where alerts go (MA-137; ARCHITECTURE §14.2): each kind of alert, to the app, push and email. A table from 600 px
	// of page; under it each kind is a row with its three channels under it. With `onpress`, the push and email cells
	// step through what they can take.
	import type { Reach, Route } from '#lib/api/admin.ts';
	import ReachCell from './ReachCell.svelte';
	import type { Channel } from './routing.ts';

	let {
		routes,
		changed,
		onpress
	}: {
		routes: readonly Route[];
		changed?: ReadonlySet<string> | undefined;
		onpress?: ((id: string, channel: Channel) => void) | undefined;
	} = $props();

	const HEADS = [
		['app', 'In the app'],
		['push', 'Push'],
		['email', 'Email']
	] as const;

	function pressOf(r: Route, ch: 'app' | Channel): (() => void) | undefined {
		if (!onpress || ch === 'app') return undefined;
		return () => {
			onpress(r.id, ch);
		};
	}
	const reachOf = (r: Route, ch: 'app' | Channel): Reach => r[ch];
</script>

<div class="ad-mx" role="table" aria-label="Where alerts go">
	<div class="ad-mxr" role="row">
		<span class="ad-mh" role="columnheader">Alert</span>
		{#each HEADS as [, h] (h)}<span class="ad-mh" role="columnheader">{h}</span>{/each}
	</div>
	{#each routes as r (r.id)}
		<div class="ad-mxr" role="row">
			<span class="ad-mk" role="rowheader">
				<span class="mp-sub mp-w6">{r.title}</span><span class="mp-foot mp-ink2">{r.sub}</span>
			</span>
			{#each HEADS as [ch, h] (ch)}
				<span class="ad-mk" role="cell">
					<ReachCell
						reach={reachOf(r, ch)}
						label="{r.title}, {h}"
						changed={changed?.has(`${r.id}:${ch}`) ?? false}
						onpress={pressOf(r, ch)}
					/>
				</span>
			{/each}
		</div>
	{/each}
</div>
<ul class="ad-pmx" aria-label="Where alerts go">
	{#each routes as r (r.id)}
		<li class="ad-pmr">
			<div>
				<div class="mp-sub mp-w6">{r.title}</div>
				<div class="mp-foot mp-ink2">{r.sub}</div>
			</div>
			<div class="ad-pmc">
				{#each HEADS as [ch, h] (ch)}
					{@const press = pressOf(r, ch)}
					{#if press}
						<button
							type="button"
							class:chgd={changed?.has(`${r.id}:${ch}`) ?? false}
							aria-label="{r.title}, {h}: {reachOf(r, ch)}. Change it"
							onclick={press}
						>
							<span class="ch">{h}</span><ReachCell reach={reachOf(r, ch)} />
						</button>
					{:else}
						<span><span class="ch">{h}</span><ReachCell reach={reachOf(r, ch)} /></span>
					{/if}
				{/each}
			</div>
		</li>
	{/each}
</ul>
