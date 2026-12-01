/** The Admin center's illustrative figures (MA-184 1a, MA-32 1a), from the design figure set's phase-8 file,
 * `docs/design/figures/talk-v5.json` (Mon 26 Oct 2026), and the two boards' own additions: Meera the viewer, the member
 * invite of 10:20, November's alerts firing and the Replay that fails again (`docs/design/reviews/MA-184/
 * decision-admin.md`, "Carried into app-v1"). Every name, time and amount is illustrative. Times are the household's
 * wall clock, ISO without a zone, so a day is the same day everywhere. */
import type { KeyValue, Queue, Route, WayIn } from '#lib/api/admin.ts';

/** Milliseconds from an ISO wall-clock time, read as if it were UTC (no zone is ever applied). */
export function clockMs(iso: string): number {
	const [date = '', time = '00:00:00'] = iso.split('T');
	const [y = 0, m = 1, d = 1] = date.split('-').map(Number);
	const [h = 0, mi = 0, s = 0] = time.split(':').map(Number);
	return Date.UTC(y, m - 1, d, h, mi, s);
}

export function clockIso(ms: number): string {
	return new Date(ms).toISOString().slice(0, 19);
}

export function addMinutes(iso: string, minutes: number): string {
	return clockIso(clockMs(iso) + minutes * 60_000);
}

/** "10:20". */
export function hhmm(iso: string): string {
	return iso.slice(11, 16);
}

export interface FigureMember {
	id: string;
	initials: string;
	name: string;
	first: string;
	role: 'owner' | 'member' | 'viewer';
	/** "Since Fri 4 Sep" or "Joined Sun 6 Sep". */
	since: string;
	/** Her pronoun's possessive, for the log's words. */
	her: 'his' | 'her';
	/** The provider accounts that are this member's, by way. */
	accounts: Partial<Record<WayIn, string>>;
	/** The masked address the check expects, for the refusal's words. */
	masked: string;
	ways: readonly { way: WayIn; line: string }[];
	devices: readonly FigureDevice[];
	/** Browsers, counted on the owner's row. */
	browsers?: number;
}

export interface FigureDevice {
	id: string;
	kind: 'phone' | 'tablet' | 'browser';
	name: string;
	model: string;
	/** "the app", "A browser · signed in with Google". */
	via: string;
	seen: string;
}

export const ARUN: FigureMember = {
	id: 'arun',
	initials: 'Ar',
	name: 'Arun Dutta',
	first: 'Arun',
	role: 'owner',
	since: 'Since Fri 4 Sep',
	her: 'his',
	accounts: { apple: 'apple:arun', google: 'google:arun' },
	masked: 'ar•••@icloud.com',
	ways: [
		{ way: 'apple', line: 'ar•••@icloud.com · since Fri 4 Sep, his first sign-in' },
		{ way: 'google', line: 'Linked Mon 12 Oct' }
	],
	devices: [
		{
			id: 'arun_iphone',
			kind: 'phone',
			name: 'Arun’s iPhone',
			model: 'iPhone 17 Pro',
			via: 'the app',
			seen: 'today 09:37'
		},
		{ id: 'arun_ipad', kind: 'tablet', name: 'Arun’s iPad', model: 'iPad Air', via: 'the app', seen: 'today 07:20' },
		{
			id: 'arun_fold',
			kind: 'tablet',
			name: 'Arun’s foldable',
			model: 'Two-panel foldable',
			via: 'the app',
			seen: 'Sat 24 Oct'
		}
	],
	browsers: 2
};

export const ASHA: FigureMember = {
	id: 'asha',
	initials: 'As',
	name: 'Asha Dutta',
	first: 'Asha',
	role: 'member',
	since: 'Joined Sun 6 Sep',
	her: 'her',
	accounts: { apple: 'apple:asha', google: 'google:asha' },
	masked: 'as•••@icloud.com',
	ways: [
		{ way: 'apple', line: 'as•••@icloud.com · since Sun 6 Sep, from Arun’s invite' },
		{ way: 'google', line: 'Linked Sun 6 Sep' }
	],
	devices: [
		{
			id: 'asha_iphone',
			kind: 'phone',
			name: 'Asha’s iPhone',
			model: 'iPhone 16',
			via: 'the app',
			seen: 'today 08:12'
		},
		{ id: 'asha_ipad', kind: 'tablet', name: 'Asha’s iPad', model: 'iPad mini', via: 'the app', seen: 'Tue 20 Oct' }
	]
};

