/** The scripted chat's budget flows (MA-96; board Web v4 · Budget 1a, 7 to 10, 16 and 21): an admin's sentence that
 * changes the budget, one card with the change and the month's sums before → after, its own Confirm, Change and
 * Cancel; Confirm keeps it in the stub household with its audit row, and the Budget page beside the chat shows it.
 * - "plan £700 a month for food": a category's plan, from the open month on (the closed month keeps its own);
 * - "plan £60 a month for the kid's swimming lessons": no category covers it, so a new one, with two questions in
 *   chips first: what it is called and what it rises with;
 * - "my salary is now £4,600 a month": the member's take-home from the open month's pay, the history kept as it was.
 * A dated future change ("my salary goes to £5,500 a month from Sep 2028") is a plan item, MA-222's (`./plans.ts`).
 * A member who is not an admin is refused, nothing saved, with the two things the agent can do instead. A saved
 * card's Undo takes the change back, kept in the history with its own audit row. The words are the board's; every
 * figure on a card is the month's own lines, added, as they stand when it is drawn (decision.md, item 5: no card draws
 * a long-range figure). */
import { CARD_SCHEMA_VERSION } from '#lib/cards/types.ts';
import type { PlanBlock, PlanBody, PlanCard, PlanChip } from '#lib/cards/plan.ts';
import {
	FIRST_MONTH,
	FIRST_NAME,
	KEYS,
	NO_KEY,
	OPEN_MONTH,
	OPEN_NAME,
	addCategory,
	categoryOf,
	changePlan,
	changeSalary,
	money,
	monthShort,
	openMonth,
	pay,
	undoBudget
} from '#lib/stub/budget-plan.ts';
import { dayLabel } from '#lib/stub/dates.ts';
import type { StubBudgetEdit, StubHousehold } from '#lib/stub/household.ts';
import { adminOf, standingPlans } from '#lib/stub/plan-state.ts';
import { monthLabel } from '#lib/wealth/correct.ts';
import { timeOf } from './days.ts';
import type { ScriptHost } from './plans.ts';
import type { CardAction, OpenAsk, Outgoing } from './transport.ts';

const PLAN = /^plan £\s?([\d,]+) a month for (.+?)[.!]?$/i;
const SALARY_NOW = /^my salary is now £\s?([\d,]+)(?: a month)?[.!]?$/i;
const RUN_AGAIN = 'The Budget forecast and the Projection run again when you confirm.';
const ENGINE = 'Every figure is the engine’s.';
const ANOTHER = 'another';

