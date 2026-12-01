/** The ways to cover a gap, on stub data (MA-263; boards Web v4 · Plans in the chat, 2a a card per step, and Web v4 ·
 * Plans in the chat 2a states). Nothing here is an engine: the ways, their ranks, their effects and their audit rows are
 * the figure set's (`docs/design/figures/future-plans-v4.json`, through `future-plans.json` and `plan-figures.json`),
 * shown only while the plans stand as the set's run had them:
 * - the floor: the school fees saved as the 2a board settles them leave the surplus under the £500 floor in 50 months
 *   (`rearrange`, from run R1); three ways and two more;
 * - cash: the sister's wedding, said as the set has it, leaves cash below zero in Jun 2027 (`evening2.wedding`, from run
 *   R7 to W). Its ways name the School fees pot and the home extension, so they are shown only while the fees stand,
 *   the pot is applied and the extension is where the set has it. The set ran W after the Plans tab's changes of 21:08
 *   to 21:13 and the salary step and the HDFC closure; the preview does not ask for those.
 * Where the words of a way differ from the set's, they are the board's, and `ways.test.ts` holds every amount in them to
 * the set's. Only an admin applies or undoes a way (ARCHITECTURE §4.10); each is kept with its audit rows, and its Undo
 * keeps it in the history. */
import { timeOf } from '#lib/chat/days.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { dayLabel } from './dates.ts';
import plansSet from './future-plans.json';
import type { StubHousehold, StubRearrangement } from './household.ts';
import figures from './plan-figures.json';
import { standingPlans } from './plan-state.ts';

export type Gap = StubRearrangement['gap'];

/** A way as the cards and the Budget page read it. */
export interface WayFigures {
	id: string;
	gap: Gap;
	rank: number;
	title: string;
	changes: string[];
	why: string;
	/** The middle path in 2046 with the way applied, and before it: the plan as saved. */
	mp2046: number;
	before2046: number;
	/** It changes this month's budget. */
	touchesThisMonth: boolean;
}

/** A way that cannot rank among the three (the set's `rearrange.more`). */
export interface MoreWayFigures {
	id: string;
	title: string;
	note: string;
	confirm: boolean;
}

