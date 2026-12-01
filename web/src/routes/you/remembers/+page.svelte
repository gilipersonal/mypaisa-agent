<script lang="ts">
	// What MyPaisa remembers, all of it, with correcting and forgetting a note: MA-288's own page and its own round. Only
	// its place in You is drawn (Members and invites 1a, section 9), so this says so plainly, as the shell's "not built
	// yet" page does, with the way back to You.
	import { resolve } from '$app/paths';
</script>

<svelte:head><title>What MyPaisa remembers · MyPaisa</title></svelte:head>

<div class="mp-pagepad">
	<div class="mp-pagehead">
		<div class="flex flex-col gap-1">
			<h1 class="mp-large">What MyPaisa remembers</h1>
			<p class="mp-sub mp-ink2">
				Correcting a note or making MyPaisa forget it is not built yet. It arrives with its own story; You shows the
				notes now.
			</p>
		</div>
	</div>
	<a class="mp-btn mp-btn-tinted self-start" href={resolve('/you')}>Back to You</a>
</div>
