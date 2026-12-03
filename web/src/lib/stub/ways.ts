/** The ways to cover a gap, on stub data (MA-263; boards Web v4 · Plans in the chat, 2a a card per step, and Web v4 ·
 * Plans in the chat 2a states). Nothing here is an engine: the ways, their ranks, their effects, whether each covers the
 * whole gap, and their audit rows are household-v5's future plans' (`future-plans-v5.json`, through `PLANS`), shown
 * only while the plans stand as the set's run had them:
 * - the floor: the schooling saved as the 2a board settles it leaves the surplus under the floor (`rearrange`, from run
 *   R1); three ways and two more;
 * - cash: the sister's wedding, said as the set has it, leaves cash below zero (`evening2.wedding`, run W). Its ways
 *   name the School fees pot and the home extension, so they are shown only while the schooling stands, the pot is
 *   applied and the extension is where the set has it.
 * The words of each way are the set's. Only an admin applies or undoes a way (ARCHITECTURE §4.10); each is kept with
 * its audit rows, and its Undo keeps it in the history. */
import { timeOf } from '#lib/chat/days.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { dayLabel } from './dates.ts';
import { PLANS, type FuturePlans } from './figures-v5.ts';
import { ownerOf, type StubHousehold, type StubRearrangement } from './household.ts';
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
	/** It covers the whole gap (the set's `covers`); only then do its words say it covers it. */
	covers: boolean;
	/** What it draws to cover the gap, in pounds. */
	drawn: number;
}

/** A way that cannot rank among the three (the set's `rearrange.more`). */
export interface MoreWayFigures {
	id: string;
	title: string;
	note: string;
	confirm: boolean;
}