const curly = (t: string) => t.replace(/'/g, '’');
export const gbp = (n: number): string =>
	`${n < 0 ? '−' : ''}${formatMoney(String(Math.round(Math.abs(n))), 'GBP', { whole: true })}`;

const SET = plansSet.rearrange;
const WEDDING = plansSet.evening2.wedding;
/** November 2026 with the pot, the month the rearrangement changes (`forecast.R2.months_2026[0]`). */
const [NOVEMBER_R2] = plansSet.forecast.R2.months_2026;
if (!NOVEMBER_R2) throw new Error('The figure set has no November 2026 in run R2.');
export const NOVEMBER = NOVEMBER_R2;
export const FLOOR = plansSet.settings.floor_gbp_month;

/** The board's words for the floor's ways where they differ from the set's (Web v4 · Plans in the chat, 2a). */
const FLOOR_WORDS: Record<string, { changes?: string[]; why?: string }> = {
	pot: {
		changes: [
			'£690 a month into a School fees pot, Nov 2026 to Dec 2028 (£17,940), this month included: November’s planned surplus £2,636 → £1,946',
			'From Jan 2029 the pot tops the surplus up to £500, until Feb 2035'
		]
	},
	trim: {
		changes: [
			'Holidays £400 → £150, Eating out £180 → £100, Shopping £250 → £150 a month, Jan 2029 to Jul 2041, in today’s money',
			'Balanced (ISA) covers what the trims do not: £5,458, in 2029 to 2031'
		],
		why: 'The highest net worth of the three, for £430 a month less to spend, in today’s money, for twelve and a half years.'
	}
};

/** The board's words for the two more ways (Web v4 · Plans in the chat 2a states, the two more ways opened). */
const MORE_WORDS: Pick<MoreWayFigures, 'id' | 'note' | 'confirm'>[] = [
	{
		id: 'later',
		note: 'Covers it, but only if the start date can move; school dates usually can’t. It moves a plan’s start, so it is way 4, not one of the first three.',
		confirm: true
	},
	{
		id: 'sip',
		note: 'Covers £3,436 of £19,058; not enough on its own, so it cannot be confirmed by itself.',
		confirm: false
	}
];

const PLAN_SAVED = figures.impact.middle_path_after['2046'];

export const FLOOR_WAYS: readonly WayFigures[] = SET.options.map((o) => ({
	id: o.id,
	gap: 'floor',
	rank: o.rank,
	title: curly(o.title),
	changes: FLOOR_WORDS[o.id]?.changes ?? o.changes.map(curly),
	why: FLOOR_WORDS[o.id]?.why ?? curly(o.why),
	mp2046: o.effect.middle_path['2046'],
	before2046: PLAN_SAVED,
	touchesThisMonth: o.touches_this_month
}));

export const CASH_WAYS: readonly WayFigures[] = WEDDING.options.map((o) => ({
	id: `wedding-${o.id}`,
	gap: 'cash',
	rank: o.rank,
	title: curly(o.title),
	changes: o.changes.map(curly),
	why: curly(o.why),
	mp2046: o.middle_path['2046'],
	before2046: WEDDING.middle_path_after['2046'],
	touchesThisMonth: o.id === 'pot'
}));

export const MORE_WAYS: readonly MoreWayFigures[] = SET.more.map((m, i) => ({
	id: MORE_WORDS[i]?.id ?? `more-${String(i)}`,
	title: curly(m.title),
	note: MORE_WORDS[i]?.note ?? curly(m.note),
	confirm: MORE_WORDS[i]?.confirm ?? false
}));

/** What each gap is, in the set's figures. */
export const GAPS = {
	floor: {
		total: SET.gap_total,
		first: SET.first,
		last: SET.last,
		months: SET.months,
		/** The months under the floor once a way is applied. */
		after: SET.options[0]?.effect.below_floor_months ?? 0
	},
	cash: {
		month: WEDDING.cash_short[0] as string,
		short: Math.abs(WEDDING.cash_short[1] as number),
		back: WEDDING.cash_back_above_zero,
		/** The last month below zero. */
		last: WEDDING.negative_months.at(-1)?.[0] as string
	}
} as const;

/** The wedding as the set has it: the plan item the cash gap comes from. */
export const WEDDING_PLAN = {
	id: WEDDING.plan.id,
	what: curly(WEDDING.plan.what),
	amount: String(WEDDING.plan.amount),
	start: WEDDING.plan.start,
	category: WEDDING.plan.category,
	words: curly(WEDDING.plan.source_text),
	before: WEDDING.middle_path_before,
	after: WEDDING.middle_path_after
};

export function wayOf(id: string): WayFigures | undefined {
	return [...FLOOR_WAYS, ...CASH_WAYS].find((w) => w.id === id);
}

export function waysOf(gap: Gap): readonly WayFigures[] {
	return gap === 'floor' ? FLOOR_WAYS : CASH_WAYS;
}

/** The school fees stand as the set's run with the fees saved (R1) has them, so the floor's ways speak for them. */
export function floorRun(h: StubHousehold): boolean {
	const fees = standingPlans(h).find((p) => p.id === 'schooling');
	return fees?.status === 'active' && fees.asSet;
}

/** The plans the wedding's ways name stand as the set has them: the fees, the pot applied, the extension in Jun 2027. */
export function weddingReady(h: StubHousehold): boolean {
	const plans = standingPlans(h);
	const active = (id: string) => plans.find((p) => p.id === id && p.status === 'active');
	return (
		active('extension')?.asSet === true && active('schooling') !== undefined && h.standingWay('floor')?.id === 'pot'
	);
}

/** The wedding stands as the set has it, with the plans its ways name. */
export function cashRun(h: StubHousehold): boolean {
	const wedding = standingPlans(h).find((p) => p.id === WEDDING_PLAN.id && p.status === 'active');
	return wedding?.asSet === true && weddingReady(h);
}

/** Cash at each month's end with the wedding, Jan 2027 to Feb 2028 (`forecast.W.months_2027`, then the set's months
 * below zero into 2028), as the wedding's impact card charts it. */
export function weddingCash(): { month: string; cash: number }[] {
	const year = plansSet.forecast.W.months_2027.map((m) => ({ month: m.month, cash: m.closing_cash }));
	const into2028 = WEDDING.negative_months
		.filter(([m]) => String(m).endsWith('2028'))
		.map(([m, v]) => ({ month: String(m), cash: Number(v) }));
	return [...year, ...into2028];
}

/** Whether a gap is open now: its plans stand as the set's run had them, and no way is applied to it. */
export function isShort(h: StubHousehold, gap: Gap): boolean {
	return (gap === 'floor' ? floorRun(h) : cashRun(h)) && h.standingWay(gap) === undefined;
}

const whoAndWhen = (h: StubHousehold, at: Date) => {
	const who = h.member(h.me);
	return { who: who?.name ?? '', admin: who?.admin === true, when: `${dayLabel(h.today)} ${timeOf(at)}` };
};

/** One of the set's audit rows, as this member at this time writes it: its own who and when, without the Undo. */
function restamp(audit: string, who: string, when: string, where = 'in the chat'): string {
	const row = audit
		.replace(/ · Undo$/, '')
		.replace(
			/ · [A-Z][a-z]+ · [A-Z][a-z]{2} \d{1,2} [A-Z][a-z]{2} \d{2}:\d{2} · in the chat/,
			` · ${who} · ${when} · ${where}`
		);
	return `Audit · ${curly(row)}`;
}

/** The pot's two rows: the plan item and this month's budget (the set's conversation at 20:46). */
const POT_AUDIT = figures.conversation.find((c) => Array.isArray((c as { audit?: unknown }).audit)) as
	{ audit: string[] } | undefined;

function auditRows(way: WayFigures, who: string, when: string): string[] {
	switch (way.id) {
		case 'pot':
			return (POT_AUDIT?.audit ?? []).map((a) => restamp(a, who, when));
		case 'wedding-isa':
			return [restamp(WEDDING.applied.audit, who, when)];
		case 'wedding-pot':
			return [
				`Audit · Plan item added · ${way.title} · ${who} · ${when} · in the chat`,
				`Audit · November’s budget changed · School fees pot paused to Jun 2027; planned surplus ${gbp(NOVEMBER.surplus)} → ${gbp(NOVEMBER.surplus + NOVEMBER.to_pot)} · ${who} · ${when} · in the chat`
			];
		default:
			return [`Audit · Plan item added · ${way.title} · ${who} · ${when} · in the chat`];
	}
}

/** What an Undo's audit row says it undid. */
function undoneWhat(way: WayFigures): string {
	switch (way.id) {
		case 'pot':
			return `School fees pot, £690 a month from Nov 2026; November’s planned surplus back to ${gbp(NOVEMBER.surplus + NOVEMBER.to_pot)}`;
		case 'wedding-pot':
			return `School fees pot paused to Jun 2027; November’s planned surplus back to ${gbp(NOVEMBER.surplus)}`;
		default:
			return way.title;
	}
}

/** An admin's Confirm of a way: kept with its audit rows. Refused for a member, for a gap that is not open as the set
 * has it, and for a way of another gap. */
export function applyWay(h: StubHousehold, id: string, at: Date): StubRearrangement {
	const way = wayOf(id);
	const { who, admin, when } = whoAndWhen(h, at);
	if (!admin) throw new Error('Only an admin applies a way.');
	if (!way) throw new Error('No such way.');
	if (!isShort(h, way.gap)) throw new Error('Nothing is short as the set has it, so there is nothing to cover.');
	const applied: StubRearrangement = { id, gap: way.gap, by: h.me, at, audit: auditRows(way, who, when) };
	h.rearrange(applied);
	return applied;
}

/** An admin's Undo of a way still standing, in the chat or in place on the Budget page. */
export function undoWay(
	h: StubHousehold,
	id: string,
	at: Date,
	where: 'in the chat' | 'in place' = 'in the chat'
): StubRearrangement {
	const way = wayOf(id);
	const { who, admin, when } = whoAndWhen(h, at);
	if (!admin) throw new Error('Only an admin undoes a way.');
	if (!way) throw new Error('No such way.');
	const audit =
		id === 'wedding-isa' && where === 'in the chat'
			? restamp(WEDDING.undone.audit, who, when)
			: `Audit · Undone · ${undoneWhat(way)} · ${who} · ${when} · ${where}`;
	return h.undoRearrangement(id, { by: h.me, at, audit });
}

/** The figure set's November, as this month's budget stands: the pot in it while way 1 stands, paused while the
 * wedding's way 3 stands, out of it otherwise. */
export function novemberPot(h: StubHousehold): { amount: number; paused: boolean; way?: StubRearrangement } {
	const pot = h.standingWay('floor');
	if (pot?.id !== 'pot') return { amount: 0, paused: false };
	const paused = h.standingWay('cash');
	if (paused?.id === 'wedding-pot') return { amount: 0, paused: true, way: paused };
	return { amount: NOVEMBER.to_pot, paused: false, way: pot };
}

/** The evening up to a point, for the review links (`?evening=pot`, `?evening=wedding`): the plans the 2a boards saved,
 * each at the board's time on the household's day, and the pot applied at 20:46; with `wedding`, the salary step, the
 * HDFC closure and the wedding too, as Asha finds them at 21:20. Only an admin's session writes them; a member's
 * session is seeded as the admin's. */
export type Evening = 'pot' | 'wedding';

export function eveningOf(search: string): Evening | undefined {
	const asked = new URLSearchParams(search).get('evening');
	return asked === 'pot' || asked === 'wedding' ? asked : undefined;
}

export function seedEvening(h: StubHousehold, evening: Evening): void {
	const admin = h.members.find((m) => m.admin)?.id ?? 'arun';
	const at = (hm: string) => new Date(`${h.today}T${hm}:00`);
	const by = { by: admin, asSet: true };
	h.addPlan({
		id: 'schooling',
		effect: 'new_flow',
		what: 'School fees',
		type: 'spend',
		ccy: 'GBP',
		amount: '4000',
		start: '2029-01',
		end: '2041-07',
		growth: '4.5',
		paidFrom: 'The monthly budget',
		words: "£4,000 a month from Jan 2029 for my kid's schooling",
		at: at('20:43'),
		...by
	});
	const pot = FLOOR_WAYS[0];
	const name = h.member(admin)?.name ?? '';
	if (pot) {
		h.rearrange({
			id: pot.id,
			gap: 'floor',
			by: admin,
			at: at('20:46'),
			audit: auditRows(pot, name, `${dayLabel(h.today)} 20:46`)
		});
	}
	if (evening === 'pot') return;
	h.addPlan({
		id: 'salary_step',
		effect: 'change_flow',
		what: 'Arun’s salary',
		type: 'income',
		ccy: 'GBP',
		amount: '5500',
		start: '2028-09',
		end: '2051-01',
		growth: '4.8',
		words: 'my salary goes to £5,500 a month from Sep 2028',
		at: at('20:53'),
		...by
	});
	h.addPlan({
		id: 'hdfc_close',
		effect: 'record_event',
		what: 'Close the HDFC home loan',
		type: 'spend',
		ccy: 'INR',
		start: '2029-03',
		paidFrom: 'Fixed deposit · SBI',
		words: 'close my HDFC loan with the SBI FD when it matures',
		at: at('20:59'),
		...by
	});
	h.addPlan(weddingPlan(admin, at('21:16'), true));
}

/** The wedding as a plan item the chat keeps. */
export function weddingPlan(
	by: string,
	at: Date,
	asSet: boolean,
	amount = WEDDING_PLAN.amount,
	start = WEDDING_PLAN.start
) {
	return {
		id: WEDDING_PLAN.id,
		effect: 'new_flow' as const,
		once: { category: WEDDING_PLAN.category },
		what: WEDDING_PLAN.what,
		type: 'spend' as const,
		ccy: 'GBP' as const,
		amount,
		start,
		paidFrom: 'The monthly budget, then cash',
		words: WEDDING_PLAN.words,
		by,
		at,
		asSet
	};
}
