<script lang="ts">
	// For the tests only (MA-148): the viewer's stage and About this photo as the dialog draws them, for a viewer state
	// and Hide amounts given, without the dialog's portal (which draws nothing on the server).
	import ViewerAbout from './ViewerAbout.svelte';
	import ViewerStage from './ViewerStage.svelte';
	import type { FileViewerState } from './viewer.svelte.ts';

	let { viewer, hidden = false }: { viewer: FileViewerState; hidden?: boolean } = $props();
</script>

<ViewerStage {viewer} {hidden} />
<ViewerAbout {viewer} {hidden} onclose={() => undefined} />