export const MEERA: FigureMember = {
	id: 'meera',
	initials: 'Me',
	name: 'Meera Rao',
	first: 'Meera',
	role: 'viewer',
	since: 'Joined Sat 17 Oct',
	her: 'her',
	accounts: { google: 'google:meera' },
	masked: 'me•••@gmail.com',
	ways: [{ way: 'google', line: 'Since Sat 17 Oct, from Arun’s invite' }],
	devices: [
		{
			id: 'meera_chrome',
			kind: 'browser',
			name: 'Chrome on an Android phone',
			model: 'A browser',
			via: 'signed in with Google',
			seen: 'Sat 17 Oct'
		}
	]
};

/** The long names the boards draw to show nothing is cut (MA-184 section 8, MA-32 section 7). */
export const LONG_NAME = 'Asha Dutta-Raghunathan Venkataraman';
export const LONG_DEVICE = 'Asha’s iPad mini (6th generation), the one in the kitchen drawer';

export interface FigureLog {
	at: string;
	who: string;
	what: string;
	detail: string;
}

/** The security log, oldest first (talk-v5.json's `security`, then MA-32's rows for Meera and the 10:20 invite). */
export const LOG: readonly FigureLog[] = [
	{
		at: '2026-09-04T19:29',
		who: 'Arun',
		what: 'First sign-in, with Apple',
		detail: 'The first person to sign in owns the household.'
	},
	{
		at: '2026-09-05T18:00',
		who: 'Arun',
		what: 'Invited a member',
		detail: 'A link for the member role, until Sun 6 Sep 18:00.'
	},
	{
		at: '2026-09-06T10:12',
		who: 'Asha',
		what: 'Joined from the invite, with Apple',
		detail: 'Her member made; the link used.'
	},
	{ at: '2026-10-12T20:31', who: 'Arun', what: 'Linked Google', detail: 'A fresh Google sign-in, from You.' },
	{
		at: '2026-10-17T18:30',
		who: 'Arun',
		what: 'Invited a viewer',
		detail: 'A link for the viewer role, until Sun 18 Oct 18:30. Checked with Apple, in Chrome.'
	},
	{
		at: '2026-10-17T18:40',
		who: 'Meera',
		what: 'Joined from the invite, with Google',
		detail: 'Chrome on an Android phone; the link used.'
	},
	{
		at: '2026-10-26T09:30',
		who: 'Arun',
		what: 'Signed in to the web app, with Apple',
		detail: 'Chrome on a MacBook Air.'
	},
	{
		at: '2026-10-26T09:40',
		who: 'Arun',
		what: 'Signed out Arun’s old iPhone',
		detail: 'iPhone 13, last seen Sun 4 Oct; from You.'
	},
	{
		at: '2026-10-26T10:07',
		who: 'Arun',
		what: 'Paused Asha',
		detail: 'Checked with Sign in with Apple and Face ID. Both her devices signed out.'
	},
	{
		at: '2026-10-26T10:07',
		who: 'Arun',
		what: 'Restored Asha',
		detail: 'Checked with Sign in with Apple and Face ID.'
	},
	{
		at: '2026-10-26T10:14',
		who: 'Asha',
		what: 'Signed in again, with Apple',
		detail: 'On Asha’s iPhone, after the restore.'
	},
	{
		at: '2026-10-26T10:20',
		who: 'Arun',
		what: 'Invited a member',
		detail: 'A link for the member role, until Tue 27 Oct 10:20. Checked with Apple, in Chrome.'
	}
];

/** The board's log card shows the newest seven. */
export const LOG_SHOWN = 7;

/** Claude's figures at 09:59:27 on Mon 26 Oct (talk-v5.json `spend`), and November's, past the figure set. */
export interface SpendFigures {
	today: string;
	arun: number;
	asha: number;
	jobs: number;
	day: number;
	aws: { spent: number; forecast: number; flag?: string; month: string };
}

export const OCTOBER: SpendFigures = {
	today: '2026-10-26',
	arun: 9.42,
	asha: 4.1,
	jobs: 4.5,
	day: 0.13,
	aws: { spent: 3, forecast: 3.2, month: 'October' }
};

export const NOVEMBER: SpendFigures = {
	today: '2026-11-23',
	arun: 58.2,
	asha: 24.6,
	jobs: 29.5,
	day: 4.85,
	aws: {
		spent: 41.2,
		forecast: 53.7,
		flag: 'Dev’s schedules paused, since Sat 21 Nov 06:00',
		month: 'November'
	}
};

