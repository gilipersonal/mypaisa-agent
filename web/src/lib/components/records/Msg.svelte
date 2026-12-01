<script lang="ts">
	// A message in a pane's place (MA-217, MA-214; boards Empty, Could not be read, No record at this address, No record
	// matches): an icon, what happened in a sentence, and the way on.
	import type { Snippet } from 'svelte';
	import RecIcon from './RecIcon.svelte';

	let {
		icon,
		title,
		text,
		bad = false,
		alert = false,
		children
	}: { icon: string; title: string; text: string; bad?: boolean; alert?: boolean; children?: Snippet } = $props();
</script>

<div class="rec msg" class:bad role={alert ? 'alert' : undefined}>
	<span class="mp-icontile"><RecIcon name={icon} /></span>
	<div class="mtx">
		<h2 class="mp-t3 m-0">{title}</h2>
		<p class="mp-sub mp-ink2 pp">{text}</p>
	</div>
	{@render children?.()}
</div>
