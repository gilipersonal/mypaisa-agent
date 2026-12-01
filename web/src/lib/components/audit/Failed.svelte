<script lang="ts">
	// A page, or one row's story, that could not be read (MA-184, board 8): it says so, says what is safe, and offers
	// Try again. Nothing stale is shown as if it were current.
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import RotateCw from '@lucide/svelte/icons/rotate-cw';

	let {
		title,
		text,
		inCard = false,
		onRetry
	}: { title: string; text: string; inCard?: boolean; onRetry: () => void } = $props();
</script>

<div class={inCard ? 'au-estate au-in' : 'mp-card au-estate'} role="alert">
	<span class="mp-icontile mp-neutral" aria-hidden="true"><CloudOff class="lc lc-s" /></span>
	<div class="au-es-t">
		<h2 class="mp-hl">{title}</h2>
		<p class="mp-sub mp-ink2">{text}</p>
	</div>
	<div class="au-es-a">
		<button type="button" class="mp-btn mp-btn-tinted mp-btn-small" onclick={onRetry}>
			<RotateCw class="lc" aria-hidden="true" />Try again
		</button>
	</div>
</div>
