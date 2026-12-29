<script lang="ts">
	// The prints that tell two loans of one kind apart beside their shade (MA-496): stripes, dots, and stripes the other way.
	let { id }: { id: string } = $props();
</script>

<pattern id="{id}-1" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
	<path d="M0 0V6" class="rz-stripe" />
</pattern>
<pattern id="{id}-2" width="6" height="6" patternUnits="userSpaceOnUse">
	<circle cx="2" cy="2" r="1" class="rz-dot" />
</pattern>
<pattern id="{id}-3" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
	<path d="M0 0V6" class="rz-stripe" />
</pattern>
