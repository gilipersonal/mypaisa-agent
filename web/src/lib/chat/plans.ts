/** The scripted chat's plan items (MA-222; board Web v4 · Plans in the chat, 2a a card per step, and Web v4 · Plans in
 * the chat 2a states): an admin's sentence that makes a plan item, one card asking only what the sentence left out,
 * with chips; then the impact card with its own Confirm, Change and Cancel; Confirm keeps the plan item in the stub
 * household, and the Plans view and the Projection's plan items show it. A member who is not an admin is refused
 * politely. The words are the boards'.
 *
 * The impact card's figures are household-v5's future plans' stored runs (`future-plans-v5.json`, through `PLANS`),
 * not a new calculation (the stub has no engine):
 * - the schooling: `impact` (base → R1: the middle path in 2031, 2036 and 2046, the surplus each year, the months
 *   under the floor) and `impact.new_milestones` (what the schooling's end frees);
 * - the salary step: `later.salary_step` (and the member's take-home in Aug 2028);
 * - the HDFC closure: `later.hdfc_close` (the balance, the FD, what is left over, the EMIs not paid).
 * They are shown only while the plans stand as the board had them before that step and the answers are the board's;
 * otherwise the card says the preview holds no run for it.
 *
 * MA-263 adds the sister's wedding (`evening2.wedding`, run W, cash below zero), and where a saved plan leaves the
 * household short, its reply carries the ways to cover it (`./ways.ts`). */
import { CARD_SCHEMA_VERSION } from '#lib/cards/types.ts';
import type { PlanBars, PlanBlock, PlanBody, PlanCard, PlanChip } from '#lib/cards/plan.ts';
import type { WaysCard } from '#lib/cards/ways.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { dayLabel } from '#lib/stub/dates.ts';
import { PLANS, type ByYear } from '#lib/stub/figures-v5.ts';
import { DEFAULT_MEMBER, DEFAULT_MEMBERS, type StubHousehold, type StubPlan } from '#lib/stub/household.ts';
import { adminOf, standingPlans } from '#lib/stub/plan-state.ts';
import { GAPS, WEDDING_PLAN, pctOf, weddingCash, weddingPlan, weddingReady } from '#lib/stub/ways.ts';
import { monthLabel, parseMonth, parseRate } from '#lib/wealth/correct.ts';
import { timeOf } from './days.ts';
import type { CardAction, OpenAsk, Outgoing } from './transport.ts';

/** What the script needs from the transport it runs in. */
export interface ScriptHost {
	emit(event: string, data: Record<string, unknown>): void;
	after(key: string, fn: () => void): void;
	now(): Date;
	household(): StubHousehold | undefined;
	/** MA-263: the ways to cover what a saved plan leaves short, if it does. */
	ways?(turn: string, gap: 'floor' | 'cash'): WaysCard | undefined;
}

type Kind = 'school' | 'salary' | 'hdfc' | 'wedding';
type Slot = 'end' | 'growth' | 'paid' | 'leftover';

interface Question {
	slot: Slot;
	q: string;
	chips: PlanChip[];
	chosen?: string;
	/** What the answer reads as, once given. */
	said?: string;
}

interface Draft {
	kind: Kind;
	words: string;
	/** The agent turn that holds the questions card, and the card. */
	turn: string;
	cardId: string;
	/** The turn and card of the impact, once shown. */
	impact?: { turn: string; cardId: string };
	amount: string;
	start: string;
	/** A month, or null for no end date; undefined while still to ask. */
	end?: string | null;
	growth?: string;
	paid?: string;
	leftover?: 'cash' | 'nre';
	questions: Question[];
	/** A chip that needs words typed next: the rate, a pool's name, a number of years. */
	awaiting?: Slot;
	state: 'asking' | 'impact' | 'done';
	rounds: number;
}

