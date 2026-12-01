<script lang="ts">
	import AdminFrame from '#lib/components/admin/AdminFrame.svelte';
	import SpendPage from '#lib/components/admin/SpendPage.svelte';
</script>

<svelte:head><title>Spend · Admin center · MyPaisa</title></svelte:head>

<AdminFrame page="spend">
	{#snippet children(access)}<SpendPage {access} />{/snippet}
</AdminFrame>
