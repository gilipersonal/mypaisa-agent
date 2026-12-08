/** The Admin center's illustrative figures (MA-184 1a, MA-32 1a), from the design figure set's phase-8 file,
 * `docs/design/figures/talk-v5.json`, and the two boards' own additions: Meera the viewer, the member invite of 10:20,
 * the alerts a month on and the Replay that fails again (`docs/design/reviews/MA-184/decision-admin.md`, "Carried into
 * app-v1"). MA-380: the members are the stub household's own (household-v5's `members`, never a name written here),
 * and the boards' day is the scenes' (Wed 2 Dec); the household's first days (4 to 6 Sep) and the viewer's (17 Oct)
 * keep their dates. Every device, time and amount is illustrative. Times are the household's wall clock, ISO without a
 * zone, so a day is the same day everywhere. */
import { addDays, type KeyValue, type Queue, type Route, type WayIn } from '#lib/api/admin.ts';
import { dayLabel } from './dates.ts';
import type { StubMember } from './household.ts';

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

/** The household's surname, as People and You write it. */
export const SURNAME = 'Dutta';

/** The household's members as the Admin center lists them: its admin first, then the others in the set's order. */
export function inOrder(members: readonly StubMember[]): StubMember[] {
	const admin = members.find((m) => m.admin) ?? members[0];
	return admin ? [admin, ...members.filter((m) => m !== admin)] : [];
}

/** Two letters for a member's avatar: the first two of the name, or its first and last when another member already
 * goes by those (Mashu "Ma", Mani "Mi"). */
export function initialsOf(members: readonly { name: string }[]): string[] {
	const out: string[] = [];
	for (const m of members) {
		const two = `${m.name.charAt(0).toUpperCase()}${m.name.charAt(1).toLowerCase()}`;
		out.push(out.includes(two) ? `${m.name.charAt(0).toUpperCase()}${m.name.slice(-1).toLowerCase()}` : two);
	}
	return out;
}

/** A provider address as the figures mask it: the first two letters, then dots. */
export function maskedOf(id: string, domain: 'icloud.com' | 'gmail.com'): string {
	return `${id.slice(0, 2)}•••@${domain}`;
}

/** The illustrative sign-ins each member of the household has, by their place in it (the admin, the first member who
 * is not one, the second): MA-32's boards draw the owner with three devices and two browsers, the member who joined
 * from the first invite with an iPhone and an iPad (the iPad last seen six days ago), and MA-380 adds the third member,
 * who joined with Google on Sun 11 Oct on one phone. Every device and day is made up; the names are the members'. */
export function figureMembers(members: readonly StubMember[], today: string): FigureMember[] {
	const ordered = inOrder(members);
	const initials = initialsOf(ordered);
	const admin = ordered[0]?.name ?? '';
	return ordered.map((m, i) => {
		const base = {
			id: m.id,
			initials: initials[i] ?? '',
			name: `${m.name} ${SURNAME}`,
			first: m.name
		};
		if (i === 0) {
			const masked = maskedOf(m.id, 'icloud.com');
			return {
				...base,
				role: 'owner',
				since: 'Since Fri 4 Sep',
				accounts: { apple: `apple:${m.id}`, google: `google:${m.id}` },
				masked,
				ways: [
					{ way: 'apple', line: `${masked} · since Fri 4 Sep, their first sign-in` },
					{ way: 'google', line: 'Linked Mon 12 Oct' }
				],
				devices: [
					{
						id: `${m.id}_iphone`,
						kind: 'phone',
						name: `${m.name}’s iPhone`,
						model: 'iPhone 17 Pro',
						via: 'the app',
						seen: 'today 09:37'
					},
					{
						id: `${m.id}_ipad`,
						kind: 'tablet',
						name: `${m.name}’s iPad`,
						model: 'iPad Air',
						via: 'the app',
						seen: 'today 07:20'
					},
					{
						id: `${m.id}_fold`,
						kind: 'tablet',
						name: `${m.name}’s foldable`,
						model: 'Two-panel foldable',
						via: 'the app',
						seen: dayLabel(addDays(today, -2))
					}
				],
				browsers: 2
			};
		}
		if (i === 1) {
			const masked = maskedOf(m.id, 'icloud.com');
			return {
				...base,
				role: 'member',
				since: 'Joined Sun 6 Sep',
				accounts: { apple: `apple:${m.id}`, google: `google:${m.id}` },
				masked,
				ways: [
					{ way: 'apple', line: `${masked} · since Sun 6 Sep, from ${admin}’s invite` },
					{ way: 'google', line: 'Linked Sun 6 Sep' }
				],
				devices: [
					{
						id: `${m.id}_iphone`,
						kind: 'phone',
						name: `${m.name}’s iPhone`,
						model: 'iPhone 16',
						via: 'the app',
						seen: 'today 08:12'
					},
					{
						id: `${m.id}_ipad`,
						kind: 'tablet',
						name: `${m.name}’s iPad`,
						model: 'iPad mini',
						via: 'the app',
						seen: dayLabel(addDays(today, -6))
					}
				]
			};
		}
		const masked = maskedOf(m.id, 'gmail.com');
		return {
			...base,
			role: 'member',
			since: 'Joined Sun 11 Oct',
			accounts: { google: `google:${m.id}` },
			masked,
			ways: [{ way: 'google', line: `${masked} · since Sun 11 Oct, from ${admin}’s invite` }],
			devices: [
				{
					id: `${m.id}_phone`,
					kind: 'phone',
					name: `${m.name}’s phone`,
					model: 'Pixel 9',
					via: 'the app',
					seen: dayLabel(addDays(today, -1))
				}
			]
		};
	});
}

