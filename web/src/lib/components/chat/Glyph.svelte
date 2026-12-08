<script lang="ts">
	// MA-35: the chat basics' glyphs by name (the card schema names them; each door draws its own), always decorative.
	import Bell from '@lucide/svelte/icons/bell';
	import BellOff from '@lucide/svelte/icons/bell-off';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import ChartPie from '@lucide/svelte/icons/chart-pie';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CirclePause from '@lucide/svelte/icons/circle-pause';
	import CirclePlay from '@lucide/svelte/icons/circle-play';
	import CirclePlus from '@lucide/svelte/icons/circle-plus';
	import ClipboardCheck from '@lucide/svelte/icons/clipboard-check';
	import CircleQuestionMark from '@lucide/svelte/icons/circle-question-mark';
	import Clock from '@lucide/svelte/icons/clock';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import FileText from '@lucide/svelte/icons/file-text';
	import FlaskConical from '@lucide/svelte/icons/flask-conical';
	import LifeBuoy from '@lucide/svelte/icons/life-buoy';
	import Lock from '@lucide/svelte/icons/lock';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import Pencil from '@lucide/svelte/icons/pencil';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	// lucide's `history`, under its current name (the board's "Missed while paused" glyph)
	import RotateCcwClock from '@lucide/svelte/icons/rotate-ccw-clock';
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import User from '@lucide/svelte/icons/user';
	import Users from '@lucide/svelte/icons/users';

	let { name, class: cls = 'lc' }: { name: string; class?: string } = $props();

	const ICONS = {
		help: CircleQuestionMark,
		chart: ChartPie,
		calendar: CalendarIcon,
		flask: FlaskConical,
		'eye-off': EyeOff,
		eye: Eye,
		sliders: SlidersHorizontal,
		'bell-off': BellOff,
		plus: CirclePlus,
		pencil: Pencil,
		file: FileText,
		pause: CirclePause,
		play: CirclePlay,
		users: Users,
		user: User,
		message: MessageCircle,
		lifebuoy: LifeBuoy,
		lock: Lock,
		alert: TriangleAlert,
		clock: Clock,
		check: CircleCheck,
		trending: TrendingUp,
		rotate: RotateCcw,
		history: RotateCcwClock,
		bell: Bell,
		clipboard: ClipboardCheck
	} as const;
	const Icon = $derived(name in ICONS ? ICONS[name as keyof typeof ICONS] : MessageCircle);
</script>

<Icon class={cls} aria-hidden="true" />
