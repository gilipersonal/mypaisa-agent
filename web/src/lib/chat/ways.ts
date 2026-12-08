/** The scripted chat's ways to cover a gap (MA-263; boards Web v4 · Plans in the chat, 2a a card per step, and Web v4 ·
 * Plans in the chat 2a states): once a plan is saved that leaves the household short, the ways card, best fit first,
 * each with its own Confirm; Two more ways folded under it, and opened when asked "What are the other two?"; a way
 * confirmed, collapsed into its applied card with its audit rows and Undo, this month's budget included; an Undo, with
 * its own audit row and the ways a tap away again; and a member who is not an admin asking, shown the same ways with a
 * lock and nothing saved. The words are the boards'; every figure is household-v5's future plans' (`#lib/stub/ways.ts`),
 * and a way is said to cover the gap only where the set says it does (`covers`). */
import { CARD_SCHEMA_VERSION } from '#lib/cards/types.ts';
import type { PlanBlock, PlanBody, PlanCard } from '#lib/cards/plan.ts';
import type { Way, WaysBody, WaysCard } from '#lib/cards/ways.ts';
import { DEFAULT_MEMBERS, type StubHousehold, type StubRearrangement } from '#lib/stub/household.ts';
import { dayLabel } from '#lib/stub/dates.ts';
import { adminOf, standingPlans } from '#lib/stub/plan-state.ts';
import {
	FLOOR,
	GAPS,
	MONTH_NAME,
	MORE_WAYS,
	NOVEMBER,
	PLANNED_SURPLUS,
	POT_NAME,
	WEDDING_PLAN,
	applyWay,
	gbp,
	isShort,
	undoWay,
	wayOf,
	waysOf,
	type Gap,
	type WayFigures
} from '#lib/stub/ways.ts';
import { timeOf } from './days.ts';
import type { CardAction, Outgoing } from './transport.ts';

/** What the script needs from the transport it runs in. */
export interface WaysHost {
	emit(event: string, data: Record<string, unknown>): void;
	after(key: string, fn: () => void): void;
	now(): Date;
	household(): StubHousehold | undefined;
}

/** The set's admin, for a chat with no household behind it. */
const SET_ADMIN = DEFAULT_MEMBERS.find((m) => m.admin)?.name ?? '';
const STORED = 'In this preview the figures are the figure set’s stored run, not a new calculation.';
const OTHER_TWO = /\b(?:other two|two more|more ways)\b/i;
const AFFORD = /\b(?:can we afford|cover (?:it|the gap|the shortfall)|ways? to cover)\b/i;
const WEDDING_WORD = /\bwedding\b/i;
const FEES_WORD = /\b(?:school fees|schooling|fees)\b/i;
const ORDINAL = ['', 'way 1', 'way 2', 'way 3', 'way 4'];

/** A way's Confirm, said as the member's line: "Confirm way 1". */
const confirmLine = (rank: number) => `Confirm ${ORDINAL[rank] ?? `way ${String(rank)}`}`;

interface Shown {
	/** The ways card's id and the message that holds it. */
	cardId: string;
	turn: string;
	gap: Gap;
	member: boolean;
	more: boolean;
}

interface Applied {
	/** The applied card's id and its turn. */
	cardId: string;
	turn: string;
	way: WayFigures;
}

export class WaysScript {
	#shown: Shown[] = [];
	#applied: Applied[] = [];
	#seq = 0;

	constructor(private readonly host: WaysHost) {}

	/** The ways card a plan's saved reply carries when it leaves the household short, or none. */
	offer(turn: string, gap: Gap): WaysCard | undefined {
		const h = this.host.household();
		if (!h || !isShort(h, gap)) return undefined;
		return this.#ways(turn, gap, false, false);
	}

	/** A member's words this script answers: the other two ways, or whether a plan can be afforded. */
	answer(message: Outgoing): boolean {
		const text = message.text.trim();
		if (OTHER_TWO.test(text)) {
			this.#otherTwo(message.id);
			return true;
		}
		if (AFFORD.test(text) && (WEDDING_WORD.test(text) || FEES_WORD.test(text))) {
			this.#afford(message.id, WEDDING_WORD.test(text) ? 'cash' : 'floor');
			return true;
		}
		return false;
	}

	/** Whether a tap is this script's: a way's Confirm, an Undo, the ways again, or Go. */
	owns(action: CardAction): boolean {
		return /^(?:way|undo|ways|go)\./.test(action);
	}