/** What stays the same in every state: the Console's limits, the credit, the floor and the AWS backstop. */
export const LIMITS = {
	ceiling: 160,
	hard: 160,
	dev: 40,
	credit: 200,
	evals: 30,
	floor: 10,
	usdGbp: 1.3,
	renewalDay: 3,
	steps: { heads: 70, savers: 85, essentials: 95 },
	share: 60,
	dayTimes: 3,
	calls: 8,
	awsCap: 50,
	backstop: 75
} as const;

/** What each rung of the ladder does (ARCHITECTURE §14.1, after MA-307), `{renews}` filled in. */
export const RUNGS = {
	normal: 'Everything as usual.',
	heads: 'One message to the admins. Nothing changes.',
	savers: 'Three web searches a day, the overnight judges pause, plan with me waits, notes only when asked.',
	essentials: 'Chat on Haiku; alerts and the digest as their templates; plan with me off.',
	templates: 'Claude stops until {renews} or a higher ceiling. Buttons and guided flows still work.'
} as const;

export const ROUTES: readonly Route[] = [
	{ id: 'claude', title: 'Claude spend', sub: 'Critical at 100%', app: 'Always', push: 'All', email: 'All' },
	{ id: 'aws', title: 'AWS spend and its forecast', sub: 'Critical at 100%', app: 'Always', push: 'All', email: 'All' },
	{ id: 'failed', title: 'Failed work, a job failed', sub: 'Never critical', app: 'Always', push: 'All', email: 'Off' },
	{ id: 'stale', title: 'A data feed stale', sub: 'Never critical', app: 'Always', push: 'All', email: 'Off' },
	{
		id: 'testflight',
		title: 'A TestFlight build at day 60',
		sub: 'Never critical',
		app: 'Always',
		push: 'All',
		email: 'All'
	},
	{ id: 'holding', title: 'Holding alerts', sub: 'Each member’s own', app: 'Own', push: 'Own', email: 'Off' }
];

export const QUIET: readonly KeyValue[] = [
	{
		key: 'Push, quiet hours',
		value: ['22:00 to 07:00'],
		note: ['A critical alert breaks through, time-sensitive with sound.']
	},
	{
		key: 'Email, quiet hours',
		value: ['Held 22:00 to 07:00'],
		note: ['Sent at 07:00; a critical alert goes at once.']
	},
	{
		key: 'Cooldown',
		value: ['The same alert at most once in 6 hours'],
		note: ['Failed work: once a queue until it is replayed. A spend step: once a cycle.']
	},
	{
		key: 'Daily digest',
		value: ['19:00, in the admins’ chat'],
		note: [
			'The day’s alerts that were not critical, and what was fixed on its own. They still arrive at once, quietly.'
		]
	}
];

export const QUEUES: readonly Omit<Queue, 'waiting'>[] = [
	{
		name: 'Updates',
		queue: 'mypaisa-prod-updates.fifo',
		words: '3 tries within about a minute. Then its dead-letter queue, and the member is told it was kept.'
	},
	{ name: 'Outbox', queue: 'mypaisa-prod-outbox.fifo', words: '5 tries. Honouring push’s own retry-after.' },
	{
		name: 'Work',
		queue: 'mypaisa-prod-work',
		words: '5 tries, 30 seconds to 30 minutes apart. Prices, documents, check-ins, the nightly views.'
	}
];

/** The alert address stays read-only: where it is set is MA-137's open question, Arun's to settle. */
export const EMAIL: readonly KeyValue[] = [
	{
		key: 'Through',
		value: ['Amazon SNS'],
		note: ['mypaisa-prod-admin-alerts · the first 1,000 a month are free']
	},
	{
		key: 'To',
		value: ['ar•••@icloud.com'],
		note: ['Subscription confirmed. Set where the topic is made, not here.']
	}
];

/** The job waiting in the work queue's dead-letter queue (talk-v5.json `failed`). */
export const FAILED = {
	job: 'Prices · Silver ETC',
	short: 'Silver ETC',
	queue: 'mypaisa-prod-work',
	since: 'Fri 23 Oct 21:52',
	tries: 5,
	window: '21:00 to 21:52'
} as const;

/** The Replay that fails again (illustrative, past the figure set: the planned boards' 3 replayed, 2 ran, 1 failed). */
export const AGAIN = {
	job: 'Prices · Parag Parikh Flexi Cap',
	short: 'Parag Parikh Flexi Cap'
} as const;
