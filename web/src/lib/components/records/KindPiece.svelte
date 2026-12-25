<script lang="ts">
	// One piece of a kind's bar at rest under the record it stands for (MA-484, 2a): a thin bar on the kind's own scale.
	import type { Piece } from './kind-pieces.ts';

	let { piece, tone }: { piece: Piece; tone: string } = $props();
</script>

<span class="kp-way" aria-hidden="true">
	<i class="kp {tone}" data-at={piece.at} data-part={piece.part} style:--at={piece.at} style:--part={piece.part}></i>
</span>
