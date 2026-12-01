<script lang="ts">
	// Remove… on a way in (MA-77; the board draws the button on You, and its refusal for the last way in): it asks first,
	// as Ending a plan does (`#lib/components/plans/EndDialog.svelte`), with Keep it as the safe answer, which has the
	// focus. Removing a way takes access away, so it needs no second check (§4.5's list); it is an audit row.
	import { AlertDialog } from 'bits-ui';
	import type { Way } from '#lib/auth/session.ts';
	import { removeWords, type You } from '#lib/stub/you.ts';

	let { you, way, onKeep, onRemove }: { you: You; way: Way; onKeep: () => void; onRemove: () => void } = $props();

	const words = $derived(removeWords(you, way));
	let keep: HTMLButtonElement | null = $state(null);
</script>

<AlertDialog.Root
	open={true}
	onOpenChange={(o: boolean) => {
		if (!o) onKeep();
	}}
>
	<AlertDialog.Portal>
		<AlertDialog.Overlay class="mp-scrim yscrim" />
		<AlertDialog.Content
			class="mp ydlg ycdlg"
			onOpenAutoFocus={(e: Event) => {
				e.preventDefault();
				keep?.focus();
			}}
		>
			<div class="ycdb">
				<AlertDialog.Title class="mp-hl ydt">{words.title}</AlertDialog.Title>
				<AlertDialog.Description class="mp-sub ypp">{words.body}</AlertDialog.Description>
				<div class="yacts yend">
					<AlertDialog.Cancel bind:ref={keep} class="mp-btn mp-btn-tinted mp-btn-small">Keep it</AlertDialog.Cancel>
					<AlertDialog.Action class="mp-btn mp-btn-tinted mp-btn-small yalert" onclick={onRemove}>
						Remove
					</AlertDialog.Action>
				</div>
			</div>
		</AlertDialog.Content>
	</AlertDialog.Portal>
</AlertDialog.Root>
