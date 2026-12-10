<script lang="ts">
	// What we own and owe while it is read (MA-390 1c, t2: "its own cards' shapes"): the ring's two tracks as outlines,
	// its key, and each list's head in words with four rows of shapes (swatch, two lines, the figure and its share). Under
	// 660 px of card one list shows, under the switch, as the card does once it is read, so nothing moves when the figures
	// land. The card and Home's own shapes both draw it; it is hidden from a screen reader, which hears the card's line.
	import { CENTRE, INNER, OUTER, RING_SIZE } from './ring.ts';
	import './charts.css';
</script>

<div class="hc-a hc-load t-own" aria-hidden="true">
	<div class="hc-ringw">
		<div class="hc-ring">
			<svg width={RING_SIZE} height={RING_SIZE} viewBox="0 0 {RING_SIZE} {RING_SIZE}">
				<circle class="hc-trk" cx={CENTRE} cy={CENTRE} r={OUTER.r} stroke-width={OUTER.width} />
				<circle class="hc-trk" cx={CENTRE} cy={CENTRE} r={INNER.r} stroke-width={INNER.width} />
			</svg>
		</div>
		<span class="mp-skel hc-sk hc-sk-k"></span>
	</div>
	<div class="mp-seg hc-tabs">
		<span class="mp-seg-i on">We own</span>
		<span class="mp-seg-i">We owe</span>
	</div>
	{#each [{ side: 'own', head: 'We own' }, { side: 'owe', head: 'We owe' }] as leg (leg.side)}
		<div class="hc-leg {leg.side}">
			<div class="hc-legh">
				<span class="mp-over mp-ink2">{leg.head}</span>
				<span class="mp-skel hc-sk hc-sk-c"></span>
			</div>
			{#each [0, 1, 2, 3] as n (n)}
				<div class="hc-row hc-none">
					<span class="mp-skel hc-sk hc-sk-sw"></span>
					<span class="hc-rn">
						<span class="mp-skel hc-sk hc-sk-a"></span><span class="mp-skel hc-sk hc-sk-b"></span>
					</span>
					<span class="hc-rv">
						<span class="mp-skel hc-sk hc-sk-c"></span><span class="mp-skel hc-sk hc-sk-d"></span>
					</span>
				</div>
			{/each}
		</div>
	{/each}
</div>
