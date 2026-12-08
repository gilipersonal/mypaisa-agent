/** Where the Admin center reads and changes from (MA-184, picked 1a: People, Spend and Alerts under one head; People is
 * MA-32's Members and devices). Today a stub of the design figure set stands behind it (`#lib/stub/admin.ts`; the owner,
 * 1 Dec 2026: "complete the UI implementation end to end with stub data"); the backend stories put the api behind the
 * same seam, and no page changes. Shared by both doors: types and plain query definitions only, no framework import.
 *
 * Every change is one action, confirmed by the second check (MA-76, ARCHITECTURE §4.5): the page asks for a challenge
 * made for that one action, the member signs in again with Apple, Google or a passkey, and the change is sent with that
 * sign-in. The api takes it only if the sign-in is the member's own, under five minutes old and made for this change. */
import type { Decimal } from '../formatting/money.ts';

/** An amount on the Admin center: Claude is billed in dollars, AWS's cap is set in pounds (decision-admin.md). */
export interface Amt {
	amount: Decimal;
	currency: 'USD' | 'GBP';
	/** With its cents ($9.42); whole units otherwise ($160). */
	cents?: boolean;
}

/** Words with amounts inside them, so Hide amounts can mask each amount and leave the words. */
export type Words = readonly (string | Amt)[];

export type AdminPage = 'people' | 'spend' | 'alerts';
export type HouseholdRole = 'owner' | 'admin' | 'member' | 'viewer';

/** Who is asking, and what of the Admin center they may open: the owner all three pages, an admin who is not the owner
 * Spend and Alerts (MA-32's pick: Members and devices is the owner's alone), anyone else none of it. */
export interface AdminAccess {
	me: string;
	name: string;
	role: HouseholdRole;
	pages: readonly AdminPage[];
	/** The day the figures are read on, as the head says it: "Mon 26 Oct". */
	day: string;
	/** The same day, an ISO date. */
	today: string;
	/** What waits on Alerts, in words for the page row: "1 waiting", "4 new", or nothing. */
	alertCount: string;
}

/** A way a member signs in (§4.5). */
export type WayIn = 'apple' | 'google' | 'passkey';

export interface AdminMember {
	id: string;
	initials: string;
	name: string;
	role: 'owner' | 'member' | 'viewer';
	status: 'active' | 'paused';
	/** "Joined Sun 6 Sep · Apple and Google · 2 devices". */
	line: string;
	you: boolean;
	/** Joined since the owner last opened the page. */
	fresh: boolean;
}

export interface AdminInvite {
	id: string;
	role: 'member' | 'viewer';
	state: 'waiting' | 'expired';
	/** "Made today at 10:20 · works once, until Tue 27 Oct 10:20 · not used yet". */
	line: string;
}

export interface LogRow {
	id: string;
	time: string;
	what: string;
	detail: string;
	/** Written by a change made on this page, since it opened. */
	fresh: boolean;
}

export interface LogDay {
	day: string;
	rows: readonly LogRow[];
}

export interface People {
	household: string;
	/** Only the owner so far: the first-run row (MA-32). */
	firstRun: boolean;
	members: readonly AdminMember[];
	invites: readonly AdminInvite[];
	log: readonly LogDay[];
}

export interface AdminDevice {
	id: string;
	kind: 'phone' | 'tablet' | 'browser';
	name: string;
	/** "iPhone 16 · the app · last seen today 08:12". */
	line: string;
}

export interface AdminWay {
	way: WayIn;
	title: string;
	line: string;
	linked: boolean;
}

export interface MemberDevices {
	member: string;
	first: string;
	devices: readonly AdminDevice[];
	ways: readonly AdminWay[];
}

/** One rung of the ladder: the share of the ceiling it starts at, what MyPaisa does there, and its dollar figure. */
export interface Rung {
	/** "Under 70%", "70%". */
	at: string;
	title: string;
	words: Words;
	/** The rung's figure; none for Under 70%. */
	amount?: Amt;
	now: boolean;
}

export interface KeyValue {
	key: string;
	value: Words;
	note?: Words;
	/** Set in a monospace face: a queue's name. */
	mono?: boolean;
}

