<script lang="ts">
	// The paper boat (MA-496, 1d), with the range's own walker in it and the lantern, lit by night.
	let { size }: { size: number } = $props();
</script>

<svg width={100 * size} height={92 * size} viewBox="-48 -74 96 88">
	<path class="v-sc" d="M-3.5-50C-10-51.5-14-47-23-49.5L-20-43.5C-13-42-9-45.5-3.5-45.5Z" />
	<path class="v-co" d="M-5.4-50C-9-41-12-27-13-10H11C10-27 8-41 5.6-50Z" />
	<path class="v-fo" d="M-5.4-50C-9-41-12-27-13-10H-4C-4-26-2.6-40-.6-50Z" />
	<circle class="v-sk" cx="1.4" cy="-56" r="5.4" />
	<path class="v-ha" d="M-9-58.6L12.2-60.4 11.4-62.2H7.2L5.4-70.4-3.8-69.4-4.8-61.4-9.2-60.4Z" />
	<path class="v-sc" d="M-4.8-61.8L7.2-62.9 6.6-65.4-4.5-64.4Z" />
	<path class="v-sc" d="M-6-53L7-52.4 7.4-47.4-6.4-46.8Z" />
	<circle class="v-gl" cx="18" cy="-25" r="17" />
	<path class="v-wi" d="M18-37.6V-33.4" />
	<path class="v-ha" d="M13-31L15-34H21L23-31ZM12.8-20H23.2V-18H12.8Z" />
	<rect class="v-pa" x="13.8" y="-31" width="8.4" height="11" />
	<path class="v-fi" d="M18-29C20.6-25.6 20.4-22 18-21.4 15.6-22 15.4-25.6 18-29Z" />
	<path class="v-ar" d="M.6-46.6L5.6-47 18.4-40 16.8-35.8 2-39Z" />
	<path class="v-b0" d="M-40-14L-20-6 0-19 20-6 40-14 27 10H-27Z" />
	<path class="v-b1" d="M-20-6L0 10H-27L-40-14Z" />
	<path class="v-b2" d="M20-6L0 10H27L40-14Z" />
	<path class="v-cr" d="M-20-6L0 10 20-6M0-19V10" />
</svg>
