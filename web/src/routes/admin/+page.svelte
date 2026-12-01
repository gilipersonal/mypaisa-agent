<script lang="ts">
	// /admin opens on People for the owner (decision-admin.md: as A · People first did), on Spend for an admin who is
	// not the owner; the frame sends it there.
	import AdminFrame from '#lib/components/admin/AdminFrame.svelte';
</script>

<svelte:head><title>Admin center · MyPaisa</title></svelte:head>

<AdminFrame page={undefined} />
