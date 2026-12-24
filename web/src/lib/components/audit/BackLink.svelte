<script lang="ts">
	// The way back to the list a detail was opened from (MA-473), over the detail's name where the page's head keeps its
	// own: "All runs", "All changes", "All files".
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';

	let { to }: { to: { href: string; label: string } } = $props();
</script>

<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the href is resolved by the caller -->
<a class="au-crumb" href={to.href}><ChevronLeft class="lc" aria-hidden="true" />{to.label}</a>
