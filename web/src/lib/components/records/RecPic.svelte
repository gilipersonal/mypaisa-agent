<script lang="ts">
	// A record's picture before its name in a list (MA-503), on a pale ground of its kind's colour: the picture is in that
	// colour itself, and has to be seen on it. The words beside it say what it is, so a screen reader skips it.
	import '#lib/styles/isles.css';
	import '#lib/styles/rec-pic.css';
	import Pic from '#lib/pictures/Pic.svelte';
	import { toneFor } from '#lib/pictures/tone.ts';
	import type { RecPicture } from './rec-pic.ts';

	let { picture }: { picture: RecPicture } = $props();
</script>

<span class="rec-pic isl-{toneFor(picture.what)}" data-what={picture.what} aria-hidden="true">
	<Pic what={picture.what} look={picture.look} size={34} />
</span>
