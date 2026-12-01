<script lang="ts">
	// A file: its kind on a page-shaped tile (a picture shows itself), its name, never cut, its facts, and Open. A long
	// name wraps onto as many lines as it needs, and one with no spaces breaks wherever it must.
	import FileText from '@lucide/svelte/icons/file-text';
	import ImageIcon from '@lucide/svelte/icons/image';
	import Sheet from '@lucide/svelte/icons/sheet';

	let { tile, picture, large = false }: { tile: string; picture: boolean; large?: boolean } = $props();
</script>

<span class="au-fth" class:img={picture} class:lg={large} aria-hidden="true">
	{#if picture}<ImageIcon class="lc" />{:else if tile === 'XLSX'}<Sheet class="lc" />{tile}{:else}<FileText
			class="lc"
		/>{tile}{/if}
</span>
