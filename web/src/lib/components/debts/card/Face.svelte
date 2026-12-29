<script lang="ts">
	// The bank card's own art (MA-496, 1d): navy, fine lines that catch the light, the sea at its foot and the sun on the
	// water as its mark. It is nobody's logo.
	import type { PartOf } from './parts.ts';

	let { part }: { part?: PartOf } = $props();
	const LINES = Array.from(
		{ length: 15 },
		(_, i) => `M${String(470 + i * 26)} -10Q${String(560 + i * 30)} ${String(150 + i * 8)} 870 ${String(190 + i * 17)}`
	).join('');
</script>

<svg class="cd-art" viewBox="0 0 856 540">
	<g class="cd-foil" {@attach part?.('foil')}>
		<path d={LINES} />
		<path d={LINES} transform="translate(856 0) scale(-1 1) translate(-300 -40)" />
	</g>
	<path class="a1" d="M0 372Q130 296 292 344T606 330 856 262V540H0Z" />
	<path class="a2" d="M0 420Q150 350 330 398T650 384 856 330V540H0Z" />
	<path class="a3" d="M0 478Q170 420 352 462T668 450 856 408V540H0Z" />
	<path class="a4" d="M0 512Q180 470 372 502T690 492 856 462V540H0Z" />
	<g transform="translate(742 330)">
		<path class="m0" d="M-46 0A46 46 0 0 1 46 0Z" />
		<path class="m1" d="M-58 14q14.5-12 29 0t29 0 29 0 29 0" />
	</g>
</svg>
