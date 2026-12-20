<script lang="ts">
	// The bar of parts while it is read (MA-446; board Web v4 · Assets and debts charts, A, loading): its title, the bar
	// and four rows as shapes. Hidden from a screen reader, which hears the page's one "Reading" line.
	let { title }: { title: string } = $props();
</script>

<section class="mp-card ps" aria-hidden="true">
	<div class="ps-h">
		<span class="mp-hl">{title}</span>
		<span class="mp-foot mp-ink2">Reading the records…</span>
	</div>
	<i class="mp-skel ps-bar"></i>
	{#each [0, 1, 2, 3] as k (k)}
		<div class="ps-row">
			<i class="mp-skel ps-sw"></i>
			<i class="mp-skel ps-line"></i>
			<i class="mp-skel ps-line ps-fig"></i>
		</div>
	{/each}
</section>

<style>
	.ps {
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 18px 20px 20px;
	}
	.ps-h {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.ps-bar {
		display: block;
		height: 36px;
		border-radius: 10px;
	}
	.ps-row {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.ps-sw {
		width: 14px;
		height: 14px;
		border-radius: 4px;
	}
	.ps-line {
		flex: 1;
		height: 14px;
		border-radius: 6px;
	}
	.ps-fig {
		flex: none;
		width: 70px;
	}
</style>
