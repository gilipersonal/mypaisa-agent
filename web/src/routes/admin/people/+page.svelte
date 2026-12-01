<script lang="ts">
	import AdminFrame from '#lib/components/admin/AdminFrame.svelte';
	import PeoplePage from '#lib/components/admin/PeoplePage.svelte';
</script>

<svelte:head><title>People · Admin center · MyPaisa</title></svelte:head>

<AdminFrame page="people">
	{#snippet children(access)}<PeoplePage {access} />{/snippet}
</AdminFrame>
