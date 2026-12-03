/** The stub behind the Admin center's seam (MA-184 1a, MA-32 1a): the household's members, invites and security log,
 * its Claude and AWS spend and its alerts, worked out when they are asked for, so a confirmed change is in the next
 * read. Every change goes through the stubbed second check (`./admin-check.ts`). Each backend story puts the api behind
 * the same seam; nothing here is the product's engine.
 *
 * `?admin=` in the address opens it in one of the boards' states (comma-separated): `early` (10:00, before the Replay
 * and the pause), `first` (the first run, just the owner), `expired` (the invite expired), `month` (a month on, the
 * alerts firing), `again` (a Replay that fails again), `empty` (nothing waiting), `long` (long names), `passkey` (the owner
 * has a passkey), `google` (the owner signs in only with Google), `member-admin` (the first member who is not the owner
 * made an admin), `loading` and `offline`. With none it is 10:22 on the boards' day, as MA-32's page draws it (MA-380:
 * the household's own day, Wed 2 Dec on household-v5). The members are the household's (`h.members`): its admin is the
 * owner, the others its members, and Meera the viewer beside them. */
import {
	AdminRefused,
	addDays,
	ceilingVerdict,
	daysBetween,
	ladderAt,
	ordinal,
	reachChoices,
	renewalDates,
	stepAt,
	stepsValid,
	type AdminAccess,
	type AdminAction,
	type AdminMember,
	type AdminPage,
	type AdminSource,
	type AlertItem,
	type Alerts,
	type Amt,
	type Assertion,
	type Challenge,
	type CheckWays,
	type HouseholdRole,
	type KeyValue,
	type LogDay,
	type MemberDevices,
	type Outcome,
	type People,
	type Route,
	type Spend,
	type Steps,
	type WayIn
} from '#lib/api/admin.ts';
import {
	AGAIN,
	FAILED,
	LIMITS,
	LOG_SHOWN,
	MONTH_ON,
	MONTH_ON_DAYS,
	QUEUES,
	QUIET,
	ROUTES,
	RUNGS,
	SURNAME,
	THIS_CYCLE,
	addMinutes,
	emailFacts,
	figureMembers,
	hhmm,
	longDevice,
	longName,
	monthName,
	monthTurn,
	securityLog,
	viewer,
	type FigureDevice,
	type FigureMember,
	type SpendFigures
} from './admin-figures.ts';
import { StubCheck } from './admin-check.ts';
import { dayLabel } from './dates.ts';
import { StubHousehold, ownerOf, type StubMember } from './household.ts';

export const SCENARIOS = [
	'early',
	'first',
	'expired',
	'month',
	'again',
	'empty',
	'long',
	'passkey',
	'google',
	'member-admin',
	'loading',
	'offline'
] as const;
export type AdminScenario = (typeof SCENARIOS)[number];

export function scenariosOf(search: string): Set<AdminScenario> {
	const raw = new URLSearchParams(search).get('admin') ?? '';
	return new Set(SCENARIOS.filter((s) => raw.split(',').includes(s)));
}

const WAY_TITLE: Record<WayIn, string> = { apple: 'Apple', google: 'Google', passkey: 'Passkey' };

interface MemberState {
	fig: FigureMember;
	name: string;
	role: HouseholdRole;
	status: 'active' | 'paused';
	pausedAt?: string;
	devices: FigureDevice[];
	ways: { way: WayIn; line: string }[];
	/** The owner's row in the first run. */
	line?: string;
}

interface LogState {
	seq: number;
	at: string;
	who: string;
	what: string;
	detail: string;
	fresh: boolean;
}

interface InviteState {
	id: string;
	role: 'member' | 'viewer';
	made: string;
	expired: boolean;
}

type AlertsState = 'waiting' | 'ran' | 'again' | 'again-ran' | 'empty' | 'month';

const usd = (n: number, cents = false): Amt => ({
	amount: cents ? n.toFixed(2) : String(Math.round(n)),
	currency: 'USD',
	...(cents ? { cents } : {})
});
const gbp = (n: number): Amt =>
	Number.isInteger(n) ? { amount: String(n), currency: 'GBP' } : { amount: n.toFixed(2), currency: 'GBP', cents: true };

function never<T>(): Promise<T> {
	return new Promise<T>(() => undefined);
}

export class StubAdminSource implements AdminSource {
	readonly scenarios: ReadonlySet<AdminScenario>;
	#now: string;
	#me: string;
	#members: MemberState[];
	#log: LogState[];
	#seq = 0;
	#invites: InviteState[];
	#invitesMade = 0;
	#alerts: AlertsState;
	#replay: { at: string; way: string; by: string };
	#figures: SpendFigures;
	/** The household's members, the admin first; their spend this cycle is by the same order. */
	readonly #household: readonly FigureMember[];
	/** The boards' day: the household's own (MA-380: the scenes' day). */
	readonly #day: string;
	/** The admin's masked address, where the alert emails go. */
	readonly #masked: string;
	#ceiling: number = LIMITS.ceiling;
	#hard: number = LIMITS.hard;
	#steps: Steps = { ...LIMITS.steps };
	#renewalDay: number = LIMITS.renewalDay;
	#cycleStart: string;
	#share: number = LIMITS.share;
	#dayTimes: number = LIMITS.dayTimes;
	#calls: number = LIMITS.calls;
	#awsCap: number = LIMITS.awsCap;
	#pauseAt80 = true;
	#pauseAt100 = true;
	#routes: Route[] = ROUTES.map((r) => ({ ...r }));
	#holdingValues = false;
	readonly #check: StubCheck;