	tap(cardId: string, action: CardAction): void {
		const [kind, id = ''] = action.split('.');
		if (kind === 'way') this.#confirm(cardId, id);
		else if (kind === 'undo') this.#undo(cardId, id);
		else if (kind === 'ways') this.#again(id === 'cash' ? 'cash' : 'floor');
		else this.#go(id);
	}

	#card(id: string, body: PlanBody, fallback: string): PlanCard {
		return { type: 'plan', version: CARD_SCHEMA_VERSION, id, fallback, body };
	}

	#next(prefix: string): string {
		this.#seq += 1;
		return `${prefix}.${String(this.#seq)}`;
	}

	#when(at: Date): string {
		return timeOf(at);
	}

	/** "Mon 26 Oct 10:24": the household's day and the time, as an audit row writes it. */
	#stamp(at: Date): string {
		const h = this.host.household();
		return `${h ? dayLabel(h.today) : 'Today'} ${timeOf(at)}`;
	}

	/** The ways card: best fit open, the others in brief; for a member, a lock where Confirm would be. */
	#body(gap: Gap, member: boolean, more: boolean): WaysBody {
		const h = this.host.household();
		const admin = h ? adminOf(h) : SET_ADMIN;
		const ways: Way[] = waysOf(gap).map((w, i) => ({
			id: w.id,
			rank: w.rank,
			title: w.title,
			changes: w.changes,
			why: w.why,
			effects: [
				{ t: `2046 · ${gbp(w.mp2046)}`, tone: 'neutral' },
				gap === 'cash'
					? { t: 'Cash never below zero', tone: 'good' }
					: w.covers
						? { t: `Covers the ${gbp(GAPS.floor.total)} gap`, tone: 'good' }
						: { t: `${gbp(w.drawn)} of the ${gbp(GAPS.floor.total)} gap`, tone: 'neutral' }
			],
			// "the other two" asks for the more ways: the three are then in brief, as the board draws them
			open: i === 0 && !more,
			fold: i > 0 && !more && !member
		}));
		const sub =
			gap === 'floor'
				? `${gbp(GAPS.floor.total)} short, ${GAPS.floor.first} to ${GAPS.floor.last}`
				: `${gbp(GAPS.cash.short)} short by ${GAPS.cash.last}, from ${GAPS.cash.month}; back above zero in ${GAPS.cash.back}`;
		return {
			over: member ? 'Ways code found' : gap === 'floor' ? 'Cover the gap' : 'Cover the shortfall',
			title: `${countWord(waysOf(gap).length)} ways, best fit first`,
			sub,
			...(member
				? {
						lock: `Only ${admin} can apply a way. Nothing here is saved; ask ${admin}, or ask me what any of them does.`
					}
				: {}),
			ways,
			apply: !member,
			...(gap === 'floor'
				? {
						more: {
							label: 'Two more ways',
							open: more,
							ways: MORE_WAYS.map((m) => ({ ...m, confirm: m.confirm && !member }))
						}
					}
				: {}),
			tech: {
				label: 'Technical',
				open: false,
				lines: [
					gap === 'floor'
						? `rearrange_budget → 3 ways and 2 more · goal-seek on the ${gbp(FLOOR)} floor, cash ≥ 0`
						: `rearrange_budget → ${String(waysOf(gap).length)} ways · cash ≥ 0, ${GAPS.cash.month} to ${GAPS.cash.last}`,
					'Every figure is the engine’s.',
					STORED
				]
			}
		};
	}

	#ways(turn: string, gap: Gap, member: boolean, more: boolean): WaysCard {
		const cardId = this.#next(`${turn}.ways`);
		this.#shown.push({ cardId, turn, gap, member, more });
		const body = this.#body(gap, member, more);
		return {
			type: 'ways',
			version: CARD_SCHEMA_VERSION,
			id: cardId,
			fallback: `${body.title}: ${body.ways.map((w) => `${String(w.rank)}. ${w.title}`).join('; ')}.`,
			body
		};
	}

	/** "What are the other two?": the card again with Two more ways open (board S1). */
	#otherTwo(id: string): void {
		const h = this.host.household();
		const floor = h !== undefined && isShort(h, 'floor');
		const member = h?.member(h.me)?.admin !== true;
		this.host.after(id, () => {
			if (!floor) {
				this.host.emit('message', {
					id,
					role: 'agent',
					text: 'Nothing is short under your floor just now, so there are no more ways to show.'
				});
				return;
			}
			this.host.emit('message', {
				id,
				role: 'agent',
				text: 'Two more ways code found. Neither is in the first three: one moves the fees’ start, the other is too small on its own.',
				cards: [this.#ways(id, 'floor', member, true)]
			});
		});
	}

	/** "Can we afford the wedding?": the ways, for a member with a lock (board S6). */
	#afford(id: string, gap: Gap): void {
		const h = this.host.household();
		const member = h?.member(h.me)?.admin !== true;
		const admin = h ? adminOf(h) : SET_ADMIN;
		const fees = h?.plansSet.plans.schooling;
		const plan = h ? standingPlans(h).find((p) => p.id === (gap === 'cash' ? WEDDING_PLAN.id : fees?.id)) : undefined;
		this.host.after(id, () => {
			if (!h || plan?.status !== 'active') {
				const what = gap === 'cash' ? 'a wedding' : 'school fees';
				this.host.emit('message', { id, role: 'agent', text: `There’s no plan for ${what} in ${admin}’s plan yet.` });
				return;
			}
			if (!isShort(h, gap)) {
				const way = h.standingWay(gap);
				const covered = way ? ` ${wayOf(way.id)?.title ?? 'A way'} is applied, so it is covered.` : '';
				this.host.emit('message', {
					id,
					role: 'agent',
					text: `It’s in ${admin}’s plan, and nothing it leaves short shows in the preview’s stored run.${covered}`
				});
				return;
			}
			const text =
				gap === 'cash'
					? `It’s in ${admin}’s plan: ${gbp(Number(WEDDING_PLAN.amount))} in ${monthOf(WEDDING_PLAN.start)}. Cash goes ${gbp(GAPS.cash.short)} below zero by ${GAPS.cash.last}, and is back above zero in ${GAPS.cash.back}. These are the ways code found.`
					: `It’s in ${admin}’s plan: ${gbp(Number(plan.amount ?? 0))} a month from ${monthOf(plan.start)}. It leaves the surplus under the ${gbp(FLOOR)} floor in ${String(GAPS.floor.months)} months, ${gbp(GAPS.floor.total)} short. These are the ways code found.`;
			this.host.emit('message', { id, role: 'agent', text, cards: [this.#ways(id, gap, member, false)] });
		});
	}

	/** The member's line for a tap, as the boards draw it under the card ("Confirm way 1", "Undo"). */
	#say(text: string): string {
		const id = this.#next('ways.said');
		this.host.emit('message', { id, role: 'member', text, at: this.host.now().toISOString() });
		return id;
	}

	#confirm(cardId: string, wayId: string): void {
		const shown = this.#shown.find((s) => s.cardId === cardId);
		const h = this.host.household();
		if (!shown || !h) return;
		if (wayId === 'later') {
			this.#later(shown);
			return;
		}
		const way = wayOf(wayId);
		if (way?.gap !== shown.gap) return;
		const said = this.#say(confirmLine(way.rank));
		let applied: StubRearrangement;
		try {
			applied = applyWay(h, wayId, this.host.now());
		} catch (error) {
			const standing = h.standingWay(way.gap);
			const why = standing
				? `${wayOf(standing.id)?.title ?? 'A way'} is applied already; its card has Undo.`
				: error instanceof Error
					? error.message
					: 'Nothing was saved.';
			this.host.after(said, () => {
				this.host.emit('message', { id: said, role: 'agent', text: `Nothing was saved. ${why}` });
			});
			return;
		}
		// The ways card in place: its Confirms go, and it says which way was applied.
		this.host.emit('card', {
			card: {
				type: 'ways',
				version: CARD_SCHEMA_VERSION,
				id: shown.cardId,
				fallback: `Applied: way ${String(way.rank)}.`,
				body: {
					...this.#body(shown.gap, shown.member, shown.more),
					apply: false,
					done: `Applied: way ${String(way.rank)}, at ${this.#when(applied.at)}. Its card below has Undo.`
				}
			}
		});
		const cardId2 = `${said}.applied`;
		this.#applied.push({ cardId: cardId2, turn: said, way });
		const body = this.#appliedBody(way, applied);
		const card = this.#card(cardId2, body, `${body.title}: applied.`);
		this.host.emit('records.changed', { record_id: way.id, reason: 'rearranged' });
		this.host.after(said, () => {
			this.host.emit('message', { id: said, role: 'agent', text: this.#doneText(way), cards: [card] });
		});
	}

	#doneText(way: WayFigures): string {
		if (way.id === 'pot') {
			return `Done. ${MONTH_NAME}’s budget now puts ${gbp(NOVEMBER.to_pot)} into the ${POT_NAME}, and the Projection has run again.`;
		}
		if (way.id === 'wedding-isa') return 'Done. Balanced (ISA) pays the shortfall; the Projection has run again.';
		return `Done: ${lower(way.title)}. The Projection has run again.`;
	}

	/** The applied card: what changed, each audit row with Undo, and where to see it (boards 2a 20:46, S2, S5 21:17). */
	#appliedBody(way: WayFigures, applied: StubRearrangement, undone = false): PlanBody {
		const undo = (t: string): PlanBlock => ({ kind: 'aud', t, ...(undone ? {} : { undo: way.id }) });
		const over = `Applied · way ${String(way.rank)} of ${String(waysOf(way.gap).length)}`;
		const gapFilled: PlanBlock = {
			kind: 'kv',
			k: 'The gap',
			v: way.covers ? `${gbp(GAPS.floor.total)}, all of it` : `${gbp(way.drawn)} of ${gbp(GAPS.floor.total)}`
		};
		const mp: PlanBlock = {
			kind: 'kv',
			k: '2046 middle path',
			v: `${gbp(way.before2046)} → ${gbp(way.mp2046)}`
		};
		if (way.id === 'pot') {
			const h = this.host.household();
			const set = h?.plansSet.plans.schooling;
			const fees = h ? standingPlans(h).find((p) => p.id === set?.id) : undefined;
			return {
				over,
				done: true,
				title: way.title,
				sub: `${gbp(NOVEMBER.to_pot)} a month from ${NOVEMBER.month}, drawn ${GAPS.floor.first} to ${GAPS.floor.last}`,
				blocks: [
					{
						kind: 'kv',
						k: `${MONTH_NAME}’s planned surplus`,
						v: `${gbp(PLANNED_SURPLUS.before)} → ${gbp(PLANNED_SURPLUS.after)}`
					},
					gapFilled,
					...applied.audit.map(undo)
				],
				...(undone ? {} : { links: [{ action: 'go.budget', label: `See ${MONTH_NAME}’s budget` }] }),
				tech: {
					label: 'Technical',
					open: true,
					lines: [
						`propose_plan_item → ${fees?.name ?? ''} · new_flow · spend · monthly`,
						`start ${monthOf(fees?.start ?? '')} · end ${fees?.end ? monthOf(fees.end) : 'none'} · ${gbp(Number(fees?.amount ?? 0))} · growth: ${fees?.growth ?? '0'}%`,
						`rearrange_budget → 3 ways and 2 more · goal-seek on the ${gbp(FLOOR)} floor, cash ≥ 0`,
						`applied: way 1 · change_flow on the budget plan from ${NOVEMBER.month}`,
						`Projection run ${this.#stamp(applied.at)}`,
						`Every figure is the engine’s. Your words: “${fees?.words ?? ''}”.`,
						STORED
					]
				}
			};
		}
		if (way.id === 'wedding-isa') {
			return {
				over,
				done: true,
				title: way.title,
				sub: way.changes[0] ?? '',
				blocks: [
					{ kind: 'kv', k: `Cash in ${GAPS.cash.month}`, v: `${gbp(-GAPS.cash.short)} → ${gbp(0)}` },
					mp,
					...applied.audit.map(undo)
				]
			};
		}
		return {
			over,
			done: true,
			title: way.title,
			sub: way.changes[0] ?? '',
			blocks: [
				way.gap === 'floor'
					? gapFilled
					: { kind: 'kv', k: `Cash in ${GAPS.cash.month}`, v: `${gbp(-GAPS.cash.short)} → ${gbp(0)}` },
				mp,
				...applied.audit.map(undo)
			],
			...(way.touchesThisMonth && !undone
				? { links: [{ action: 'go.budget', label: `See ${MONTH_NAME}’s budget` }] }
				: {})
		};
	}

	/** Undo: the way stays in the history with its own audit row; the plan stays; the ways are a tap away again. */
	#undo(cardId: string, wayId: string): void {
		const applied = this.#applied.find((a) => a.cardId === cardId);
		const h = this.host.household();
		if (!applied || !h || applied.way.id !== wayId) return;
		const said = this.#say('Undo');
		const before = h.rearrangements.findLast((r) => r.id === wayId);
		let undone: StubRearrangement;
		try {
			undone = undoWay(h, wayId, this.host.now());
		} catch (error) {
			const why = before?.undone
				? `It was undone at ${this.#when(before.undone.at)}.`
				: error instanceof Error
					? error.message
					: '';
			this.host.after(said, () => {
				this.host.emit('message', { id: said, role: 'agent', text: `Nothing to undo. ${why}`.trim() });
			});
			return;
		}
		const way = applied.way;
		// The applied card in place: its audit rows stay, without Undo.
		const body = this.#appliedBody(way, undone, true);
		this.host.emit('card', { card: this.#card(applied.cardId, body, `${body.title}: undone.`) });
		this.host.emit('records.changed', { record_id: way.id, reason: 'undone' });
		const card = this.#card(`${said}.undone`, this.#undoneBody(way, undone), `${way.title}: undone.`);
		this.host.after(said, () => {
			this.host.emit('message', { id: said, role: 'agent', text: this.#undoneText(way), cards: [card] });
		});
	}

	#undoneText(way: WayFigures): string {
		if (way.gap === 'cash') {
			return `Undone. The wedding stays in the plan, and cash is flagged again in ${GAPS.cash.month}.`;
		}
		if (way.id === 'pot') {
			return `Undone. The school fees stay in the plan, and ${MONTH_NAME}’s planned surplus is ${gbp(PLANNED_SURPLUS.before)} again.`;
		}
		return 'Undone. The school fees stay in the plan, and the surplus is flagged again under your floor.';
	}

	/** The Undo's card (board S5 21:18): what was undone, its audit row, the flag again, and the ways a tap away. */
	#undoneBody(way: WayFigures, undone: StubRearrangement): PlanBody {
		const cash = way.gap === 'cash';
		return {
			over: 'Undone',
			title:
				way.id === 'wedding-isa'
					? 'Balanced (ISA) no longer pays the shortfall'
					: way.id === 'pot'
						? `No ${POT_NAME.toLowerCase()}`
						: `${way.title}: undone`,
			sub: cash
				? 'The wedding stays in the plan; cash is flagged again'
				: 'The school fees stay in the plan; the surplus is under your floor again',
			blocks: [
				{ kind: 'aud', t: undone.undone?.audit ?? '' },
				{
					kind: 'flag',
					t: cash
						? `▼ Cash goes ${gbp(GAPS.cash.short)} below zero by ${GAPS.cash.last}; back above zero in ${GAPS.cash.back}`
						: `▼ Under your ${gbp(FLOOR)} floor in ${String(GAPS.floor.months)} months, ${GAPS.floor.first} to ${GAPS.floor.last}`
				}
			],
			links: [
				{
					action: cash ? 'ways.cash' : 'ways.floor',
					label: `See the ${countWord(waysOf(way.gap).length).toLowerCase()} ways`
				}
			]
		};
	}

	/** See the ways: the card again, if the gap is still open. */
	#again(gap: Gap): void {
		const id = this.#next('ways.again');
		const h = this.host.household();
		const member = h?.member(h.me)?.admin !== true;
		const card = h && isShort(h, gap) ? this.#ways(id, gap, member, false) : undefined;
		this.host.after(id, () => {
			this.host.emit('message', {
				id,
				role: 'agent',
				text: card
					? 'These are the ways code found, best fit first.'
					: 'Nothing is short as the plans stand now, so there are no ways to show.',
				...(card ? { cards: [card] } : {})
			});
		});
	}

	/** Way 4: moving the fees' start is a change to the plan item itself, made by the plan's own correction in place; the
	 * preview's figure set holds no run for it, so the chat says so rather than show one. */
	#later(shown: Shown): void {
		const said = this.#say('Confirm way 4');
		const moved = /\bin ([A-Z][a-z]{2} \d{4})\b/.exec(MORE_WAYS[0]?.title ?? '')?.[1] ?? 'a later month';
		this.host.after(said, () => {
			this.host.emit('message', {
				id: said,
				role: 'agent',
				text: shown.member
					? 'Only an admin can move a plan’s start. Nothing is saved.'
					: `Moving the fees’ start changes the plan item itself: correct its start on the Plans tab, where it is kept with its audit row. The preview’s figure set holds no run for the fees from ${moved}, so nothing is applied here; the engine works it out when it runs (MA-219).`
			});
		});
	}

	/** Go: the member's line, as the board draws it; the door opens the page. */
	#go(page: string): void {
		if (page === 'budget') this.#say(`See ${MONTH_NAME}’s budget`);
	}
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function monthOf(ym: string): string {
	return `${MONTHS[Number(ym.slice(5, 7)) - 1] ?? ''} ${ym.slice(0, 4)}`;
}
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];
/** A count in a word, as a card's title says it: "Three". */
const countWord = (n: number) => COUNT[n] ?? String(n);
const lower = (t: string) => `${t.charAt(0).toLowerCase()}${t.slice(1)}`;