const SCHOOL = /^(?:add )?£\s?([\d,]+) a month(?: from ([a-z]+\.? \d{4}))? for my kid['’]s schooling/i;
const SALARY = /^my salary goes to £\s?([\d,]+) a month from ([a-z]+\.? \d{4})/i;
const HDFC = /^close my hdfc loan with the sbi fd when it matures/i;
const WEDDING = /^£\s?([\d,]+) for my sister['’]s wedding in ([a-z]+\.? \d{4})/i;
const ADD = /^add\b.*£\s?[\d,]+.*\b(a month|a year|every|once)\b/i;
const GYM = /^add £\s?([\d,]+) a month for my (\w+) from (\w+)/i;
const INFLATION = /^make uk inflation (\d+(?:\.\d+)?)%/i;
const END = /\b(?:to|until) ([a-z]+\.? \d{4})/i;
const RATE = /(\d+(?:\.\d+)?)\s*%/;

/** The set's plans the chat makes as the boards settle them, and the questions the evening's conversation asks. */
const FIGS = PLANS;
const { schooling: SCHOOLING, salary_step: STEP, hdfc_close: CLOSE } = FIGS.plans;
const ASKS = FIGS.conversation.flatMap((t) => t.asks ?? []);
/** A chip's words from the conversation's question for a slot, or the given words where it has none. */
const chipOf = (slot: string, i: number, or: string) => ASKS.find((a) => a.slot === slot)?.chips[i] ?? or;
/** When the member whose salary steps up retires, as the set has it. */
const RETIRE = FIGS.settings.retire[STEP.member_id] ?? '';
const STEP_GROWTH = pctOf(STEP.growth?.pct);
const SCHOOL_GROWTH = pctOf(SCHOOLING.growth?.pct);
/** The schooling's end, and what it frees, as the set's impact has it. */
const ENDS = FIGS.impact.new_milestones.find((m) => m.frees !== undefined);

const SCHOOL_Q: Record<'end' | 'growth' | 'paid', Question> = {
	end: {
		slot: 'end',
		q: 'Until when?',
		chips: [
			{ id: 'jul2041', label: chipOf('until when', 0, monthLabel(SCHOOLING.end ?? '')) },
			{ id: 'ten', label: chipOf('until when', 1, 'For 10 years') },
			{ id: 'none', label: chipOf('until when', 2, 'No end date') }
		]
	},
	growth: {
		slot: 'growth',
		q: 'How do the fees grow?',
		chips: [
			{ id: 'prior', label: chipOf('how it grows', 0, `${SCHOOL_GROWTH}% a year`) },
			{ id: 'none', label: chipOf('how it grows', 1, 'No growth') },
			{ id: 'other', label: chipOf('how it grows', 2, 'Another rate') }
		]
	},
	paid: {
		slot: 'paid',
		q: 'Paid from where?',
		chips: [
			{ id: 'budget', label: chipOf('paid from where', 0, 'The monthly budget') },
			{ id: 'pool', label: chipOf('paid from where', 1, 'A pool you name') }
		]
	}
};
const SALARY_Q: Record<'growth' | 'end', Question> = {
	growth: {
		slot: 'growth',
		q: 'How does it grow after that?',
		chips: [
			{ id: 'own', label: `Your own ${STEP_GROWTH}% a year, from Apr 2029` },
			{ id: 'none', label: 'No growth' },
			{ id: 'other', label: 'Another rate' }
		]
	},
	end: {
		slot: 'end',
		q: 'Until when?',
		chips: [
			{ id: 'retire', label: `Until you retire, ${monthLabel(RETIRE)}` },
			{ id: 'years', label: 'For a number of years' }
		]
	}
};
const WEDDING_Q: Question = {
	slot: 'paid',
	q: 'Paid from where?',
	chips: [
		{ id: 'budget', label: 'The monthly budget, then cash' },
		{ id: 'pool', label: 'A pool you name' }
	]
};
const WEDDING_PAID = 'The monthly budget, then cash';
const HDFC_Q: Question = {
	slot: 'leftover',
	q: 'The FD is more than the balance then. Where does the rest go?',
	chips: [
		{ id: 'cash', label: 'Into cash' },
		{ id: 'nre', label: 'Into the NRE savings' }
	]
};

/** What a chip that needs more says next. */
const TYPE_NEXT: Record<string, string> = {
	growth: 'Type the rate, as “3.5% a year”.',
	paid: 'Name the pool it is paid from, as “the ISA”.',
	end: 'Type how many years, as “8 years”.'
};

/** The set's admin, for a chat with no household behind it. */
const SET_ADMIN = DEFAULT_MEMBERS.find((m) => m.admin)?.name ?? '';
const THINGS = ['', 'One thing', 'Two things', 'Three things'];
const WAY_COUNT = ['no', 'one', 'two', 'three', 'four', 'five'];
const NO_RUN =
	'The preview’s figure set holds no engine run for this plan as it stands, so its impact is not shown; the engine works it out when it runs (MA-219).';
const STORED = 'In this preview the figures are the figure set’s stored run, not a new calculation.';

/** A run's middle path in 2046, as the stored runs give it. */
const at2046 = (b: ByYear) => b['2046'] ?? 0;
const gbp = (n: number) => `${n < 0 ? '−' : ''}${formatMoney(String(Math.round(Math.abs(n))), 'GBP', { whole: true })}`;
const inr = (n: number) => formatMoney(String(Math.round(n)), 'INR', { whole: true });
const curly = (t: string) => t.replace(/'/g, '’');
const plain = (t: string) => t.replace(/,/g, '');

function addYears(ym: string, years: number, back = 0): string {
	const [y = 0, m = 1] = ym.split('-').map(Number);
	const total = y * 12 + (m - 1) + years * 12 - back;
	return `${String(Math.floor(total / 12))}-${String((total % 12) + 1).padStart(2, '0')}`;
}

function mp3(before: Record<string, number>, after: Record<string, number>): PlanBlock {
	return {
		kind: 'mp3',
		rows: ['2031', '2036', '2046'].map((y) => {
			const d = (after[y] ?? 0) - (before[y] ?? 0);
			return {
				y,
				v: gbp(after[y] ?? 0),
				chg: d === 0 ? 'unchanged' : `${d > 0 ? '▲' : '▼'} ${gbp(Math.abs(d))}`,
				dir: d === 0 ? 'same' : d > 0 ? 'up' : 'down'
			};
		})
	};
}

/** The surplus each year with the schooling, against today's plan, as the 2a board charts it. */
function surplusBars(): PlanBars {
	const { impact, rearrange } = FIGS;
	const after = Object.entries(impact.surplus_by_year_after);
	const before = Object.values(impact.surplus_by_year_before);
	const years = after.map(([y]) => Number(y));
	const first = years[0] ?? 0;
	const last = years.at(-1) ?? first;
	const flagged = after.map(([year]) => year in rearrange.gap_by_year);
	const at = (y: number) => (y - first) / Math.max(last - first, 1);
	const value = (year: number) => impact.surplus_by_year_after[String(year)] ?? 0;
	const end = SCHOOLING.end ? Number(SCHOOLING.end.slice(0, 4)) : last;
	const lowest = after.reduce((a, b) => (b[1] < a[1] ? b : a), after[0] ?? ['', 0]);
	const top = Math.max(...after.map(([, v]) => v), ...before);
	const max = Math.ceil((top * 1.3) / 10_000) * 10_000;
	const step = Math.round(max / 20_000) * 10_000;
	const k = (n: number) => `£${String(n / 1000)}k`;
	const short = Object.keys(rearrange.gap_by_year);
	return {
		kind: 'bars',
		aria: `Surplus each year, ${String(first)} to ${String(last)}. With the schooling it is lowest at ${gbp(lowest[1])} in ${lowest[0]}, then ${gbp(value(end))} in ${String(end)} when it ends and ${gbp(value(last))} in ${String(last)}. Today’s plan, dashed, runs from ${gbp(before[0] ?? 0)} to ${gbp(before.at(-1) ?? 0)}. ${short.join(', ')} each have a month under your £${String(FIGS.settings.floor_gbp_month)} floor.`,
		values: after.map(([, v]) => String(v)),
		before: before.map(String),
		flagged,
		max: String(max),
		min: String(-Math.ceil((Math.abs(Math.min(0, ...after.map(([, v]) => v))) * 1.5) / 5000) * 5000 || -5000),
		grid: [
			{ amount: String(step), label: k(step) },
			{ amount: String(step * 2), label: k(step * 2) }
		],
		axis: [
			{ label: String(first), at: 0 },
			{ label: String(Math.round((first + last) / 2)), at: at(Math.round((first + last) / 2)) },
			{ label: String(last), at: 1 }
		],
		legend: { bar: 'Surplus, with the schooling', line: 'Today’s plan' }
	};
}

/** Cash at each month's end with the wedding, as the S5 board charts it: the bars across 86% of the plot, the scale
 * beside them, ▼ under each month below zero. */
function cashBars(): PlanBars {
	const months = weddingCash();
	const span = 0.86;
	const slot = span / months.length;
	const at = (name: string) => {
		const i = months.findIndex((m) => m.month === name);
		return (i + 0.5) * slot;
	};
	const first = months[0];
	const paid = monthLabel(WEDDING_PLAN.start);
	const wedding = months.find((m) => m.month === paid);
	const last = months.at(-1);
	const lowest = months.reduce((a, m) => (m.cash < a.cash ? m : a), first ?? { month: '', cash: 0 });
	const below = months.filter((m) => m.cash < 0).length;
	const top = Math.ceil((Math.max(0, ...months.map((m) => m.cash)) * 1.05) / 2000) * 2000;
	const foot = -Math.ceil((Math.abs(lowest.cash) * 1.1) / 2000) * 2000;
	const line = 10_000;
	return {
		kind: 'bars',
		variant: 'cash',
		aria: `Cash at each month’s end with the wedding, ${first?.month ?? ''} to ${last?.month ?? ''}: ${gbp(first?.cash ?? 0)} in ${first?.month ?? ''}, ${gbp(wedding?.cash ?? 0)} after the wedding in ${paid}, at its lowest ${gbp(lowest.cash)} in ${lowest.month}; below zero in ${String(below)} months, and ${gbp(last?.cash ?? 0)} in ${last?.month ?? ''}.`,
		values: months.map((m) => String(m.cash)),
		before: [],
		flagged: months.map((m) => m.cash < 0),
		max: String(top),
		min: String(foot),
		span,
		grid: [
			{ amount: String(line), label: `£${String(line / 1000)}k` },
			{ amount: '0', label: '£0' },
			{ amount: String(-line), label: `−£${String(line / 1000)}k` }
		],
		axis: [
			{ label: first?.month ?? '', at: 0 },
			{ label: lowest.month.slice(0, 3), at: at(lowest.month) },
			{ label: last?.month ?? '', at: span }
		],
		legend: { bar: 'Cash at each month’s end', flag: 'Below zero' }
	};
}

export class PlanScript {
	#drafts: Draft[] = [];

	constructor(private readonly host: ScriptHost) {}

	/** A plan item in its own words, or its refusal to a member who is not an admin: false leaves the words to the rest. */
	start(message: Outgoing): boolean {
		const text = message.text.trim();
		const h = this.host.household();
		const isAdmin = h === undefined || h.member(h.me)?.admin === true;
		const planlike = [SCHOOL, SALARY, HDFC, WEDDING, ADD].some((re) => re.test(text));
		if (!isAdmin && (planlike || INFLATION.test(text))) {
			this.#refuse(message.id, text);
			return true;
		}
		return planlike && this.#start(message.id, text);
	}

	/** The plan card whose questions are open (R2-f1): the word it asked to be typed, else its card. */
	open(): OpenAsk | undefined {
		const d = this.#drafts.findLast((x) => x.state === 'asking');
		if (!d) return undefined;
		return {
			id: d.awaiting ? `${d.turn}.next.${String(d.rounds)}.${d.awaiting}` : d.cardId,
			take: (message) => this.#typed(d, message.id, message.text.trim())
		};
	}

	/** A chip of a plan card's question: "<slot>:<chip>". */
	choose(messageId: string, chipId: string): boolean {
		const draft = this.#drafts.find((d) => d.turn === messageId);
		if (!draft) return false;
		const [slot, chip] = chipId.split(':');
		const question = draft.questions.find((q) => q.slot === slot);
		if (draft.state !== 'asking' || !question || !chip) return true;
		this.#pick(draft, question, chip);
		this.#progress(draft);
		return true;
	}

	tap(cardId: string, action: CardAction): boolean {
		const draft = this.#drafts.find((d) => d.impact?.cardId === cardId);
		if (!draft) return false;
		if (draft.state !== 'impact') return true;
		if (action === 'confirm') this.#save(draft);
		else if (action === 'cancel') this.#close(draft, 'Cancelled · nothing was saved');
		else this.#change(draft);
		return true;
	}

	#card(id: string, body: PlanBody, fallback: string): PlanCard {
		return { type: 'plan', version: CARD_SCHEMA_VERSION, id, fallback, body };
	}

	#when(): string {
		const h = this.host.household();
		return `${h ? dayLabel(h.today) : 'Today'} ${timeOf(this.host.now())}`;
	}

	#who(): string {
		const h = this.host.household();
		return h?.member(h.me)?.name ?? SET_ADMIN;
	}

	#start(id: string, text: string): boolean {
		const school = SCHOOL.exec(text);
		const salary = SALARY.exec(text);
		const wedding = WEDDING.exec(text);
		let draft: Draft | undefined;
		const base = { words: text, turn: id, cardId: `${id}.plan`, state: 'asking' as const, rounds: 0 };
		if (school?.[1]) {
			// The set's sentence leaves the month out: the schooling starts when the set has it.
			const start = school[2] ? parseMonth(school[2]) : SCHOOLING.start;
			if (!start) return false;
			const end = /no end date/i.test(text) ? null : parseMonth(END.exec(text)?.[1] ?? '');
			const rate = RATE.exec(text)?.[1];
			const paid = /from the monthly budget/i.test(text) ? 'The monthly budget' : undefined;
			draft = {
				...base,
				kind: 'school',
				amount: plain(school[1]),
				start,
				...(end !== undefined ? { end } : {}),
				...(rate ? { growth: parseRate(rate) ?? rate } : {}),
				...(paid ? { paid } : {}),
				questions: [
					...(end === undefined ? [{ ...SCHOOL_Q.end }] : []),
					...(rate ? [] : [{ ...SCHOOL_Q.growth }]),
					...(paid ? [] : [{ ...SCHOOL_Q.paid }])
				]
			};
		} else if (salary?.[1] && salary[2]) {
			const start = parseMonth(salary[2]);
			if (!start) return false;
			const rate = RATE.exec(text)?.[1];
			const end = /retire/i.test(text) ? RETIRE : parseMonth(END.exec(text)?.[1] ?? '');
			draft = {
				...base,
				kind: 'salary',
				amount: plain(salary[1]),
				start,
				...(end ? { end } : {}),
				...(rate ? { growth: parseRate(rate) ?? rate } : {}),
				questions: [...(rate ? [] : [{ ...SALARY_Q.growth }]), ...(end ? [] : [{ ...SALARY_Q.end }])]
			};
		} else if (wedding?.[1] && wedding[2]) {
			const start = parseMonth(wedding[2]);
			if (!start) return false;
			draft = { ...base, kind: 'wedding', amount: plain(wedding[1]), start, questions: [{ ...WEDDING_Q }] };
		} else {
			draft = { ...base, kind: 'hdfc', amount: '', start: CLOSE.start, questions: [{ ...HDFC_Q }] };
		}
		this.#drafts.push(draft);
		if (draft.questions.length === 0) {
			this.#impact(draft);
			return true;
		}
		const ask = this.#intro(draft);
		this.host.emit('message', { id, role: 'agent', text: ask, cards: [this.#questions(draft)] });
		return true;
	}

	#intro(d: Draft): string {
		const things = `${THINGS[d.questions.length] ?? 'A few things'} first.`;
		if (d.kind === 'school') return `I’ll set that up as a plan item. ${things}`;
		if (d.kind === 'salary') return `I’ll change your salary from ${monthLabel(d.start)}. ${things}`;
		if (d.kind === 'wedding') return `I’ll add that as a plan item. ${things}`;
		return `That’s 10 Mar 2029. ${things}`;
	}

	#head(d: Draft): { over: string; title: string; sub: string } {
		const amount = gbp(Number(d.amount));
		if (d.kind === 'school') {
			return {
				over: 'New plan item',
				title: curly(SCHOOLING.what),
				sub: `${amount} a month from ${monthLabel(d.start)}, for ${SCHOOLING.for_note ?? 'the household'}`
			};
		}
		if (d.kind === 'wedding') {
			return { over: 'New plan item', title: WEDDING_PLAN.what, sub: `${amount}, once, in ${monthLabel(d.start)}` };
		}
		if (d.kind === 'salary') {
			const step = FIGS.later.salary_step;
			const asSet = d.amount === String(step.set_to) && d.start === STEP.start;
			const then = gbp(step.take_home_aug_2028);
			return {
				over: 'Change to a flow',
				title: curly(STEP.what),
				sub: asSet
					? `Set to ${amount} a month from ${monthLabel(d.start)}; it would be ${then} by then. Take-home, as every amount is.`
					: `Set to ${amount} a month from ${monthLabel(d.start)}. Take-home, as every amount is.`
			};
		}
		return {
			over: 'Event on a record',
			title: 'Close the HDFC home loan',
			sub: 'With the SBI FD when it matures, 10 Mar 2029; paid from: Fixed deposit · SBI, at maturity'
		};
	}

	#questions(d: Draft): PlanCard {
		const head = this.#head(d);
		const answered = d.questions.every((q) => q.said !== undefined);
		const blocks: PlanBlock[] = answered
			? d.questions.map((q) => ({ kind: 'kv', k: q.q, v: q.said ?? '' }))
			: d.questions.map((q) => ({
					kind: 'q',
					id: q.slot,
					q: q.q,
					chips: q.chips,
					...(q.chosen ? { chosen: q.chosen } : {})
				}));
		return this.#card(
			d.cardId,
			{
				...head,
				over: answered ? 'Answered' : head.over,
				blocks: [
					...blocks,
					{
						kind: 'foot',
						t: answered
							? 'From the chips you tapped; change any before you confirm.'
							: 'Tap an answer, or type it. Nothing is saved yet.'
					}
				]
			},
			`${head.title}: ${d.questions.map((q) => q.q).join(' ')}`
		);
	}

	/** A chip tapped: its answer, or a word to type next. */
	#pick(d: Draft, q: Question, chip: string): void {
		q.chosen = chip;
		delete d.awaiting;
		const label = q.chips.find((c) => c.id === chip)?.label ?? chip;
		const set = (said: string) => {
			q.said = said;
		};
		if (chip === 'other' || chip === 'pool' || (q.slot === 'end' && chip === 'years')) {
			delete q.said;
			d.awaiting = q.slot;
			return;
		}
		if (q.slot === 'end') {
			d.end =
				chip === 'none'
					? null
					: chip === 'ten'
						? addYears(d.start, 10, 1)
						: chip === 'retire'
							? RETIRE
							: (SCHOOLING.end ?? null);
		} else if (q.slot === 'growth') {
			d.growth = chip === 'none' ? '0' : chip === 'own' ? STEP_GROWTH : SCHOOL_GROWTH;
		} else if (q.slot === 'paid') {
			d.paid = d.kind === 'wedding' ? WEDDING_PAID : 'The monthly budget';
		} else {
			d.leftover = chip === 'nre' ? 'nre' : 'cash';
		}
		set(label);
	}

	/** Words typed while a question is open answer it, if they can. */
	#typed(d: Draft, id: string, text: string): boolean {
		const q = d.questions.find((x) => x.slot === d.awaiting) ?? d.questions.find((x) => x.said === undefined);
		if (!q) return false;
		const said = this.#read(d, q.slot, text);
		if (said === undefined) {
			if (!d.awaiting) return false;
			this.host.emit('message', { id, role: 'agent', text: TYPE_NEXT[q.slot] ?? '' });
			return true;
		}
		q.said = said;
		delete d.awaiting;
		this.#progress(d, id);
		return true;
	}

	#read(d: Draft, slot: Slot, text: string): string | undefined {
		const t = text.trim();
		if (slot === 'growth') {
			if (/no growth/i.test(t)) {
				d.growth = '0';
				return 'No growth';
			}
			const rate = parseRate(RATE.exec(t)?.[1] ?? '');
			if (rate === undefined) return undefined;
			d.growth = rate;
			return `${rate}% a year`;
		}
		if (slot === 'end') {
			const years = /^(\d{1,2}) years?$/i.exec(t)?.[1];
			if (years) {
				d.end = addYears(d.start, Number(years), 1);
				return `For ${years} years`;
			}
			if (/no end/i.test(t)) {
				d.end = null;
				return 'No end date';
			}
			const month = parseMonth(t);
			if (!month || month <= d.start) return undefined;
			d.end = month;
			return monthLabel(month);
		}
		if (slot === 'leftover') {
			if (/cash/i.test(t)) d.leftover = 'cash';
			else if (/nre/i.test(t)) d.leftover = 'nre';
			else return undefined;
			return d.leftover === 'cash' ? 'Into cash' : 'Into the NRE savings';
		}
		if (d.awaiting !== 'paid' && !/monthly budget/i.test(t)) return undefined;
		const budget = d.kind === 'wedding' ? WEDDING_PAID : 'The monthly budget';
		d.paid = /monthly budget/i.test(t) ? budget : curly(t.charAt(0).toUpperCase() + t.slice(1));
		return d.paid;
	}

	/** After an answer: the card shows it; the word to type next; or, all answered, the impact. */
	#progress(d: Draft, typedId?: string): void {
		this.host.emit('card', { card: this.#questions(d) });
		if (d.awaiting) {
			const key = `${d.turn}.next.${String(d.rounds)}.${d.awaiting}`;
			this.host.emit('message', { id: key, role: 'agent', text: TYPE_NEXT[d.awaiting] ?? '' });
			return;
		}
		if (d.questions.every((q) => q.said !== undefined)) this.#impact(d, typedId);
	}

	/** Whether the plans stand as the board had them before this step, so the set's stored impact speaks for it. */
	#asBoard(d: Draft): boolean {
		const h = this.host.household();
		// MA-263: the wedding's run (W) is the set's from the evening's plans its ways name (`#lib/stub/ways.ts`).
		if (d.kind === 'wedding') return h !== undefined && weddingReady(h) && this.#draftAsSet(d);
		const plans = h ? standingPlans(h) : [];
		const base = plans.filter((p) => p.fromSet).every((p) => p.asSet && p.status === 'active');
		const added = plans
			.filter((p) => !p.fromSet && p.status !== 'ended')
			.map((p) => (p.asSet && p.status === 'active' ? p.id : 'other'));
		const before = { school: [], salary: [SCHOOLING.id], hdfc: [SCHOOLING.id, STEP.id], wedding: [] }[d.kind];
		return base && added.sort().join() === [...before].sort().join() && this.#draftAsSet(d);
	}

	#draftAsSet(d: Draft): boolean {
		if (d.kind === 'school') {
			return (
				d.amount === String(SCHOOLING.amount) &&
				d.start === SCHOOLING.start &&
				d.end === SCHOOLING.end &&
				d.growth === SCHOOL_GROWTH &&
				d.paid === 'The monthly budget'
			);
		}
		if (d.kind === 'salary') {
			return d.amount === String(STEP.amount) && d.start === STEP.start && d.growth === STEP_GROWTH && d.end === RETIRE;
		}
		if (d.kind === 'wedding') {
			return d.amount === WEDDING_PLAN.amount && d.start === WEDDING_PLAN.start && d.paid === WEDDING_PAID;
		}
		return d.leftover === 'cash';
	}

	#span(d: Draft): string {
		const to = d.end ? ` to ${monthLabel(d.end)}` : ', no end date';
		const grows = d.growth && d.growth !== '0' ? `rising ${d.growth}% a year` : 'no growth';
		return `${gbp(Number(d.amount))} a month, ${monthLabel(d.start)}${to}, ${grows}`;
	}

	#impactBody(d: Draft): PlanBody {
		const asBoard = this.#asBoard(d);
		const acts: PlanBody['acts'] = ['confirm', 'edit', 'cancel'];
		const later = FIGS.later;
		if (d.kind === 'school') {
			const blocks: PlanBlock[] = asBoard
				? [
						{ kind: 'sec', t: 'Middle path', r: 'with the fees' },
						mp3(FIGS.impact.middle_path_before, FIGS.impact.middle_path_after),
						{
							kind: 'foot',
							t: `Was ${Object.values(FIGS.impact.middle_path_before).map(gbp).join(' · ')}`
						},
						surplusBars(),
						{
							kind: 'flag',
							t: `▼ Under your £${String(FIGS.settings.floor_gbp_month)} floor in ${String(FIGS.impact.below_floor_months)} months, ${FIGS.rearrange.first} to ${FIGS.rearrange.last}`
						},
						{
							kind: 'foot',
							t: `${FIGS.impact.cash_negative ? `Cash goes below zero in ${FIGS.impact.cash_negative}.` : 'Cash stays above zero.'} ${ENDS ? `It ends in ${monthLabel(ENDS.when)}, freeing ${ENDS.frees ?? ''}.` : ''}`.trim()
						}
					]
				: [{ kind: 'foot', t: NO_RUN }];
			return {
				over: 'Not saved yet',
				title: curly(SCHOOLING.what),
				sub: this.#span(d),
				blocks,
				acts,
				tech: {
					label: 'Details and technical',
					open: false,
					lines: [
						`propose_plan_item → ${curly(SCHOOLING.what)} · new_flow · spend · monthly`,
						`start ${monthLabel(d.start)} · end ${d.end ? monthLabel(d.end) : 'none'} · ${gbp(Number(d.amount))} · growth: ${d.growth === SCHOOL_GROWTH ? `prior, ${SCHOOLING.growth?.key ?? ''} ${SCHOOL_GROWTH}%` : `${d.growth ?? '0'}%`}`,
						`Every figure is the engine’s. Your words: “${curly(d.words)}”.`,
						...(asBoard ? [STORED] : [])
					]
				}
			};
		}
		if (d.kind === 'wedding') return this.#weddingImpact(d, asBoard);
		if (d.kind === 'salary') {
			const step = later.salary_step;
			const end = d.end ? `until ${monthLabel(d.end)}` : 'with no end';
			const grows = d.growth && d.growth !== '0' ? `then your own ${d.growth}% each April` : 'then no growth';
			return {
				over: 'Not saved yet',
				title: `${curly(STEP.what)}, ${gbp(Number(d.amount))} a month from ${monthLabel(d.start)}`,
				sub: asBoard
					? `+${gbp(step.set_to - step.take_home_aug_2028)} a month on Aug 2028’s ${gbp(step.take_home_aug_2028)}, ${grows}, ${end}`
					: `${grows.charAt(0).toUpperCase()}${grows.slice(1)}, ${end}`,
				blocks: asBoard
					? [
							{ kind: 'sec', t: 'Middle path', r: 'with the step' },
							mp3(step.middle_path_before, step.middle_path_after),
							{ kind: 'foot', t: `Was ${Object.values(step.middle_path_before).map(gbp).join(' · ')}` }
						]
					: [{ kind: 'foot', t: NO_RUN }],
				acts,
				tech: { label: 'Details and technical', open: false, lines: this.#salaryTech(d, asBoard) }
			};
		}
		const close = later.hdfc_close;
		const into = d.leftover === 'nre' ? 'into the NRE savings' : 'into cash';
		return {
			over: 'Not saved yet',
			title: 'Close the HDFC home loan in Mar 2029',
			sub: `The SBI FD’s ${inr(close.fd_inr)} clears the ${inr(close.balance_mar_2029_inr)} left then`,
			blocks: [
				{ kind: 'kv', k: `Left over, ${into}`, v: inr(close.left_over_inr) },
				{ kind: 'kv', k: 'The EMI stops after', v: monthLabel(d.start) },
				{ kind: 'kv', k: 'EMIs not paid', v: `${String(close.emis_saved)} × ${inr(close.frees_inr_a_month)}` },
				...(asBoard
					? ([
							{ kind: 'sec', t: 'Middle path', r: 'with the closure' },
							mp3(close.middle_path_before, close.middle_path_after)
						] as PlanBlock[])
					: [{ kind: 'foot', t: NO_RUN } as PlanBlock])
			],
			acts,
			tech: { label: 'Details and technical', open: false, lines: this.#hdfcTech(d, asBoard) }
		};
	}

	/** The wedding's impact (board S5 21:15): the middle path, then cash at each month's end, flagged below zero. */
	#weddingImpact(d: Draft, asBoard: boolean): PlanBody {
		const amount = gbp(Number(d.amount));
		const paid = (d.paid ?? WEDDING_PAID).toLowerCase();
		return {
			over: 'Not saved yet',
			title: `${WEDDING_PLAN.what}, ${amount} in ${monthLabel(d.start)}`,
			sub: `Once, from ${paid}`,
			blocks: asBoard
				? [
						{ kind: 'sec', t: 'Middle path', r: 'with the wedding' },
						mp3(WEDDING_PLAN.before, WEDDING_PLAN.after),
						{ kind: 'sec', t: 'Cash', r: 'each month’s end' },
						cashBars(),
						{
							kind: 'flag',
							t: `▼ Cash goes ${gbp(GAPS.cash.short)} below zero by ${GAPS.cash.last}, from ${GAPS.cash.month}; back above zero in ${GAPS.cash.back}`
						}
					]
				: [{ kind: 'foot', t: NO_RUN }],
			acts: ['confirm', 'edit', 'cancel'],
			tech: {
				label: 'Details and technical',
				open: false,
				lines: [
					`propose_plan_item → ${WEDDING_PLAN.what} · new_flow · spend · once`,
					`${monthLabel(d.start)} · ${amount} · paid from: ${paid}`,
					`Every figure is the engine’s. Your words: “${curly(d.words)}”.`,
					...(asBoard
						? [
								`Projection run R7 → W · 2046 middle path ${gbp(at2046(WEDDING_PLAN.before))} → ${gbp(at2046(WEDDING_PLAN.after))}`,
								STORED
							]
						: [])
				]
			}
		};
	}

	#salaryTech(d: Draft, asBoard: boolean): string[] {
		const step = FIGS.later.salary_step;
		const gain = at2046(step.middle_path_after) - at2046(step.middle_path_before);
		return [
			`propose_plan_item → ${curly(STEP.what)} · change_flow · income`,
			`target: commitment ${STEP.target_ref?.commitment ?? ''} · set to ${gbp(Number(d.amount))} a month · from ${monthLabel(d.start)}`,
			`growth: member, ${d.growth ?? '0'}% a year from Apr 2029 · ${d.end ? `until ${monthLabel(d.end)}` : 'no end'}`,
			'version: none → 1',
			`source_text: “${curly(d.words)}”`,
			...(asBoard
				? [
						`Projection run R2 → R3 · 2046 middle path ${gbp(at2046(step.middle_path_before))} → ${gbp(at2046(step.middle_path_after))} (+${gbp(gain)})`,
						'Every figure is the engine’s.',
						STORED
					]
				: [])
		];
	}

	#hdfcTech(d: Draft, asBoard: boolean): string[] {
		const close = FIGS.later.hdfc_close;
		return [
			'propose_plan_item → Close the HDFC home loan · record_event',
			'target: record Home loan · HDFC (Pune flat) · prepay the balance',
			`funded_from: Fixed deposit · SBI, at maturity (${inr(close.fd_inr)})`,
			`Mar 2029: ${inr(close.balance_mar_2029_inr)} cleared · ${inr(close.left_over_inr)} ${d.leftover === 'nre' ? 'into the NRE savings' : 'into cash'} · the ${inr(close.frees_inr_a_month)} EMI stops`,
			'version: none → 1',
			`source_text: “${curly(d.words)}”`,
			...(asBoard
				? [
						`Projection run R3 → R4 · 2046 middle path ${gbp(at2046(close.middle_path_after))}, unchanged`,
						'Every figure is the engine’s.',
						STORED
					]
				: [])
		];
	}

	#impact(d: Draft, after?: string): void {
		d.state = 'impact';
		const turn = `${d.turn}.impact.${String(d.rounds)}`;
		d.impact = { turn, cardId: `${turn}.card` };
		const body = this.#impactBody(d);
		const card = this.#card(d.impact.cardId, body, `${body.title}: not saved yet. Confirm?`);
		this.host.after(after ?? turn, () => {
			this.host.emit('message', { id: turn, role: 'agent', text: '', cards: [card] });
		});
	}

	#close(d: Draft, why: string): void {
		const body = this.#impactBody(d);
		d.state = 'done';
		if (!d.impact) return;
		const closed: PlanBody = {
			over: 'Not saved',
			title: body.title,
			...(body.sub ? { sub: body.sub } : {}),
			blocks: [{ kind: 'foot', t: why }]
		};
		this.host.emit('card', { card: this.#card(d.impact.cardId, closed, `${body.title}: not saved.`) });
	}

	/** Change asks the questions again; nothing is saved. */
	#change(d: Draft): void {
		this.#close(d, 'Changing it · nothing was saved');
		const kindQs: Question[] =
			d.kind === 'school'
				? [SCHOOL_Q.end, SCHOOL_Q.growth, SCHOOL_Q.paid]
				: d.kind === 'salary'
					? [SALARY_Q.growth, SALARY_Q.end]
					: d.kind === 'wedding'
						? [WEDDING_Q]
						: [HDFC_Q];
		d.rounds += 1;
		d.state = 'asking';
		d.turn = `${d.turn.split('.again')[0] ?? d.turn}.again${String(d.rounds)}`;
		d.cardId = `${d.turn}.plan`;
		d.questions = kindQs.map((q) => ({ ...q }));
		delete d.impact;
		this.host.after(d.turn, () => {
			this.host.emit('message', {
				id: d.turn,
				role: 'agent',
				text: 'Tap a new answer for each.',
				cards: [this.#questions(d)]
			});
		});
	}

	#plan(d: Draft): StubPlan {
		const asSet = this.#draftAsSet(d);
		const common = { words: d.words, by: this.host.household()?.me ?? DEFAULT_MEMBER, at: this.host.now(), asSet };
		if (d.kind === 'wedding') {
			return {
				...weddingPlan(common.by, common.at, asSet, d.amount, d.start),
				words: d.words,
				paidFrom: d.paid ?? WEDDING_PAID
			};
		}
		if (d.kind === 'school') {
			return {
				id: SCHOOLING.id,
				effect: 'new_flow',
				what: curly(SCHOOLING.what),
				type: 'spend',
				ccy: 'GBP',
				amount: d.amount,
				start: d.start,
				...(d.end ? { end: d.end } : {}),
				growth: d.growth ?? '0',
				paidFrom: d.paid ?? 'The monthly budget',
				...common
			};
		}
		if (d.kind === 'salary') {
			return {
				id: STEP.id,
				effect: 'change_flow',
				what: curly(STEP.what),
				type: 'income',
				ccy: 'GBP',
				amount: d.amount,
				start: d.start,
				...(d.end ? { end: d.end } : {}),
				growth: d.growth ?? '0',
				...common
			};
		}
		return {
			id: CLOSE.id,
			effect: 'record_event',
			what: 'Close the HDFC home loan',
			type: 'spend',
			ccy: 'INR',
			start: d.start,
			paidFrom: 'Fixed deposit · SBI',
			// MA-309: the loan it pays (§4.1 target_ref), by the household's own record of that name
			...this.#target(CLOSE.target_ref?.record),
			...common
		};
	}

	/** The record a plan item acts on, by its name in the figure set, as the household holds it. */
	#target(name: string | undefined): { target?: string } {
		const id = this.host.household()?.debts.find((r) => r.name === name)?.id;
		return id ? { target: id } : {};
	}

	/** Confirm: the plan item is kept with its audit row, the card collapses in place, and every page reads again. */
	#save(d: Draft): void {
		if (!d.impact) return;
		const asBoard = this.#asBoard(d);
		const impact = this.#impactBody(d);
		const plan = this.#plan(d);
		const who = this.#who();
		const when = this.#when();
		d.state = 'done';
		const later = FIGS.later;
		let body: PlanBody;
		let reply: string;
		/** MA-263: the gap a saved plan leaves, whose ways its reply carries. */
		let short: 'floor' | 'cash' | undefined;
		if (d.kind === 'school') {
			const change = at2046(FIGS.impact.change);
			body = {
				over: 'Added to the plan',
				done: true,
				title: curly(SCHOOLING.what),
				sub: `${gbp(Number(d.amount))} a month, ${monthLabel(d.start)}${d.end ? ` to ${monthLabel(d.end)}` : ', no end date'}, ${d.growth && d.growth !== '0' ? `${d.growth}% a year` : 'no growth'}${asBoard ? ` · 2046 middle path ▼ ${gbp(Math.abs(change))}` : ''}`,
				blocks: [],
				audit: `Audit · Plan item added · ${who} · ${when} · in the chat`
			};
			reply = asBoard
				? `Saved, with its audit row. It leaves you ${gbp(FIGS.rearrange.gap_total)} short over ${String(FIGS.rearrange.months)} months`
				: 'Saved, with its audit row.';
			if (asBoard) short = 'floor';
		} else if (d.kind === 'wedding') {
			const drop = at2046(WEDDING_PLAN.before) - at2046(WEDDING_PLAN.after);
			const title = `${WEDDING_PLAN.what}, ${gbp(Number(d.amount))} in ${monthLabel(d.start)}`;
			body = {
				over: 'Added to the plan',
				done: true,
				title,
				...(asBoard
					? { sub: `2046 middle path ▼ ${gbp(drop)} · cash below zero ${GAPS.cash.month} to ${GAPS.cash.last}` }
					: {}),
				blocks: [{ kind: 'aud', t: `Audit · Plan item added · ${title} · ${who} · ${when} · in the chat` }]
			};
			reply = asBoard
				? `Saved, with its audit row. It leaves cash ${gbp(GAPS.cash.short)} short by ${GAPS.cash.last}`
				: 'Saved, with its audit row.';
			if (asBoard) short = 'cash';
		} else if (d.kind === 'salary') {
			const gain = at2046(later.salary_step.middle_path_after) - at2046(later.salary_step.middle_path_before);
			const until = d.end === RETIRE ? 'until you retire' : d.end ? `until ${monthLabel(d.end)}` : 'with no end';
			body = {
				over: 'Added to the plan',
				done: true,
				title: impact.title,
				sub: `Then ${d.growth && d.growth !== '0' ? `${d.growth}% each April` : 'no growth'}, ${until}${asBoard ? ` · 2046 middle path ▲ ${gbp(gain)}` : ''}`,
				blocks: [
					{
						kind: 'aud',
						t: `Audit · Plan item added · ${curly(STEP.what)}: set to ${gbp(Number(d.amount))} a month from ${monthLabel(d.start)} · ${who} · ${when} · in the chat`
					}
				],
				tech: { label: 'Technical', open: true, lines: this.#salaryTech(d, asBoard) }
			};
			reply = 'Saved, with its audit row. The Projection has run again with it.';
		} else {
			const close = later.hdfc_close;
			body = {
				over: 'Added to the plan',
				done: true,
				title: impact.title,
				sub: `With the SBI FD; frees ${inr(close.frees_inr_a_month)} a month, ${String(close.emis_saved)} EMIs early`,
				blocks: [
					{
						kind: 'aud',
						t: `Audit · Plan item added · Close the HDFC home loan with the SBI FD, Mar 2029 · ${who} · ${when} · in the chat`
					}
				],
				tech: { label: 'Technical', open: true, lines: this.#hdfcTech(d, asBoard) }
			};
			reply = 'Saved. The loan closes in Mar 2029 and its EMI stops; the Projection has run again.';
		}
		this.host.emit('card', { card: this.#card(d.impact.cardId, body, `${body.title}: added to the plan.`) });
		// As the api does after a write (ARCHITECTURE §19.5): the plan item is kept, then every open door is told.
		this.host.household()?.addPlan(plan);
		this.host.emit('records.changed', { record_id: plan.id, reason: 'plan_item' });
		const done = `${d.impact.cardId}.done`;
		this.host.after(done, () => {
			// The plan is kept by now, so the ways see it (MA-263); with none, the reply ends where it is.
			const ways = short ? this.host.ways?.(done, short) : undefined;
			const found = ways?.body.ways.length ?? 0;
			const text = short
				? `${reply}${ways ? `; code found ${WAY_COUNT[found] ?? String(found)} ways to cover it.` : '.'}`
				: reply;
			this.host.emit('message', { id: done, role: 'agent', text, ...(ways ? { cards: [ways] } : {}) });
		});
	}

	/** A member who is not an admin: nothing saved, said plainly, as the 2a states board's other member asks. */
	#refuse(id: string, text: string): void {
		const h = this.host.household();
		const admin = h ? adminOf(h) : SET_ADMIN;
		const inflation = INFLATION.exec(text);
		let body: PlanBody;
		if (inflation?.[1]) {
			const uk = pctOf((h?.plansSet ?? FIGS).settings.inflation_keys.UK);
			body = {
				over: 'Not saved',
				title: `The saved assumptions are ${admin}’s`,
				sub: `UK inflation is ${uk}% a year, the prior ${admin} keeps`,
				blocks: [
					{ kind: 'lock', t: `Only ${admin} can change a saved assumption. Nothing is saved.` },
					{ kind: 'foot', t: `I can run a what-if at ${inflation[1]}% for you; nothing in the plan moves.` }
				]
			};
		} else {
			const gym = GYM.exec(text);
			body = {
				over: 'Not saved',
				title: `Plans are ${admin}’s`,
				sub: gym
					? `£${gym[1] ?? ''} a month for your ${gym[2] ?? ''} from ${gym[3] ?? ''}, your words`
					: `“${curly(text)}”, your words`,
				blocks: [
					{ kind: 'lock', t: `Plan items are an admin’s to add; ${admin} is one. Nothing is saved.` },
					{ kind: 'foot', t: 'I can show it as a what-if instead: the engine runs it, and nothing in the plan moves.' }
				]
			};
		}
		const card = this.#card(`${id}.refused`, body, `${body.title}. Nothing is saved.`);
		this.host.after(`${id}.refused`, () => {
			this.host.emit('message', { id, role: 'agent', text: '', cards: [card] });
		});
	}
}
