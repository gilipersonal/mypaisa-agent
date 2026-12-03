<script lang="ts">
	// A file a member may not open (MA-184, board 11): they can only meet one through an address someone gave them, and the
	// api refuses before any link is made. The page does not name the file, its record or its owner.
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Lock from '@lucide/svelte/icons/lock';

	let { what, back }: { what: 'file' | 'row' | 'run'; back: { label: string; href: string } } = $props();
</script>

<div class="mp-card au-estate au-nym" role="alert">
	<span class="mp-icontile mp-neutral" aria-hidden="true"><Lock class="lc lc-s" /></span>
	<div class="au-es-t">
		<h2 class="mp-hl">This {what} is not yours to open</h2>
		<p class="mp-sub mp-ink2">
			It is behind a record that belongs to another member. You can open the {what}s behind your own records and the
			household’s; an admin can open any. Nothing was opened, and no link was made.
		</p>
	</div>
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the href is resolved by the caller -->
	<a class="au-lnk" href={back.href}>{back.label}<ChevronRight class="lc" aria-hidden="true" /></a>
</div>
