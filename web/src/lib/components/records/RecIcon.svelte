<script lang="ts" module>
	// The icons a record's rows, chips and notes name (MA-217, MA-214), by their lucide names, so the stub and the api
	// can say which icon a line takes without importing a framework.
	import ArrowDownToLine from '@lucide/svelte/icons/arrow-down-to-line';
	import Banknote from '@lucide/svelte/icons/banknote';
	import Bell from '@lucide/svelte/icons/bell';
	import Calendar from '@lucide/svelte/icons/calendar';
	import CalendarCheck from '@lucide/svelte/icons/calendar-check';
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import CalendarRange from '@lucide/svelte/icons/calendar-range';
	import ChartLine from '@lucide/svelte/icons/chart-line';
	import Check from '@lucide/svelte/icons/check';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CirclePlus from '@lucide/svelte/icons/circle-plus';
	import CircleQuestionMark from '@lucide/svelte/icons/circle-question-mark';
	import Clock from '@lucide/svelte/icons/clock';
	import Construction from '@lucide/svelte/icons/construction';
	import Droplet from '@lucide/svelte/icons/droplet';
	import FileText from '@lucide/svelte/icons/file-text';
	import Flag from '@lucide/svelte/icons/flag';
	import House from '@lucide/svelte/icons/house';
	import Info from '@lucide/svelte/icons/info';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import Landmark from '@lucide/svelte/icons/landmark';
	import Lock from '@lucide/svelte/icons/lock';
	import Pencil from '@lucide/svelte/icons/pencil';
	import PiggyBank from '@lucide/svelte/icons/piggy-bank';
	import Receipt from '@lucide/svelte/icons/receipt';
	import Repeat from '@lucide/svelte/icons/repeat';
	import Shield from '@lucide/svelte/icons/shield';
	import SquareFunction from '@lucide/svelte/icons/square-function';
	import TrendingDown from '@lucide/svelte/icons/trending-down';
	import Wallet from '@lucide/svelte/icons/wallet';
	import FlaskConical from '@lucide/svelte/icons/flask-conical';
	import SearchX from '@lucide/svelte/icons/search-x';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import FileQuestionMark from '@lucide/svelte/icons/file-question-mark';
	import type { Component } from 'svelte';

	const ICONS: Record<string, Component<{ class?: string; 'aria-hidden'?: 'true' }>> = {
		'arrow-down-to-line': ArrowDownToLine,
		banknote: Banknote,
		bell: Bell,
		calendar: Calendar,
		'calendar-check': CalendarCheck,
		'calendar-clock': CalendarClock,
		'calendar-range': CalendarRange,
		'chart-line': ChartLine,
		check: Check,
		'circle-check': CircleCheck,
		'circle-plus': CirclePlus,
		'circle-question-mark': CircleQuestionMark,
		clock: Clock,
		construction: Construction,
		droplet: Droplet,
		'file-text': FileText,
		flag: Flag,
		house: House,
		info: Info,
		'key-round': KeyRound,
		landmark: Landmark,
		lock: Lock,
		pencil: Pencil,
		'piggy-bank': PiggyBank,
		receipt: Receipt,
		repeat: Repeat,
		shield: Shield,
		'square-function': SquareFunction,
		'trending-down': TrendingDown,
		wallet: Wallet,
		'flask-conical': FlaskConical,
		'search-x': SearchX,
		'refresh-cw': RefreshCw,
		'file-question-mark': FileQuestionMark
	};
</script>

<script lang="ts">
	let { name, small = false }: { name: string; small?: boolean } = $props();
	const Icon = $derived(ICONS[name] ?? Info);
</script>

<Icon class={small ? 'lc lc-s' : 'lc'} aria-hidden="true" />