	constructor(
		options: {
			me?: string;
			/** The household whose members and day the Admin center reads: the stub's own unless one is given. */
			household?: { readonly members: readonly StubMember[]; readonly today: string };
			scenarios?: Iterable<AdminScenario>;
			check?: StubCheck;
		} = {}
	) {
		const s = new Set(options.scenarios ?? []);
		this.scenarios = s;
		const household = options.household ?? new StubHousehold();
		const day = household.today;
		this.#day = day;
		// The set's admin when no one is named: never a name written here.
		this.#me = options.me ?? ownerOf(household.members);
		this.#check = options.check ?? new StubCheck();
		this.#figures = s.has('month') ? MONTH_ON : THIS_CYCLE;
		const figures = figureMembers(household.members, day);
		this.#household = figures;
		const at = (time: string, on = day) => `${on}T${time}`;

		const [ownerFig, ...othersFig] = figures;
		const meera = viewer(ownerFig?.first ?? '');
		this.#masked = ownerFig?.masked ?? meera.masked;
		const owner: MemberState | undefined = ownerFig && {
			fig: ownerFig,
			name: ownerFig.name,
			role: 'owner',
			status: 'active',
			devices: [...ownerFig.devices],
			ways: s.has('google') ? ownerFig.ways.filter((w) => w.way === 'google') : [...ownerFig.ways]
		};
		if (owner && s.has('passkey')) owner.ways.push({ way: 'passkey', line: `On this Mac, added ${dayLabel(day)}` });
		const others = othersFig.map((fig, i): MemberState => {
			const first = i === 0;
			return {
				fig,
				name: first && s.has('long') ? longName(fig.first) : fig.name,
				role: first && s.has('member-admin') ? 'admin' : 'member',
				status: 'active',
				devices: fig.devices.map((d) =>
					first && s.has('long') && d.kind === 'tablet' ? { ...d, name: longDevice(fig.first) } : d
				),
				ways: [...fig.ways]
			};
		});
		const guest: MemberState = {
			fig: meera,
			name: meera.name,
			role: 'viewer',
			status: 'active',
			devices: [...meera.devices],
			ways: [...meera.ways]
		};

		let until = at('10:20');
		this.#now = at('10:22:00');
		this.#invites = [{ id: 'inv-1020', role: 'member', made: at('10:20'), expired: false }];
		this.#alerts = 'ran';
		this.#replay = { at: at('10:12'), way: 'Apple', by: ownerFig?.first ?? '' };
		if (s.has('early')) {
			until = at('09:40');
			this.#now = at('10:00:00');
			this.#invites = [];
			this.#alerts = 'waiting';
		}
		const next = addDays(day, 1);
		if (s.has('expired')) {
			this.#now = at('10:21:00', next);
			this.#invites = [{ id: 'inv-1020', role: 'member', made: at('10:20'), expired: true }];
		}
		if (s.has('again')) {
			this.#now = at('11:00:00');
			this.#alerts = 'again';
		}
		if (s.has('month')) {
			this.#now = at('14:10:00', addDays(day, MONTH_ON_DAYS));
			this.#alerts = 'month';
		}
		if (s.has('empty')) this.#alerts = 'empty';

		this.#members = [...(owner ? [owner] : []), ...others, guest];
		this.#log = securityLog(household.members, day)
			.filter((r) => r.at <= until)
			.map((r) => this.#row(r.at, r.who, r.what, r.detail, false));
		if (s.has('expired')) {
			this.#log.push(
				this.#row(
					at('10:20', next),
					'',
					'An invite expired',
					`The member invite of ${dayLabel(day)} 10:20; nobody used it.`,
					false
				)
			);
		}
		if (s.has('first') && owner) {
			this.#now = '2026-09-04T19:31:00';
			this.#members = [owner];
			owner.line = 'Since today at 19:29 · Apple · this browser';
			this.#invites = [];
			this.#alerts = 'empty';
			this.#log = [
				this.#row(
					'2026-09-04T19:29',
					owner.fig.first,
					'First sign-in, with Apple',
					`The first person to sign in owns the household: you own the ${SURNAME} household.`,
					false
				)
			];
		}
		this.#cycleStart = renewalDates(this.#renewalDay, this.#today).last;
	}

	/** The household's clock: each confirmed change moves it on a minute, as the boards' times do. */
	now(): string {
		return this.#now;
	}

	/** The accounts of whoever is signed in, by way: what the simulated Apple, Google and passkey hand back. */
	accounts(): Partial<Record<WayIn, string>> {
		const me = this.#member(this.#me);
		if (!me) return {};
		const out: Partial<Record<WayIn, string>> = {};
		for (const w of me.ways) out[w.way] = me.fig.accounts[w.way] ?? `${w.way}:${me.fig.id}`;
		return out;
	}

	get #today(): string {
		return this.#now.slice(0, 10);
	}

	#row(at: string, who: string, what: string, detail: string, fresh: boolean): LogState {
		this.#seq += 1;
		return { seq: this.#seq, at, who, what, detail, fresh };
	}

	#member(id: string): MemberState | undefined {
		return this.#members.find((m) => m.fig.id === id);
	}

	#role(): HouseholdRole {
		return this.#member(this.#me)?.role ?? 'viewer';
	}

	#pages(): AdminPage[] {
		const role = this.#role();
		if (role === 'owner') return ['people', 'spend', 'alerts'];
		if (role === 'admin') return ['spend', 'alerts'];
		return [];
	}

	#read<T>(make: () => T): Promise<T> {
		if (this.scenarios.has('loading')) return never<T>();
		if (this.scenarios.has('offline')) return Promise.reject(new Error('api.mypaisapp.com did not answer'));
		if (this.#pages().length === 0) {
			return Promise.reject(new AdminRefused('not-allowed', 'Only the household’s admins open the Admin center.'));
		}
		return new Promise<T>((resolve) => {
			resolve(make());
		});
	}

	access(): Promise<AdminAccess> {
		const me = this.#member(this.#me);
		const quiet = this.scenarios.has('loading') || this.scenarios.has('offline');
		return Promise.resolve({
			me: this.#me,
			name: me?.fig.first ?? this.#me,
			role: this.#role(),
			pages: this.#pages(),
			day: dayLabel(this.#today),
			today: this.#today,
			alertCount: quiet ? '' : this.#alertCount()
		});
	}

	#alertCount(): string {
		if (this.#alerts === 'waiting' || this.#alerts === 'again') return '1 waiting';
		if (this.#alerts === 'month') return '4 new';
		return '';
	}

	// ---------- People ----------

	people(): Promise<People> {
		return this.#read(() => {
			if (this.#role() !== 'owner') throw new AdminRefused('not-allowed', 'Members and devices is the owner’s alone.');
			return {
				household: SURNAME,
				firstRun: this.#members.length === 1,
				members: this.#members.map((m) => this.#memberView(m)),
				invites: this.#invites.map((i) => ({
					id: i.id,
					role: i.role,
					state: i.expired ? 'expired' : 'waiting',
					line: this.#inviteLine(i)
				})),
				log: this.#logDays()
			};
		});
	}

	#memberView(m: MemberState): AdminMember {
		return {
			id: m.fig.id,
			initials: m.fig.initials,
			name: m.name,
			role: m.fig.role,
			status: m.status,
			line: this.#memberLine(m),
			you: m.fig.id === this.#me,
			fresh: false
		};
	}

	#memberLine(m: MemberState): string {
		if (m.line) return m.line;
		if (m.status === 'paused' && m.pausedAt) {
			return `Paused ${this.#dayWord(m.pausedAt)} at ${hhmm(m.pausedAt)} · ${this.#signedOutWords(m)}`;
		}
		const ways = m.ways.filter((w) => w.way !== 'passkey').map((w) => WAY_TITLE[w.way]);
		const apps = m.devices.filter((d) => d.kind !== 'browser').length;
		const browsers = m.fig.browsers ?? m.devices.filter((d) => d.kind === 'browser').length;
		const parts = [
			apps ? `${String(apps)} device${apps === 1 ? '' : 's'}` : '',
			browsers ? `${String(browsers)} browser${browsers === 1 ? '' : 's'}` : ''
		].filter(Boolean);
		return `${m.fig.since} · ${ways.join(' and ')} · ${parts.join(', ') || 'signed in nowhere'}`;
	}

	/** "both devices signed out", as a paused member's row says it. */
	#signedOutWords(m: MemberState): string {
		const n = m.fig.devices.length;
		return n === 2 ? 'both devices signed out' : n === 1 ? 'their device signed out' : 'signed out everywhere';
	}

	/** "both their devices", as the log says it. */
	#theirDevices(m: MemberState): string {
		const n = m.fig.devices.length;
		return n === 2 ? 'both their devices' : n === 1 ? 'their device' : 'every browser';
	}

	#dayWord(at: string): string {
		return at.slice(0, 10) === this.#today ? 'today' : dayLabel(at);
	}

	#inviteLine(i: InviteState): string {
		const until = addMinutes(i.made, 24 * 60);
		if (i.expired) {
			return `Made ${dayLabel(i.made)} at ${hhmm(i.made)} · ended ${this.#dayWord(until)} at ${hhmm(until)} · nobody used it`;
		}
		return `Made ${this.#dayWord(i.made)} at ${hhmm(i.made)} · works once, until ${dayLabel(until)} ${hhmm(until)} · not used yet`;
	}

	#logDays(): LogDay[] {
		const rows = [...this.#log]
			.sort((a, b) => (a.at === b.at ? b.seq - a.seq : a.at < b.at ? 1 : -1))
			.slice(0, LOG_SHOWN);
		const days: { day: string; rows: LogDay['rows'][number][] }[] = [];
		for (const r of rows) {
			const day = r.at.slice(0, 10) === this.#today ? 'Today' : dayLabel(r.at);
			let group = days.at(-1);
			if (group?.day !== day) {
				group = { day, rows: [] };
				days.push(group);
			}
			group.rows.push({
				id: String(r.seq),
				time: hhmm(r.at),
				what: r.who ? `${r.who} · ${r.what}` : r.what,
				detail: r.detail,
				fresh: r.fresh
			});
		}
		return days;
	}

	devices(member: string): Promise<MemberDevices> {
		return this.#read(() => {
			const m = this.#member(member);
			if (this.#role() !== 'owner' || !m)
				throw new AdminRefused('not-allowed', 'Only the owner sees a member’s devices.');
			const linked = m.ways.map((w) => w.way);
			const unlinked = (['apple', 'google'] as const)
				.filter((w) => !linked.includes(w))
				.map((w) => ({ way: w, title: WAY_TITLE[w], line: 'Not added', linked: false }));
			return {
				member: m.fig.id,
				first: m.fig.first,
				devices: m.devices.map((d) => ({
					id: d.id,
					kind: d.kind,
					name: d.name,
					line: `${d.model} · ${d.via} · last seen ${d.seen}`
				})),
				ways: [
					...m.ways.map((w) => ({ way: w.way, title: WAY_TITLE[w.way], line: w.line, linked: true })),
					...unlinked,
					...(linked.includes('passkey')
						? []
						: [
								{
									way: 'passkey' as const,
									title: 'Passkey',
									line: `Not added. ${m.fig.first} adds one from You.`,
									linked: false
								}
							])
				]
			};
		});
	}

	// ---------- Spend ----------

	spend(): Promise<Spend> {
		return this.#read(() => this.#spend());
	}

	#spend(): Spend {
		const f = this.#figures;
		const spent = this.#spent();
		const people = this.#spenders();
		const share = (spent / this.#ceiling) * 100;
		const percent = Math.round(share);
		const step = stepAt(share, this.#steps);
		const { next } = renewalDates(this.#renewalDay, this.#today);
		const end = addDays(next, -1);
		const left = daysBetween(this.#today, next);
		const cycleDays = daysBetween(this.#cycleStart, next);
		const renews = dayLabel(next);
		const day = Math.round((this.#ceiling / cycleDays) * this.#dayTimes);
		const each = Math.round((this.#ceiling * this.#share) / 100);
		const essentials = `${String(this.#steps.essentials)}%`;
		const ladder = [
			{ at: `Under ${String(this.#steps.heads)}%`, title: 'Normal', words: [RUNGS.normal], now: step === 'Normal' },
			...ladderAt(this.#ceiling, this.#steps).map((r, i) => ({
				at: `${String(r.percent)}%`,
				title: r.title,
				words: [[RUNGS.heads, RUNGS.savers, RUNGS.essentials, RUNGS.templates.replace('{renews}', renews)][i] ?? ''],
				amount: usd(r.usd),
				now: r.title === step
			}))
		];
		const aws = this.#aws();
		return {
			claude: {
				spent: spent.toFixed(2),
				ceiling: String(this.#ceiling),
				hard: String(this.#hard),
				dev: String(LIMITS.dev),
				credit: String(LIMITS.credit),
				floor: String(LIMITS.floor),
				usdGbp: LIMITS.usdGbp.toFixed(2),
				percent,
				share,
				step,
				head: [
					'of the ',
					usd(this.#ceiling),
					' ceiling · about ',
					gbp(Math.round(spent / LIMITS.usdGbp)),
					' of ',
					gbp(Math.round(this.#ceiling / LIMITS.usdGbp)),
					` at $${LIMITS.usdGbp.toFixed(2)}`
				],
				line: [
					`${step}, ${String(percent)}% · cycle ${dayLabel(this.#cycleStart)} to ${dayLabel(end)} · renews ${renews}, ${String(left)} days left · today `,
					usd(f.day, true)
				],
				renews,
				renewalDay: this.#renewalDay,
				cycleDays,
				steps: { ...this.#steps },
				ladder,
				guards: [
					{
						key: 'A member',
						value: [`${String(this.#share)}% of the ceiling, `, usd(each), ' each'],
						note: [
							...people.flatMap((p, i) => [`${i === 0 ? '' : ', '}${p.first} `, usd(p.spent, true)]),
							`. Past it, that member’s chat runs at the ${essentials} step to the renewal.`
						]
					},
					{
						key: 'A day',
						value: [`${String(this.#dayTimes)} × the daily average, about `, usd(day)],
						note: ['Today ', usd(f.day, true), `. Past it, the rest of the day runs at the ${essentials} step.`]
					},
					{
						key: 'A run',
						value: [`${String(this.#calls)} model calls`],
						note: ['A loop that reaches it stops and says so.']
					}
				],
				memberShare: this.#share,
				dayTimes: this.#dayTimes,
				calls: this.#calls,
				byMember: [
					...people.map((p, i) => ({
						name: p.first,
						amount: usd(p.spent, true),
						words: i === 0 ? 'their chat and their plans' : 'their chat',
						v: p.spent
					})),
					{
						name: 'The household’s jobs',
						amount: usd(f.jobs, true),
						words: 'the nightly views, prices and check-ins',
						v: f.jobs
					}
				].map(({ v, ...r }) => ({ ...r, percent: Math.round((v / spent) * 100), width: (v / spent) * 100 })),
				behind: [
					{
						key: 'The Console’s limits',
						value: [usd(this.#hard), ' prod · ', usd(LIMITS.dev), ' dev'],
						note: [
							'Set by hand in the Claude Console; they stop the key if the meter is ever wrong. MyPaisa holds no Console admin key.'
						]
					},
					{
						key: 'The credit',
						value: [usd(LIMITS.credit), ' a month, no card'],
						note: [
							'Prod’s and dev’s ceilings use all of it. Auto-reload is off, so the credit is the last stop. The evals workspace’s ',
							usd(LIMITS.evals),
							' sits on top.'
						]
					},
					{
						key: 'The meter',
						value: ['From each call’s own usage'],
						note: ['Checked against the Console every Monday: last today.']
					}
				],
				members: people.map((p) => ({ name: p.first, spent: p.spent.toFixed(2) }))
			},
			aws
		};
	}

	/** Each member's spend this cycle, by their place in the household, the admin first. */
	#spenders(): { first: string; spent: number }[] {
		return this.#household.map((m, i) => ({ first: m.first, spent: this.#figures.members[i] ?? 0 }));
	}

	/** What Claude has cost this cycle: the members' and the jobs', to the cent. */
	#spent(): number {
		const members = this.#spenders().reduce((t, p) => t + p.spent, 0);
		return Math.round((members + this.#figures.jobs) * 100) / 100;
	}

	#aws(): Spend['aws'] {
		const f = this.#figures.aws;
		const month = monthName(this.#today);
		const turn = dayLabel(monthTurn(this.#today));
		const cap = this.#awsCap;
		const percent = (f.spent / cap) * 100;
		const flag = this.#pauseAt80 && percent >= 80 && f.flag ? `${f.flag}, since ${this.#monthOn(-2)} 06:00` : undefined;
		const facts: KeyValue[] = [
			{
				key: 'Flags set now',
				value: [flag ?? 'None'],
				note: [
					flag
						? `It clears at the month’s turn, ${turn}, or when the cap is raised past it.`
						: 'Each step sets a flag the jobs read, never a change to AWS.'
				]
			},
			{ key: 'Paid data feeds', value: ['None this month'], note: ['They count against this cap when there are any.'] },
			{
				key: 'The backstop',
				value: ['AWS Budgets at ', gbp(LIMITS.backstop)],
				note: ['Made by Terraform, not here: raising it is a pull request.']
			}
		];
		return {
			spent: String(f.spent),
			cap: String(cap),
			forecast: f.forecast.toFixed(2),
			month,
			backstop: String(LIMITS.backstop),
			percent: Math.round(percent),
			head: [
				'of the ',
				gbp(cap),
				` cap · ${month} · forecast `,
				{ ...gbp(f.forecast), amount: f.forecast.toFixed(2), cents: true }
			],
			steps: [
				{
					percent: 50,
					amount: gbp(cap * 0.5),
					words: 'You are told, and again when the month’s forecast passes the cap.',
					acts: false,
					now: false
				},
				{
					percent: 80,
					amount: gbp(cap * 0.8),
					words: this.#pauseAt80 ? 'Dev’s schedules pause.' : 'You are told; nothing pauses.',
					acts: this.#pauseAt80,
					now: percent >= 80 && percent < 100
				},
				{
					percent: 100,
					amount: gbp(cap),
					words: this.#pauseAt100
						? 'Dev pauses; so do prod’s back-fills and nightly exports.'
						: 'You are told; nothing pauses.',
					acts: this.#pauseAt100,
					now: percent >= 100
				}
			],
			pauseAt80: this.#pauseAt80,
			pauseAt100: this.#pauseAt100,
			chip: flag ? { label: '80% step · flag set', tone: 'pause' } : { label: 'Within the cap', tone: 'add' },
			facts
		};
	}

	// ---------- Alerts ----------

	alerts(): Promise<Alerts> {
		return this.#read(() => {
			const waiting = this.#alerts === 'waiting' || this.#alerts === 'again' ? 1 : 0;
			const heads: Record<AlertsState, string> = {
				waiting: '1 waiting · newest first',
				again: '1 waiting · newest first',
				ran: 'nothing waiting · newest first',
				'again-ran': 'nothing waiting · newest first',
				empty: 'none · newest first',
				month: '4 new · newest first'
			};
			const notes: Partial<Record<AlertsState, string>> = {
				waiting: 'Nothing else in the last 7 days.',
				ran: 'Nothing else in the last 7 days.',
				'again-ran': 'Nothing else in the last 7 days.',
				month: `Illustrative, past the figure set: one ${monthName(this.#today)} as the steps would read it.`
			};
			const note = notes[this.#alerts];
			return {
				head: heads[this.#alerts],
				items: this.#alertItems(),
				...(note ? { note } : {}),
				empty: this.#alerts === 'empty',
				routes: this.#routes.map((r) => ({ ...r })),
				holdingValues: this.#holdingValues,
				quiet: QUIET,
				queues: QUEUES.map((q) => ({ ...q, waiting: q.name === 'Work' ? waiting : 0 })),
				email: emailFacts(this.#masked)
			};
		});
	}

	/** "Mon 28 Dec": a day counted from today, as the review state a month on dates its alerts. */
	#monthOn(days: number): string {
		return dayLabel(addDays(this.#today, days));
	}

	/** The close the prices are at: the day before the boards' day (MA-380: the scenes' Tue 1 Dec). */
	#close(): string {
		return dayLabel(addDays(this.#day, -1));
	}

	#alertItems(): AlertItem[] {
		const queue: KeyValue = { key: 'Queue', value: [FAILED.queue], mono: true };
		const close = this.#close();
		switch (this.#alerts) {
			case 'waiting':
				return [
					{
						id: 'failed-silver',
						icon: 'inbox',
						tone: 'pause',
						title: `Failed work · ${FAILED.job}`,
						chip: 'Waiting for you',
						sub: 'In the work queue’s dead-letter queue',
						facts: [
							queue,
							{ key: 'Waiting', value: [`1 job, since ${close} ${FAILED.at}`] },
							{ key: 'Tried', value: [`${String(FAILED.tries)} times, ${FAILED.window}`] },
							{ key: 'Why', value: ['The price source timed out'] }
						],
						effect: {
							words: `The 07:00 run today priced Silver ETC at the ${close} close, so nothing is stale.`,
							info: false
						},
						sent: `Sent ${close} ${FAILED.at}, in the app and by push, quietly. Email is off for failed work.`,
						action: {
							kind: 'replay',
							label: 'Replay 1 job',
							note: 'Back on its queue. Its handler is idempotent, so nothing runs twice.'
						}
					}
				];
			case 'ran':
			case 'again-ran': {
				const job = this.#alerts === 'ran' ? FAILED : AGAIN;
				const r = this.#replay;
				const ran = `${hhmm(r.at)}:30`;
				return [
					{
						id: 'replayed',
						icon: 'done',
						tone: 'add',
						title: `Failed work · ${job.job}`,
						chip: `Ran ${ran}`,
						sub: `Replayed by ${r.by} at ${hhmm(r.at)}, from the work queue’s dead-letter queue`,
						facts: [
							queue,
							{ key: 'Replayed', value: [`${dayLabel(r.at)} ${hhmm(r.at)}, checked with ${r.way}`] },
							{ key: 'Ran', value: [`${dayLabel(r.at)} ${ran}, first try`] }
						],
						...(this.#alerts === 'ran'
							? {
									effect: {
										words: `Silver ETC’s price is unchanged: the 07:00 run had already priced it at the ${close} close.`,
										info: false
									}
								}
							: {}),
						sent: `An audit row, and a line in the admins’ chat at ${ran}.`
					}
				];
			}
			case 'again':
				return [
					{
						id: 'failed-again',
						icon: 'inbox',
						tone: 'pause',
						title: 'Replay · 3 replayed, 2 ran, 1 failed again',
						chip: 'Waiting for you',
						sub: `Replayed by ${this.#replay.by} at 10:12, from the work queue’s dead-letter queue`,
						facts: [],
						results: [
							{ ok: true, name: 'Prices · Silver ETC', words: 'ran at 10:12:30.' },
							{ ok: true, name: 'Prices · the ECB rate', words: 'ran at 10:12:31.' },
							{
								ok: false,
								name: AGAIN.job,
								words: 'failed again at 10:58, after 5 tries from 10:12: CAMS timed out each time.'
							}
						],
						effect: {
							words: `Until it runs, Parag Parikh Flexi Cap keeps its last NAV, dated ${close}, and says so where it is shown.`,
							info: true
						},
						sent: 'Sent 10:58, in the app and by push, quietly: once for this queue until it is replayed. Email is off for failed work.',
						action: {
							kind: 'replay',
							label: 'Replay 1 job',
							note: 'Worth a try once CAMS answers; its handler is idempotent.'
						}
					}
				];
			case 'month': {
				const { next } = renewalDates(this.#renewalDay, this.#today);
				const left = daysBetween(this.#today, next);
				const until = dayLabel(monthTurn(this.#today));
				return [
					{
						id: 'month-claude',
						icon: 'gauge',
						tone: 'neutral',
						title: 'Claude spend · 70%, a heads-up',
						chip: `${this.#monthOn(0)} 14:05`,
						sub: 'Prod · one message to the admins; nothing changes',
						facts: [
							{ key: 'Spent', value: [usd(this.#spent(), true), ' of the ', usd(this.#ceiling), ' ceiling'] },
							{ key: 'Next step', value: ['Savers at ', usd(Math.round((this.#ceiling * this.#steps.savers) / 100))] },
							{ key: 'Renews', value: [`${dayLabel(next)}, ${String(left)} days left`] }
						],
						sent: 'Sent 14:05, in the app, by push and by email. Not critical.',
						action: { kind: 'ceiling', label: 'Move the ceiling' }
					},
					{
						id: 'month-aws80',
						icon: 'server',
						tone: 'pause',
						title: 'AWS spend · 80%, dev’s schedules paused',
						chip: `${this.#monthOn(-2)} 06:00`,
						sub: 'The flag is set; dev’s schedules read it and pause',
						facts: [
							{ key: 'Spent', value: [gbp(40.3), ' of the ', gbp(50), ' cap, read at 06:00'] },
							{ key: 'Flag', value: [`Set until ${until}, or until the cap is raised`] }
						],
						sent: 'Sent 06:00, in the app and by push, quietly; the email at 07:00, after quiet hours.',
						action: { kind: 'aws-cap', label: 'Change the cap' }
					},
					{
						id: 'month-aws50',
						icon: 'server',
						tone: 'neutral',
						title: 'AWS spend · 50%',
						chip: `${this.#monthOn(-9)} 06:00`,
						sub: 'You are told; nothing pauses',
						facts: [{ key: 'Spent', value: [gbp(25.4), ' of the ', gbp(50), ' cap'] }],
						sent: 'Sent 06:00, quietly; the email at 07:00.'
					},
					{
						id: 'month-forecast',
						icon: 'trending-up',
						tone: 'neutral',
						title: 'AWS forecast · over the cap',
						chip: `${this.#monthOn(-11)} 06:00`,
						sub: 'The month’s forecast passed the cap',
						facts: [
							{ key: 'Spent', value: [gbp(22.1), ' so far'] },
							{
								key: 'Forecast',
								value: [gbp(55.3), ` for ${monthName(this.#today)}, over the `, gbp(50), ' cap']
							}
						],
						sent: 'Sent 06:00, quietly; the email at 07:00.'
					}
				];
			}
			case 'empty':
				return [];
		}
	}

	// ---------- the second check, and the changes it confirms ----------

	checkWays(): Promise<CheckWays> {
		const me = this.#member(this.#me);
		const order: WayIn[] = ['passkey', 'apple', 'google'];
		return Promise.resolve({
			ways: order.filter((w) => me?.ways.some((x) => x.way === w)),
			account: me?.fig.masked ?? ''
		});
	}

	challenge(action: AdminAction): Promise<Challenge> {
		return new Promise<Challenge>((resolve) => {
			this.#allow(action);
			resolve(this.#check.issue(action, this.#now));
		});
	}

	confirm(action: AdminAction, assertion: Assertion): Promise<Outcome> {
		return new Promise<Outcome>((resolve) => {
			this.#now = addMinutes(this.#now, 1);
			this.#allow(action);
			this.#check.verify(action, assertion, Object.values(this.accounts()), this.#now);
			resolve(this.#apply(action, WAY_TITLE[assertion.way]));
		});
	}

	/** People's actions are the owner's alone; Spend's and Alerts' any admin's (ARCHITECTURE §4.5). */
	#allow(action: AdminAction): void {
		const role = this.#role();
		const people = [
			'invite',
			'cancel-invite',
			'remove',
			'pause',
			'restore',
			'sign-out-everywhere',
			'sign-out-device',
			'unlink'
		].includes(action.kind);
		if (people ? role !== 'owner' : role !== 'owner' && role !== 'admin') {
			throw new AdminRefused(
				'not-allowed',
				people ? 'Only the household’s owner invites, removes and signs members out.' : 'Only an admin changes this.'
			);
		}
	}

	#invalid(why: string): never {
		throw new AdminRefused('invalid', `${why} Nothing has changed.`);
	}

	#target(id: string): MemberState {
		const m = this.#member(id);
		if (!m) this.#invalid('That member is not in the household.');
		if (m.role === 'owner') this.#invalid('The owner’s own access is changed from You.');
		return m;
	}

	#log1(what: string, detail: string): void {
		this.#log.push(this.#row(this.#now.slice(0, 16), this.#member(this.#me)?.fig.first ?? '', what, detail, true));
	}

	#apply(action: AdminAction, way: string): Outcome {
		const checked = `Checked with ${way}`;
		switch (action.kind) {
			case 'invite': {
				this.#invitesMade += 1;
				const made = this.#now.slice(0, 16);
				const until = addMinutes(made, 24 * 60);
				this.#invites = [
					...this.#invites.filter((i) => !i.expired),
					{ id: `inv-${String(this.#invitesMade)}`, role: action.role, made, expired: false }
				];
				this.#log1(
					`Invited a ${action.role}`,
					`A link for the ${action.role} role, until ${dayLabel(until)} ${hhmm(until)}. ${checked}, in Chrome.`
				);
				return {
					said: `The invite link is ready. It works once, until ${dayLabel(until)} ${hhmm(until)}.`,
					invite: {
						url: `dashboard.mypaisapp.com/join/k2v9Qh7RmT4x${String(this.#invitesMade)}`,
						role: action.role,
						until: `${dayLabel(until)} ${hhmm(until)}`,
						checked: `${checked} at ${hhmm(made)} · written to the audit log`
					}
				};
			}
			case 'cancel-invite': {
				const inv = this.#invites.find((i) => i.id === action.invite);
				if (!inv) this.#invalid('That invite is gone already.');
				this.#invites = this.#invites.filter((i) => i !== inv);
				this.#log1(
					'Cancelled an invite',
					`The ${inv.role} invite of ${hhmm(inv.made)}; nobody had used it. ${checked}.`
				);
				return { toast: 'Invite cancelled. The link no longer works.', said: 'Invite cancelled.' };
			}
			case 'remove': {
				const m = this.#target(action.member);
				this.#members = this.#members.filter((x) => x !== m);
				const ways = m.ways.filter((w) => w.way !== 'passkey').map((w) => WAY_TITLE[w.way]);
				const where = m.devices.every((d) => d.kind === 'browser') ? 'in every browser' : 'on every device';
				this.#log1(
					`Removed ${m.fig.first}`,
					`Their ${ways.join(' and ')} sign-in${ways.length > 1 ? 's' : ''} ended ${where}. ${checked}.`
				);
				const toast = `${m.fig.first} removed. Their sign-in has ended.`;
				return { toast, said: toast };
			}
			case 'pause': {
				const m = this.#target(action.member);
				if (m.status === 'paused') this.#invalid(`${m.fig.first} is paused already.`);
				m.status = 'paused';
				m.pausedAt = this.#now.slice(0, 16);
				m.devices = [];
				this.#log1(
					`Paused ${m.fig.first}`,
					`${checked}, in Chrome. Their sign-in is refused; ${this.#theirDevices(m)} signed out.`
				);
				return { said: `${m.fig.first} paused.` };
			}
			case 'restore': {
				const m = this.#target(action.member);
				if (m.status !== 'paused') this.#invalid(`${m.fig.first} is not paused.`);
				m.status = 'active';
				delete m.pausedAt;
				this.#log1(`Restored ${m.fig.first}`, `${checked}, in Chrome. They sign in as before.`);
				return { said: `${m.fig.first} restored.` };
			}
			case 'sign-out-everywhere': {
				const m = this.#target(action.member);
				m.devices = [];
				this.#log1(`Signed ${m.fig.first} out everywhere`, `Every device and browser signed out. ${checked}.`);
				return { said: `${m.fig.first} signed out everywhere.` };
			}
			case 'sign-out-device': {
				const m = this.#target(action.member);
				const d = m.devices.find((x) => x.id === action.device);
				if (!d) this.#invalid('That device is signed out already.');
				m.devices = m.devices.filter((x) => x !== d);
				this.#log1(`Signed out ${d.name}`, `${d.model}, last seen ${d.seen}. ${checked}.`);
				return { said: `${d.name} signed out.` };
			}
			case 'unlink': {
				const m = this.#target(action.member);
				if (!m.ways.some((w) => w.way === action.way)) this.#invalid('That way in is not linked.');
				if (m.ways.length === 1) this.#invalid(`${WAY_TITLE[action.way]} is ${m.fig.first}’s only way in.`);
				m.ways = m.ways.filter((w) => w.way !== action.way);
				this.#log1(`Unlinked ${m.fig.first}’s ${WAY_TITLE[action.way]}`, `It no longer signs them in. ${checked}.`);
				return { said: `${WAY_TITLE[action.way]} unlinked.` };
			}
			case 'replay': {
				if (this.#alerts !== 'waiting' && this.#alerts !== 'again') this.#invalid('Nothing is waiting to replay.');
				const short = this.#alerts === 'waiting' ? FAILED.short : AGAIN.short;
				this.#replay = { at: this.#now.slice(0, 16), way, by: this.#member(this.#me)?.fig.first ?? '' };
				this.#alerts = this.#alerts === 'waiting' ? 'ran' : 'again-ran';
				const toast = `${short} ran at ${hhmm(this.#now)}:30`;
				return { toast, said: toast };
			}
			case 'ceiling': {
				const spent = this.#spent();
				const v = ceilingVerdict(action.usd, this.#ceiling, { ...this.#limits(), spent });
				if (!v.ok) this.#invalid('That ceiling is out of range.');
				if (v.pastCredit > 0 && !action.pastCredit) this.#invalid('It is past the credit, and that needs your yes.');
				this.#ceiling = action.usd;
				return { said: `The prod ceiling is $${String(action.usd)} from the next model call.` };
			}
			case 'hard-limit': {
				if (!Number.isInteger(action.usd) || action.usd < this.#ceiling) {
					this.#invalid('The hard limit cannot be under the ceiling.');
				}
				this.#hard = action.usd;
				return { said: `Prod’s hard limit is $${String(action.usd)}.` };
			}
			case 'steps': {
				const next = { heads: action.heads, savers: action.savers, essentials: action.essentials };
				if (!stepsValid(next)) this.#invalid('Each step stays above the one below it, 5 points apart at least.');
				this.#steps = next;
				return { said: 'The steps are changed.' };
			}
			case 'renewal': {
				if (!Number.isInteger(action.day) || action.day < 1 || action.day > 28)
					this.#invalid('Choose a day from 1 to 28.');
				this.#renewalDay = action.day;
				return { said: `The cycle renews on the ${ordinal(action.day)}.` };
			}
			case 'guards': {
				const ok =
					action.share >= 10 &&
					action.share <= 100 &&
					action.dayTimes >= 1 &&
					action.dayTimes <= 10 &&
					action.calls >= 1 &&
					action.calls <= 30;
				if (!ok) this.#invalid('That guard is out of range.');
				this.#share = action.share;
				this.#dayTimes = action.dayTimes;
				this.#calls = action.calls;
				return { said: 'The guards are changed.' };
			}
			case 'aws-cap': {
				if (!Number.isInteger(action.gbp) || action.gbp < 5 || action.gbp >= LIMITS.backstop) {
					this.#invalid('Keep the cap under the £75 backstop.');
				}
				this.#awsCap = action.gbp;
				this.#pauseAt80 = action.pauseAt80;
				this.#pauseAt100 = action.pauseAt100;
				return { said: `The AWS cap is £${String(action.gbp)}.` };
			}
			case 'routing': {
				for (const r of action.routes) {
					const route = this.#routes.find((x) => x.id === r.id);
					if (!route) this.#invalid('That alert is not one MyPaisa sends.');
					const choices = reachChoices(route);
					if (!choices.includes(r.push) || !choices.includes(r.email)) this.#invalid('That channel cannot take it.');
				}
				this.#routes = this.#routes.map((x) => {
					const r = action.routes.find((y) => y.id === x.id);
					return r ? { ...x, push: r.push, email: r.email } : x;
				});
				this.#holdingValues = action.holdingValues;
				return { said: 'Where alerts go is changed.' };
			}
		}
	}

	#limits() {
		return { floor: LIMITS.floor, hard: this.#hard, dev: LIMITS.dev, credit: LIMITS.credit };
	}
}