const curly = (t: string) => t.replace(/'/g, '’');
const plain = (typed: string) => typed.replace(/,/g, '');
const pct = (r: number) => `${String(Math.round(r * 1000) / 10)}%`;
const arrow = (a: string, b: string) => `${a} → ${b}`;

/** What a key reads as on a card: "UK prices, 2.5% a year". */
function rises(key: string): string {
	if (key === NO_KEY) return 'nothing: it stays as it is';
	return `${key === 'UK' ? 'UK prices' : key}, ${pct(KEYS[key] ?? 0)} a year`;
}

/** The chips for what a new category rises with: UK first, then the key its words point to, then none. */
function keyChips(words: string): PlanChip[] {
	const guess = /school|fees|tuition/i.test(words)
		? 'UK school fees'
		: /kid|child|swim|club|lesson/i.test(words)
			? 'UK school fees'
			: /health|doctor|dentist|gym|physio/i.test(words)
				? 'UK health'
				: /india|pune|rupee/i.test(words)
					? 'India'
					: undefined;
	const keys = ['UK', ...(guess && KEYS[guess] !== undefined ? [guess] : [])];
	return [
		...keys.map((k) => ({ id: k, label: `${k} ${pct(KEYS[k] ?? 0)} a year` })),
		{ id: NO_KEY, label: 'Nothing: it stays as it is' }
	];
}

/** A name for what the words describe: "the kid's swimming lessons" is "Swimming lessons". */
function nameOf(words: string): string {
	const bare = curly(words.trim())
		.replace(/^(the|my|our|a|an)\s+/i, '')
		.replace(/^[a-z]+’s\s+/i, '');
	return bare.charAt(0).toUpperCase() + bare.slice(1);
}

interface Draft {
	kind: 'plan' | 'add' | 'salary';
	words: string;
	turn: string;
	cardId: string;
	amount: string;
	/** The category, for a plan or a new one; the member, for pay. */
	target: string;
	/** A new category's answers, once given. */
	name?: string;
	key?: string;
	names?: PlanChip[];
	keys?: PlanChip[];
	awaitingName?: boolean;
	/** The confirm card, once drawn. */
	confirm?: { turn: string; cardId: string; body: PlanBody };
	saved?: { cardId: string; body: PlanBody; edit: StubBudgetEdit };
	state: 'asking' | 'confirm' | 'done' | 'closed';
}

export class BudgetScript {
	#drafts: Draft[] = [];
	#refusals = new Map<string, { card: PlanCard; words: string }>();

	constructor(private readonly host: ScriptHost) {}

	/** The name asked for a new category, while it waits (R2-f1): any words are the name. */
	open(): OpenAsk | undefined {
		const named = this.#drafts.findLast((d) => d.awaitingName && d.state === 'asking');
		if (!named) return undefined;
		return {
			id: `${named.turn}.ask`,
			take: (message) => {
				named.awaitingName = false;
				named.name = curly(message.text.trim().replace(/^[“"]|[”"]$/g, ''));
				this.#progress(named);
				return true;
			}
		};
	}

	/** A change to the budget in its own words ("plan £700 a month for food", "my salary is now £4,600 a month"), or its
	 * refusal to a member who is not an admin: false leaves the words to the rest. */
	start(message: Outgoing): boolean {
		const text = message.text.trim();
		const h = this.host.household();
		if (!h || h.empty) return false;
		const plan = PLAN.exec(text);
		const salary = SALARY_NOW.exec(text);
		if (!plan && !salary) return false;
		const admin = h.member(h.me)?.admin === true;
		if (!admin) {
			this.#refuse(message.id, text, plan ? 'plan' : 'salary');
			return true;
		}
		if (plan?.[1] && plan[2]) {
			const existing = categoryOf(h, plan[2]);
			// Said in pounds: a category planned in rupees takes it at the day's rate, in its own currency.
			const amount = existing?.ccy === 'INR' ? String(Math.round(Number(plain(plan[1])) * h.fx)) : plain(plan[1]);
			const base = { words: text, turn: message.id, cardId: `${message.id}.budget`, amount, state: 'asking' as const };
			if (existing) {
				const d: Draft = { ...base, kind: 'plan', target: existing.name };
				this.#drafts.push(d);
				this.#confirmCard(
					d,
					message.id,
					`${existing.name} is ${money(existing.plan, existing.ccy)} a month now. Here is the change.`
				);
			} else {
				const d: Draft = { ...base, kind: 'add', target: nameOf(plan[2]) };
				this.#drafts.push(d);
				this.#questions(d);
			}
			return true;
		}
		if (salary?.[1]) {
			const d: Draft = {
				kind: 'salary',
				words: text,
				turn: message.id,
				cardId: `${message.id}.budget`,
				amount: plain(salary[1]),
				target: h.me,
				state: 'asking'
			};
			this.#drafts.push(d);
			const line = h.scenes.budget_close.current_statement.recognised.find(
				(r) => r.what === `Salary · ${pay(h, h.me)?.name ?? ''}`
			);
			this.#confirmCard(
				d,
				message.id,
				line
					? `${FIRST_NAME}’s statement shows ${money(line.amount_gbp)} came in on ${dayLabel(line.date)}, so the change starts with ${OPEN_NAME}’s pay.`
					: `The change starts with ${OPEN_NAME}’s pay.`
			);
			return true;
		}
		return false;
	}

	/** A chip of the new category's questions: "name:<chip>" or "key:<chip>". */
	choose(messageId: string, chipId: string): boolean {
		const d = this.#drafts.find((x) => x.turn === messageId && x.kind === 'add');
		if (!d) return false;
		if (d.state !== 'asking') return true;
		const [slot, chip = ''] = chipId.split(':');
		if (slot === 'name') {
			if (chip === ANOTHER) {
				d.awaitingName = true;
				this.host.emit('card', { card: this.#questionsCard(d, ANOTHER) });
				this.host.after(`${messageId}.ask`, () => {
					this.host.emit('message', {
						id: `${messageId}.ask`,
						role: 'agent',
						text: 'What should it be called? Type the name.'
					});
				});
				return true;
			}
			const found = d.names?.find((n) => n.id === chip)?.label;
			if (found) d.name = found;
		} else if (slot === 'key') {
			d.key = chip;
		}
		this.#progress(d);
		return true;
	}

	/** Whether a tap is this script's: one of its cards' buttons, a budget change's Undo, or what a refusal offers. */
	owns(cardId: string, action: CardAction): boolean {
		if (/^undo\.b\d+$/.test(action) || action.startsWith('ask.')) return true;
		return this.#drafts.some((d) => d.confirm?.cardId === cardId);
	}

	tap(cardId: string, action: CardAction): void {
		if (action.startsWith('undo.')) {
			this.#undo(action.slice(5));
			return;
		}
		if (action.startsWith('ask.')) {
			this.#offer(cardId, action.slice(4));
			return;
		}
		const d = this.#drafts.find((x) => x.confirm?.cardId === cardId);
		if (d?.state !== 'confirm' || !d.confirm) return;
		if (action === 'confirm') this.#save(d);
		else if (action === 'cancel') this.#close(d, 'Cancelled · nothing was saved');
		else this.#close(d, 'Changed · nothing was saved', true);
	}

	#card(id: string, body: PlanBody, fallback: string): PlanCard {
		return { type: 'plan', version: CARD_SCHEMA_VERSION, id, fallback, body };
	}

	#say(id: string, text: string): void {
		this.host.emit('message', { id, role: 'member', text, at: this.host.now().toISOString() });
	}

	#h(): StubHousehold {
		const h = this.host.household();
		if (!h) throw new Error('No household behind the chat.');
		return h;
	}

	/** The new category's two questions, each with its chips; only what the words left out. */
	#questions(d: Draft): void {
		const kid = /kid|child/i.test(d.words);
		d.names = [
			...(kid ? [{ id: 'kids', label: 'Kids’ activities' }] : []),
			{ id: 'said', label: d.target },
			{ id: ANOTHER, label: 'Another name' }
		];
		d.keys = keyChips(d.words);
		this.host.after(d.turn, () => {
			this.host.emit('message', {
				id: d.turn,
				role: 'agent',
				text: 'No category covers that yet, so this would be a new one. Two things first.',
				cards: [this.#questionsCard(d)]
			});
		});
	}

	#questionsCard(d: Draft, nameChip?: string): PlanCard {
		const chosen = nameChip ?? d.names?.find((n) => n.label === d.name)?.id;
		const blocks: PlanBlock[] = [
			{
				kind: 'q',
				id: 'name',
				q: 'What should the category be called?',
				chips: d.names ?? [],
				...(chosen ? { chosen } : {})
			},
			{ kind: 'q', id: 'key', q: 'What does it rise with?', chips: d.keys ?? [], ...(d.key ? { chosen: d.key } : {}) }
		];
		return this.#card(
			`${d.turn}.questions`,
			{
				over: 'New category',
				title: `${d.name ?? d.target}, ${money(Number(d.amount))} a month`,
				sub: `From ${OPEN_NAME}. Take-home, as every amount is.`,
				blocks
			},
			'A new category: what it is called and what it rises with.'
		);
	}

	/** Once both are answered, the questions fold to what was answered and the Confirm card comes next. */
	#progress(d: Draft): void {
		if (d.name === undefined || d.key === undefined) {
			this.host.emit('card', { card: this.#questionsCard(d) });
			return;
		}
		const name = d.name;
		this.host.emit('card', {
			card: this.#card(
				`${d.turn}.questions`,
				{
					over: 'Answered',
					title: name,
					sub: `${money(Number(d.amount))} a month from ${OPEN_NAME}`,
					blocks: [
						{ kind: 'kv', k: 'Called', v: name },
						{
							kind: 'kv',
							k: 'Rises with',
							v: d.key === NO_KEY ? 'Nothing' : `${d.key} ${pct(KEYS[d.key] ?? 0)} a year`
						},
						{ kind: 'foot', t: 'From the chips you tapped; change either before you confirm.' }
					]
				},
				`${name}: answered.`
			)
		});
		this.#confirmCard(d, `${d.turn}.confirm`, '');
	}

	/** The change, with the month's sums before → after and its own Confirm, Change and Cancel. */
	#confirmCard(d: Draft, turn: string, text: string): void {
		const h = this.#h();
		const nov = openMonth(h);
		const run = this.#lastRun(h);
		let body: PlanBody;
		if (d.kind === 'plan') {
			const c = categoryOf(h, d.target);
			if (!c) return;
			const to = Number(d.amount);
			const toGbp = c.ccy === 'INR' ? Math.round(to / h.fx) : to;
			const spend = nov.spend - c.gbp + toGbp;
			const closed = h.scenes.budget_close.plan.find((p) => p.category === c.name);
			body = {
				over: 'Not saved yet',
				title: `${c.name}, ${money(to, c.ccy)} a month`,
				sub: closed
					? `From ${OPEN_NAME}, the open month. ${FIRST_NAME} is closed and keeps ${money(closed.plan)}.`
					: `From ${OPEN_NAME}, the open month.`,
				blocks: [
					{ kind: 'kv', k: 'Plan, a month', v: arrow(money(c.plan, c.ccy), money(to, c.ccy)) },
					{ kind: 'kv', k: `${OPEN_NAME}’s spending plan`, v: arrow(money(nov.spend), money(spend)) },
					{
						kind: 'kv',
						k: `${OPEN_NAME}’s planned surplus`,
						v: arrow(money(nov.surplus), money(nov.surplus - (toGbp - c.gbp)))
					},
					{
						kind: 'foot',
						t: `It still rises with ${rises(c.key)}.${closed ? ` ${FIRST_NAME}’s ${c.name.toLowerCase()} came to ${money(closed.actual)}.` : ''}`
					},
					{ kind: 'foot', t: RUN_AGAIN }
				],
				acts: ['confirm', 'edit', 'cancel'],
				tech: {
					label: 'Details and technical',
					open: false,
					lines: [
						`propose_change → Budget · ${c.name} · plan`,
						`amount: ${arrow(money(c.plan, c.ccy), money(to, c.ccy))} a month · from ${monthShort(OPEN_MONTH)}`,
						`inflation_key: ${c.key === NO_KEY ? 'none' : c.key}, unchanged · take-home`,
						`source_text: “${curly(d.words)}”`,
						...(run ? [`Budget forecast and Projection last run ${run}`] : [])
					]
				}
			};
		} else if (d.kind === 'add') {
			const name = d.name ?? d.target;
			const key = d.key ?? 'UK';
			const to = Number(d.amount);
			body = {
				over: 'Not saved yet',
				title: `${name}, ${money(to)} a month`,
				sub: `A new category, from ${OPEN_NAME}. ${key === NO_KEY ? 'It stays as it is: nothing raises it.' : `It rises with ${rises(key)}.`}`,
				blocks: [
					{ kind: 'kv', k: `${OPEN_NAME}’s spending plan`, v: arrow(money(nov.spend), money(nov.spend + to)) },
					{ kind: 'kv', k: 'Categories', v: arrow(String(nov.count), String(nov.count + 1)) },
					{ kind: 'kv', k: `${OPEN_NAME}’s planned surplus`, v: arrow(money(nov.surplus), money(nov.surplus - to)) },
					{ kind: 'foot', t: RUN_AGAIN }
				],
				acts: ['confirm', 'edit', 'cancel'],
				tech: {
					label: 'Details and technical',
					open: false,
					lines: [
						`propose_change → Budget · new category · ${name}`,
						`amount: ${money(to)} a month · from ${monthShort(OPEN_MONTH)} · take-home`,
						`inflation_key: ${key === NO_KEY ? 'none' : key}`,
						`source_text: “${curly(d.words)}”`
					]
				}
			};
		} else {
			const now = pay(h, d.target);
			if (!now) return;
			const to = Number(d.amount);
			const step = standingPlans(h).find((p) => p.id === 'salary_step' && p.status === 'active');
			body = {
				over: 'Not saved yet',
				title: `${now.name}’s salary, ${money(to)} a month`,
				sub: `From ${OPEN_NAME}’s pay. Take-home, as every amount is.`,
				blocks: [
					{ kind: 'kv', k: 'Take-home, a month', v: arrow(money(now.amount), money(to)) },
					{
						kind: 'kv',
						k: `${OPEN_NAME}’s income`,
						v: arrow(money(nov.income), money(nov.income - now.amount + to))
					},
					{
						kind: 'kv',
						k: `${OPEN_NAME}’s planned surplus`,
						v: arrow(money(nov.surplus), money(nov.surplus - now.amount + to))
					},
					{
						kind: 'foot',
						t: `Your history keeps ${money(now.amount)} to ${monthShort(FIRST_MONTH)}${step?.amount ? `, and the step to ${money(Number(step.amount))} in ${monthLabel(step.start)} stays` : ''}.`
					},
					{ kind: 'foot', t: RUN_AGAIN }
				],
				acts: ['confirm', 'edit', 'cancel'],
				tech: {
					label: 'Details and technical',
					open: false,
					lines: this.#salaryTech(d, now.amount, step?.amount, step?.start)
				}
			};
		}
		const cardId = `${turn}.card`;
		d.confirm = { turn, cardId, body };
		d.state = 'confirm';
		this.host.after(turn, () => {
			this.host.emit('message', {
				id: turn,
				role: 'agent',
				text,
				cards: [this.#card(cardId, body, `${body.title}: not saved yet. Confirm?`)]
			});
		});
	}

	#salaryTech(d: Draft, from: number, step?: string, start?: string): string[] {
		const h = this.#h();
		const now = pay(h, d.target);
		return [
			`propose_change → commitment Salary · ${now?.name ?? ''} · amount`,
			`amount: ${arrow(money(from), money(Number(d.amount)))} a month · from ${monthShort(OPEN_MONTH)} · take-home`,
			`history kept: ${now?.since ?? ''} to ${monthShort(FIRST_MONTH)} ${money(from)}`,
			...(step && start ? [`plan item kept: set to ${money(Number(step))} from ${monthLabel(start)}`] : []),
			`source_text: “${curly(d.words)}”`
		];
	}

	/** The time the forecast last ran for the budget: the last change still standing, if any. */
	#lastRun(h: StubHousehold): string | undefined {
		const last = h.budgetEdits.at(-1);
		return last ? timeOf(last.undone?.at ?? last.at) : undefined;
	}

	#save(d: Draft): void {
		if (!d.confirm) return;
		const h = this.#h();
		const now = this.host.now();
		const run = this.#lastRun(h);
		let edit: StubBudgetEdit;
		try {
			edit =
				d.kind === 'plan'
					? changePlan(h, d.target, d.amount, 'in the chat', now)
					: d.kind === 'add'
						? addCategory(h, d.name ?? d.target, d.amount, d.key ?? 'UK', now)
						: changeSalary(h, d.target, d.amount, now);
		} catch (error) {
			this.#close(d, `Not saved · ${error instanceof Error ? error.message : 'refused'}`);
			return;
		}
		d.state = 'done';
		const confirm = d.confirm;
		this.host.emit('card', {
			card: this.#card(
				confirm.cardId,
				{ ...confirm.body, over: 'Confirmed', acts: [] },
				`${confirm.body.title}: confirmed.`
			)
		});
		this.#say(`${confirm.cardId}.yes`, 'Confirm');
		this.host.emit('records.changed', { record_id: edit.id, reason: 'budget' });
		const nov = openMonth(h);
		const ran = `Budget forecast and Projection run ${run ? `${run} → ` : ''}${timeOf(now)}`;
		let body: PlanBody;
		let reply: string;
		const aud: PlanBlock = { kind: 'aud', t: edit.audit, undo: edit.id };
		if (d.kind === 'plan') {
			const c = categoryOf(h, d.target);
			body = {
				over: 'Budget changed',
				done: true,
				title: `${d.target}, ${money(Number(d.amount), c?.ccy)} a month from ${OPEN_NAME}`,
				sub: `Still rising with ${rises(c?.key ?? 'UK')} · ${OPEN_NAME}’s planned surplus is now ${money(nov.surplus)}`,
				blocks: [aud],
				tech: {
					label: 'Technical',
					open: true,
					lines: [...(confirm.body.tech?.lines.filter((l) => !l.startsWith('Budget forecast')) ?? []), ran, ENGINE]
				}
			};
			reply = 'Saved, with its audit row. The Budget forecast has run again with it.';
		} else if (d.kind === 'add') {
			const key = d.key ?? 'UK';
			body = {
				over: 'Added to the budget',
				done: true,
				title: `${edit.target}, ${money(Number(d.amount))} a month from ${OPEN_NAME}`,
				sub: `${key === NO_KEY ? 'It stays as it is' : `Rises with ${rises(key)}`} · ${OPEN_NAME}’s planned surplus is now ${money(nov.surplus)}`,
				blocks: [aud],
				tech: { label: 'Technical', open: false, lines: [...(confirm.body.tech?.lines ?? []), ran, ENGINE] }
			};
			reply = `Saved, with its audit row. Budget has ${ordinal(nov.count)} category.`;
		} else {
			const name = pay(h, d.target)?.name ?? '';
			const rate = nov.income > 0 ? nov.surplus / nov.income : 0;
			body = {
				over: 'Income changed',
				done: true,
				title: `${name}’s salary, ${money(Number(d.amount))} a month from ${OPEN_NAME}`,
				sub: `${OPEN_NAME}’s planned surplus is now ${money(nov.surplus)} · ${pct(rate)} of take-home`,
				blocks: [aud],
				tech: { label: 'Technical', open: true, lines: [...(confirm.body.tech?.lines ?? []), ran, ENGINE] }
			};
			reply = 'Saved, with its audit row. Budget shows it under Income, and the forecast has run again.';
		}
		const cardId = `${confirm.cardId}.saved`;
		d.saved = { cardId, body, edit };
		const done = `${confirm.cardId}.done`;
		this.host.after(done, () => {
			this.host.emit('message', {
				id: done,
				role: 'agent',
				text: reply,
				cards: [this.#card(cardId, body, `${body.title}: saved.`)]
			});
		});
	}

	#close(d: Draft, why: string, again = false): void {
		if (!d.confirm) return;
		d.state = 'closed';
		const { cardId, body } = d.confirm;
		this.host.emit('card', {
			card: this.#card(cardId, { over: why, title: body.title, blocks: [] }, `${body.title}: ${why.toLowerCase()}.`)
		});
		if (!again) return;
		const ask = `${cardId}.again`;
		this.host.after(ask, () => {
			this.host.emit('message', {
				id: ask,
				role: 'agent',
				text:
					d.kind === 'salary'
						? 'Say it again with the new amount: “my salary is now £… a month”.'
						: `Say it again with the new amount: “plan £… a month for ${(d.name ?? d.target).toLowerCase()}”.`
			});
		});
	}

	/** An Undo from a saved card: the change is taken back, kept in the history with its own row. */
	#undo(id: string): void {
		const h = this.#h();
		const d = this.#drafts.find((x) => x.saved?.edit.id === id);
		const said = `${id}.undo.${String(h.budgetEdits.length)}`;
		this.#say(said, 'Undo');
		const before = openMonth(h);
		let done: StubBudgetEdit;
		try {
			done = undoBudget(h, id, this.host.now(), 'in the chat');
		} catch (error) {
			const why = error instanceof Error ? error.message : '';
			this.host.after(`${said}.r`, () => {
				this.host.emit('message', { id: `${said}.r`, role: 'agent', text: `Nothing to undo. ${why}`.trim() });
			});
			return;
		}
		if (d?.saved) {
			const { cardId, body } = d.saved;
			this.host.emit('card', {
				card: this.#card(
					cardId,
					{ ...body, blocks: body.blocks.map((b) => (b.kind === 'aud' ? { kind: 'aud', t: b.t } : b)) },
					`${body.title}: undone.`
				)
			});
		}
		this.host.emit('records.changed', { record_id: id, reason: 'budget' });
		const after = openMonth(h);
		const blocks: PlanBlock[] = [];
		let title: string;
		let sub: string;
		let text: string;
		if (done.kind === 'plan') {
			const c = categoryOf(h, done.target);
			const ccy = c?.ccy ?? 'GBP';
			title = `${done.target}, ${money(Number(done.from), ccy)} a month again`;
			sub = `From ${OPEN_NAME}. It still rises with ${rises(c?.key ?? 'UK')}.`;
			blocks.push({
				kind: 'kv',
				k: 'Plan, a month',
				v: arrow(money(Number(done.to), ccy), money(Number(done.from), ccy))
			});
			text = `Undone. ${done.target} is ${money(Number(done.from), ccy)} a month again, and the Budget forecast has run again.`;
		} else if (done.kind === 'add') {
			title = `${done.target}, taken out of the budget`;
			sub = `From ${OPEN_NAME}. It was never in ${FIRST_NAME}.`;
			blocks.push({ kind: 'kv', k: 'Categories', v: arrow(String(before.count), String(after.count)) });
			text = `Undone. ${done.target} is out of the budget, and the Budget forecast has run again.`;
		} else if (done.kind === 'salary') {
			const name = h.member(done.target)?.name ?? '';
			title = `${name}’s salary, ${money(Number(done.from))} a month again`;
			sub = `From ${OPEN_NAME}’s pay. The history is as it was.`;
			blocks.push({ kind: 'kv', k: 'Take-home, a month', v: arrow(money(Number(done.to)), money(Number(done.from))) });
			text = `Undone. ${name}’s salary is ${money(Number(done.from))} a month again, and the Budget forecast has run again.`;
		} else {
			// A change made in place (a key, a figure of income): its own audit row says what it undid.
			title = 'As it was';
			sub = `From ${OPEN_NAME}.`;
			text = 'Undone, and the Budget forecast has run again.';
		}
		if (done.kind === 'salary')
			blocks.push({ kind: 'kv', k: `${OPEN_NAME}’s income`, v: arrow(money(before.income), money(after.income)) });
		else
			blocks.push({
				kind: 'kv',
				k: `${OPEN_NAME}’s spending plan`,
				v: arrow(money(before.spend), money(after.spend))
			});
		blocks.push(
			{ kind: 'kv', k: `${OPEN_NAME}’s planned surplus`, v: arrow(money(before.surplus), money(after.surplus)) },
			{ kind: 'aud', t: done.undone?.audit ?? '' }
		);
		const body: PlanBody = {
			over: 'Undone',
			title,
			sub,
			blocks,
			tech: {
				label: 'Technical',
				open: false,
				lines: [`undo_change → ${done.id} · ${done.kind} · ${done.target}`, ENGINE]
			}
		};
		const reply = `${said}.r`;
		this.host.after(reply, () => {
			this.host.emit('message', {
				id: reply,
				role: 'agent',
				text,
				cards: [this.#card(`${reply}.card`, body, `${title}.`)]
			});
		});
	}

	/** A member who is not an admin: nothing saved, said plainly, with what the agent can do instead (board 16). */
	#refuse(id: string, text: string, kind: 'plan' | 'salary'): void {
		const h = this.#h();
		const admin = adminOf(h);
		const plan = PLAN.exec(text);
		const now = pay(h, h.me);
		const body: PlanBody =
			kind === 'salary'
				? {
						over: 'Not saved',
						title: `Income is ${admin}’s to change`,
						sub: `Your salary at ${money(Number(plain(SALARY_NOW.exec(text)?.[1] ?? '0')))} a month, your words`,
						blocks: [
							{
								kind: 'lock',
								t: `Income is an admin’s to change; ${admin} is one. Nothing is saved, and Budget still shows your salary as ${money(now?.amount ?? 0)} a month.`
							},
							{
								kind: 'foot',
								t: `I can tell ${admin} what you said, or show it as a what-if: the engine runs it, and nothing in the budget moves.`
							}
						]
					}
				: {
						over: 'Not saved',
						title: `The budget is ${admin}’s to change`,
						sub: `${nameOf(plan?.[2] ?? '')}, ${money(Number(plain(plan?.[1] ?? '0')))} a month, your words`,
						blocks: [
							{ kind: 'lock', t: `Only an admin changes the budget; ${admin} is one. Nothing is saved.` },
							{
								kind: 'foot',
								t: `I can tell ${admin} what you said, or show it as a what-if: the engine runs it, and nothing in the budget moves.`
							}
						]
					};
		const card = this.#card(
			`${id}.refused`,
			{
				...body,
				links: [
					{ action: 'ask.tell', label: `Tell ${admin}`, primary: true },
					{ action: 'ask.whatif', label: 'Show it as a what-if' }
				]
			},
			`${body.title}. Nothing is saved.`
		);
		this.#refusals.set(card.id, { card, words: text });
		this.host.after(`${id}.refused`, () => {
			this.host.emit('message', { id, role: 'agent', text: '', cards: [card] });
		});
	}

	/** What a refusal offered: in this preview, said plainly that it waits for MyPaisa to be connected. */
	#offer(cardId: string, what: string): void {
		const refusal = this.#refusals.get(cardId);
		if (!refusal) return;
		const admin = adminOf(this.#h());
		const { links: _links, ...rest } = refusal.card.body;
		this.host.emit('card', { card: { ...refusal.card, body: rest } });
		const said = `${cardId}.${what}`;
		this.#say(said, what === 'tell' ? `Tell ${admin}` : 'Show it as a what-if');
		this.host.after(`${said}.r`, () => {
			this.host.emit('message', {
				id: `${said}.r`,
				role: 'agent',
				text:
					what === 'tell'
						? `This is a preview: ${admin} hears “${curly(refusal.words)}” once MyPaisa is connected. Nothing is saved.`
						: 'This is a preview: a what-if runs once MyPaisa is connected. Nothing in the budget moves.'
			});
		});
	}
}

const ORDINALS = [
	'',
	'a first',
	'a second',
	'a third',
	'a fourth',
	'a fifth',
	'a sixth',
	'a seventh',
	'an eighth',
	'a ninth',
	'a tenth',
	'an eleventh',
	'a twelfth',
	'a thirteenth',
	'a fourteenth',
	'a fifteenth',
	'a sixteenth',
	'a seventeenth',
	'an eighteenth',
	'a nineteenth',
	'a twentieth'
];

/** "a thirteenth". */
function ordinal(n: number): string {
	return ORDINALS[n] ?? `a ${String(n)}th`;
}
