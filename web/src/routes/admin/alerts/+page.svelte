<script lang="ts">
	import AdminFrame from '#lib/components/admin/AdminFrame.svelte';
	import AlertsPage from '#lib/components/admin/AlertsPage.svelte';
</script>

<svelte:head><title>Alerts · Admin center · MyPaisa</title></svelte:head>

<AdminFrame page="alerts">
	{#snippet children(access)}<AlertsPage {access} />{/snippet}
</AdminFrame>