/** Meera Rao, the viewer MA-32's round added (the local stack's `viewer_guest`): not one of the household's members,
 * they joined from the admin's viewer invite on Sat 17 Oct, with Google, on Chrome on an Android phone. */
export function viewer(admin: string): FigureMember {
	return {
		id: 'meera',
		initials: 'Me',
		name: 'Meera Rao',
		first: 'Meera',
		role: 'viewer',
		since: 'Joined Sat 17 Oct',
		accounts: { google: 'google:meera' },
		masked: 'me•••@gmail.com',
		ways: [{ way: 'google', line: `Since Sat 17 Oct, from ${admin}’s invite` }],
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
}

/** The long names the boards draw to show nothing is cut (MA-184 section 8, MA-32 section 7), for the first member who
 * is not the admin. */
export function longName(first: string): string {
	return `${first} ${SURNAME}-Raghunathan Venkataraman`;
}

export function longDevice(first: string): string {
	return `${first}’s iPad mini (6th generation), the one in the kitchen drawer`;
}

export interface FigureLog {
	at: string;
	who: string;
	what: string;
	detail: string;
}

/** The security log, oldest first (talk-v5.json's `security`, then MA-32's rows for Meera and the 10:20 invite, and
 * MA-380's for the third member), by name: the household's first days, then today's rows (MA-380: today is the
 * scenes' day). */
export function securityLog(members: readonly StubMember[], today: string): FigureLog[] {
	const [admin, member, third] = inOrder(members).map((m) => m.name);
	const a = admin ?? '';
	const at = (time: string) => `${today}T${time}`;
	const rows: (FigureLog | false)[] = [
		{
			at: '2026-09-04T19:29',
			who: a,
			what: 'First sign-in, with Apple',
			detail: 'The first person to sign in owns the household.'
		},
		member !== undefined && {
			at: '2026-09-05T18:00',
			who: a,
			what: 'Invited a member',
			detail: 'A link for the member role, until Sun 6 Sep 18:00.'
		},
		member !== undefined && {
			at: '2026-09-06T10:12',
			who: member,
			what: 'Joined from the invite, with Apple',
			detail: 'Their member made; the link used.'
		},
		third !== undefined && {
			at: '2026-10-10T18:00',
			who: a,
			what: 'Invited a member',
			detail: 'A link for the member role, until Sun 11 Oct 18:00.'
		},
		third !== undefined && {
			at: '2026-10-11T09:15',
			who: third,
			what: 'Joined from the invite, with Google',
			detail: 'Their member made; the link used.'
		},
		{ at: '2026-10-12T20:31', who: a, what: 'Linked Google', detail: 'A fresh Google sign-in, from You.' },
		{
			at: '2026-10-17T18:30',
			who: a,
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
			at: at('09:30'),
			who: a,
			what: 'Signed in to the web app, with Apple',
			detail: 'Chrome on a MacBook Air.'
		},
		{
			at: at('09:40'),
			who: a,
			what: `Signed out ${a}’s old iPhone`,
			detail: 'iPhone 13, last seen Sun 4 Oct; from You.'
		},
		member !== undefined && {
			at: at('10:07'),
			who: a,
			what: `Paused ${member}`,
			detail: 'Checked with Sign in with Apple and Face ID. Both their devices signed out.'
		},
		member !== undefined && {
			at: at('10:07'),
			who: a,
			what: `Restored ${member}`,
			detail: 'Checked with Sign in with Apple and Face ID.'
		},
		member !== undefined && {
			at: at('10:14'),
			who: member,
			what: 'Signed in again, with Apple',
			detail: `On ${member}’s iPhone, after the restore.`
		},
		{
			at: at('10:20'),
			who: a,
			what: 'Invited a member',
			detail: `A link for the member role, until ${dayLabel(addDays(today, 1))} 10:20. Checked with Apple, in Chrome.`
		}
	];
	return rows.filter((r): r is FigureLog => r !== false);
}

/** The board's log card shows the newest seven. */
export const LOG_SHOWN = 7;

/** Claude's figures this cycle (talk-v5.json `spend`, read at 09:59:27 on the boards' day) and a month on, past the
 * figure set. Each member's spend is by their place in the household, the admin first; a member past the list has
 * spent nothing. */
export interface SpendFigures {
	members: readonly number[];
	jobs: number;
	day: number;
	aws: { spent: number; forecast: number; flag?: string };
}

export const THIS_CYCLE: SpendFigures = {
	members: [9.42, 2.85, 1.25],
	jobs: 4.5,
	day: 0.13,
	aws: { spent: 3, forecast: 3.2 }
};

export const MONTH_ON: SpendFigures = {
	members: [58.2, 17.1, 7.5],
	jobs: 29.5,
	day: 4.85,
	aws: { spent: 41.2, forecast: 53.7, flag: 'Dev’s schedules paused' }
};

/** How far on the review state `month` is: four weeks past the boards' day, as November's alerts were. */
export const MONTH_ON_DAYS = 28;

const MONTH_NAMES = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December'
];