export interface ClaudeSpend {
	spent: Decimal;
	ceiling: Decimal;
	/** Prod's spend limit in the Claude Console, typed by an admin. */
	hard: Decimal;
	dev: Decimal;
	credit: Decimal;
	/** The ceiling's floor. */
	floor: Decimal;
	/** Dollars to the pound, as the head says: $1.30. */
	usdGbp: Decimal;
	/** Per cent of the ceiling, rounded. */
	percent: number;
	/** Per cent of the ceiling, exactly, for the meter. */
	share: number;
	step: string;
	/** "of the $160 ceiling · about £14 of £123 at $1.30". */
	head: Words;
	/** "Normal, 11% · cycle Sat 3 Oct to Mon 2 Nov · renews Tue 3 Nov, 8 days left · today $0.13". */
	line: Words;
	renews: string;
	/** The day of the month the cycle renews on. */
	renewalDay: number;
	/** Days in this cycle, for the day guard: 3 × the daily average. */
	cycleDays: number;
	steps: { heads: number; savers: number; essentials: number };
	ladder: readonly Rung[];
	guards: readonly KeyValue[];
	/** Each member's share of the ceiling, per cent. */
	memberShare: number;
	dayTimes: number;
	calls: number;
	byMember: readonly { name: string; amount: Amt; percent: number; width: number; words: string }[];
	behind: readonly KeyValue[];
	/** Each member's spend this cycle, for the guards' preview. */
	members: readonly { name: string; spent: Decimal }[];
}

export interface AwsStep {
	percent: number;
	amount: Amt;
	words: string;
	/** Pauses something when reached; the 50% step only tells, and is always on. */
	acts: boolean;
	now: boolean;
}

export interface AwsSpend {
	spent: Decimal;
	cap: Decimal;
	forecast: Decimal;
	month: string;
	backstop: Decimal;
	percent: number;
	/** "of the £50 cap · October · forecast £3.20". */
	head: Words;
	steps: readonly AwsStep[];
	/** Whether the 80% and 100% steps pause what they name. */
	pauseAt80: boolean;
	pauseAt100: boolean;
	chip: { label: string; tone: 'add' | 'pause' };
	facts: readonly KeyValue[];
}

export interface Spend {
	claude: ClaudeSpend;
	aws: AwsSpend;
}

export type Tone = 'add' | 'pause' | 'neutral' | 'alert';

/** One alert on the Alerts page, or the outcome of a Replay that took its place. */
export interface AlertItem {
	id: string;
	icon: 'inbox' | 'done' | 'gauge' | 'server' | 'trending-up';
	tone: Tone;
	title: string;
	chip: string;
	sub: string;
	facts: readonly KeyValue[];
	/** A replay's outcome, job by job. */
	results?: readonly { ok: boolean; name: string; words: string }[];
	effect?: { words: string; info: boolean };
	sent?: string;
	/** What the admin can do from it. */
	action?: { kind: 'replay'; label: string; note: string } | { kind: 'ceiling' | 'aws-cap'; label: string };
}

export type Reach = 'Always' | 'All' | 'Off' | 'Own';

export interface Route {
	id: string;
	title: string;
	sub: string;
	app: Reach;
	push: Reach;
	email: Reach;
}

export interface Queue {
	name: string;
	queue: string;
	words: string;
	waiting: number;
}

export interface Alerts {
	/** "1 waiting · newest first". */
	head: string;
	items: readonly AlertItem[];
	/** "Nothing else in the last 7 days." */
	note?: string;
	/** Nothing has fired and nothing waits. */
	empty: boolean;
	routes: readonly Route[];
	holdingValues: boolean;
	quiet: readonly KeyValue[];
	queues: readonly Queue[];
	email: readonly KeyValue[];
}

/** A change from the Admin center, each confirmed by its own second check. */
export type AdminAction =
	| { kind: 'invite'; role: 'member' | 'viewer' }
	| { kind: 'cancel-invite'; invite: string }
	| { kind: 'remove'; member: string }
	| { kind: 'pause'; member: string }
	| { kind: 'restore'; member: string }
	| { kind: 'sign-out-everywhere'; member: string }
	| { kind: 'sign-out-device'; member: string; device: string }
	| { kind: 'unlink'; member: string; way: WayIn }
	| { kind: 'replay'; alert: string }
	| { kind: 'ceiling'; usd: number; pastCredit: boolean }
	| { kind: 'hard-limit'; usd: number }
	| { kind: 'steps'; heads: number; savers: number; essentials: number }
	| { kind: 'renewal'; day: number }
	| { kind: 'guards'; share: number; dayTimes: number; calls: number }
	| { kind: 'aws-cap'; gbp: number; pauseAt80: boolean; pauseAt100: boolean }
	| { kind: 'routing'; routes: readonly Pick<Route, 'id' | 'push' | 'email'>[]; holdingValues: boolean };

