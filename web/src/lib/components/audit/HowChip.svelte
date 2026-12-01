<script lang="ts">
	// How a row came to be, in words and with a sign, never by colour alone.
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Eye from '@lucide/svelte/icons/eye';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import Paperclip from '@lucide/svelte/icons/paperclip';
	import Pencil from '@lucide/svelte/icons/pencil';
	import type { How } from '#lib/api/audit.ts';
	import { HOW } from './view.ts';

	let { how }: { how: How } = $props();
	const ICON = {
		opened: Eye,
		in_place: Pencil,
		chat: MessageCircle,
		file: Paperclip,
		check_in: CircleCheck,
		schedule: CalendarClock
	} as const;
	const Icon = $derived(ICON[how]);
</script>

<span class="mp-chip chip-s mp-neutral au-how"><Icon class="lc" aria-hidden="true" />{HOW[how].chip}</span>