/** "December", for an ISO day. */
export function monthName(iso: string): string {
	return MONTH_NAMES[Number(iso.slice(5, 7)) - 1] ?? '';
}

/** The first day of the month after an ISO day's: when AWS's month turns. */
export function monthTurn(iso: string): string {
	const [y = 0, m = 1] = iso.split('-').map(Number);
	return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
}

/** What stays the same in every state: the Console's limits, the credit, the floor and the AWS backstop. */
export const LIMITS = {
	ceiling: 160,
	hard: 160,
	dev: 40,
	credit: 200,
	evals: 30,
	floor: 10,
	usdGbp: 1.3,
	renewalDay: 10,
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

/** The alert address stays read-only: where it is set is MA-137's open question, the owner's to settle. It goes to the
 * admin's own address, masked. */
export function emailFacts(masked: string): KeyValue[] {
	return [
		{
			key: 'Through',
			value: ['Amazon SNS'],
			note: ['mypaisa-prod-admin-alerts · the first 1,000 a month are free']
		},
		{
			key: 'To',
			value: [masked],
			note: ['Subscription confirmed. Set where the topic is made, not here.']
		}
	];
}

/** The job waiting in the work queue's dead-letter queue (talk-v5.json `failed`): the 21:00 Prices run of the close
 * the prices are at (MA-380: the scenes' Tue 1 Dec), tried five times to 21:52. */
export const FAILED = {
	job: 'Prices · Silver ETC',
	short: 'Silver ETC',
	queue: 'mypaisa-prod-work',
	at: '21:52',
	tries: 5,
	window: '21:00 to 21:52'
} as const;

/** The Replay that fails again (illustrative, past the figure set: the planned boards' 3 replayed, 2 ran, 1 failed). */
export const AGAIN = {
	job: 'Prices · Parag Parikh Flexi Cap',
	short: 'Parag Parikh Flexi Cap'
} as const;
