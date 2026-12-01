<script lang="ts">
	// Files is the second view of Audit (MA-184, 1a): /files opens it there, keeping a chosen file, so the sidebar's
	// Audit stays the current page.
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';

	onMount(() => {
		const q = new URLSearchParams(page.url.search);
		q.set('view', 'files');
		void goto(resolve(`/audit?${q.toString()}`), { replace: true });
	});
</script>

<svelte:head><title>Files · MyPaisa</title></svelte:head>