const curly = (t: string) => t.replace(/'/g, '’');
/** A rate a year as the plans hold it, in per cent as typed: 0.045 is "4.5"; none is no growth. */
export const pctOf = (pct: number | undefined): string =>
	pct === undefined ? '0' : String(Number((pct * 100).toFixed(2)));
export const gbp = (n: number): string =>
	`${n < 0 ? '−' : ''}${formatMoney(String(Math.round(Math.abs(n))), 'GBP', { whole: true })}`;

const SET = PLANS.rearrange;
const WEDDING = PLANS.evening2.wedding;
/** This month with the pot, the month the rearrangement changes (`forecast.R2.months_2026[0]`: December 2026 on
 * household-v5; the name is kept for the pages that read it). */
const [NOVEMBER_R2] = PLANS.forecast.R2.months_2026 ?? [];
if (!NOVEMBER_R2) throw new Error('The figure set has no first month in run R2.');
export const NOVEMBER = NOVEMBER_R2;
export const FLOOR = PLANS.settings.floor_gbp_month;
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
const SHORT = MONTH_NAMES.map((m) => m.slice(0, 3));
/** This month's name, as the budget's rows say it: "December". */
export const MONTH_NAME = MONTH_NAMES[SHORT.indexOf(NOVEMBER.month.slice(0, 3))] ?? NOVEMBER.month;
/** This month's planned surplus, as its budget has it, before way 1 and with it: the set's own words for way 1 name
 * it ("planned surplus £3,245 → £3,185"); failing those, the month of run R2 with and without the pot. */
export const PLANNED_SURPLUS: { before: number; after: number } = (() => {
	const words = SET.options[0]?.changes.join(' ') ?? '';
	const [, before, after] = /planned surplus £([\d,]+) → £([\d,]+)/.exec(words) ?? [];
	const n = (t: string | undefined) => Number((t ?? '').replace(/,/g, ''));
	return before && after
		? { before: n(before), after: n(after) }
		: { before: NOVEMBER.surplus + NOVEMBER.to_pot, after: NOVEMBER.surplus };
})();
/** The pot way 1 starts, as the set's audit rows name it. */
export const POT_NAME = 'School fees pot';

/** Which of the two more ways can be confirmed by itself: moving the start covers it; a part on its own cannot. */
const MORE_IDS: Pick<MoreWayFigures, 'id' | 'confirm'>[] = [
	{ id: 'later', confirm: true },
	{ id: 'sip', confirm: false }
];

/** A way's words, held to whether it covers the whole gap: a sentence that says it covers is kept only when it does. */
function held(words: string, covers: boolean): string {
	if (covers) return words;
	return words
		.split(/(?<=\.)\s+/)
		.filter((sentence) => !/\bcovers?\b/i.test(sentence))
		.join(' ');
}

/** The floor's three ways, as a set of future plans ranks them (`rearrange.options`). */
export function floorWays(set: FuturePlans): WayFigures[] {
	const saved = set.impact.middle_path_after['2046'] ?? 0;
	return set.rearrange.options.map((o) => ({
		id: o.id,
		gap: 'floor',
		rank: o.rank,
		title: curly(o.title),
		changes: o.changes.map((c) => held(curly(c), o.covers)),
		why: held(curly(o.why), o.covers),
		mp2046: o.effect.middle_path['2046'] ?? 0,
		before2046: saved,
		touchesThisMonth: o.touches_this_month,
		covers: o.covers,
		drawn: o.drawn
	}));
}

export const FLOOR_WAYS: readonly WayFigures[] = floorWays(PLANS);

export const CASH_WAYS: readonly WayFigures[] = WEDDING.options.map((o) => ({
	id: `wedding-${o.id}`,
	gap: 'cash',
	rank: o.rank,
	title: curly(o.title),
	changes: o.changes.map(curly),
	why: curly(o.why),
	mp2046: o.middle_path['2046'] ?? 0,
	before2046: WEDDING.middle_path_after['2046'] ?? 0,
	touchesThisMonth: o.id === 'pot',
	// The wedding's ways each bring cash back above zero: the set lists only those that do.
	covers: true,
	drawn: o.drawn
}));

export const MORE_WAYS: readonly MoreWayFigures[] = SET.more.map((m, i) => ({
	id: MORE_IDS[i]?.id ?? `more-${String(i)}`,
	title: curly(m.title),
	note: curly(m.note),
	confirm: MORE_IDS[i]?.confirm ?? false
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
		month: WEDDING.cash_short[0],
		short: Math.abs(WEDDING.cash_short[1]),
		back: WEDDING.cash_back_above_zero,
		/** The last month below zero. */
		last: WEDDING.negative_months.at(-1)?.[0] ?? WEDDING.cash_short[0]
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
	const fees = standingPlans(h).find((p) => p.id === h.plansSet.plans.schooling.id);
	return fees?.status === 'active' && fees.asSet;
}

/** The plans the wedding's ways name stand as the set has them: the fees, the pot applied, the extension in Jun 2027. */
export function weddingReady(h: StubHousehold): boolean {
	const plans = standingPlans(h);
	const active = (id: string) => plans.find((p) => p.id === id && p.status === 'active');
	return (
		active('extension')?.asSet === true &&
		active(h.plansSet.plans.schooling.id) !== undefined &&
		h.standingWay('floor')?.id === 'pot'
	);
}

/** The wedding stands as the set has it, with the plans its ways name. */
export function cashRun(h: StubHousehold): boolean {
	const wedding = standingPlans(h).find((p) => p.id === WEDDING_PLAN.id && p.status === 'active');
	return wedding?.asSet === true && weddingReady(h);
}

/** Cash at each month's end with the wedding through 2027 (`forecast.W.months_2027`), then the set's months below zero
 * into 2028, as the wedding's impact card charts it. */
export function weddingCash(): { month: string; cash: number }[] {
	const year = (PLANS.forecast.W.months_2027 ?? []).map((m) => ({ month: m.month, cash: m.closing_cash }));
	const into2028 = WEDDING.negative_months.filter(([m]) => m.endsWith('2028')).map(([m, v]) => ({ month: m, cash: v }));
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
const POT_AUDIT = PLANS.conversation.map((c) => c.audit).find((a): a is string[] => Array.isArray(a));

function auditRows(way: WayFigures, who: string, when: string): string[] {
	switch (way.id) {
		case 'pot':
			return (POT_AUDIT ?? []).map((a) => restamp(a, who, when));
		case 'wedding-isa':
			return [restamp(WEDDING.applied.audit, who, when)];
		case 'wedding-pot':
			return [
				`Audit · Plan item added · ${way.title} · ${who} · ${when} · in the chat`,
				`Audit · ${MONTH_NAME}’s budget changed · ${POT_NAME} paused to Jun 2027; planned surplus ${gbp(PLANNED_SURPLUS.after)} → ${gbp(PLANNED_SURPLUS.before)} · ${who} · ${when} · in the chat`
			];
		default:
			return [`Audit · Plan item added · ${way.title} · ${who} · ${when} · in the chat`];
	}
}

/** What an Undo's audit row says it undid. */
function undoneWhat(way: WayFigures): string {
	switch (way.id) {
		case 'pot':
			return `${POT_NAME}, ${gbp(NOVEMBER.to_pot)} a month from ${NOVEMBER.month}; ${MONTH_NAME}’s planned surplus back to ${gbp(PLANNED_SURPLUS.before)}`;
		case 'wedding-pot':
			return `${POT_NAME} paused to Jun 2027; ${MONTH_NAME}’s planned surplus back to ${gbp(PLANNED_SURPLUS.after)}`;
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
 * HDFC closure and the wedding too, as another member finds them at 21:20. Only an admin's session writes them; a member's
 * session is seeded as the admin's. */
export type Evening = 'pot' | 'wedding';

export function eveningOf(search: string): Evening | undefined {
	const asked = new URLSearchParams(search).get('evening');
	return asked === 'pot' || asked === 'wedding' ? asked : undefined;
}

export function seedEvening(h: StubHousehold, evening: Evening): void {
	const admin = ownerOf(h.members);
	const at = (hm: string) => new Date(`${h.today}T${hm}:00`);
	const by = { by: admin, asSet: true };
	const { schooling, salary_step: step, hdfc_close: close } = h.plansSet.plans;
	h.addPlan({
		id: schooling.id,
		effect: 'new_flow',
		what: curly(schooling.what),
		type: 'spend',
		ccy: schooling.ccy,
		amount: String(schooling.amount ?? 0),
		start: schooling.start,
		...(schooling.end ? { end: schooling.end } : {}),
		growth: pctOf(schooling.growth?.pct),
		paidFrom: 'The monthly budget',
		words: schooling.source_text,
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
	const retires = h.plansSet.settings.retire[step.member_id];
	h.addPlan({
		id: step.id,
		effect: 'change_flow',
		what: curly(step.what),
		type: 'income',
		ccy: step.ccy,
		amount: String(step.amount ?? 0),
		start: step.start,
		...(retires ? { end: retires } : {}),
		growth: pctOf(step.growth?.pct),
		words: step.source_text,
		at: at('20:53'),
		...by
	});
	h.addPlan({
		id: close.id,
		effect: 'record_event',
		what: curly(close.what),
		type: 'spend',
		ccy: close.ccy,
		start: close.start,
		paidFrom: 'Fixed deposit · SBI',
		words: close.source_text,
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