/** A one-time challenge, made for one action: the nonce the sign-in must carry. */
export interface Challenge {
	nonce: string;
	/** The action it was made for, as a key: a sign-in for another change is refused. */
	for: string;
	at: string;
}

/** A fresh sign-in, as Apple's, Google's or the browser's passkey sheet hands it back. */
export interface Assertion {
	way: WayIn;
	/** The account that signed in, as the provider names it. */
	account: string;
	nonce: string;
	/** When it was made, an ISO time. */
	at: string;
}

/** How the member can answer the check: the ways linked to them, a passkey first once they have one. */
export interface CheckWays {
	ways: readonly WayIn[];
	/** The address the check expects, masked: "ar•••@icloud.com". */
	account: string;
}

/** What a confirmed change did, for the page to say: a toast where the board draws one, and the link an invite made. */
export interface Outcome {
	toast?: string;
	/** Said to a screen reader when no toast is drawn. */
	said: string;
	invite?: { url: string; role: 'member' | 'viewer'; until: string; checked: string };
}

/** Why the api refused a change: the sign-in was another account's, too old, made for another change or already used;
 * the member may not make it; or the value is out of range. Nothing changed in any case. */
export type Refusal = 'another-account' | 'stale' | 'not-this-change' | 'used' | 'not-allowed' | 'invalid';

export class AdminRefused extends Error {
	constructor(
		readonly reason: Refusal,
		message: string,
		/** For a stale sign-in: when it was made, "10:12". */
		readonly madeAt?: string
	) {
		super(message);
		this.name = 'AdminRefused';
	}
}

/** The sign-in that answers a check stopped before the api saw it: Apple's or Google's window was closed, the browser
 * holds no passkey for MyPaisa, or the session on this browser ended while the dialog was open. Nothing changed. */
export class CheckStopped extends Error {
	constructor(
		readonly reason: 'closed' | 'no-passkey' | 'signed-out',
		readonly way: WayIn
	) {
		super(reason);
		this.name = 'CheckStopped';
	}
}

/** Signing in again, in the browser: Sign in with Apple's JS, Google Identity Services or the browser's passkey sheet,
 * carrying the challenge's nonce (§4.5). */
export interface SignInAgain {
	signIn(way: WayIn, challenge: Challenge): Promise<Assertion>;
}

export interface AdminSource {
	access(): Promise<AdminAccess>;
	people(): Promise<People>;
	devices(member: string): Promise<MemberDevices>;
	spend(): Promise<Spend>;
	alerts(): Promise<Alerts>;
	/** The ways the signed-in member can answer the second check. */
	checkWays(): Promise<CheckWays>;
	/** A challenge made for this one action. */
	challenge(action: AdminAction): Promise<Challenge>;
	/** The change, sent with the fresh sign-in that answered its challenge. Refused with an `AdminRefused`. */
	confirm(action: AdminAction, assertion: Assertion): Promise<Outcome>;
}

/** The key a challenge is bound to: the action's kind and every value it carries, so a sign-in made for one change
 * cannot confirm another. */
export function actionKey(action: AdminAction): string {
	return canonical(action);
}

function canonical(value: unknown): string {
	if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
	if (value !== null && typeof value === 'object') {
		const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : 1));
		return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`;
	}
	return JSON.stringify(value);
}

/** The Admin center's queries: everything under `all` is read again after a change. */
export const adminKeys = {
	all: ['admin'] as const,
	access: ['admin', 'access'] as const,
	people: ['admin', 'people'] as const,
	devices: (member: string) => ['admin', 'devices', member] as const,
	spend: ['admin', 'spend'] as const,
	alerts: ['admin', 'alerts'] as const,
	checkWays: ['admin', 'check-ways'] as const
};

export function accessQuery(source: AdminSource) {
	return { queryKey: adminKeys.access, queryFn: (): Promise<AdminAccess> => source.access() };
}

export function peopleQuery(source: AdminSource) {
	return { queryKey: adminKeys.people, queryFn: (): Promise<People> => source.people() };
}

export function devicesQuery(source: AdminSource, member: string) {
	return { queryKey: adminKeys.devices(member), queryFn: (): Promise<MemberDevices> => source.devices(member) };
}

export function spendQuery(source: AdminSource) {
	return { queryKey: adminKeys.spend, queryFn: (): Promise<Spend> => source.spend() };
}

export function alertsQuery(source: AdminSource) {
	return { queryKey: adminKeys.alerts, queryFn: (): Promise<Alerts> => source.alerts() };
}

export function checkWaysQuery(source: AdminSource) {
	return { queryKey: adminKeys.checkWays, queryFn: (): Promise<CheckWays> => source.checkWays() };
}

// ---------- the rules a change is checked against, the same in the dialog's preview and at the api ----------

export interface Steps {
	heads: number;
	savers: number;
	essentials: number;
}

export const STEP_NAMES = {
	normal: 'Normal',
	heads: 'A heads-up',
	savers: 'Savers',
	essentials: 'Essentials only',
	templates: 'Templates only'
} as const;

/** The rung MyPaisa is on at a share of the ceiling (ARCHITECTURE §14.1). */
export function stepAt(percent: number, steps: Steps): string {
	if (percent < steps.heads) return STEP_NAMES.normal;
	if (percent < steps.savers) return STEP_NAMES.heads;
	if (percent < steps.essentials) return STEP_NAMES.savers;
	if (percent < 100) return STEP_NAMES.essentials;
	return STEP_NAMES.templates;
}

/** The four steps at a ceiling, each rounded to the dollar: 70, 85, 95 and 100% of $140 are $98, $119, $133, $140. */
export function ladderAt(ceiling: number, steps: Steps): { percent: number; title: string; usd: number }[] {
	return [
		{ percent: steps.heads, title: STEP_NAMES.heads, usd: Math.round((ceiling * steps.heads) / 100) },
		{ percent: steps.savers, title: STEP_NAMES.savers, usd: Math.round((ceiling * steps.savers) / 100) },
		{ percent: steps.essentials, title: STEP_NAMES.essentials, usd: Math.round((ceiling * steps.essentials) / 100) },
		{ percent: 100, title: STEP_NAMES.templates, usd: ceiling }
	];
}

/** Each step stays above the one below it, five points apart at least, and under 100%. */
export function stepsValid(s: Steps): boolean {
	return s.heads >= 5 && s.savers - s.heads >= 5 && s.essentials - s.savers >= 5 && 100 - s.essentials >= 5;
}

export interface CeilingLimits {
	floor: number;
	hard: number;
	dev: number;
	credit: number;
	/** Spent this cycle, in dollars. */
	spent: number;
}

export type CeilingVerdict =
	| { ok: true; pastCredit: number; belowSpent: boolean }
	| { ok: false; why: 'below-floor' | 'above-hard' | 'unchanged' | 'not-whole' };

/** A new prod ceiling: whole dollars from the floor to prod's hard limit; past the credit (with dev's ceiling) only with
 * the admin's yes; below what is spent allowed, and said plainly (Claude stops at once). */
export function ceilingVerdict(usd: number, current: number, l: CeilingLimits): CeilingVerdict {
	if (!Number.isInteger(usd)) return { ok: false, why: 'not-whole' };
	if (usd < l.floor) return { ok: false, why: 'below-floor' };
	if (usd > l.hard) return { ok: false, why: 'above-hard' };
	if (usd === current) return { ok: false, why: 'unchanged' };
	return { ok: true, pastCredit: Math.max(0, usd + l.dev - l.credit), belowSpent: usd < l.spent };
}

/** The ways a route's channel may be set: the app always gets every alert; a member's holdings reach only them. */
export function reachChoices(route: Pick<Route, 'id'>): readonly Reach[] {
	return route.id === 'holding' ? ['Own', 'Off'] : ['All', 'Off'];
}

/** The renewal day's next date after `today`, and the date it last fell on, as ISO dates (days 1 to 28 only). */
export function renewalDates(day: number, today: string): { next: string; last: string } {
	const [y = 0, m = 1, d = 1] = today.split('-').map(Number);
	const iso = (yy: number, mm: number) => new Date(Date.UTC(yy, mm - 1, day)).toISOString().slice(0, 10);
	return d < day ? { next: iso(y, m), last: iso(y, m - 1) } : { next: iso(y, m + 1), last: iso(y, m) };
}

/** Whole days from one ISO date to another. */
export function daysBetween(from: string, to: string): number {
	return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** An ISO date moved by whole days. */
export function addDays(date: string, days: number): string {
	return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** "1st", "2nd", "3rd", "28th". */
export function ordinal(n: number): string {
	const t = n % 100;
	if (t >= 11 && t <= 13) return `${String(n)}th`;
	return `${String(n)}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
}
